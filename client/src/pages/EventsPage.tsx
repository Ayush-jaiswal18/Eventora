import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  Compass,
  RefreshCw,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { getApiErrorMessage } from "../api/getApiErrorMessage";
import { PublicEventCard } from "../components/events/PublicEventCard";
import {
  EventSearchFilters,
  type EventFilterValues,
} from "../components/events/EventSearchFilters";
import { eventService } from "../features/events/event.service";
import type {
  EventPagination,
  EventRecord,
} from "../features/events/event.types";
import { useSalesClock } from "../features/events/useSalesClock";

const PAGE_SIZE = 12;

const initialFilters: EventFilterValues = {
  search: "",
  category: "",
  minPrice: "",
  maxPrice: "",
  eventStatus: "UPCOMING",
  availability: "ALL",
};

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

export function EventsPage() {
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
  const [error, setError] = useState<string | null>(null);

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
      setError(null);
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
      } catch (requestError: unknown) {
        if (!controller.signal.aborted) {
          setError(getApiErrorMessage(requestError));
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

  const totalPages = Math.max(pagination.totalPages, 1);
  const headingByStatus = {
    ALL: "All events",
    UPCOMING: "Upcoming events",
    ONGOING: "Ongoing events",
    PAST: "Past events",
  } as const;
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
        <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <p className="inline-flex items-center gap-2 rounded-full border border-violet-100 bg-violet-50 px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-violet-700">
              <Compass className="size-3.5" aria-hidden="true" />
              Discover Eventora
            </p>
            <h1 className="mt-4 font-display text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl lg:text-5xl">
              Find a moment worth going out for.
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-6 text-slate-600 sm:text-base">
              Search experiences by name, venue, category, event date, and ticket availability.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
              <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-slate-500">
                Events matching filters
              </p>
              <p className="mt-1 font-display text-2xl font-bold text-slate-950">
                {isLoading && pagination.total === 0 ? "—" : pagination.total}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setRefreshKey((current) => current + 1)}
              disabled={isLoading}
              aria-label="Refresh events"
              className="flex size-12 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition-colors hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <RefreshCw
                className={`size-4 ${isLoading ? "animate-spin" : ""}`}
              />
            </button>
          </div>
        </div>
      </section>

      <section className="mt-9">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-violet-700">
              Curated for you
            </p>
            <h2 className="mt-1.5 font-display text-2xl font-bold tracking-tight text-slate-950">
              {headingByStatus[filters.eventStatus]}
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

        {error && (
          <div
            className="mb-5 flex flex-col gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 sm:flex-row sm:items-center sm:justify-between"
            role="alert"
          >
            <div className="flex items-start gap-3 text-sm text-rose-800">
              <CircleAlert className="mt-0.5 size-5 shrink-0" />
              <div>
                <p className="font-semibold">Events could not be loaded</p>
                <p className="mt-0.5">{error}</p>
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
        ) : !error && events.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
            <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-violet-50 text-violet-700">
              <CalendarDays className="size-7" />
            </span>
            <h3 className="mt-5 font-display text-xl font-bold text-slate-900">
              {hasActiveFilters ? "No events match these filters" : "No upcoming events yet"}
            </h3>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">
              {hasActiveFilters
                ? "Try changing your search or clearing one or more filters."
                : "Check back soon. New events will appear here as they are announced."}
            </p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {events.map((event) => (
              <PublicEventCard
                key={event.id}
                event={event}
                now={salesNow}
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
    </main>
  );
}
