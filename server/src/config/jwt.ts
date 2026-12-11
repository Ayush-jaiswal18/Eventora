import { AppError } from "../utils/app-error.js";

export const JWT_ISSUER = "event-ticket-booking-api";

export function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret || Buffer.byteLength(secret) < 32) {
    throw new AppError(
      "JWT_SECRET must be configured with at least 32 bytes",
      500,
    );
  }
  return secret;
}
