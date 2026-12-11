import type { RequestHandler } from "express";
import type { ParamsDictionary } from "express-serve-static-core";
import type { ParsedQs } from "qs";
import { z } from "zod";
import { AppError } from "../utils/app-error.js";
import type { RequestContextLocals } from "../utils/request-context.js";

export function validateRequest<TSchema extends z.ZodType>(
  schema: TSchema,
): RequestHandler<
  ParamsDictionary,
  unknown,
  unknown,
  ParsedQs,
  RequestContextLocals
> {
  return (req, res, next) => {
    const result = schema.safeParse({
      body: req.body,
      query: req.query,
      params: req.params,
    });

    if (!result.success) {
      return next(result.error);
    }

    res.locals.validated = { schema, value: result.data };
    next();
  };
}

export function getValidatedData<TSchema extends z.ZodType>(
  schema: TSchema,
  value: unknown,
): z.output<TSchema> {
  if (
    typeof value !== "object" ||
    value === null ||
    !("schema" in value) ||
    value.schema !== schema ||
    !("value" in value)
  ) {
    throw new AppError("Validated request data is unavailable", 500);
  }
  return value.value as z.output<TSchema>;
}
