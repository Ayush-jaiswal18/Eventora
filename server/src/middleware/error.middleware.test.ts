import { describe, expect, it, jest } from "@jest/globals";
import express from "express";
import request from "supertest";
import { errorMiddleware } from "./error.middleware.js";

describe("errorMiddleware", () => {
  it("does not expose internal error details in production", async () => {
    const testApp = express();
    testApp.get("/failure", (_req, _res, next) => {
      next(new Error("database connection secret"));
    });
    testApp.use(errorMiddleware);

    const previousNodeEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = "production";
    const consoleError = jest
      .spyOn(console, "error")
      .mockImplementation(() => undefined);

    try {
      const response = await request(testApp).get("/failure");

      expect(response.status).toBe(500);
      expect(response.body).toEqual({
        success: false,
        error: { message: "Internal server error" },
      });
      expect(JSON.stringify(response.body)).not.toContain(
        "database connection secret",
      );
    } finally {
      consoleError.mockRestore();
      if (previousNodeEnv === undefined) {
        delete process.env.NODE_ENV;
      } else {
        process.env.NODE_ENV = previousNodeEnv;
      }
    }
  });

  it("logs safe diagnostics and hides raw database errors in development", async () => {
    const testApp = express();
    const consoleError = jest
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    const previousNodeEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = "development";

    testApp.get("/failure", (_req, _res, next) => {
      next(
        Object.assign(
          new Error(
            "Transaction API error: Unable to start a transaction in the given time.\npostgresql://dbuser:dbpass@db.example/app password=do-not-log",
          ),
          { code: "P2028" },
        ),
      );
    });
    testApp.use(errorMiddleware);

    try {
      const response = await request(testApp).get("/failure");
      const logs = consoleError.mock.calls.flat().join(" ");

      expect(response.status).toBe(500);
      expect(response.body).toEqual({
        success: false,
        error: { message: "Internal server error" },
      });
      expect(logs).toContain('"errorCode":"P2028"');
      expect(logs).toContain("[redacted connection URL]");
      expect(logs).not.toContain("dbpass");
      expect(logs).not.toContain("do-not-log");
    } finally {
      consoleError.mockRestore();
      if (previousNodeEnv === undefined) {
        delete process.env.NODE_ENV;
      } else {
        process.env.NODE_ENV = previousNodeEnv;
      }
    }
  });
});
