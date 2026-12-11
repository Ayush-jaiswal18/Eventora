import { AppError } from "../../utils/app-error.js";
import { hasPrismaErrorCode } from "../../utils/prisma-error.js";
import { eventRepository } from "./event.repository.js";
import type {
  EventCreateInput,
  EventListQuery,
  EventUpdateInput,
} from "./event.schema.js";

export const eventService = {
  async list(query: EventListQuery) {
    const { events, total } = await eventRepository.findEvents(query);
    return {
      events,
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit),
      },
    };
  },

  async getById(id: string) {
    const event = await eventRepository.findById(id);
    if (!event) {
      throw new AppError("Event not found", 404);
    }
    return event;
  },

  async create(input: EventCreateInput) {
    if (input.startsAt <= new Date()) {
      throw new AppError("Event start must be in the future", 400);
    }

    try {
      return await eventRepository.create(input);
    } catch (error: unknown) {
      if (hasPrismaErrorCode(error, "P2002")) {
        throw new AppError("An event with this event code already exists", 409);
      }
      throw error;
    }
  },

  async update(id: string, input: EventUpdateInput) {
    try {
      return await eventRepository.update(id, input);
    } catch (error: unknown) {
      if (hasPrismaErrorCode(error, "P2002")) {
        throw new AppError("An event with this event code already exists", 409);
      }
      throw error;
    }
  },

  async delete(id: string): Promise<void> {
    try {
      await eventRepository.delete(id);
    } catch (error: unknown) {
      if (hasPrismaErrorCode(error, "P2025")) {
        throw new AppError("Event not found", 404);
      }
      if (hasPrismaErrorCode(error, "P2003")) {
        throw new AppError("Cannot delete an event with existing bookings", 409);
      }
      throw error;
    }
  },
};
