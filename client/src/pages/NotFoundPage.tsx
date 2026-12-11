import { Link } from "react-router-dom";

export function NotFoundPage() {
  return (
    <main className="mx-auto flex min-h-[60vh] max-w-7xl flex-col items-center justify-center px-4 text-center">
      <p className="text-sm font-bold uppercase tracking-[0.2em] text-violet-700">
        404 · Page not found
      </p>
      <h1 className="mt-4 font-display text-4xl font-semibold text-slate-950">
        This page isn’t on the guest list.
      </h1>
      <Link
        to="/"
        className="mt-7 rounded-full bg-violet-700 px-5 py-3 text-sm font-semibold text-white transition hover:bg-violet-800"
      >
        Go to your account
      </Link>
    </main>
  );
}
