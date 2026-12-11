import { z } from "zod";

const PRICE_MAX = 99_999_999.99;

export const eventFormSchema = z
  .object({
    eventCode: z
      .string()
      .trim()
      .min(1, "Enter an event code")
      .max(100, "Event code must be 100 characters or fewer"),
    name: z
      .string()
      .trim()
      .min(1, "Enter an event name")
      .max(200, "Event name must be 200 characters or fewer"),
    venue: z
      .string()
      .trim()
      .min(1, "Enter a venue")
      .max(200, "Venue must be 200 characters or fewer"),
    category: z
      .string()
      .trim()
      .min(1, "Enter a category")
      .max(100, "Category must be 100 characters or fewer"),
    startsAt: z.string().min(1, "Choose a start date and time"),
    endsAt: z.string().min(1, "Choose an end date and time"),
    salesStartsAtDate: z.string().min(1, "Choose a ticket sales start date"),
    salesStartsAtTime: z.string().min(1, "Choose a ticket sales start time"),
    salesEndsAtDate: z.string().min(1, "Choose a ticket sales end date"),
    salesEndsAtTime: z.string().min(1, "Choose a ticket sales end time"),
    ticketPrice: z
      .number()
      .finite("Enter a valid ticket price")
      .min(0, "Ticket price cannot be negative")
      .max(PRICE_MAX, "Ticket price is too large")
      .refine(
        (value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-8,
        "Ticket price can have at most two decimal places",
      ),
    availableSeats: z
      .number()
      .int("Available seats must be a whole number")
      .min(0, "Available seats cannot be negative")
      .max(2_147_483_647, "Available seats value is too large"),
  })
  .superRefine((values, context) => {
    const startsAt = new Date(values.startsAt).getTime();
    const endsAt = new Date(values.endsAt).getTime();
    const salesStartsAt = new Date(
      `${values.salesStartsAtDate}T${values.salesStartsAtTime}`,
    ).getTime();
    const salesEndsAt = new Date(
      `${values.salesEndsAtDate}T${values.salesEndsAtTime}`,
    ).getTime();

    if (!Number.isFinite(startsAt)) {
      context.addIssue({
        code: "custom",
        path: ["startsAt"],
        message: "Enter a valid start date and time",
      });
    }

    if (!Number.isFinite(endsAt)) {
      context.addIssue({
        code: "custom",
        path: ["endsAt"],
        message: "Enter a valid end date and time",
      });
    } else if (Number.isFinite(startsAt) && endsAt <= startsAt) {
      context.addIssue({
        code: "custom",
        path: ["endsAt"],
        message: "Event end must be after its start",
      });
    }

    if (!Number.isFinite(salesStartsAt)) {
      context.addIssue({
        code: "custom",
        path: ["salesStartsAtDate"],
        message: "Enter a valid ticket sales start date and time",
      });
    }

    if (!Number.isFinite(salesEndsAt)) {
      context.addIssue({
        code: "custom",
        path: ["salesEndsAtDate"],
        message: "Enter a valid ticket sales end date and time",
      });
    }

    if (
      Number.isFinite(salesStartsAt) &&
      Number.isFinite(salesEndsAt) &&
      salesStartsAt >= salesEndsAt
    ) {
      context.addIssue({
        code: "custom",
        path: ["salesEndsAtDate"],
        message: "Ticket sales must end after they start",
      });
    }

    if (
      Number.isFinite(salesEndsAt) &&
      Number.isFinite(startsAt) &&
      salesEndsAt >= startsAt
    ) {
      context.addIssue({
        code: "custom",
        path: ["salesEndsAtDate"],
        message: "Ticket sales must end before the event starts",
      });
    }
  });

export type EventFormValues = z.infer<typeof eventFormSchema>;
