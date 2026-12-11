import type { RequestHandler } from "express";
import { AppError } from "./app-error.js";

export const notImplementedController: RequestHandler = (_req, _res, next) => {
  next(new AppError("This endpoint will be implemented in a later phase", 501));
};
