import bcrypt from "bcrypt";
import { z } from "zod";
import { UserRole } from "../../generated/prisma/enums.js";
import { AppError } from "../../utils/app-error.js";
import { hasPrismaErrorCode } from "../../utils/prisma-error.js";
import { authRepository } from "./auth.repository.js";
import type { PublicUser } from "./auth.repository.js";

const adminSeedSchema = z.strictObject({
  name: z.string().trim().min(1).max(200),
  email: z
    .string()
    .trim()
    .pipe(z.email())
    .transform((email) => email.toLowerCase()),
  password: z
    .string()
    .min(16)
    .refine((password) => Buffer.byteLength(password, "utf8") <= 72),
});

export interface AdminSeedResult {
  created: boolean;
  user: PublicUser;
}

export async function seedDevelopmentAdmin(): Promise<AdminSeedResult> {
  if (process.env.NODE_ENV !== "development") {
    throw new AppError("Admin seeding is available only in development", 403);
  }

  const credentials = adminSeedSchema.safeParse({
    name: process.env.ADMIN_NAME,
    email: process.env.ADMIN_EMAIL,
    password: process.env.ADMIN_PASSWORD,
  });
  if (!credentials.success) {
    throw new AppError(
      "Valid ADMIN_NAME, ADMIN_EMAIL, and ADMIN_PASSWORD values are required",
      400,
    );
  }

  const existingUser = await authRepository.findPublicByEmail(
    credentials.data.email,
  );
  if (existingUser) {
    if (existingUser.role !== UserRole.ADMIN) {
      throw new AppError(
        "The configured admin email already belongs to a non-admin account",
        409,
      );
    }
    return { created: false, user: existingUser };
  }

  const passwordHash = await bcrypt.hash(credentials.data.password, 12);
  try {
    const user = await authRepository.createAdminUser(
      credentials.data,
      passwordHash,
    );
    return { created: true, user };
  } catch (error: unknown) {
    if (!hasPrismaErrorCode(error, "P2002")) {
      throw error;
    }

    const racedUser = await authRepository.findPublicByEmail(
      credentials.data.email,
    );
    if (racedUser?.role === UserRole.ADMIN) {
      return { created: false, user: racedUser };
    }

    throw new AppError(
      "The configured admin email already belongs to a non-admin account",
      409,
    );
  }
}
