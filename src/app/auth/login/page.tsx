"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import toast from "react-hot-toast";
import { ArrowRight, Eye, EyeOff, Loader2 } from "lucide-react";
import { signInWithEmailAndPassword, signInWithPopup, GoogleAuthProvider, getIdToken } from "firebase/auth";
import { auth } from "@/lib/firebase-client";
import AuthShell, { GoogleIcon } from "../AuthShell";

const schema = z.object({
  email: z.string().trim().email("Enter a valid email"),
  password: z.string().min(1, "Enter your password"),
});
type FormData = z.infer<typeof schema>;

const input =
  "w-full rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-[15px] text-zinc-900 placeholder-zinc-400 transition focus:border-transparent focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-400 dark:border-zinc-800 dark:bg-zinc-900 dark:text-white dark:focus:bg-zinc-900";

export default function LoginPage() {
  const router = useRouter();
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormData>({ resolver: zodResolver(schema) });

  async function finish(idToken: string) {
    const res = await fetch("/api/auth/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error ?? "Sign in failed");
    }
    const { url } = await (await fetch("/api/auth/redirect")).json();
    router.push(url);
  }

  async function handleGoogle() {
    setGoogleLoading(true);
    try {
      const cred = await signInWithPopup(auth, new GoogleAuthProvider());
      await finish(await getIdToken(cred.user));
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "";
      if (msg.includes("popup-closed-by-user") || msg.includes("cancelled-popup-request")) return;
      toast.error(msg || "Google sign in failed. Please try again.");
    } finally {
      setGoogleLoading(false);
    }
  }

  async function onSubmit(data: FormData) {
    setLoading(true);
    try {
      const cred = await signInWithEmailAndPassword(auth, data.email, data.password);
      await finish(await getIdToken(cred.user));
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "";
      if (msg.includes("invalid-credential") || msg.includes("wrong-password")) toast.error("That email and password don't match.");
      else if (msg.includes("user-not-found")) toast.error("No account with this email yet. Start your store instead.");
      else if (msg.includes("too-many-requests")) toast.error("Too many tries. Wait a minute, or reset your password.");
      else if (msg.includes("network-request-failed")) toast.error("No connection. Check your internet and try again.");
      else toast.error(msg || "Sign in failed. Please try again.");
      setLoading(false);
    }
  }

  const busy = loading || googleLoading;

  return (
    <AuthShell
      photo="/enterprenuer.jpg"
      photoAlt="A business owner managing his online store on a laptop"
      eyebrow="Welcome back"
      headline={
        <>
          Empires are built <span className="text-amber-400">one day at a time.</span>
        </>
      }
      body="Your store is open around the clock. Log in to see today's orders, add new stock and keep growing."
    >
      <h1 className="text-[1.75rem] font-extrabold leading-tight tracking-tight text-zinc-900 dark:text-white">Log in to your store</h1>
      <p className="mt-1.5 text-[15px] text-zinc-500 dark:text-zinc-400">Pick up right where you left off.</p>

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
          <label htmlFor="email" className="mb-1.5 block text-sm font-semibold text-zinc-800 dark:text-zinc-200">
            Email
          </label>
          <input id="email" {...register("email")} type="email" inputMode="email" placeholder="you@example.com" autoComplete="email" autoFocus className={input} />
          {errors.email && <p className="mt-1.5 text-xs text-red-500">{errors.email.message}</p>}
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label htmlFor="password" className="text-sm font-semibold text-zinc-800 dark:text-zinc-200">
              Password
            </label>
            <Link href="/auth/forgot-password" className="text-xs font-medium text-zinc-500 underline-offset-4 hover:text-zinc-900 hover:underline dark:text-zinc-400 dark:hover:text-white">
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <input id="password" {...register("password")} type={showPw ? "text" : "password"} placeholder="Your password" autoComplete="current-password" className={`${input} pr-11`} />
            <button
              type="button"
              onClick={() => setShowPw((v) => !v)}
              aria-label={showPw ? "Hide password" : "Show password"}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-zinc-400 transition hover:text-zinc-700 dark:hover:text-zinc-200"
            >
              {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {errors.password && <p className="mt-1.5 text-xs text-red-500">{errors.password.message}</p>}
        </div>

        <button
          type="submit"
          disabled={busy}
          className="group !mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-zinc-950 py-3.5 text-[15px] font-bold text-white shadow-sm transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-amber-400 dark:text-black dark:hover:bg-amber-300"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" /> Logging in…
            </>
          ) : (
            <>
              Log in <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </>
          )}
        </button>
      </form>

      <div className="mt-8 rounded-2xl border border-amber-200/70 bg-amber-50/70 p-4 dark:border-amber-400/20 dark:bg-amber-400/5">
        <p className="text-sm font-semibold text-zinc-900 dark:text-white">New to Duka?</p>
        <p className="mt-0.5 text-sm text-zinc-600 dark:text-zinc-400">Your own store link, payments and orders in one place. Free to start.</p>
        <Link href="/auth/signup" className="group mt-3 inline-flex items-center gap-1.5 text-sm font-bold text-amber-700 dark:text-amber-400">
          Start your store <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
        </Link>
      </div>
    </AuthShell>
  );
}
