import { zodResolver } from "@hookform/resolvers/zod";
import { CalendarClock, LoaderCircle, MapPin, Ticket } from "lucide-react";
import { useForm } from "react-hook-form";
import type { UseFormRegisterReturn } from "react-hook-form";
import { toast } from "sonner";
import {
  getApiErrorMessage,
  getApiValidationDetails,
} from "../../api/getApiErrorMessage";
import { EventModal } from "./EventModal";
import {
  eventFormSchema,
  type EventFormValues,
} from "../../features/events/event.schemas";
import type {
  EventRecord,
  EventWritePayload,
} from "../../features/events/event.types";

interface EventFormDialogProps {
  mode: "create" | "edit";
  event?: EventRecord;
  onClose: () => void;
  onSave: (
    mode: "create" | "edit",
    eventId: string | undefined,
    payload: EventWritePayload,
  ) => Promise<void>;
}

interface InputFieldProps {
  label: string;
  id: keyof EventFormValues;
  registration: UseFormRegisterReturn;
  error?: string;
  type?: "text" | "number" | "datetime-local" | "date" | "time";
  min?: number;
  step?: number;
  placeholder?: string;
}

function InputField({
  label,
  id,
  registration,
  error,
  type = "text",
  min,
  step,
  placeholder,
}: InputFieldProps) {
  return (
    <div className="space-y-2">
      <label
        htmlFor={id}
        className="block text-sm font-semibold text-slate-700"
      >
        {label}
      </label>
      <input
        {...registration}
        id={id}
        type={type}
        min={min}
        step={step}
        placeholder={placeholder}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
        className={`w-full rounded-xl border bg-white px-3.5 py-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-violet-500 focus:ring-4 focus:ring-violet-100 ${
          error
            ? "border-rose-400 focus:border-rose-500 focus:ring-rose-100"
            : "border-slate-200"
        }`}
      />
      {error && (
        <p id={`${id}-error`} className="text-xs text-rose-600" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

function toLocalDateTimeValue(value: string): string {
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 16);
}

function toLocalDateAndTime(value: string): { date: string; time: string } {
  const localDateTime = toLocalDateTimeValue(value);
  return {
    date: localDateTime.slice(0, 10),
    time: localDateTime.slice(11),
  };
}

function toDateTimeIso(value: string, original?: string): string {
  if (original && value === toLocalDateTimeValue(original)) {
    return original;
  }
  return new Date(value).toISOString();
}

function toDateAndTimeIso(
  date: string,
  time: string,
  original?: string,
): string {
  if (original) {
    const originalParts = toLocalDateAndTime(original);
    if (date === originalParts.date && time === originalParts.time) {
      return original;
    }
  }
  return new Date(`${date}T${time}`).toISOString();
}

function isAtOrBeforeNow(date: Date): boolean {
  return date.getTime() <= Date.now();
}

const backendFieldMap: Record<string, keyof EventFormValues> = {
  eventCode: "eventCode",
  name: "name",
  venue: "venue",
  category: "category",
  startsAt: "startsAt",
  endsAt: "endsAt",
  salesStartsAt: "salesStartsAtDate",
  salesEndsAt: "salesEndsAtDate",
  ticketPrice: "ticketPrice",
  availableSeats: "availableSeats",
};

export function EventFormDialog({
  mode,
  event,
  onClose,
  onSave,
}: EventFormDialogProps) {
  const isEditing = mode === "edit";
  const salesStartsAt = event
    ? toLocalDateAndTime(event.salesStartsAt)
    : { date: "", time: "" };
  const salesEndsAt = event
    ? toLocalDateAndTime(event.salesEndsAt)
    : { date: "", time: "" };
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<EventFormValues>({
    resolver: zodResolver(eventFormSchema),
    defaultValues: {
      eventCode: event?.eventCode ?? "",
      name: event?.name ?? "",
      venue: event?.venue ?? "",
      category: event?.category ?? "",
      startsAt: event ? toLocalDateTimeValue(event.startsAt) : "",
      endsAt: event ? toLocalDateTimeValue(event.endsAt) : "",
      salesStartsAtDate: salesStartsAt.date,
      salesStartsAtTime: salesStartsAt.time,
      salesEndsAtDate: salesEndsAt.date,
      salesEndsAtTime: salesEndsAt.time,
      ticketPrice: event ? Number(event.ticketPrice) : 0,
      availableSeats: event?.availableSeats ?? 1,
    },
    mode: "onTouched",
  });

  async function submit(values: EventFormValues) {
    const startsAt = new Date(values.startsAt);
    const startsAtUnchanged =
      isEditing &&
      event !== undefined &&
      values.startsAt === toLocalDateTimeValue(event.startsAt);
    if (
      isAtOrBeforeNow(startsAt) &&
      !startsAtUnchanged
    ) {
      setError("startsAt", {
        type: "validate",
        message: "A new or changed event start must be in the future.",
      });
      return;
    }

    if (!isEditing && values.availableSeats < 1) {
      setError("availableSeats", {
        type: "validate",
        message: "Create an event with at least one available seat.",
      });
      return;
    }

    const payload: EventWritePayload = {
      eventCode: values.eventCode.trim(),
      name: values.name.trim(),
      venue: values.venue.trim(),
      category: values.category.trim(),
      startsAt: toDateTimeIso(values.startsAt, event?.startsAt),
      endsAt: toDateTimeIso(values.endsAt, event?.endsAt),
      salesStartsAt: toDateAndTimeIso(
        values.salesStartsAtDate,
        values.salesStartsAtTime,
        event?.salesStartsAt,
      ),
      salesEndsAt: toDateAndTimeIso(
        values.salesEndsAtDate,
        values.salesEndsAtTime,
        event?.salesEndsAt,
      ),
      ticketPrice: values.ticketPrice,
      availableSeats: values.availableSeats,
    };

    try {
      await onSave(mode, event?.id, payload);
    } catch (error: unknown) {
      const details = getApiValidationDetails(error);
      let hasFieldErrors = false;

      for (const detail of details) {
        const path = detail.path?.replace(/^body\./, "");
        const field = path ? backendFieldMap[path] : undefined;
        if (field) {
          setError(field, { type: "server", message: detail.message });
          hasFieldErrors = true;
        }
      }

      if (hasFieldErrors) {
        toast.error("Review the highlighted event details.");
      } else {
        toast.error(getApiErrorMessage(error));
      }
    }
  }

  return (
    <EventModal
      title={isEditing ? "Edit event" : "Create an event"}
      description={
        isEditing
          ? "Update the event details. Seat availability is managed by bookings."
          : "Add the details for an upcoming experience."
      }
      onClose={onClose}
    >
      <form className="space-y-5" onSubmit={handleSubmit(submit)} noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <InputField
            id="eventCode"
            label="Event code"
            registration={register("eventCode")}
            error={errors.eventCode?.message}
            placeholder="EVT-2026-001"
          />
          <InputField
            id="category"
            label="Category"
            registration={register("category")}
            error={errors.category?.message}
            placeholder="Live music"
          />
          <div className="sm:col-span-2">
            <InputField
              id="name"
              label="Event name"
              registration={register("name")}
              error={errors.name?.message}
              placeholder="An evening with..."
            />
          </div>
          <div className="sm:col-span-2">
            <InputField
              id="venue"
              label="Venue"
              registration={register("venue")}
              error={errors.venue?.message}
              placeholder="Venue name and city"
            />
          </div>
          <InputField
            id="startsAt"
            label="Start date and time"
            type="datetime-local"
            registration={register("startsAt")}
            error={errors.startsAt?.message}
          />
          <InputField
            id="endsAt"
            label="End date and time"
            type="datetime-local"
            registration={register("endsAt")}
            error={errors.endsAt?.message}
          />
          <InputField
            id="salesStartsAtDate"
            label="Ticket sales start date"
            type="date"
            registration={register("salesStartsAtDate")}
            error={errors.salesStartsAtDate?.message}
          />
          <InputField
            id="salesStartsAtTime"
            label="Ticket sales start time"
            type="time"
            registration={register("salesStartsAtTime")}
            error={errors.salesStartsAtTime?.message}
          />
          <InputField
            id="salesEndsAtDate"
            label="Ticket sales end date"
            type="date"
            registration={register("salesEndsAtDate")}
            error={errors.salesEndsAtDate?.message}
          />
          <InputField
            id="salesEndsAtTime"
            label="Ticket sales end time"
            type="time"
            registration={register("salesEndsAtTime")}
            error={errors.salesEndsAtTime?.message}
          />
          <InputField
            id="ticketPrice"
            label="Ticket price"
            type="number"
            min={0}
            step={0.01}
            registration={register("ticketPrice", { valueAsNumber: true })}
            error={errors.ticketPrice?.message}
          />
          {isEditing ? (
            <div className="space-y-2">
              <span className="block text-sm font-semibold text-slate-700">
                Available seats
              </span>
              <div className="flex h-[46px] items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-semibold text-slate-600">
                <Ticket className="size-4 text-violet-600" />
                {event?.availableSeats ?? 0}
                <span className="font-normal text-slate-400">
                  remaining
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Availability changes as bookings are made or cancelled.
              </p>
            </div>
          ) : (
            <InputField
              id="availableSeats"
              label="Available seats"
              type="number"
              min={1}
              step={1}
              registration={register("availableSeats", {
                valueAsNumber: true,
              })}
              error={errors.availableSeats?.message}
            />
          )}
        </div>

        {isEditing && event && (
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl bg-violet-50 px-4 py-3 text-xs font-medium text-violet-800">
            <span className="inline-flex items-center gap-2">
              <CalendarClock className="size-4" />
              Editing {event.eventCode}
            </span>
            <span className="inline-flex items-center gap-2">
              <MapPin className="size-4" />
              {event.venue}
            </span>
          </div>
        )}

        <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-violet-700 px-5 py-3 text-sm font-bold text-white shadow-md shadow-violet-200 transition hover:bg-violet-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting && (
              <LoaderCircle className="size-4 animate-spin" />
            )}
            {isSubmitting
              ? "Saving…"
              : isEditing
                ? "Save changes"
                : "Create event"}
          </button>
        </div>
      </form>
    </EventModal>
  );
}
