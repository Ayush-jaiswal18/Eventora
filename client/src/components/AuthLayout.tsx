import type { ReactNode } from "react";
import { ArrowUpRight, Sparkles } from "lucide-react";

interface AuthLayoutProps {
  eyebrow: string;
  title: string;
  description: string;
  children: ReactNode;
  footer: ReactNode;
}

export function AuthLayout({
  eyebrow,
  title,
  description,
  children,
  footer,
}: AuthLayoutProps) {
  return (
    <main className="mx-auto w-full max-w-6xl px-4 pb-8 pt-5 sm:px-6 lg:px-8 lg:pb-12">
      <div className="grid overflow-hidden rounded-3xl bg-white shadow-xl shadow-slate-900/5 ring-1 ring-slate-200/80 lg:min-h-[640px] lg:grid-cols-[1fr_0.95fr]">
        <section
          className="relative flex min-h-60 flex-col justify-between overflow-hidden bg-slate-950 p-6 text-white sm:min-h-72 sm:p-9 lg:min-h-[640px] lg:p-12"
        >
          <div
            className="absolute left-0 top-0 h-1 w-24 bg-violet-400"
            aria-hidden
          />
          <div className="relative z-10 hidden max-w-md lg:block">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-semibold tracking-wide text-white/90">
              <Sparkles className="size-3.5 text-amber-300" />
              MAKE ROOM FOR THE UNEXPECTED
            </span>
          </div>
          <div className="relative z-10 max-w-xl">
            <p className="mb-3 text-xs font-bold uppercase tracking-[0.22em] text-violet-200 lg:mb-5">
              Find your next favorite moment
            </p>
            <h2 className="max-w-lg font-display text-3xl font-semibold leading-tight tracking-tight sm:text-4xl lg:text-5xl">
              The best nights become the stories you keep.
            </h2>
            <p className="mt-4 hidden max-w-md text-sm leading-6 text-white/75 sm:block lg:mt-5 lg:text-base">
              Discover live music, local culture, and experiences worth
              stepping out for.
            </p>
            <div className="mt-6 hidden items-center gap-2 text-sm font-medium text-white/90 sm:flex">
              Explore something new
              <ArrowUpRight className="size-4" />
            </div>
          </div>
        </section>

        <section className="flex items-center justify-center px-5 py-9 sm:px-10 sm:py-12 lg:px-14">
          <div className="w-full max-w-md">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-violet-700">
              {eyebrow}
            </p>
            <h1 className="mt-3 font-display text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl">
              {title}
            </h1>
            <p className="mt-3 text-sm leading-6 text-slate-500 sm:text-base">
              {description}
            </p>
            <div className="mt-8">{children}</div>
            <div className="mt-7 border-t border-slate-100 pt-6">{footer}</div>
          </div>
        </section>
      </div>
      <p className="mt-6 text-center text-xs text-slate-400">
        Your account details are protected and never displayed publicly.
      </p>
    </main>
  );
}
