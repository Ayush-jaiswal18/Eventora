import axios from "axios";
import {
  ArrowLeft,
  CalendarDays,
  Clock3,
  MapPin,
  Minus,
  Plus,
  Ticket,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { toast } from "sonner";
import { getApiErrorMessage } from "../api/getApiErrorMessage";
import { eventService } from "../features/events/event.service";
import type { EventRecord } from "../features/events/event.types";
import { bookingService } from "../features/bookings/booking.service";
import type { BookingRecord } from "../features/bookings/booking.types";
import { getTicketSalesStatus } from "../features/events/sales-status";
import { useSalesClock } from "../features/events/useSalesClock";
import { getEventLifecycleStatus } from "../features/events/event-lifecycle";

const dateFormatter = new Intl.DateTimeFormat(undefined, {
  dateStyle: "full",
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
  dateStyle: "full",
  timeStyle: "short",
});

export function EventDetailsPage() {
  const salesNow = useSalesClock();
  const { eventId } = useParams<{ eventId: string }>();
  const [eventState, setEventState] = useState<{
    requestKey: string;
    event?: EventRecord;
    error?: string;
  } | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [booking, setBooking] = useState<BookingRecord | null>(null);
  const [isBooking, setIsBooking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [availabilityError, setAvailabilityError] = useState<string | null>(
    null,
  );
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    if (!eventId) {
      return;
    }

    const controller = new AbortController();
    const requestKey = `${eventId}:${refreshKey}`;

    void eventService
      .getById(eventId, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) {
          setEventState({ requestKey, event: result });
          setQuantity((current) =>
            Math.min(Math.max(current, 1), result.availableSeats || 1),
          );
        }
      })
      .catch((requestError: unknown) => {
        if (!controller.signal.aborted) {
          setEventState({
            requestKey,
            error: getApiErrorMessage(requestError),
          });
        }
      });

    return () => controller.abort();
  }, [eventId, refreshKey]);

  const requestKey = `${eventId ?? ""}:${refreshKey}`;
  const currentEventState =
    eventState?.requestKey === requestKey ? eventState : null;
  const event = currentEventState?.event ?? null;
  const eventLoadError = currentEventState?.error ?? null;
  const isLoading = Boolean(eventId) && currentEventState === null;

  async function submitBooking() {
    if (
      !event ||
      isBooking ||
      booking ||
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      quantity > event.availableSeats
    ) {
      return;
    }

    setIsBooking(true);
    setError(null);
    setAvailabilityError(null);

    try {
      const confirmedBooking = await bookingService.create(event.id, quantity);
      setBooking(confirmedBooking);
      toast.success("Your tickets are booked.");

      try {
        const updatedEvent = await eventService.getById(event.id);
        setEventState({ requestKey, event: updatedEvent });
      } catch (requestError: unknown) {
        setAvailabilityError(
          `Your booking is confirmed, but seat availability could not be refreshed. ${getApiErrorMessage(requestError)}`,
        );
      }
    } catch (requestError: unknown) {
      const message = getApiErrorMessage(requestError);
      setError(message);
      toast.error(message);
      if (
        axios.isAxiosError(requestError) &&
        requestError.response?.status === 409
      ) {
        try {
          const updatedEvent = await eventService.getById(event.id);
          setEventState({ requestKey, event: updatedEvent });
        } catch (refreshError: unknown) {
          setAvailabilityError(
            `Availability could not be refreshed. ${getApiErrorMessage(refreshError)}`,
          );
        }
      }
    } finally {
      setIsBooking(false);
    }
  }

  const totalPrice =
    event === null ? 0 : Number(event.ticketPrice) * quantity;

  if (isLoading) {
    return (
      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
        <div
          className="h-72 animate-pulse rounded-3xl bg-slate-200"
          aria-label="Loading event details"
          role="status"
        />
      </main>
    );
  }

  if ((eventLoadError || !eventId) && !event) {
    return (
      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
        <Link
          to="/events"
          className="inline-flex items-center gap-2 text-sm font-semibold text-violet-700 hover:text-violet-900"
        >
          <ArrowLeft className="size-4" />
          Back to events
        </Link>
        <div className="mt-6 rounded-2xl border border-rose-200 bg-rose-50 p-5 text-rose-800" role="alert">
          <h1 className="font-semibold">Event details could not be loaded</h1>
          <p className="mt-1 text-sm">
            {eventLoadError ?? "This event could not be found."}
          </p>
          <button
            type="button"
            onClick={() => setRefreshKey((current) => current + 1)}
            className="mt-4 rounded-lg bg-white px-4 py-2 text-sm font-semibold text-rose-700 ring-1 ring-rose-200"
          >
            Try again
          </button>
        </div>
      </main>
    );
  }

  if (!event) {
    return null;
  }

  const startsAt = new Date(event.startsAt);
  const endsAt = new Date(event.endsAt);
  const salesStatus = getTicketSalesStatus(event, salesNow);
  const lifecycleStatus = getEventLifecycleStatus(event, salesNow);
  const canBook =
    lifecycleStatus === "UPCOMING" &&
    salesStatus === "OPEN" &&
    event.availableSeats > 0 &&
    !booking;

  return (
    <main className="mx-auto max-w-6xl px-4 pb-14 pt-8 sm:px-6 sm:pt-12 lg:px-8">
      <Link
        to="/events"
        className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 transition hover:text-violet-700"
      >
        <ArrowLeft className="size-4" />
        Back to events
      </Link>

      <div className="mt-5 grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <section className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-sm">
          <div className="border-b border-slate-200 bg-slate-50 px-6 py-8 sm:px-10 sm:py-10">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex rounded-full border border-violet-100 bg-white px-3 py-1 text-xs font-bold uppercase tracking-[0.14em] text-violet-700">
                {event.category}
                </span>
                <span
                  className={`inline-flex rounded-full px-3 py-1 text-xs font-bold uppercase tracking-[0.14em] ${
                    lifecycleStatus === "UPCOMING"
                      ? "bg-sky-50 text-sky-700"
                      : lifecycleStatus === "ONGOING"
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-slate-200 text-slate-700"
                  }`}
                >
                  {lifecycleStatus}
                </span>
              </div>
              <p className="mt-4 text-sm font-semibold tracking-wide text-slate-500">
                {event.eventCode}
              </p>
              <h1 className="mt-1 max-w-3xl font-display text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">
                {event.name}
              </h1>
            </div>
          </div>

          <div className="grid gap-5 p-6 sm:grid-cols-2 sm:p-8">
            <div className="flex items-start gap-3 text-slate-700">
              <MapPin className="mt-0.5 size-5 shrink-0 text-violet-700" />
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-slate-400">
                  Venue
                </p>
                <p className="mt-1 font-semibold">{event.venue}</p>
              </div>
            </div>
            <div className="flex items-start gap-3 text-slate-700">
              <CalendarDays className="mt-0.5 size-5 shrink-0 text-violet-700" />
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-slate-400">
                  Date
                </p>
                <p className="mt-1 font-semibold">{dateFormatter.format(startsAt)}</p>
              </div>
            </div>
            <div className="flex items-start gap-3 text-slate-700">
              <Clock3 className="mt-0.5 size-5 shrink-0 text-violet-700" />
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-slate-400">
                  Time
                </p>
                <p className="mt-1 font-semibold">
                  {timeFormatter.format(startsAt)} – {timeFormatter.format(endsAt)}
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3 text-slate-700">
              <Ticket className="mt-0.5 size-5 shrink-0 text-violet-700" />
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-slate-400">
                  Availability
                </p>
                <p className="mt-1 font-semibold" aria-live="polite">
                  {event.availableSeats.toLocaleString()} seats available
                </p>
              </div>
            </div>
          </div>
        </section>

        <aside className="h-fit rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-7">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-violet-700">
            Reserve your place
          </p>
          <p className="mt-2 font-display text-3xl font-bold text-slate-950">
            {priceFormatter.format(Number(event.ticketPrice))}
          </p>
          <p className="text-sm text-slate-500">per ticket</p>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-full bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-700">
              Event: {lifecycleStatus}
            </span>
            <span
              className={`inline-flex items-center rounded-full px-3 py-1.5 text-xs font-bold ${
                salesStatus === "OPEN"
                  ? "bg-emerald-50 text-emerald-700"
                  : salesStatus === "UPCOMING"
                    ? "bg-sky-50 text-sky-700"
                    : salesStatus === "SOLD OUT"
                      ? "bg-rose-50 text-rose-700"
                      : "bg-slate-100 text-slate-600"
              }`}
            >
              {salesStatus}
            </span>
            {salesStatus === "UPCOMING" && (
              <p className="mt-2 text-sm text-slate-600">
                Ticket sales open{" "}
                <time dateTime={event.salesStartsAt}>
                  {salesDateFormatter.format(new Date(event.salesStartsAt))}
                </time>
              </p>
            )}
            {salesStatus === "CLOSED" && (
              <p className="mt-2 text-sm text-slate-600">
                Ticket sales have closed.
              </p>
            )}
            {lifecycleStatus === "ONGOING" && (
              <p className="mt-2 text-sm text-slate-600">
                This event is underway; tickets can no longer be booked.
              </p>
            )}
            {lifecycleStatus === "PAST" && (
              <p className="mt-2 text-sm font-medium text-slate-600">
                This event has ended. It is shown for event history.
              </p>
            )}
            {salesStatus === "SOLD OUT" && (
              <p className="mt-2 text-sm text-rose-700">
                No tickets are currently available.
              </p>
            )}
          </div>

          {booking ? (
            <div className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-4" role="status">
              <p className="font-semibold text-emerald-900">Booking confirmed</p>
              <p className="mt-1 text-sm text-emerald-800">
                Booking ID: <span className="break-all">{booking.id}</span>
              </p>
              <p className="mt-1 text-sm text-emerald-800">
                {booking.quantity} ticket{booking.quantity === 1 ? "" : "s"} ·{" "}
                {priceFormatter.format(Number(booking.totalPrice))}
              </p>
              <Link
                to="/bookings"
                className="mt-3 inline-flex text-sm font-bold text-emerald-900 underline underline-offset-2"
              >
                View my bookings
              </Link>
            </div>
          ) : (
            <>
              <label
                htmlFor="ticket-quantity"
                className="mt-6 block text-sm font-semibold text-slate-800"
              >
                Number of tickets
              </label>
              <div className="mt-2 flex items-center gap-2">
                <button
                  type="button"
                  aria-label="Decrease ticket quantity"
                  onClick={() => setQuantity((current) => Math.max(1, current - 1))}
                  disabled={!canBook || quantity <= 1}
                  className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-700 transition hover:border-violet-300 hover:text-violet-700 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Minus className="size-4" />
                </button>
                <input
                  id="ticket-quantity"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={event.availableSeats}
                  step={1}
                  value={quantity}
                  disabled={!canBook}
                  onChange={(change) => {
                    const value = change.currentTarget.value;
                    if (!/^\d+$/.test(value)) {
                      return;
                    }
                    const parsed = Number(value);
                    if (parsed >= 1 && parsed <= event.availableSeats) {
                      setQuantity(parsed);
                    }
                  }}
                  className="h-11 min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 text-center font-semibold text-slate-900 outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-100 disabled:bg-slate-50"
                />
                <button
                  type="button"
                  aria-label="Increase ticket quantity"
                  onClick={() =>
                    setQuantity((current) =>
                      Math.min(event.availableSeats, current + 1),
                    )
                  }
                  disabled={!canBook || quantity >= event.availableSeats}
                  className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-700 transition hover:border-violet-300 hover:text-violet-700 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Plus className="size-4" />
                </button>
              </div>

              <div className="mt-5 flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3.5">
                <span className="text-sm font-medium text-slate-500">
                  Total price
                </span>
                <span className="font-display text-xl font-bold text-slate-950" aria-live="polite">
                  {priceFormatter.format(totalPrice)}
                </span>
              </div>

              {event.availableSeats === 0 && (
                <p className="mt-4 rounded-xl bg-rose-50 p-3 text-sm font-semibold text-rose-700">
                  This event is sold out.
                </p>
              )}
              {error && (
                <p className="mt-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-800" role="alert">
                  {error}
                </p>
              )}
              {availabilityError && (
                <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-800" role="alert">
                  {availabilityError}
                </p>
              )}
              <button
                type="button"
                onClick={() => void submitBooking()}
                disabled={!canBook || isBooking}
                className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-violet-700 px-5 py-3.5 text-sm font-bold text-white shadow-sm shadow-violet-900/10 transition-colors hover:bg-violet-800 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:shadow-none"
              >
                {isBooking ? (
                  <>
                    <span className="size-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                    Booking…
                  </>
                ) : (
                  "Book tickets"
                )}
              </button>
              {availabilityError && (
                <button
                  type="button"
                  onClick={() => setRefreshKey((current) => current + 1)}
                  className="mt-3 w-full rounded-xl px-4 py-2 text-sm font-semibold text-violet-700 hover:bg-violet-50"
                >
                  Refresh availability
                </button>
              )}
            </>
          )}
        </aside>
      </div>
    </main>
  );
}
