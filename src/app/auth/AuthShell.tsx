import Image from "next/image";
import type { ReactNode } from "react";
import DukaLogo from "@/components/DukaLogo";

// The frame shared by log in and sign up: a photo panel that tells the story
// (a shop becoming something bigger) and the form beside it. On phones the
// story shrinks to a short banner so the form is on screen straight away.
//
// Everything said here is true of the product today: no customer counts or
// testimonials we can't show.

// Sign up keeps the business name here; onboarding fills it in from it
export const STORE_NAME_KEY = "duka-store-name-pick";

export const AUTH_FACTS = ["Free to start", "No card needed", "Live in minutes", "1% + Paystack's fee"];

const CHAPTERS = ["Your account", "Your store", "Your first sale"];

export function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
    </svg>
  );
}

export default function AuthShell({
  photo,
  photoAlt,
  eyebrow,
  headline,
  body,
  chapter,
  children,
}: {
  photo: string;
  photoAlt: string;
  eyebrow: string;
  headline: ReactNode;
  body: string;
  /** Highlight where the visitor is in the journey (0-2); omit on log in */
  chapter?: number;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-[100dvh] flex-col bg-white lg:flex-row dark:bg-zinc-950">
      {/* ── Story panel ── */}
      <aside className="relative isolate overflow-hidden bg-zinc-950 lg:sticky lg:top-0 lg:h-[100dvh] lg:w-[52%]">
        <Image src={photo} alt={photoAlt} fill priority sizes="(min-width: 1024px) 52vw, 100vw" className="-z-20 object-cover object-center opacity-60 lg:opacity-75" />
        <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-t from-zinc-950 via-zinc-950/70 to-zinc-950/30" />
        <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-r from-zinc-950/60 to-transparent" />

        <div className="flex h-full flex-col px-5 pb-6 pt-5 sm:px-8 lg:px-12 lg:pb-12 lg:pt-10">
          <DukaLogo size={30} light />

          <div className="mt-6 lg:mt-auto">
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-amber-400">{eyebrow}</p>
            <h2 className="mt-3 max-w-xl text-[1.7rem] font-extrabold tracking-tight text-white sm:text-4xl lg:text-[3.4rem]" style={{ lineHeight: 1.1 }}>{headline}</h2>
            <p className="mt-4 hidden max-w-md text-base leading-relaxed text-zinc-300 sm:block lg:text-lg">{body}</p>

            {chapter !== undefined && (
              <ol className="mt-6 grid max-w-lg grid-cols-3 gap-2 lg:mt-10">
                {CHAPTERS.map((c, i) => (
                  <li key={c}>
                    <div className={`h-1 rounded-full ${i <= chapter ? "bg-amber-400" : "bg-white/20"}`} />
                    <p className={`mt-2 text-[11px] font-semibold sm:text-xs ${i === chapter ? "text-white" : "text-zinc-400"}`}>
                      <span className="tabular-nums text-zinc-500">0{i + 1}</span> {c}
                    </p>
                  </li>
                ))}
              </ol>
            )}

            <ul className="mt-8 hidden flex-wrap gap-x-5 gap-y-2 border-t border-white/10 pt-5 lg:flex">
              {AUTH_FACTS.map((f) => (
                <li key={f} className="flex items-center gap-2 text-sm text-zinc-300">
                  <span aria-hidden className="h-1 w-1 rounded-full bg-amber-400" />
                  {f}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </aside>

      {/* ── Form ── */}
      <main className="flex flex-1 items-start justify-center px-5 py-8 sm:px-8 lg:items-center lg:py-12">
        <div className="w-full max-w-[26rem]">{children}</div>
      </main>
    </div>
  );
}
