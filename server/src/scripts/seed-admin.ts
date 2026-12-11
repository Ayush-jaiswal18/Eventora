import "dotenv/config";
import { seedDevelopmentAdmin } from "../modules/auth/admin-seed.service.js";
import { prisma } from "../config/prisma.js";
import { AppError } from "../utils/app-error.js";

try {
  const result = await seedDevelopmentAdmin();
  console.log(
    result.created
      ? "Development admin account created."
      : "Development admin account already exists.",
  );
} catch (error: unknown) {
  console.error(
    error instanceof AppError
      ? error.message
      : "Admin seeding failed due to a database or runtime error",
  );
  process.exitCode = 1;
} finally {
  await prisma.$disconnect().catch(() => {
    console.error("Prisma could not disconnect cleanly.");
    process.exitCode = 1;
  });
}
