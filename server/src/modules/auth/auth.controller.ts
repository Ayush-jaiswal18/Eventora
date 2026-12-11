import type { RequestHandler } from "express";
import type { ParamsDictionary } from "express-serve-static-core";
import type { ParsedQs } from "qs";
import type { RequestContextLocals } from "../../utils/request-context.js";
import { AppError } from "../../utils/app-error.js";
import { getValidatedData } from "../../middleware/validate.middleware.js";
import { authService } from "./auth.service.js";
import { signinSchema, signupSchema } from "./auth.schema.js";

type AuthHandler = RequestHandler<
  ParamsDictionary,
  unknown,
  unknown,
  ParsedQs,
  RequestContextLocals
>;

export const signup: AuthHandler = async (_req, res) => {
  const { body } = getValidatedData(signupSchema, res.locals.validated);
  const user = await authService.signup(body);

  res.status(201).json({
    success: true,
    data: { user },
  });
};

export const signin: AuthHandler = async (_req, res) => {
  const { body } = getValidatedData(signinSchema, res.locals.validated);
  const data = await authService.signin(body);

  res.status(200).json({
    success: true,
    data,
  });
};

export const getCurrentUser: AuthHandler = async (_req, res) => {
  const authenticatedUser = res.locals.auth;
  if (!authenticatedUser) {
    throw new AppError("Authentication required", 401);
  }

  const user = await authService.getCurrentUser(authenticatedUser.userId);
  res.status(200).json({
    success: true,
    data: { user },
  });
};
