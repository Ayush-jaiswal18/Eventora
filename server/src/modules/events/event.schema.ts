import { z } from "zod";

const PRICE_MAX = 99_999_999.99;

const eventCodeSchema = z.string().trim().min(1).max(100);
const eventNameSchema = z.string().trim().min(1).max(200);
const eventVenueSchema = z.string().trim().min(1).max(200);
const eventCategorySchema = z.string().trim().min(1).max(100);
const eventDateSchema = z
  .iso.datetime({ offset: true })
  .transform((value) => new Date(value));
const ticketPriceSchema = z
  .number()
  .finite()
  .min(0)
  .max(PRICE_MAX)
  .refine((value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-8, {
    message: "Ticket price can have at most two decimal places",
  });

const createEventBodySchema = z
  .strictObject({
    eventCode: eventCodeSchema,
    name: eventNameSchema,
    venue: eventVenueSchema,
    category: eventCategorySchema,
    startsAt: eventDateSchema,
    endsAt: eventDateSchema,
    salesStartsAt: eventDateSchema,
    salesEndsAt: eventDateSchema,
    ticketPrice: ticketPriceSchema,
    availableSeats: z.number().int().min(1).max(2_147_483_647),
  })
  .superRefine((event, context) => {
    if (event.startsAt.getTime() <= Date.now()) {
      context.addIssue({
        code: "custom",
        path: ["startsAt"],
        message: "Event start must be in the future",
      });
    }

    if (event.endsAt <= event.startsAt) {
      context.addIssue({
        code: "custom",
        path: ["endsAt"],
        message: "Event end must be after its start",
      });
    }

    if (event.salesStartsAt >= event.salesEndsAt) {
      context.addIssue({
        code: "custom",
        path: ["salesEndsAt"],
        message: "Ticket sales end must be after sales start",
      });
    }

    if (event.salesEndsAt >= event.startsAt) {
      context.addIssue({
        code: "custom",
        path: ["salesEndsAt"],
        message: "Ticket sales must end before the event starts",
      });
    }
  });

const updateEventBodySchema = z
  .strictObject({
    eventCode: eventCodeSchema.optional(),
    name: eventNameSchema.optional(),
    venue: eventVenueSchema.optional(),
    category: eventCategorySchema.optional(),
    startsAt: eventDateSchema.optional(),
    endsAt: eventDateSchema.optional(),
    salesStartsAt: eventDateSchema.optional(),
    salesEndsAt: eventDateSchema.optional(),
    ticketPrice: ticketPriceSchema.optional(),
    availableSeats: z.number().int().min(0).max(2_147_483_647).optional(),
  })
  .refine((event) => Object.keys(event).length > 0, {
    message: "At least one event field must be provided",
  })
  .superRefine((event, context) => {
    if (event.startsAt && event.endsAt && event.endsAt <= event.startsAt) {
      context.addIssue({
        code: "custom",
        path: ["endsAt"],
        message: "Event end must be after its start",
      });
    }

    if (
      event.salesStartsAt &&
      event.salesEndsAt &&
      event.salesStartsAt >= event.salesEndsAt
    ) {
      context.addIssue({
        code: "custom",
        path: ["salesEndsAt"],
        message: "Ticket sales end must be after sales start",
      });
    }

    if (
      event.salesEndsAt &&
      event.startsAt &&
      event.salesEndsAt >= event.startsAt
    ) {
      context.addIssue({
        code: "custom",
        path: ["salesEndsAt"],
        message: "Ticket sales must end before the event starts",
      });
    }
  });

const dateFilter = z
  .union([z.iso.date(), z.iso.datetime({ offset: true })])
  .transform((value) => new Date(value));

const endDateFilter = z
  .union([z.iso.date(), z.iso.datetime({ offset: true })])
  .transform((value) => {
    const date = new Date(value);
    if (z.iso.date().safeParse(value).success) {
      date.setUTCHours(23, 59, 59, 999);
    }
    return date;
  });

const queryPrice = z
  .string()
  .trim()
  .regex(/^\d+(\.\d{1,2})?$/)
  .transform(Number)
  .pipe(ticketPriceSchema);

const pageNumber = z
  .string()
  .regex(/^\d+$/)
  .transform(Number)
  .pipe(z.number().int().min(1).max(1_000_000))
  .default(1);

const pageLimit = z
  .string()
  .regex(/^\d+$/)
  .transform(Number)
  .pipe(z.number().int().min(1).max(100))
  .default(20);

const eventStatusFilter = z
  .enum(["ALL", "UPCOMING", "ONGOING", "PAST"])
  .default("UPCOMING");

const availabilityFilter = z
  .enum(["ALL", "AVAILABLE", "SOLD_OUT"])
  .default("ALL");

const eventListQuerySchema = z.strictObject({
  search: z.string().trim().min(1).max(200).optional(),
  name: z.string().trim().min(1).optional(),
  venue: z.string().trim().min(1).optional(),
  category: z.string().trim().min(1).optional(),
  startDate: dateFilter.optional(),
  endDate: endDateFilter.optional(),
  minPrice: queryPrice.optional(),
  maxPrice: queryPrice.optional(),
  eventStatus: eventStatusFilter,
  availability: availabilityFilter,
  page: pageNumber,
  limit: pageLimit,
});

export const eventListSchema = z
  .object({ query: eventListQuerySchema })
  .superRefine(({ query }, context) => {
    if (
      query.startDate &&
      query.endDate &&
      query.startDate > query.endDate
    ) {
      context.addIssue({
        code: "custom",
        path: ["query", "endDate"],
        message: "End date must be on or after start date",
      });
    }

    if (
      query.minPrice !== undefined &&
      query.maxPrice !== undefined &&
      query.minPrice > query.maxPrice
    ) {
      context.addIssue({
        code: "custom",
        path: ["query", "maxPrice"],
        message: "Maximum price must be greater than or equal to minimum price",
      });
    }
  });

export const eventCreationSchema = z.object({
  body: createEventBodySchema,
});

export const eventUpdateSchema = z.object({
  params: z.strictObject({ id: z.uuid() }),
  body: updateEventBodySchema,
});

export const eventIdSchema = z.object({
  params: z.strictObject({ id: z.uuid() }),
});

export type EventListQuery = z.output<typeof eventListSchema>["query"];
export type EventCreateInput = z.output<typeof eventCreationSchema>["body"];
export type EventUpdateInput = z.output<typeof eventUpdateSchema>["body"];
