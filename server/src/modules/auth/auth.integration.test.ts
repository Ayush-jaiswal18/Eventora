import "dotenv/config";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "@jest/globals";
import bcrypt from "bcrypt";
import request from "supertest";
import app from "../../app.js";
import { prisma } from "../../config/prisma.js";
const testEmails = new Set<string>();
const emailPrefix = `auth-test-${randomUUID()}`;
const originalJwtSecret = process.env.JWT_SECRET;

function createTestEmail(): string {
  const email = `${emailPrefix}-${randomUUID()}@example.test`;
  testEmails.add(email);
  return email;
}

describe("authentication API", () => {
  beforeAll(async () => {
    process.env.JWT_SECRET = "test-only-signing-secret-with-at-least-32-bytes";
    await prisma.$connect();
  });

  afterAll(async () => {
    try {
      if (testEmails.size > 0) {
        await prisma.user.deleteMany({
          where: { email: { in: [...testEmails] } },
        });
      }
    } finally {
      await prisma.$disconnect();

      if (originalJwtSecret === undefined) {
        delete process.env.JWT_SECRET;
      } else {
        process.env.JWT_SECRET = originalJwtSecret;
      }
    }
  });

  it("signs up a USER with a hashed password and safe response", async () => {
    const email = createTestEmail();
    const password = "Correct-Horse-Battery-42";

    const response = await request(app).post("/api/v1/auth/signup").send({
      name: "Test User",
      email,
      password,
    });

    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      success: true,
      data: {
        user: expect.objectContaining({
          email,
          name: "Test User",
          role: "USER",
        }),
      },
    });
    expect(response.body.data.user).not.toHaveProperty("password");

    const storedUser = await prisma.user.findUnique({
      where: { email },
      select: { password: true },
    });
    expect(storedUser).not.toBeNull();
    expect(storedUser?.password).not.toBe(password);
    expect(await bcrypt.compare(password, storedUser?.password ?? "")).toBe(true);
  });

  it("rejects duplicate email addresses", async () => {
    const email = createTestEmail();
    const payload = {
      name: "Duplicate User",
      email,
      password: "Correct-Horse-Battery-42",
    };

    expect((await request(app).post("/api/v1/auth/signup").send(payload)).status)
      .toBe(201);
    const duplicate = await request(app)
      .post("/api/v1/auth/signup")
      .send(payload);

    expect(duplicate.status).toBe(409);
  });

  it("rejects invalid signup data and client-supplied roles", async () => {
    const response = await request(app).post("/api/v1/auth/signup").send({
      name: "",
      email: "not-an-email",
      password: "short",
      role: "ADMIN",
    });

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
  });

  it("signs in, issues a JWT, and returns the authenticated user from /me", async () => {
    const email = createTestEmail();
    const password = "Correct-Horse-Battery-42";

    await request(app).post("/api/v1/auth/signup").send({
      name: "Signed In User",
      email,
      password,
    });

    const signin = await request(app)
      .post("/api/v1/auth/signin")
      .send({ email, password });

    expect(signin.status).toBe(200);
    expect(signin.body.success).toBe(true);
    expect(typeof signin.body.data.token).toBe("string");
    expect(signin.body.data.user).not.toHaveProperty("password");

    const currentUser = await request(app)
      .get("/api/v1/auth/me")
      .set("Authorization", `Bearer ${signin.body.data.token}`);

    expect(currentUser.status).toBe(200);
    expect(currentUser.body.data.user).toMatchObject({
      email,
      name: "Signed In User",
      role: "USER",
    });
    expect(currentUser.body.data.user).not.toHaveProperty("password");
  });

  it("rejects invalid credentials and unauthenticated /me requests", async () => {
    const signin = await request(app).post("/api/v1/auth/signin").send({
      email: createTestEmail(),
      password: "Incorrect-Password-42",
    });
    const currentUser = await request(app).get("/api/v1/auth/me");

    expect(signin.status).toBe(401);
    expect(currentUser.status).toBe(401);
  });

  it("does not allow a USER token to create events", async () => {
    const email = createTestEmail();
    const password = "Correct-Horse-Battery-42";

    await request(app).post("/api/v1/auth/signup").send({
      name: "Regular User",
      email,
      password,
    });
    const signin = await request(app)
      .post("/api/v1/auth/signin")
      .send({ email, password });
    const response = await request(app)
      .post("/api/v1/events")
      .set("Authorization", `Bearer ${signin.body.data.token}`)
      .send({});

    expect(response.status).toBe(403);
  });
});
