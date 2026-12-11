import request from "supertest";
import { describe, expect, it } from "@jest/globals";
import app from "./app.js";

describe("GET /health", () => {
  it("returns a successful API health response", async () => {
    const response = await request(app).get("/health");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      success: true,
      message: "Event Booking API is running!",
    });
  });

  describe("unknown routes", () => {
    it("returns a JSON 404 response", async () => {
      const response = await request(app).get("/missing");

      expect(response.status).toBe(404);
      expect(response.body).toEqual({
        success: false,
        error: { message: "Route not found" },
      });
    });
  });
});
