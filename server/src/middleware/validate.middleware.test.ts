import { describe, expect, it } from "@jest/globals";
import express from "express";
import request from "supertest";
import { z } from "zod";
import { errorMiddleware } from "./error.middleware.js";
import {
  getValidatedData,
  validateRequest,
} from "./validate.middleware.js";

const requestSchema = z.object({
  body: z.object({
    email: z.email(),
    name: z.string().min(1),
  }),
  query: z.object({
    source: z.enum(["web", "mobile"]),
  }),
  params: z.object({
    id: z.uuid(),
  }),
});

function createValidationTestApp() {
  const app = express();
  app.use(express.json());
  app.post(
    "/users/:id",
    validateRequest(requestSchema),
    (_req, res) =>
      res.json(getValidatedData(requestSchema, res.locals.validated)),
  );
  app.use(errorMiddleware);
  return app;
}

describe("validateRequest", () => {
  it("makes validated body, query, and params available to the route", async () => {
    const response = await request(createValidationTestApp())
      .post("/users/550e8400-e29b-41d4-a716-446655440000")
      .query({ source: "web" })
      .send({ email: "ada@example.com", name: "Ada" });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      body: { email: "ada@example.com", name: "Ada" },
      query: { source: "web" },
      params: { id: "550e8400-e29b-41d4-a716-446655440000" },
    });
  });

  it("returns clear 400 errors for invalid request data", async () => {
    const response = await request(createValidationTestApp())
      .post("/users/not-a-uuid")
      .query({ source: "desktop" })
      .send({ email: "not-an-email", name: "" });

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
    expect(response.body.error.message).toBe("Request validation failed");
    expect(response.body.error.details).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ path: "body.email" }),
        expect.objectContaining({ path: "query.source" }),
        expect.objectContaining({ path: "params.id" }),
      ]),
    );
  });
});
