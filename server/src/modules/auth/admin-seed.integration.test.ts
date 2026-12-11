import "dotenv/config";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "@jest/globals";
import bcrypt from "bcrypt";
import { UserRole } from "../../generated/prisma/enums.js";
import { prisma } from "../../config/prisma.js";
import { seedDevelopmentAdmin } from "./admin-seed.service.js";

const originalEnvironment = {
  nodeEnv: process.env.NODE_ENV,
  adminName: process.env.ADMIN_NAME,
  adminEmail: process.env.ADMIN_EMAIL,
  adminPassword: process.env.ADMIN_PASSWORD,
};
const fixturePrefix = `admin-seed-test-${randomUUID()}`;
const adminEmail = `${fixturePrefix}@example.test`;
const existingUserEmail = `${fixturePrefix}-user@example.test`;

describe("development admin seed", () => {
  beforeAll(async () => {
    process.env.NODE_ENV = "development";
    process.env.ADMIN_NAME = "Seeded Test Admin";
    process.env.ADMIN_EMAIL = adminEmail;
    process.env.ADMIN_PASSWORD = "Development-Admin-Password-42";
    await prisma.$connect();
  });

  afterAll(async () => {
    try {
      await prisma.user.deleteMany({
        where: { email: { in: [adminEmail, existingUserEmail] } },
      });
    } finally {
      await prisma.$disconnect();
      if (originalEnvironment.nodeEnv === undefined) {
        delete process.env.NODE_ENV;
      } else {
        process.env.NODE_ENV = originalEnvironment.nodeEnv;
      }

      if (originalEnvironment.adminName === undefined) {
        delete process.env.ADMIN_NAME;
      } else {
        process.env.ADMIN_NAME = originalEnvironment.adminName;
      }

      if (originalEnvironment.adminEmail === undefined) {
        delete process.env.ADMIN_EMAIL;
      } else {
        process.env.ADMIN_EMAIL = originalEnvironment.adminEmail;
      }

      if (originalEnvironment.adminPassword === undefined) {
        delete process.env.ADMIN_PASSWORD;
      } else {
        process.env.ADMIN_PASSWORD = originalEnvironment.adminPassword;
      }
    }
  });

  it("creates an ADMIN with a hashed password and is idempotent", async () => {
    const first = await seedDevelopmentAdmin();
    const second = await seedDevelopmentAdmin();
    const stored = await prisma.user.findUniqueOrThrow({
      where: { email: adminEmail },
    });

    expect(first.created).toBe(true);
    expect(second.created).toBe(false);
    expect(first.user.role).toBe(UserRole.ADMIN);
    expect(first.user).not.toHaveProperty("password");
    expect(stored.password).not.toBe(process.env.ADMIN_PASSWORD);
    expect(
      await bcrypt.compare(process.env.ADMIN_PASSWORD ?? "", stored.password),
    ).toBe(true);
  });

  it("refuses to run outside development", async () => {
    process.env.NODE_ENV = "production";

    await expect(seedDevelopmentAdmin()).rejects.toMatchObject({
      statusCode: 403,
    });

    process.env.NODE_ENV = "development";
  });

  it("does not promote an existing USER account", async () => {
    await prisma.user.create({
      data: {
        name: "Existing User",
        email: existingUserEmail,
        password: await bcrypt.hash(randomUUID(), 4),
        role: UserRole.USER,
      },
    });
    process.env.ADMIN_EMAIL = existingUserEmail;

    await expect(seedDevelopmentAdmin()).rejects.toMatchObject({
      statusCode: 409,
    });

    const user = await prisma.user.findUniqueOrThrow({
      where: { email: existingUserEmail },
    });
    expect(user.role).toBe(UserRole.USER);
    process.env.ADMIN_EMAIL = adminEmail;
  });
});
