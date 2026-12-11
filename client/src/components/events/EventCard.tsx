import {
  CalendarDays,
  Clock3,
  MapPin,
  Pencil,
  Ticket,
  Trash2,
} from "lucide-react";
import type { EventRecord } from "../../features/events/event.types";
import {
  getEventLifecycleStatus,
  type EventLifecycleStatus,
} from "../../features/events/event-lifecycle";

interface EventCardProps {
  event: EventRecord;
  now: number;
  onEdit: (event: EventRecord) => void;
  onDelete: (event: EventRecord) => void;
}

const dateFormatter = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
});

const timeFormatter = new Intl.DateTimeFormat(undefined, {
  hour: "numeric",
  minute: "2-digit",
});

const priceFormatter = new Intl.NumberFormat(undefined, {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const lifecycleStatusStyles: Record<EventLifecycleStatus, string> = {
  UPCOMING: "bg-sky-50 text-sky-700",
  ONGOING: "bg-emerald-50 text-emerald-700",
  PAST: "bg-slate-100 text-slate-700",
};

export function EventCard({ event, now, onEdit, onDelete }: EventCardProps) {
  const startsAt = new Date(event.startsAt);
  const endsAt = new Date(event.endsAt);
  const lifecycleStatus = getEventLifecycleStatus(event, now);
  const isPast = lifecycleStatus === "PAST";

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:border-violet-200 hover:shadow-lg hover:shadow-slate-900/5">
      <div className="flex items-start justify-between gap-3 border-b border-slate-100 bg-slate-50/70 px-5 py-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex rounded-full border border-violet-100 bg-white px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-violet-700">
              {event.category}
            </span>
            <span
              className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em] ${lifecycleStatusStyles[lifecycleStatus]}`}
            >
              {lifecycleStatus}
            </span>
          </div>
          <p className="mt-3 truncate text-xs font-semibold tracking-wide text-slate-400">
            {event.eventCode}
          </p>
          <h2 className="mt-1 line-clamp-2 font-display text-lg font-bold leading-snug text-slate-950">
            {event.name}
          </h2>
        </div>
        <span className="mt-1 flex size-10 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-violet-700">
          <Ticket className="size-5" />
        </span>
      </div>

      <div className="flex flex-1 flex-col px-5 py-4">
        <div className="space-y-3 text-sm text-slate-600">
          <p className="flex items-start gap-2.5">
            <MapPin className="mt-0.5 size-4 shrink-0 text-violet-600" />
            <span className="line-clamp-2">{event.venue}</span>
          </p>
          <p className="flex items-start gap-2.5">
            <CalendarDays className="mt-0.5 size-4 shrink-0 text-violet-600" />
            <span>{dateFormatter.format(startsAt)}</span>
          </p>
          <p className="flex items-start gap-2.5">
            <Clock3 className="mt-0.5 size-4 shrink-0 text-violet-600" />
            <span>
              {timeFormatter.format(startsAt)} – {timeFormatter.format(endsAt)}
            </span>
          </p>
        </div>

        <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
              Ticket price
            </p>
            <p className="mt-0.5 text-base font-bold text-slate-900">
              {priceFormatter.format(Number(event.ticketPrice))}
            </p>
          </div>
          <div className="text-right">
            <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
              {event.availableSeats === 0 ? "Ticket status" : "Seats available"}
            </p>
            <p className="mt-0.5 text-base font-bold text-slate-900">
              {event.availableSeats === 0
                ? "Sold out"
                : event.availableSeats.toLocaleString()}
            </p>
          </div>
        </div>

        <div className="mt-5 flex gap-2">
          <button
            type="button"
            onClick={() => onEdit(event)}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700"
          >
            <Pencil className="size-4" />
            Edit
          </button>
          <button
            type="button"
            onClick={() => onDelete(event)}
            aria-label={`Delete ${event.name}`}
            disabled={isPast}
            title={isPast ? "Past events are retained for history" : undefined}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-rose-100 px-3 py-2.5 text-sm font-semibold text-rose-600 transition hover:border-rose-200 hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Trash2 className="size-4" />
            <span className="hidden sm:inline">Delete</span>
          </button>
        </div>
      </div>
    </article>
  );
}
