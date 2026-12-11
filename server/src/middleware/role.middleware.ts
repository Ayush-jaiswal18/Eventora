import type { RequestHandler } from "express";
import type { ParamsDictionary } from "express-serve-static-core";
import type { ParsedQs } from "qs";
import type { RequestContextLocals } from "../utils/request-context.js";
import type { UserRole } from "../config/roles.js";
import { AppError } from "../utils/app-error.js";

export function requireRoles(
  ...allowedRoles: UserRole[]
): RequestHandler<
  ParamsDictionary,
  unknown,
  unknown,
  ParsedQs,
  RequestContextLocals
> {
  return (_req, res, next) => {
    const user = res.locals.auth;

    if (!user) {
      return next(new AppError("Authentication required", 401));
    }

    if (!allowedRoles.includes(user.role)) {
      return next(new AppError("Insufficient permissions", 403));
    }

    next();
  };
}
