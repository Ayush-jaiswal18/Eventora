import { CalendarDays, Clock3, MapPin, Ticket } from "lucide-react";
import { Link } from "react-router-dom";
import type { EventRecord } from "../../features/events/event.types";
import {
  getTicketSalesStatus,
  type TicketSalesStatus,
} from "../../features/events/sales-status";
import {
  getEventLifecycleStatus,
  type EventLifecycleStatus,
} from "../../features/events/event-lifecycle";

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

const salesDateFormatter = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
});

const salesStatusStyles: Record<TicketSalesStatus, string> = {
  UPCOMING: "bg-sky-50 text-sky-700",
  OPEN: "bg-emerald-50 text-emerald-700",
  CLOSED: "bg-slate-100 text-slate-600",
  "SOLD OUT": "bg-rose-50 text-rose-700",
};

const lifecycleStatusStyles: Record<EventLifecycleStatus, string> = {
  UPCOMING: "border-sky-100 bg-sky-50 text-sky-700",
  ONGOING: "border-emerald-100 bg-emerald-50 text-emerald-700",
  PAST: "border-slate-200 bg-slate-100 text-slate-600",
};

interface PublicEventCardProps {
  event: EventRecord;
  now: number;
}

export function PublicEventCard({ event, now }: PublicEventCardProps) {
  const startsAt = new Date(event.startsAt);
  const endsAt = new Date(event.endsAt);
  const salesStatus = getTicketSalesStatus(event, now);
  const lifecycleStatus = getEventLifecycleStatus(event, now);

  return (
    <Link
      to={`/events/${event.id}`}
      aria-label={`View details for ${event.name}`}
      className="block h-full rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-violet-600 focus-visible:ring-offset-2"
    >
      <article className="flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:border-violet-200 hover:shadow-lg hover:shadow-slate-900/5">
        <div className="border-b border-slate-100 bg-slate-50/70 px-5 py-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex max-w-full truncate rounded-full border border-violet-100 bg-white px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-violet-700">
              {event.category}
            </span>
            <span
              className={`inline-flex rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em] ${lifecycleStatusStyles[lifecycleStatus]}`}
            >
              {lifecycleStatus}
            </span>
          </div>
          <div className="mt-4 flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold tracking-wide text-slate-400">
                {event.eventCode}
              </p>
              <h3 className="mt-1 line-clamp-2 font-display text-xl font-bold leading-snug text-slate-950">
                {event.name}
              </h3>
            </div>
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-violet-700">
              <Ticket className="size-5" />
            </span>
          </div>
        </div>

        <div className="flex flex-1 flex-col px-5 py-5">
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

          <div className="mt-5 flex items-center justify-between gap-3 border-t border-slate-100 pt-4">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
                Ticket price
              </p>
              <p className="mt-0.5 text-lg font-bold text-slate-950">
                {priceFormatter.format(Number(event.ticketPrice))}
              </p>
            </div>
            <div className="flex flex-col items-end gap-1.5">
              <p
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold ${salesStatusStyles[salesStatus]}`}
              >
                <span className="size-1.5 rounded-full bg-current" />
                {salesStatus}
              </p>
              {salesStatus === "UPCOMING" ? (
                <p className="text-right text-[11px] font-medium text-slate-500">
                  Opens {salesDateFormatter.format(new Date(event.salesStartsAt))}
                </p>
              ) : salesStatus !== "SOLD OUT" ? (
                <p className="text-right text-[11px] font-medium text-slate-500">
                  {event.availableSeats.toLocaleString()} seats available
                </p>
              ) : null}
            </div>
          </div>
        </div>
      </article>
    </Link>
  );
}
