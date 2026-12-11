import { LoaderCircle } from "lucide-react";
import type { ReactNode } from "react";

interface AuthSubmitButtonProps {
  isSubmitting: boolean;
  children: ReactNode;
}

export function AuthSubmitButton({
  isSubmitting,
  children,
}: AuthSubmitButtonProps) {
  return (
    <button
      type="submit"
      disabled={isSubmitting}
      className="mt-2 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-violet-700 px-5 py-3 text-sm font-bold text-white shadow-sm shadow-violet-900/10 transition-colors hover:bg-violet-800 disabled:cursor-not-allowed disabled:opacity-60"
    >
      {isSubmitting && <LoaderCircle className="size-4 animate-spin" />}
      {isSubmitting ? "Please wait…" : children}
    </button>
  );
}
