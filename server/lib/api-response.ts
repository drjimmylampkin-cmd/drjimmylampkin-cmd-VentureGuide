import type { Response } from "express";

export type ApiErrorCode =
  | "BAD_REQUEST"
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "RATE_LIMITED"
  | "VALIDATION_ERROR"
  | "INTERNAL_ERROR"
  | "SERVICE_DEGRADED";

export interface ApiMeta {
  requestId?: string;
  timestamp: string;
  degraded?: boolean;
  provenance?: Record<string, unknown>;
  warnings?: string[];
}

export interface ApiSuccess<T> {
  ok: true;
  data: T;
  meta: ApiMeta;
}

export interface ApiFailure {
  ok: false;
  error: {
    code: ApiErrorCode;
    message: string;
    details?: unknown;
  };
  meta: ApiMeta;
}

function requestIdFromResponse(res: Response): string | undefined {
  const req = res.req as typeof res.req & { requestId?: string };
  return req?.requestId;
}

export function sendOk<T>(
  res: Response,
  data: T,
  status = 200,
  meta: Partial<ApiMeta> = {},
): Response<ApiSuccess<T>> {
  return res.status(status).json({
    ok: true,
    data,
    meta: {
      requestId: requestIdFromResponse(res),
      timestamp: new Date().toISOString(),
      ...meta,
    },
  });
}

export function sendError(
  res: Response,
  status: number,
  code: ApiErrorCode,
  message: string,
  details?: unknown,
  meta: Partial<ApiMeta> = {},
): Response<ApiFailure> {
  return res.status(status).json({
    ok: false,
    error: {
      code,
      message,
      ...(details === undefined ? {} : { details }),
    },
    meta: {
      requestId: requestIdFromResponse(res),
      timestamp: new Date().toISOString(),
      ...meta,
    },
  });
}
