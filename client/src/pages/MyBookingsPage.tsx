import {
  CalendarDays,
  Clock3,
  MapPin,
  Ticket,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { getApiErrorMessage } from "../api/getApiErrorMessage";
import { EventModal } from "../components/events/EventModal";
import { bookingService } from "../features/bookings/booking.service";
import type { BookingRecord } from "../features/bookings/booking.types";
import { eventService } from "../features/events/event.service";

const dateFormatter = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
});

const dateTimeFormatter = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
});

const timeFormatter = new Intl.DateTimeFormat(undefined, {
  hour: "numeric",
  minute: "2-digit",
});

const priceFormatter = new Intl.NumberFormat(undefined, {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

function BookingCardSkeleton() {
  return (
    <div className="animate-pulse rounded-2xl border border-slate-200 bg-white p-5">
      <div className="h-5 w-2/3 rounded bg-slate-100" />
      <div className="mt-5 h-4 w-1/2 rounded bg-slate-100" />
      <div className="mt-3 h-4 w-3/4 rounded bg-slate-100" />
      <div className="mt-6 h-10 rounded-xl bg-slate-100" />
    </div>
  );
}

export function MyBookingsPage() {
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [bookingsFetchedAt, setBookingsFetchedAt] = useState(0);
  const [isCancelling, setIsCancelling] = useState<string | null>(null);
  const [cancelQuantities, setCancelQuantities] = useState<
    Record<string, number>
  >({});
  const [error, setError] = useState<string | null>(null);
  const [refreshMessage, setRefreshMessage] = useState<string | null>(null);
  const [availability, setAvailability] = useState<{
    eventId: string;
    eventName: string;
    seats: number;
  } | null>(null);
  const [pendingCancellation, setPendingCancellation] = useState<{
    booking: BookingRecord;
    quantity: number;
  } | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const cancellingIdRef = useRef<string | null>(null);

  useEffect(() => {
    let active = true;

    void bookingService
      .listMine()
      .then((result) => {
        if (active) {
          setBookings(result);
          setBookingsFetchedAt(Date.now());
        }
      })
      .catch((requestError: unknown) => {
        if (active) {
          setError(getApiErrorMessage(requestError));
        }
      })
      .finally(() => {
        if (active) {
          setIsLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [refreshKey]);

  async function cancelBooking(booking: BookingRecord, quantity: number) {
    if (
      booking.status !== "CONFIRMED" ||
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      quantity > booking.quantity ||
      isCancelling ||
      cancellingIdRef.current
    ) {
      return;
    }

    if (new Date(booking.event.startsAt).getTime() <= Date.now()) {
      toast.error("Bookings can only be cancelled before the event starts.");
      return;
    }

    cancellingIdRef.current = booking.id;
    setIsCancelling(booking.id);
    setRefreshMessage(null);
    setAvailability(null);

    try {
      const cancelledBooking = await bookingService.cancel(
        booking.id,
        quantity,
      );
      setBookings((current) =>
        current.map((item) =>
          item.id === cancelledBooking.id ? cancelledBooking : item,
        ),
      );
      setCancelQuantities((current) => ({
        ...current,
        [cancelledBooking.id]: Math.min(
          current[cancelledBooking.id] ?? 1,
          cancelledBooking.quantity || 1,
        ),
      }));
      toast.success("Booking cancelled. Your seats have been released.");

      try {
        const [updatedBookings, updatedEvent] = await Promise.all([
          bookingService.listMine(),
          eventService.getById(booking.eventId),
        ]);
        setBookings(updatedBookings);
        setBookingsFetchedAt(Date.now());
        setAvailability({
          eventId: updatedEvent.id,
          eventName: updatedEvent.name,
          seats: updatedEvent.availableSeats,
        });
      } catch (refreshError: unknown) {
        const message = getApiErrorMessage(refreshError);
        setRefreshMessage(
          `Your booking was cancelled, but refreshed booking and seat information could not be loaded: ${message}`,
        );
        toast.error("Cancellation succeeded, but refreshed information could not be loaded.");
      }
    } catch (requestError: unknown) {
      const message = getApiErrorMessage(requestError);
      setError(message);
      toast.error(message);
    } finally {
      cancellingIdRef.current = null;
      setIsCancelling(null);
    }
  }

  return (
    <main className="mx-auto max-w-6xl px-4 pb-14 pt-8 sm:px-6 sm:pt-12 lg:px-8">
      <section className="rounded-3xl border border-slate-200 bg-white px-6 py-7 shadow-sm sm:px-8 sm:py-8">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="inline-flex rounded-full border border-violet-100 bg-violet-50 px-3 py-1.5 text-xs font-bold uppercase tracking-[0.18em] text-violet-700">
              Your Eventora account
            </p>
            <h1 className="mt-4 font-display text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">
              My bookings
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-slate-600">
              Review your ticket details and manage eligible reservations.
            </p>
          </div>
          <Link
            to="/events"
            className="inline-flex w-fit items-center gap-2 rounded-xl bg-violet-700 px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-violet-800"
          >
            <Ticket className="size-4" />
            Explore events
          </Link>
        </div>
      </section>

      <section className="mt-8">
        {error && (
          <div className="mb-5 flex flex-col gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 sm:flex-row sm:items-center sm:justify-between" role="alert">
            <div>
              <p className="font-semibold text-rose-900">Bookings could not be loaded</p>
              <p className="mt-1 text-sm text-rose-800">{error}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                setIsLoading(true);
                setError(null);
                setRefreshKey((current) => current + 1);
              }}
              className="rounded-lg bg-white px-4 py-2 text-sm font-semibold text-rose-700 ring-1 ring-rose-200"
            >
              Try again
            </button>
          </div>
        )}

        {refreshMessage && (
          <div className="mb-5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900" role="alert">
            {refreshMessage}
          </div>
        )}

        {availability && (
          <div className="mb-5 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900" role="status">
            {availability.seats.toLocaleString()} seats are currently available
            for{" "}
            <Link
              to={`/events/${availability.eventId}`}
              className="font-bold underline underline-offset-2"
            >
              {availability.eventName}
            </Link>
            .
          </div>
        )}

        {isLoading ? (
          <div className="grid gap-4 md:grid-cols-2">
            {Array.from({ length: 4 }, (_, index) => (
              <BookingCardSkeleton key={index} />
            ))}
          </div>
        ) : !error && bookings.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
            <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-violet-50 text-violet-700">
              <Ticket className="size-7" />
            </span>
            <h2 className="mt-5 font-display text-xl font-bold text-slate-900">
              No bookings yet
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">
              When you reserve tickets, they will appear here.
            </p>
            <Link
              to="/events"
              className="mt-5 inline-flex rounded-xl bg-violet-700 px-5 py-3 text-sm font-bold text-white hover:bg-violet-800"
            >
              Browse events
            </Link>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {bookings.map((booking) => {
              const startsAt = new Date(booking.event.startsAt);
              const isConfirmed = booking.status === "CONFIRMED";
              const canCancel =
                isConfirmed && startsAt.getTime() > bookingsFetchedAt;

              return (
                <article
                  key={booking.id}
                  className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-bold uppercase tracking-wide text-violet-700">
                        Booking
                      </p>
                      <p className="mt-1 break-all font-mono text-xs text-slate-500">
                        {booking.id}
                      </p>
                    </div>
                    <span
                      className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-bold ${
                        isConfirmed
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      <span
                        className={`size-1.5 rounded-full ${
                          isConfirmed ? "bg-emerald-500" : "bg-slate-400"
                        }`}
                      />
                      {booking.status}
                    </span>
                  </div>

                  <h2 className="mt-4 font-display text-xl font-bold leading-snug text-slate-950">
                    {booking.event.name}
                  </h2>
                  <div className="mt-4 space-y-3 text-sm text-slate-600">
                    <p className="flex items-start gap-2.5">
                      <MapPin className="mt-0.5 size-4 shrink-0 text-violet-600" />
                      <span>{booking.event.venue}</span>
                    </p>
                    <p className="flex items-start gap-2.5">
                      <CalendarDays className="mt-0.5 size-4 shrink-0 text-violet-600" />
                      <span>{dateFormatter.format(startsAt)}</span>
                    </p>
                    <p className="flex items-start gap-2.5">
                      <Clock3 className="mt-0.5 size-4 shrink-0 text-violet-600" />
                      <span>{timeFormatter.format(startsAt)}</span>
                    </p>
                  </div>

                  <div className="mt-5 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4">
                    <div>
                      <p className="text-xs font-medium text-slate-400">
                        Tickets remaining
                      </p>
                      <p className="mt-1 font-bold text-slate-900">
                        {booking.quantity}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs font-medium text-slate-400">
                        Tickets cancelled
                      </p>
                      <p className="mt-1 font-bold text-slate-900">
                        {booking.cancelledQuantity}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs font-medium text-slate-400">
                        Ticket price
                      </p>
                      <p className="mt-1 font-bold text-slate-900">
                        {priceFormatter.format(Number(booking.ticketPrice))}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs font-medium text-slate-400">
                        Remaining total
                      </p>
                      <p className="mt-1 font-bold text-slate-900">
                        {priceFormatter.format(Number(booking.totalPrice))}
                      </p>
                    </div>
                    <div className="col-span-2">
                      <p className="text-xs font-medium text-slate-400">Booked on</p>
                      <p className="mt-1 text-sm font-semibold text-slate-700">
                        {dateTimeFormatter.format(new Date(booking.createdAt))}
                      </p>
                    </div>
                  </div>

                  <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                    <Link
                      to={`/events/${booking.eventId}`}
                      className="text-sm font-bold text-violet-700 hover:text-violet-900"
                    >
                      View event
                    </Link>
                    {canCancel && (
                      <div className="flex items-end gap-2">
                        <div>
                          <label
                            htmlFor={`cancel-quantity-${booking.id}`}
                            className="mb-1 block text-xs font-semibold text-slate-600"
                          >
                            Tickets to cancel
                          </label>
                          <input
                            id={`cancel-quantity-${booking.id}`}
                            type="number"
                            inputMode="numeric"
                            min={1}
                            max={booking.quantity}
                            step={1}
                            value={Math.min(
                              cancelQuantities[booking.id] ?? 1,
                              booking.quantity,
                            )}
                            onChange={(change) => {
                              const value = change.currentTarget.value;
                              if (!/^\d+$/.test(value)) {
                                return;
                              }
                              const quantity = Number(value);
                              if (quantity >= 1 && quantity <= booking.quantity) {
                                setCancelQuantities((current) => ({
                                  ...current,
                                  [booking.id]: quantity,
                                }));
                              }
                            }}
                            className="h-10 w-24 rounded-lg border border-slate-200 px-2 text-sm font-semibold text-slate-900 outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-100"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setPendingCancellation({
                              booking,
                              quantity: Math.min(
                                cancelQuantities[booking.id] ?? 1,
                                booking.quantity,
                              ),
                            })
                          }
                          disabled={isCancelling !== null}
                          className="rounded-xl border border-rose-200 px-4 py-2.5 text-sm font-bold text-rose-700 transition hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {isCancelling === booking.id
                            ? "Cancelling…"
                            : "Cancel tickets"}
                        </button>
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
      {pendingCancellation && (
        <EventModal
          title="Confirm ticket cancellation"
          description="Review the selected quantity before releasing these seats."
          onClose={() => {
            if (!isCancelling) {
              setPendingCancellation(null);
            }
          }}
        >
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
            <p className="font-semibold text-amber-950">
              Cancel {pendingCancellation.quantity} ticket
              {pendingCancellation.quantity === 1 ? "" : "s"} from{" "}
              {pendingCancellation.booking.event.name}?
            </p>
            <p className="mt-1 text-sm leading-6 text-amber-900">
              This action will release the selected seats and update the
              remaining booking amount.
            </p>
          </div>
          <div className="mt-6 flex flex-col-reverse justify-end gap-3 sm:flex-row">
            <button
              type="button"
              onClick={() => setPendingCancellation(null)}
              disabled={isCancelling !== null}
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Keep booking
            </button>
            <button
              type="button"
              onClick={() =>
                void cancelBooking(
                  pendingCancellation.booking,
                  pendingCancellation.quantity,
                ).then(() => setPendingCancellation(null))
              }
              disabled={isCancelling !== null}
              className="rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isCancelling ? "Cancelling…" : "Confirm cancellation"}
            </button>
          </div>
        </EventModal>
      )}
    </main>
  );
}
