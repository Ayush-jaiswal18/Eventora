import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  LoaderCircle,
  Plus,
  RefreshCw,
  Ticket,
  TicketCheck,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { getApiErrorMessage } from "../api/getApiErrorMessage";
import { DeleteEventDialog } from "../components/events/DeleteEventDialog";
import { EventCard } from "../components/events/EventCard";
import { EventFormDialog } from "../components/events/EventFormDialog";
import { EventModal } from "../components/events/EventModal";
import {
  EventSearchFilters,
  type EventFilterValues,
} from "../components/events/EventSearchFilters";
import { eventService } from "../features/events/event.service";
import type {
  EventPagination,
  EventRecord,
  EventUpdatePayload,
  EventWritePayload,
} from "../features/events/event.types";
import { useSalesClock } from "../features/events/useSalesClock";

const PAGE_SIZE = 12;

const initialFilters: EventFilterValues = {
  search: "",
  category: "",
  minPrice: "",
  maxPrice: "",
  eventStatus: "ALL",
  availability: "ALL",
};

type ActiveDialog =
  | { type: "create" }
  | { type: "edit"; eventId: string; event?: EventRecord }
  | { type: "delete"; event: EventRecord }
  | null;

const initialPagination: EventPagination = {
  page: 1,
  limit: PAGE_SIZE,
  total: 0,
  totalPages: 0,
};

function EventCardSkeleton() {
  return (
    <div
      className="overflow-hidden rounded-2xl border border-slate-200 bg-white"
      aria-hidden="true"
    >
      <div className="h-36 animate-pulse bg-slate-100" />
      <div className="space-y-4 p-5">
        <div className="h-4 w-2/3 animate-pulse rounded bg-slate-100" />
        <div className="h-3 w-1/2 animate-pulse rounded bg-slate-100" />
        <div className="h-3 w-3/4 animate-pulse rounded bg-slate-100" />
        <div className="h-10 animate-pulse rounded-xl bg-slate-100" />
      </div>
    </div>
  );
}

export function AdminDashboardPage() {
  const salesNow = useSalesClock();
  const [filters, setFilters] = useState(initialFilters);
  const previousTextFilters = useRef({
    search: "",
    category: "",
    minPrice: "",
    maxPrice: "",
  });
  const [debouncedTextFilters, setDebouncedTextFilters] = useState({
    search: "",
    category: "",
    minPrice: "",
    maxPrice: "",
  });
  const [events, setEvents] = useState<EventRecord[]>([]);
  const [pagination, setPagination] =
    useState<EventPagination>(initialPagination);
  const [page, setPage] = useState(1);
  const [refreshKey, setRefreshKey] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [dialog, setDialog] = useState<ActiveDialog>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const editRequestId = useRef(0);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      const next = {
        search: filters.search.trim(),
        category: filters.category.trim(),
        minPrice: filters.minPrice,
        maxPrice: filters.maxPrice,
      };
      if (
        next.search !== previousTextFilters.current.search ||
        next.category !== previousTextFilters.current.category ||
        next.minPrice !== previousTextFilters.current.minPrice ||
        next.maxPrice !== previousTextFilters.current.maxPrice
      ) {
        setPage(1);
      }
      previousTextFilters.current = next;
      setDebouncedTextFilters(next);
    }, 350);
    return () => window.clearTimeout(timeout);
  }, [filters.search, filters.category, filters.minPrice, filters.maxPrice]);

  useEffect(() => {
    const controller = new AbortController();

    async function loadEvents() {
      if (
        debouncedTextFilters.minPrice !== "" &&
        debouncedTextFilters.maxPrice !== "" &&
        Number(debouncedTextFilters.minPrice) >
          Number(debouncedTextFilters.maxPrice)
      ) {
        setEvents([]);
        setPagination(initialPagination);
        setIsLoading(false);
        return;
      }

      setIsLoading(true);
      setLoadError(null);
      try {
        const result = await eventService.list(
          page,
          PAGE_SIZE,
          {
            search: debouncedTextFilters.search || undefined,
            category: debouncedTextFilters.category || undefined,
            minPrice: debouncedTextFilters.minPrice || undefined,
            maxPrice: debouncedTextFilters.maxPrice || undefined,
            eventStatus: filters.eventStatus,
            availability: filters.availability,
          },
          controller.signal,
        );
        if (controller.signal.aborted) {
          return;
        }

        setEvents(result.events);
        setPagination(result.pagination);
        if (result.pagination.totalPages > 0 && page > result.pagination.totalPages) {
          setPage(result.pagination.totalPages);
        }
      } catch (error: unknown) {
        if (!controller.signal.aborted) {
          setLoadError(getApiErrorMessage(error));
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }

    void loadEvents();
    return () => controller.abort();
  }, [
    page,
    refreshKey,
    debouncedTextFilters.search,
    debouncedTextFilters.category,
    debouncedTextFilters.minPrice,
    debouncedTextFilters.maxPrice,
    filters.eventStatus,
    filters.availability,
  ]);

  function closeDialog() {
    editRequestId.current += 1;
    setDialog(null);
  }

  async function openEditDialog(event: EventRecord) {
    const requestId = editRequestId.current + 1;
    editRequestId.current = requestId;
    setDialog({ type: "edit", eventId: event.id });

    try {
      const currentEvent = await eventService.getById(event.id);
      if (editRequestId.current === requestId) {
        setDialog({ type: "edit", eventId: event.id, event: currentEvent });
      }
    } catch (error: unknown) {
      if (editRequestId.current === requestId) {
        toast.error(getApiErrorMessage(error));
        setDialog(null);
      }
    }
  }

  function refreshAfterMutation(created: boolean) {
    if (created && page !== 1) {
      setPage(1);
      return;
    }
    setRefreshKey((current) => current + 1);
  }

  async function saveEvent(
    mode: "create" | "edit",
    eventId: string | undefined,
    payload: EventWritePayload,
  ) {
    if (mode === "create") {
      await eventService.create(payload);
      toast.success("Event created successfully.");
      closeDialog();
      refreshAfterMutation(true);
      return;
    }

    if (!eventId) {
      throw new Error("The event to update could not be identified.");
    }

    const updatePayload: EventUpdatePayload = {
      eventCode: payload.eventCode,
      name: payload.name,
      venue: payload.venue,
      category: payload.category,
      startsAt: payload.startsAt,
      endsAt: payload.endsAt,
      salesStartsAt: payload.salesStartsAt,
      salesEndsAt: payload.salesEndsAt,
      ticketPrice: payload.ticketPrice,
    };
    await eventService.update(eventId, updatePayload);
    toast.success("Event details updated.");
    closeDialog();
    refreshAfterMutation(false);
  }

  async function deleteEvent() {
    if (dialog?.type !== "delete") {
      return;
    }

    setIsDeleting(true);
    try {
      await eventService.remove(dialog.event.id);
      toast.success("Event deleted.");
      closeDialog();
      refreshAfterMutation(false);
    } catch (error: unknown) {
      toast.error(getApiErrorMessage(error));
    } finally {
      setIsDeleting(false);
    }
  }

  const availableSeatsOnPage = events.reduce(
    (total, event) => total + event.availableSeats,
    0,
  );
  const totalPages = Math.max(pagination.totalPages, 1);
  const hasActiveFilters =
    filters.search.trim() !== "" ||
    filters.category.trim() !== "" ||
    filters.minPrice !== "" ||
    filters.maxPrice !== "" ||
    filters.eventStatus !== initialFilters.eventStatus ||
    filters.availability !== initialFilters.availability;

  function updateFilters(values: EventFilterValues) {
    const textChanged =
      values.search !== filters.search ||
      values.category !== filters.category ||
      values.minPrice !== filters.minPrice ||
      values.maxPrice !== filters.maxPrice;
    setFilters(values);
    if (!textChanged) {
      setPage(1);
    }
  }

  function clearFilters() {
    setFilters(initialFilters);
    previousTextFilters.current = {
      search: "",
      category: "",
      minPrice: "",
      maxPrice: "",
    };
    setDebouncedTextFilters({
      search: "",
      category: "",
      minPrice: "",
      maxPrice: "",
    });
    setPage(1);
  }

  return (
    <main className="mx-auto max-w-7xl px-4 pb-14 pt-8 sm:px-6 sm:pt-12 lg:px-8">
      <section className="rounded-3xl border border-slate-200 bg-white px-6 py-7 shadow-sm sm:px-8 sm:py-8 lg:px-10">
        <div className="flex flex-col gap-7 md:flex-row md:items-end md:justify-between">
          <div className="max-w-2xl">
            <p className="inline-flex items-center gap-2 rounded-full border border-violet-100 bg-violet-50 px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-violet-700">
              <TicketCheck className="size-3.5" aria-hidden="true" />
              Eventora · Admin workspace
            </p>
            <h1 className="mt-4 font-display text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl lg:text-5xl">
              Events, handled beautifully.
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-6 text-slate-600 sm:text-base">
              Search, filter, and manage the complete event history from one place.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => setRefreshKey((current) => current + 1)}
              disabled={isLoading}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition-colors hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <RefreshCw
                className={`size-4 ${isLoading ? "animate-spin" : ""}`}
              />
              Refresh
            </button>
            <button
              type="button"
              onClick={() => setDialog({ type: "create" })}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-violet-700 px-5 py-3 text-sm font-bold text-white shadow-sm shadow-violet-900/10 transition-colors hover:bg-violet-800"
            >
              <Plus className="size-4" />
              Create event
            </button>
          </div>
        </div>
      </section>

      <section
        className="mt-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
        aria-label="Event overview"
      >
        <article className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-slate-500">
              Events matching filters
            </p>
            <span className="flex size-10 items-center justify-center rounded-xl bg-violet-50 text-violet-700">
              <CalendarDays className="size-5" />
            </span>
          </div>
          <p className="mt-4 font-display text-3xl font-bold tracking-tight text-slate-950">
            {isLoading && pagination.total === 0 ? "—" : pagination.total}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Total events matching the current filters
          </p>
        </article>
        <article className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-slate-500">
              Seats available
            </p>
            <span className="flex size-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <Ticket className="size-5" />
            </span>
          </div>
          <p className="mt-4 font-display text-3xl font-bold tracking-tight text-slate-950">
            {availableSeatsOnPage.toLocaleString()}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            On the currently displayed page
          </p>
        </article>
        <article className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:col-span-2 xl:col-span-1">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-slate-500">
              Current view
            </p>
            <span className="flex size-10 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
              <CalendarDays className="size-5" />
            </span>
          </div>
          <p className="mt-4 font-display text-3xl font-bold tracking-tight text-slate-950">
            {pagination.total === 0 ? "—" : `${page} / ${totalPages}`}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            {events.length} events shown · {PAGE_SIZE} per page
          </p>
        </article>
      </section>

      <section className="mt-9">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-violet-700">
              Your event inventory
            </p>
            <h2 className="mt-1.5 font-display text-2xl font-bold tracking-tight text-slate-950">
              Manage events
            </h2>
          </div>
          {pagination.total > 0 && (
            <p className="text-sm text-slate-500">
              Showing{" "}
              <span className="font-semibold text-slate-800">
                {(page - 1) * PAGE_SIZE + 1}–
                {(page - 1) * PAGE_SIZE + events.length}
              </span>{" "}
              of {pagination.total}
            </p>
          )}
        </div>

        <EventSearchFilters
          values={filters}
          onChange={updateFilters}
          onClear={clearFilters}
          canClear={hasActiveFilters}
        />

        {loadError && (
          <div
            className="mb-5 flex flex-col gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 sm:flex-row sm:items-center sm:justify-between"
            role="alert"
          >
            <div className="flex items-start gap-3 text-sm text-rose-800">
              <CircleAlert className="mt-0.5 size-5 shrink-0" />
              <div>
                <p className="font-semibold">Could not load events</p>
                <p className="mt-0.5">{loadError}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setRefreshKey((current) => current + 1)}
              className="shrink-0 rounded-lg bg-white px-4 py-2 text-sm font-semibold text-rose-700 ring-1 ring-rose-200 transition hover:bg-rose-100"
            >
              Try again
            </button>
          </div>
        )}

        {isLoading ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 6 }, (_, index) => (
              <EventCardSkeleton key={index} />
            ))}
          </div>
        ) : !loadError && events.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
            <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-violet-50 text-violet-700">
              <CalendarDays className="size-7" />
            </span>
            <h3 className="mt-5 font-display text-xl font-bold text-slate-900">
              {hasActiveFilters ? "No events match these filters" : "No events found"}
            </h3>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">
              {hasActiveFilters
                ? "Try changing the search or clearing one or more filters."
                : "Create your first event to start building your Eventora collection."}
            </p>
            {!hasActiveFilters && (
              <button
                type="button"
                onClick={() => setDialog({ type: "create" })}
                className="mt-6 inline-flex items-center gap-2 rounded-xl bg-violet-700 px-5 py-3 text-sm font-bold text-white transition hover:bg-violet-800"
              >
                <Plus className="size-4" />
                Create your first event
              </button>
            )}
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {events.map((event) => (
              <EventCard
                key={event.id}
                event={event}
                now={salesNow}
                onEdit={openEditDialog}
                onDelete={(selectedEvent) =>
                  setDialog({ type: "delete", event: selectedEvent })
                }
              />
            ))}
          </div>
        )}

        {!isLoading && pagination.totalPages > 1 && (
          <div className="mt-7 flex items-center justify-between border-t border-slate-200 pt-5">
            <button
              type="button"
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              disabled={page <= 1}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:border-violet-200 hover:text-violet-700 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft className="size-4" />
              Previous
            </button>
            <span className="text-sm font-medium text-slate-500">
              Page {page} of {totalPages}
            </span>
            <button
              type="button"
              onClick={() =>
                setPage((current) => Math.min(totalPages, current + 1))
              }
              disabled={page >= totalPages}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:border-violet-200 hover:text-violet-700 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Next
              <ChevronRight className="size-4" />
            </button>
          </div>
        )}
      </section>

      {dialog?.type === "create" && (
        <EventFormDialog
          mode="create"
          onClose={closeDialog}
          onSave={saveEvent}
        />
      )}
      {dialog?.type === "edit" &&
        (dialog.event ? (
          <EventFormDialog
            mode="edit"
            event={dialog.event}
            onClose={closeDialog}
            onSave={saveEvent}
          />
        ) : (
          <EventModal
            title="Loading event"
            description="Fetching the latest event details."
            onClose={closeDialog}
          >
            <div
              className="flex items-center justify-center gap-3 py-10 text-sm font-medium text-slate-500"
              role="status"
            >
              <LoaderCircle className="size-5 animate-spin text-violet-700" />
              Loading event details…
            </div>
          </EventModal>
        ))}
      {dialog?.type === "delete" && (
        <DeleteEventDialog
          event={dialog.event}
          isDeleting={isDeleting}
          onClose={closeDialog}
          onConfirm={deleteEvent}
        />
      )}
    </main>
  );
}
