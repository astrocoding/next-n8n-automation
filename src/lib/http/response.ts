import { NextResponse } from "next/server";

export interface PaginationMeta {
  page: number;
  limit: number;
  totalItems: number;
  totalPages: number;
  [key: string]: unknown;
}

export interface ApiResponse<T = unknown> {
  statusCode: number;
  status: string;
  message: string;
  data?: T;
  meta?: PaginationMeta;
}

export function apiSuccess<T>(
  data: T,
  message = "Operation completed successfully.",
  statusCode = 200,
  meta?: PaginationMeta
): NextResponse<ApiResponse<T>> {
  const body: ApiResponse<T> = {
    statusCode,
    status: statusCode >= 200 && statusCode < 300 ? "OK" : "SUCCESS",
    message,
    data,
    ...(meta ? { meta } : {}),
  };

  return NextResponse.json(body, { status: statusCode });
}
