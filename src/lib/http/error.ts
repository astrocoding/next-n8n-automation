import { NextResponse } from "next/server";

export type ErrorCode =
  | "BAD_REQUEST"
  | "VALIDATION_ERROR"
  | "AUTH_INVALID_CREDENTIALS"
  | "AUTH_REQUIRED"
  | "ACCESS_TOKEN_EXPIRED"
  | "SESSION_EXPIRED"
  | "SESSION_REVOKED"
  | "ACCOUNT_INACTIVE"
  | "ACCOUNT_BLOCKED"
  | "FORBIDDEN"
  | "RESOURCE_NOT_FOUND"
  | "EMAIL_ALREADY_EXISTS"
  | "PAYLOAD_TOO_LARGE"
  | "RATE_LIMITED"
  | "INTERNAL_ERROR";

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: ErrorCode;
  public readonly fieldErrors?: Record<string, string[]>;

  constructor(
    statusCode: number,
    code: ErrorCode,
    message: string,
    fieldErrors?: Record<string, string[]>
  ) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.code = code;
    this.fieldErrors = fieldErrors;
  }
}

const ERROR_NAMES: Record<number, string> = {
  400: "Bad Request",
  401: "Unauthorized",
  403: "Forbidden",
  404: "Not Found",
  409: "Conflict",
  413: "Payload Too Large",
  422: "Unprocessable Entity",
  429: "Too Many Requests",
  500: "Internal Server Error",
};

export interface ApiErrorResponseBody {
  statusCode: number;
  error: string;
  code: ErrorCode;
  message: string;
  fieldErrors?: Record<string, string[]>;
}

export function apiError(
  statusCode: number,
  code: ErrorCode,
  message: string,
  fieldErrors?: Record<string, string[]>
): NextResponse<ApiErrorResponseBody> {
  const errorName = ERROR_NAMES[statusCode] ?? "Error";
  return NextResponse.json(
    {
      statusCode,
      error: errorName,
      code,
      message,
      ...(fieldErrors ? { fieldErrors } : {}),
    },
    { status: statusCode }
  );
}

export function handleRouteError(error: unknown): NextResponse<ApiErrorResponseBody> {
  if (error instanceof AppError) {
    return apiError(error.statusCode, error.code, error.message, error.fieldErrors);
  }

  console.error("Unhandled API Error:", error);
  return apiError(
    500,
    "INTERNAL_ERROR",
    "An unexpected error occurred. Please try again later."
  );
}
