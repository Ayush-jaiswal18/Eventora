import { Search, X } from "lucide-react";
import type {
  EventAvailabilityFilter,
  EventLifecycleFilter,
} from "../../features/events/event.types";

export interface EventFilterValues {
  search: string;
  category: string;
  minPrice: string;
  maxPrice: string;
  eventStatus: EventLifecycleFilter;
  availability: EventAvailabilityFilter;
}

interface EventSearchFiltersProps {
  values: EventFilterValues;
  onChange: (values: EventFilterValues) => void;
  onClear: () => void;
  canClear: boolean;
}

export function EventSearchFilters({
  values,
  onChange,
  onClear,
  canClear,
}: EventSearchFiltersProps) {
  const hasInvalidRange =
    values.minPrice !== "" &&
    values.maxPrice !== "" &&
    Number(values.minPrice) > Number(values.maxPrice);

  function update<K extends keyof EventFilterValues>(
    key: K,
    value: EventFilterValues[K],
  ) {
    onChange({ ...values, [key]: value });
  }

  return (
    <div className="mb-6 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="sm:col-span-2 lg:col-span-3">
          <label
            htmlFor="event-search"
            className="mb-1.5 block text-sm font-semibold text-slate-700"
          >
            Search events
          </label>
          <div className="relative">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400"
            />
            <input
              id="event-search"
              type="search"
              value={values.search}
              onChange={(event) => update("search", event.currentTarget.value)}
              placeholder="Search by event name, venue, or category"
              className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-10 pr-10 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-violet-500 focus:ring-4 focus:ring-violet-100"
            />
            {values.search && (
              <button
                type="button"
                onClick={() => update("search", "")}
                aria-label="Clear event search"
                className="absolute right-2 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
              >
                <X className="size-4" />
              </button>
            )}
          </div>
        </div>

        <label className="block text-sm font-semibold text-slate-700">
          Event lifecycle
          <select
            value={values.eventStatus}
            onChange={(event) =>
              update("eventStatus", event.currentTarget.value as EventLifecycleFilter)
            }
            className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm font-normal text-slate-900 outline-none focus:border-violet-500 focus:ring-4 focus:ring-violet-100"
          >
            <option value="ALL">All events</option>
            <option value="UPCOMING">Upcoming events</option>
            <option value="ONGOING">Ongoing events</option>
            <option value="PAST">Past events</option>
          </select>
        </label>

        <label className="block text-sm font-semibold text-slate-700">
          Ticket availability
          <select
            value={values.availability}
            onChange={(event) =>
              update(
                "availability",
                event.currentTarget.value as EventAvailabilityFilter,
              )
            }
            className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm font-normal text-slate-900 outline-none focus:border-violet-500 focus:ring-4 focus:ring-violet-100"
          >
            <option value="ALL">Any availability</option>
            <option value="AVAILABLE">Tickets available</option>
            <option value="SOLD_OUT">Sold out</option>
          </select>
        </label>

        <label className="block text-sm font-semibold text-slate-700">
          Category
          <input
            type="text"
            value={values.category}
            onChange={(event) => update("category", event.currentTarget.value)}
            placeholder="Any category"
            className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm font-normal text-slate-900 outline-none placeholder:text-slate-400 focus:border-violet-500 focus:ring-4 focus:ring-violet-100"
          />
        </label>

        <label className="block text-sm font-semibold text-slate-700">
          Minimum ticket price
          <input
            type="number"
            min="0"
            step="0.01"
            value={values.minPrice}
            onChange={(event) => update("minPrice", event.currentTarget.value)}
            placeholder="No minimum"
            className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm font-normal text-slate-900 outline-none placeholder:text-slate-400 focus:border-violet-500 focus:ring-4 focus:ring-violet-100"
          />
        </label>

        <label className="block text-sm font-semibold text-slate-700">
          Maximum ticket price
          <input
            type="number"
            min="0"
            step="0.01"
            value={values.maxPrice}
            onChange={(event) => update("maxPrice", event.currentTarget.value)}
            placeholder="No maximum"
            className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm font-normal text-slate-900 outline-none placeholder:text-slate-400 focus:border-violet-500 focus:ring-4 focus:ring-violet-100"
          />
        </label>

        <div className="flex items-end sm:col-span-2 lg:col-span-1">
          {canClear && (
            <button
              type="button"
              onClick={onClear}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-600 transition hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700"
            >
              <X className="size-4" />
              Clear filters
            </button>
          )}
        </div>
      </div>
      {hasInvalidRange && (
        <p className="mt-3 text-sm font-medium text-rose-700" role="alert">
          Minimum price must be less than or equal to maximum price.
        </p>
      )}
    </div>
  );
}
