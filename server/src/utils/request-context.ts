import type { UserRole } from "../config/roles.js";
import type { ZodType } from "zod";

export interface AuthenticatedUser {
  userId: string;
  role: UserRole;
}

export interface ValidatedRequestData {
  schema: ZodType;
  value: unknown;
}

export interface RequestContextLocals extends Record<string, unknown> {
  auth?: AuthenticatedUser;
  validated?: ValidatedRequestData;
}
