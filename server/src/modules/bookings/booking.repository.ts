import { BookingStatus } from "../../generated/prisma/enums.js";
import { prisma } from "../../config/prisma.js";
import { AppError } from "../../utils/app-error.js";
import type {
  BookingCancellationInput,
  BookingCreateInput,
} from "./booking.schema.js";

export const bookingRepository = {
  create(userId: string, input: BookingCreateInput) {
    const now = new Date();

    return prisma.$transaction(async (transaction) => {
      const event = await transaction.event.findUnique({
        where: { id: input.eventId },
        select: {
          id: true,
          startsAt: true,
          salesStartsAt: true,
          salesEndsAt: true,
          ticketPrice: true,
        },
      });

      if (!event) {
        throw new AppError("Event not found", 404);
      }
      assertSalesOpen(event, now);

      const reservation = await transaction.event.updateMany({
        where: {
          id: event.id,
          startsAt: { gt: now },
          salesStartsAt: { lte: now },
          salesEndsAt: { gt: now },
          availableSeats: { gte: input.quantity },
        },
        data: { availableSeats: { decrement: input.quantity } },
      });

      if (reservation.count !== 1) {
        const currentEvent = await transaction.event.findUnique({
          where: { id: event.id },
          select: {
            id: true,
            startsAt: true,
            salesStartsAt: true,
            salesEndsAt: true,
            availableSeats: true,
          },
        });
        if (!currentEvent) {
          throw new AppError("Event not found", 404);
        }
        assertSalesOpen(currentEvent, now);
        if (currentEvent.availableSeats < input.quantity) {
          throw new AppError("Not enough seats are available", 409);
        }
        throw new AppError("Booking could not be completed; please retry", 409);
      }

      return transaction.booking.create({
        data: {
          userId,
          eventId: event.id,
          quantity: input.quantity,
          ticketPrice: event.ticketPrice,
          totalPrice: event.ticketPrice.mul(input.quantity),
        },
        include: {
          event: {
            select: {
              id: true,
              eventCode: true,
              name: true,
              startsAt: true,
              venue: true,
            },
          },
        },
      });
    }, { maxWait: 15_000, timeout: 30_000 });
  },

  findForUser(userId: string) {
    return prisma.booking.findMany({
      where: { userId },
      include: {
        event: {
          select: {
            id: true,
            eventCode: true,
            name: true,
            startsAt: true,
            venue: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });
  },

  cancel(
    userId: string,
    bookingId: string,
    requestedQuantity?: BookingCancellationInput["quantity"],
  ) {
    const now = new Date();

    return prisma.$transaction(async (transaction) => {
      const booking = await transaction.booking.findFirst({
        where: { id: bookingId, userId },
        select: {
          id: true,
          eventId: true,
          quantity: true,
          cancelledQuantity: true,
          ticketPrice: true,
          status: true,
          event: { select: { startsAt: true } },
        },
      });

      if (!booking) {
        throw new AppError("Booking not found", 404);
      }
      if (booking.status === BookingStatus.CANCELLED) {
        throw new AppError("Booking has already been cancelled", 409);
      }
      if (booking.event.startsAt <= now) {
        throw new AppError("Booking can only be cancelled before the event", 409);
      }

      const quantity = requestedQuantity ?? booking.quantity;
      if (quantity > booking.quantity) {
        throw new AppError(
          "Cancellation quantity cannot exceed the remaining ticket quantity",
          400,
        );
      }

      const remainingQuantity = booking.quantity - quantity;
      const cancellation = await transaction.booking.updateMany({
        where: {
          id: booking.id,
          userId,
          status: BookingStatus.CONFIRMED,
          quantity: booking.quantity,
          event: { is: { startsAt: { gt: now } } },
        },
        data: {
          quantity: remainingQuantity,
          cancelledQuantity: { increment: quantity },
          totalPrice: booking.ticketPrice.mul(remainingQuantity),
          ...(remainingQuantity === 0
            ? { status: BookingStatus.CANCELLED, cancelledAt: now }
            : {}),
        },
      });

      if (cancellation.count !== 1) {
        const currentBooking = await transaction.booking.findFirst({
          where: { id: booking.id, userId },
          select: { status: true, quantity: true },
        });
        if (!currentBooking) {
          throw new AppError("Booking not found", 404);
        }
        if (currentBooking.status === BookingStatus.CANCELLED) {
          throw new AppError("Booking has already been cancelled", 409);
        }
        if (currentBooking.quantity !== booking.quantity) {
          throw new AppError(
            "Booking changed before cancellation completed; refresh and try again",
            409,
          );
        }
        throw new AppError("Booking can only be cancelled before the event", 409);
      }

      await transaction.event.update({
        where: { id: booking.eventId },
        data: { availableSeats: { increment: quantity } },
      });

      return transaction.booking.findUniqueOrThrow({
        where: { id: booking.id },
        include: {
          event: {
            select: {
              id: true,
              eventCode: true,
              name: true,
              startsAt: true,
              venue: true,
            },
          },
        },
      });
    }, { maxWait: 15_000, timeout: 30_000 });
  },
};

function assertSalesOpen(
  event: {
    startsAt: Date;
    salesStartsAt: Date;
    salesEndsAt: Date;
  },
  now: Date,
): void {
  if (event.startsAt <= now) {
    throw new AppError("Booking is closed for this event", 409);
  }
  if (now < event.salesStartsAt) {
    throw new AppError("Ticket sales have not opened yet", 409);
  }
  if (now >= event.salesEndsAt) {
    throw new AppError("Ticket sales have closed", 409);
  }
}
