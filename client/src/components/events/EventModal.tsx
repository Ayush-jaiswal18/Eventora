import { X } from "lucide-react";
import type { MouseEvent, ReactNode } from "react";
import { useEffect } from "react";

interface EventModalProps {
  title: string;
  description: string;
  onClose: () => void;
  children: ReactNode;
}

export function EventModal({
  title,
  description,
  onClose,
  children,
}: EventModalProps) {
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  function handleBackdropClick(event: MouseEvent<HTMLDivElement>) {
    if (event.target === event.currentTarget) {
      onClose();
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/45 p-3 backdrop-blur-sm sm:p-6"
      onMouseDown={handleBackdropClick}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="event-modal-title"
        aria-describedby="event-modal-description"
        className="my-auto w-full max-w-2xl overflow-hidden rounded-3xl bg-white shadow-2xl shadow-slate-950/20"
      >
        <div className="flex items-start justify-between gap-5 border-b border-slate-100 px-5 py-5 sm:px-7">
          <div>
            <h2
              id="event-modal-title"
              className="font-display text-xl font-bold tracking-tight text-slate-950 sm:text-2xl"
            >
              {title}
            </h2>
            <p
              id="event-modal-description"
              className="mt-1.5 text-sm leading-5 text-slate-500"
            >
              {description}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="flex size-9 shrink-0 items-center justify-center rounded-full text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="size-5" />
          </button>
        </div>
        <div className="max-h-[calc(100vh-11rem)] overflow-y-auto px-5 py-5 sm:px-7 sm:py-6">
          {children}
        </div>
      </section>
    </div>
  );
}
