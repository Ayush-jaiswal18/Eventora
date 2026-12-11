import { BookingStatus } from "../../generated/prisma/enums.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { prisma } from "../../config/prisma.js";
import { AppError } from "../../utils/app-error.js";
import type {
  EventCreateInput,
  EventListQuery,
  EventUpdateInput,
} from "./event.schema.js";

function createEventFilter(
  query: EventListQuery,
  now: Date,
): Prisma.EventWhereInput {
  const and: Prisma.EventWhereInput[] = [];

  if (query.eventStatus === "UPCOMING") {
    and.push({ startsAt: { gt: now } });
  } else if (query.eventStatus === "ONGOING") {
    and.push({ startsAt: { lte: now }, endsAt: { gt: now } });
  } else if (query.eventStatus === "PAST") {
    and.push({ endsAt: { lte: now } });
  }

  const startsAt: Prisma.DateTimeFilter = {};
  if (query.startDate) {
    startsAt.gte =
      query.eventStatus === "UPCOMING" && query.startDate < now
        ? now
        : query.startDate;
  } else if (query.eventStatus === "UPCOMING") {
    startsAt.gt = now;
  }
  if (query.endDate) {
    startsAt.lte = query.endDate;
  }
  if (Object.keys(startsAt).length > 0) {
    and.push({ startsAt });
  }

  if (query.availability === "AVAILABLE") {
    and.push({ availableSeats: { gt: 0 } });
  } else if (query.availability === "SOLD_OUT") {
    and.push({ availableSeats: 0 });
  }

  return {
    ...(and.length ? { AND: and } : {}),
    ...(query.search
      ? {
          OR: [
            { name: { contains: query.search, mode: "insensitive" } },
            { venue: { contains: query.search, mode: "insensitive" } },
            { category: { contains: query.search, mode: "insensitive" } },
          ],
        }
      : {}),
    ...(query.name
      ? { name: { contains: query.name, mode: "insensitive" } }
      : {}),
    ...(query.venue
      ? { venue: { contains: query.venue, mode: "insensitive" } }
      : {}),
    ...(query.category
      ? { category: { contains: query.category, mode: "insensitive" } }
      : {}),
    ...(query.minPrice !== undefined || query.maxPrice !== undefined
      ? {
          ticketPrice: {
            ...(query.minPrice !== undefined ? { gte: query.minPrice } : {}),
            ...(query.maxPrice !== undefined ? { lte: query.maxPrice } : {}),
          },
        }
      : {}),
  };
}

export const eventRepository = {
  async findEvents(query: EventListQuery) {
    const where = createEventFilter(query, new Date());
    // Independent reads avoid transaction startup waits; a concurrent write can make
    // the page and count reflect slightly different database snapshots.
    const [events, total] = await Promise.all([
      prisma.event.findMany({
        where,
        skip: (query.page - 1) * query.limit,
        take: query.limit,
        orderBy: [
          { startsAt: query.eventStatus === "PAST" ? "desc" : "asc" },
          { id: "asc" },
        ],
      }),
      prisma.event.count({ where }),
    ]);

    return { events, total };
  },

  findById(id: string) {
    return prisma.event.findUnique({ where: { id } });
  },

  create(input: EventCreateInput) {
    return prisma.event.create({
      data: {
        ...input,
        totalSeats: input.availableSeats,
      },
    });
  },

  update(id: string, input: EventUpdateInput) {
    return prisma.$transaction(async (transaction) => {
      const current = await transaction.event.findUnique({
        where: { id },
        select: {
          id: true,
          startsAt: true,
          endsAt: true,
          salesStartsAt: true,
          salesEndsAt: true,
          totalSeats: true,
        },
      });

      if (!current) {
        throw new AppError("Event not found", 404);
      }

      const startsAt = input.startsAt ?? current.startsAt;
      const endsAt = input.endsAt ?? current.endsAt;
      const salesStartsAt = input.salesStartsAt ?? current.salesStartsAt;
      const salesEndsAt = input.salesEndsAt ?? current.salesEndsAt;
      if (
        input.startsAt &&
        startsAt <= new Date() &&
        startsAt.getTime() !== current.startsAt.getTime()
      ) {
        throw new AppError("Event start must be in the future", 400);
      }
      if (endsAt <= startsAt) {
        throw new AppError("Event end must be after its start", 400);
      }
      if (salesStartsAt >= salesEndsAt) {
        throw new AppError("Ticket sales end must be after sales start", 400);
      }
      if (salesEndsAt >= startsAt) {
        throw new AppError("Ticket sales must end before the event starts", 400);
      }

      const data: Prisma.EventUpdateInput = {};
      if (input.eventCode !== undefined) {
        data.eventCode = input.eventCode;
      }
      if (input.name !== undefined) {
        data.name = input.name;
      }
      if (input.venue !== undefined) {
        data.venue = input.venue;
      }
      if (input.category !== undefined) {
        data.category = input.category;
      }
      if (input.startsAt !== undefined) {
        data.startsAt = input.startsAt;
      }
      if (input.endsAt !== undefined) {
        data.endsAt = input.endsAt;
      }
      if (input.salesStartsAt !== undefined) {
        data.salesStartsAt = input.salesStartsAt;
      }
      if (input.salesEndsAt !== undefined) {
        data.salesEndsAt = input.salesEndsAt;
      }
      if (input.ticketPrice !== undefined) {
        data.ticketPrice = input.ticketPrice;
      }
      if (input.availableSeats !== undefined) {
        const confirmed = await transaction.booking.aggregate({
          where: { eventId: id, status: BookingStatus.CONFIRMED },
          _sum: { quantity: true },
        });
        const bookedSeats = confirmed._sum.quantity ?? 0;
        const requiredCapacity = bookedSeats + input.availableSeats;

        if (requiredCapacity > 2_147_483_647) {
          throw new AppError("Requested seat count is too large", 400);
        }

        data.totalSeats = Math.max(current.totalSeats, requiredCapacity);
      }

      return transaction.event.update({ where: { id }, data });
    });
  },

  async delete(id: string): Promise<void> {
    const deletion = await prisma.event.deleteMany({
      where: { id, endsAt: { gt: new Date() } },
    });
    if (deletion.count === 1) {
      return;
    }

    const event = await prisma.event.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!event) {
      throw new AppError("Event not found", 404);
    }
    throw new AppError("Past events are preserved and cannot be deleted", 409);
  },
};
