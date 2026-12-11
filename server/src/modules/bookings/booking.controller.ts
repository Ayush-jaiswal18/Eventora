import type { RequestHandler } from "express";
import type { ParamsDictionary } from "express-serve-static-core";
import type { ParsedQs } from "qs";
import { getValidatedData } from "../../middleware/validate.middleware.js";
import { AppError } from "../../utils/app-error.js";
import type { RequestContextLocals } from "../../utils/request-context.js";
import { bookingService } from "./booking.service.js";
import {
  bookingCancellationSchema,
  bookingCreationSchema,
} from "./booking.schema.js";

type BookingHandler = RequestHandler<
  ParamsDictionary,
  unknown,
  unknown,
  ParsedQs,
  RequestContextLocals
>;

function getUserId(locals: RequestContextLocals): string {
  const userId = locals.auth?.userId;
  if (!userId) {
    throw new AppError("Authentication required", 401);
  }
  return userId;
}

export const createBooking: BookingHandler = async (_req, res) => {
  const { body } = getValidatedData(
    bookingCreationSchema,
    res.locals.validated,
  );
  const booking = await bookingService.create(getUserId(res.locals), body);
  res.status(201).json({ success: true, data: { booking } });
};

export const listMyBookings: BookingHandler = async (_req, res) => {
  const bookings = await bookingService.listForUser(getUserId(res.locals));
  res.status(200).json({ success: true, data: { bookings } });
};

export const cancelBooking: BookingHandler = async (_req, res) => {
  const { body, params } = getValidatedData(
    bookingCancellationSchema,
    res.locals.validated,
  );
  const booking = await bookingService.cancel(
    getUserId(res.locals),
    params.id,
    body.quantity,
  );
  res.status(200).json({ success: true, data: { booking } });
};
