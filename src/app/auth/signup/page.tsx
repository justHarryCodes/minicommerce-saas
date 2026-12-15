"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import toast from "react-hot-toast";
import { ArrowRight, Eye, EyeOff, Loader2, Lock } from "lucide-react";
import { createUserWithEmailAndPassword, updateProfile, getIdToken, sendEmailVerification, signInWithPopup, GoogleAuthProvider } from "firebase/auth";
import { auth } from "@/lib/firebase-client";
import { slugify } from "@/lib/utils";
import AuthShell, { GoogleIcon, STORE_NAME_KEY } from "../AuthShell";

const ROOT_DOMAIN = process.env.NEXT_PUBLIC_ROOT_DOMAIN ?? "dukanigeria.com";

const schema = z.object({
  businessName: z.string().trim().max(60, "Keep it under 60 characters").optional(),
  fullName: z.string().trim().min(2, "Tell us your name"),
  email: z.string().trim().email("Enter a valid email"),
  password: z.string().min(8, "At least 8 characters"),
});
type FormData = z.infer<typeof schema>;

const input =
  "w-full rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-[15px] text-zinc-900 placeholder-zinc-400 transition focus:border-transparent focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-400 dark:border-zinc-800 dark:bg-zinc-900 dark:text-white dark:focus:bg-zinc-900";
const label = "mb-1.5 block text-sm font-semibold text-zinc-800 dark:text-zinc-200";

function strength(pw: string): { score: number; text: string } {
  if (!pw) return { score: 0, text: "" };
  let s = 0;
  if (pw.length >= 8) s++;
  if (pw.length >= 12) s++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) s++;
  if (/\d/.test(pw) || /[^A-Za-z0-9]/.test(pw)) s++;
  return { score: s, text: pw.length < 8 ? "Too short" : s <= 2 ? "Okay" : s === 3 ? "Strong" : "Very strong" };
}

/** Where to go after signing up: onboarding keeps an affiliate ?ref. */
function withRef(url: string): string {
  try {
    const ref = new URLSearchParams(window.location.search).get("ref");
    if (ref && /^[A-Za-z0-9_-]{2,40}$/.test(ref) && url.startsWith("/onboarding")) return `${url}${url.includes("?") ? "&" : "?"}ref=${encodeURIComponent(ref)}`;
  } catch {
    /* no window: plain url */
  }
  return url;
}

export default function SignupPage() {
  const router = useRouter();
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  // "Use this theme" on /themes: remember the pick so onboarding can apply it
  useEffect(() => {
    try {
      const theme = new URLSearchParams(window.location.search).get("theme");
      if (theme && /^[a-z0-9-]{2,40}$/.test(theme)) localStorage.setItem("duka-theme-pick", theme);
    } catch {
      /* storage blocked: the store just starts with the default theme */
    }
  }, []);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<FormData>({ resolver: zodResolver(schema) });

  const businessName = watch("businessName") ?? "";
  const password = watch("password") ?? "";
  const slug = slugify(businessName).slice(0, 40);
  const pw = strength(password);

  // Keep the chosen name for onboarding (also covers the Google button)
  useEffect(() => {
    try {
      if (businessName.trim().length >= 2) localStorage.setItem(STORE_NAME_KEY, businessName.trim());
    } catch {
      /* storage blocked: onboarding just asks again */
    }
  }, [businessName]);

  async function startSession(idToken: string) {
    const res = await fetch("/api/auth/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error ?? "Couldn't sign you in");
    }
  }

  async function handleGoogle() {
    setGoogleLoading(true);
    try {
      const cred = await signInWithPopup(auth, new GoogleAuthProvider());
      await startSession(await getIdToken(cred.user));
      const { url } = await (await fetch("/api/auth/redirect")).json();
      router.push(withRef(url));
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "";
      if (msg.includes("popup-closed-by-user") || msg.includes("cancelled-popup-request")) return;
      toast.error(msg || "Google sign up failed. Please try again.");
    } finally {
      setGoogleLoading(false);
    }
  }

  async function onSubmit(data: FormData) {
    setLoading(true);
    try {
      const cred = await createUserWithEmailAndPassword(auth, data.email, data.password);
      await updateProfile(cred.user, { displayName: data.fullName });
      await startSession(await getIdToken(cred.user));
      // The verification email goes out in the background: setting up the
      // store doesn't wait for it
      sendEmailVerification(cred.user).catch(() => {});
      toast.success(`Account ready. We've sent a verification link to ${data.email}.`, { duration: 6000 });
      router.push(withRef("/onboarding"));
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "";
      if (msg.includes("email-already-in-use")) toast.error("That email already has an account. Log in instead.");
      else if (msg.includes("weak-password")) toast.error("Pick a stronger password (at least 8 characters).");
      else if (msg.includes("network-request-failed")) toast.error("No connection. Check your internet and try again.");
      else toast.error(msg || "Something went wrong. Please try again.");
      setLoading(false);
    }
  }

  const busy = loading || googleLoading;

  return (
    <AuthShell
      photo="/hero-poster.jpg"
      photoAlt="A Nigerian business owner packing orders in her workshop"
      eyebrow="Your next chapter"
      headline={
        <>
          Every empire started as <span className="text-amber-400">one small shop.</span>
        </>
      }
      body="Yours gets a real storefront, card and transfer payments, and orders in one place. Stop selling in DMs and start building something that lasts."
      chapter={0}
    >
      <h1 className="text-[1.75rem] font-extrabold leading-tight tracking-tight text-zinc-900 dark:text-white">Start building your empire</h1>
      <p className="mt-1.5 text-[15px] text-zinc-500 dark:text-zinc-400">Free to start. No card needed. Live in minutes.</p>

      <button
        type="button"
        onClick={handleGoogle}
        disabled={busy}
        className="mt-7 flex w-full items-center justify-center gap-3 rounded-xl border border-zinc-200 bg-white py-3 text-[15px] font-semibold text-zinc-800 shadow-sm transition hover:border-zinc-300 hover:shadow disabled:cursor-not-allowed disabled:opacity-60 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:border-zinc-700"
      >
        {googleLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <GoogleIcon />}
        Continue with Google
      </button>

      <div className="my-6 flex items-center gap-3">
        <div className="h-px flex-1 bg-zinc-200 dark:bg-zinc-800" />
        <span className="text-xs font-medium text-zinc-400">or with email</span>
        <div className="h-px flex-1 bg-zinc-200 dark:bg-zinc-800" />
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <div>
          <label htmlFor="businessName" className={label}>
            What&apos;s your business called? <span className="font-normal text-zinc-400">(optional)</span>
          </label>
          <input id="businessName" {...register("businessName")} type="text" placeholder="e.g. Ada's Closet" autoComplete="organization" className={input} />
          <p className="mt-1.5 truncate text-xs text-zinc-500 dark:text-zinc-400" aria-live="polite">
            {slug ? (
              <>
                Your store link: <span className="font-semibold text-zinc-900 dark:text-white">{slug}</span>.{ROOT_DOMAIN}
              </>
            ) : (
              "You can change it any time."
            )}
          </p>
          {errors.businessName && <p className="mt-1 text-xs text-red-500">{errors.businessName.message}</p>}
        </div>

        <div>
          <label htmlFor="fullName" className={label}>
            Your name
          </label>
          <input id="fullName" {...register("fullName")} type="text" placeholder="Ada Okafor" autoComplete="name" className={input} />
          {errors.fullName && <p className="mt-1.5 text-xs text-red-500">{errors.fullName.message}</p>}
        </div>

        <div>
          <label htmlFor="email" className={label}>
            Email
          </label>
          <input id="email" {...register("email")} type="email" inputMode="email" placeholder="you@example.com" autoComplete="email" className={input} />
          {errors.email && <p className="mt-1.5 text-xs text-red-500">{errors.email.message}</p>}
        </div>

        <div>
          <label htmlFor="password" className={label}>
            Password
          </label>
          <div className="relative">
            <input id="password" {...register("password")} type={showPw ? "text" : "password"} placeholder="At least 8 characters" autoComplete="new-password" className={`${input} pr-11`} />
            <button
              type="button"
              onClick={() => setShowPw((v) => !v)}
              aria-label={showPw ? "Hide password" : "Show password"}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-zinc-400 transition hover:text-zinc-700 dark:hover:text-zinc-200"
            >
              {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {password && (
            <div className="mt-2 flex items-center gap-2">
              <div className="grid flex-1 grid-cols-4 gap-1">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className={`h-1 rounded-full ${i <= pw.score ? (pw.score <= 1 ? "bg-red-400" : pw.score === 2 ? "bg-amber-400" : "bg-emerald-500") : "bg-zinc-200 dark:bg-zinc-800"}`} />
                ))}
              </div>
              <span className="w-20 text-right text-[11px] font-medium text-zinc-500">{pw.text}</span>
            </div>
          )}
          {errors.password && <p className="mt-1.5 text-xs text-red-500">{errors.password.message}</p>}
        </div>

        <button
          type="submit"
          disabled={busy}
          className="group !mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-zinc-950 py-3.5 text-[15px] font-bold text-white shadow-sm transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-amber-400 dark:text-black dark:hover:bg-amber-300"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" /> Creating your account…
            </>
          ) : (
            <>
              Create my store, free <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </>
          )}
        </button>

        <p className="flex items-center justify-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400">
          <Lock className="h-3 w-3" /> Next: your store details and logo. Takes a few minutes.
        </p>
      </form>

      <p className="mt-6 text-center text-xs leading-relaxed text-zinc-400">
        By continuing you agree to our{" "}
        <Link href="/terms" className="underline underline-offset-2 hover:text-zinc-700 dark:hover:text-zinc-200">
          Terms
        </Link>{" "}
        and{" "}
        <Link href="/privacy" className="underline underline-offset-2 hover:text-zinc-700 dark:hover:text-zinc-200">
          Privacy Policy
        </Link>
        .
      </p>

      <p className="mt-8 border-t border-zinc-100 pt-6 text-center text-sm text-zinc-600 dark:border-zinc-900 dark:text-zinc-400">
        Already selling on Duka?{" "}
        <Link href="/auth/login" className="font-semibold text-zinc-900 underline-offset-4 hover:underline dark:text-white">
          Log in
        </Link>
      </p>
    </AuthShell>
  );
}
