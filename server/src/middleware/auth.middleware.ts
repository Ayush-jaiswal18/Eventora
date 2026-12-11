import type { RequestHandler } from "express";
import type { ParamsDictionary } from "express-serve-static-core";
import type { ParsedQs } from "qs";
import jwt, { type JwtPayload } from "jsonwebtoken";
import { getJwtSecret, JWT_ISSUER } from "../config/jwt.js";
import { AppError } from "../utils/app-error.js";
import { isUserRole } from "../config/roles.js";
import type { RequestContextLocals } from "../utils/request-context.js";

export const authenticate: RequestHandler<
  ParamsDictionary,
  unknown,
  unknown,
  ParsedQs,
  RequestContextLocals
> = (req, res, next) => {
  const authorization = req.header("authorization");
  const [scheme, token] = authorization?.split(" ") ?? [];

  if (scheme?.toLowerCase() !== "bearer" || !token) {
    return next(new AppError("Authentication required", 401));
  }

  let payload: string | JwtPayload;
  try {
    payload = jwt.verify(token, getJwtSecret(), {
      algorithms: ["HS256"],
      issuer: JWT_ISSUER,
    });
  } catch (error: unknown) {
    if (error instanceof jwt.JsonWebTokenError) {
      return next(new AppError("Invalid or expired token", 401));
    }
    return next(error);
  }

  if (
    typeof payload === "string" ||
    typeof payload.sub !== "string" ||
    !isUserRole(payload.role)
  ) {
    return next(new AppError("Invalid or expired token", 401));
  }

  res.locals.auth = {
    userId: payload.sub,
    role: payload.role,
  };
  next();
};
