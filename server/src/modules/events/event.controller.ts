import type { RequestHandler } from "express";
import type { ParamsDictionary } from "express-serve-static-core";
import type { ParsedQs } from "qs";
import { getValidatedData } from "../../middleware/validate.middleware.js";
import type { RequestContextLocals } from "../../utils/request-context.js";
import { eventService } from "./event.service.js";
import {
  eventCreationSchema,
  eventIdSchema,
  eventListSchema,
  eventUpdateSchema,
} from "./event.schema.js";

type EventHandler = RequestHandler<
  ParamsDictionary,
  unknown,
  unknown,
  ParsedQs,
  RequestContextLocals
>;

export const listEvents: EventHandler = async (_req, res) => {
  const { query } = getValidatedData(eventListSchema, res.locals.validated);
  const data = await eventService.list(query);
  res.status(200).json({ success: true, data });
};

export const getEvent: EventHandler = async (_req, res) => {
  const { params } = getValidatedData(eventIdSchema, res.locals.validated);
  const event = await eventService.getById(params.id);
  res.status(200).json({ success: true, data: { event } });
};

export const createEvent: EventHandler = async (_req, res) => {
  const { body } = getValidatedData(
    eventCreationSchema,
    res.locals.validated,
  );
  const event = await eventService.create(body);
  res.status(201).json({ success: true, data: { event } });
};

export const updateEvent: EventHandler = async (_req, res) => {
  const { body, params } = getValidatedData(
    eventUpdateSchema,
    res.locals.validated,
  );
  const event = await eventService.update(params.id, body);
  res.status(200).json({ success: true, data: { event } });
};

export const deleteEvent: EventHandler = async (_req, res) => {
  const { params } = getValidatedData(eventIdSchema, res.locals.validated);
  await eventService.delete(params.id);
  res.status(204).send();
};
