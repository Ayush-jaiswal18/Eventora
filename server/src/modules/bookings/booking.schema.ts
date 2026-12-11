import { z } from "zod";

export const bookingCreationSchema = z.object({
  body: z.strictObject({
    eventId: z.uuid(),
    quantity: z.number().int().min(1).max(2_147_483_647),
  }),
});

export const bookingIdSchema = z.object({
  params: z.strictObject({ id: z.uuid() }),
});

export const bookingCancellationSchema = z.object({
  params: z.strictObject({ id: z.uuid() }),
  body: z
    .strictObject({
      quantity: z.number().int().min(1).max(2_147_483_647).optional(),
    })
    .optional()
    .default({}),
});

export type BookingCreateInput = z.output<
  typeof bookingCreationSchema
>["body"];
export type BookingCancellationInput = z.output<
  typeof bookingCancellationSchema
>["body"];
