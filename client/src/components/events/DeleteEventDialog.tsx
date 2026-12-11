import { AlertTriangle, LoaderCircle, Trash2 } from "lucide-react";
import { EventModal } from "./EventModal";
import type { EventRecord } from "../../features/events/event.types";

interface DeleteEventDialogProps {
  event: EventRecord;
  isDeleting: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export function DeleteEventDialog({
  event,
  isDeleting,
  onClose,
  onConfirm,
}: DeleteEventDialogProps) {
  return (
    <EventModal
      title="Delete this event?"
      description="This action cannot be undone."
      onClose={isDeleting ? () => undefined : onClose}
    >
      <div className="flex items-start gap-4 rounded-2xl border border-rose-100 bg-rose-50/70 p-4">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white text-rose-600 shadow-sm">
          <AlertTriangle className="size-5" />
        </span>
        <div>
          <p className="font-semibold text-slate-900">{event.name}</p>
          <p className="mt-1 text-sm leading-5 text-slate-600">
            The event will be permanently removed. Events with existing
            bookings cannot be deleted.
          </p>
        </div>
      </div>
      <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <button
          type="button"
          onClick={onClose}
          disabled={isDeleting}
          className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
        >
          Keep event
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={isDeleting}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-rose-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isDeleting ? (
            <LoaderCircle className="size-4 animate-spin" />
          ) : (
            <Trash2 className="size-4" />
          )}
          {isDeleting ? "Deleting…" : "Delete event"}
        </button>
      </div>
    </EventModal>
  );
}
