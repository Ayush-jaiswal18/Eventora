import type { ErrorRequestHandler, Request } from "express";
import { ZodError } from "zod";
import { AppError } from "../utils/app-error.js";

function getErrorCode(error: unknown): string | undefined {
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    typeof error.code === "string" &&
    /^[A-Z][A-Z0-9_]{0,39}$/.test(error.code)
  ) {
    return error.code;
  }
  return undefined;
}

function getSafeDiagnosticMessage(error: unknown): string {
  if (!(error instanceof Error)) {
    return "Unknown error";
  }

  const lastLine = error.message.split(/\r?\n/).filter(Boolean).at(-1);
  return (lastLine ?? error.message)
    .replace(
      /\b(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?):\/\/[^\s"'`]+/gi,
      "[redacted connection URL]",
    )
    .replace(
      /\b(database_url|password|passwd|username|user|token|secret)\s*([=:])\s*("[^"]*"|'[^']*'|[^\s,;&]+)/gi,
      "$1$2[redacted]",
    )
    .slice(0, 500);
}

function logServerError(
  error: unknown,
  request: Pick<Request, "method" | "path">,
): void {
  const record = {
    event: "http_request_error",
    method: request.method,
    path: request.path,
    errorName:
      error instanceof Error ? error.name.slice(0, 100) : "UnknownError",
    errorCode: getErrorCode(error),
    message: getSafeDiagnosticMessage(error),
  };
  console.error(JSON.stringify(record));
}

export const errorMiddleware: ErrorRequestHandler = (
  error: unknown,
  req,
  res,
  _next,
) => {
  if (error instanceof ZodError) {
    res.status(400).json({
      success: false,
      error: {
        message: "Request validation failed",
        details: error.issues.map((issue) => ({
          path: issue.path.map(String).join("."),
          message: issue.message,
        })),
      },
    });
    return;
  }

  if (error instanceof AppError) {
    if (error.statusCode >= 500) {
      logServerError(error, req);
    }

    res.status(error.statusCode).json({
      success: false,
      error: {
        message:
          error.statusCode >= 500 ? "Internal server error" : error.message,
      },
    });
    return;
  }

  logServerError(error, req);

  res.status(500).json({
    success: false,
    error: { message: "Internal server error" },
  });
};
