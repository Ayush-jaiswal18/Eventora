import { LoaderCircle } from "lucide-react";

export function PageLoadingState() {
  return (
    <main
      className="flex min-h-[60vh] items-center justify-center"
      role="status"
      aria-live="polite"
    >
      <div className="flex items-center gap-3 text-sm font-medium text-slate-600">
        <LoaderCircle className="size-5 animate-spin text-violet-600" />
        Restoring your session…
      </div>
    </main>
  );
}
