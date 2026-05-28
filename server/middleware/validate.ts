import type { RequestHandler } from "express";
import type { ZodSchema } from "zod";
import { sendError } from "../lib/api-response";

export function validateBody<T>(schema: ZodSchema<T>): RequestHandler {
  return (req, res, next) => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      sendError(
        res,
        400,
        "VALIDATION_ERROR",
        "Request body validation failed",
        parsed.error.flatten(),
      );
      return;
    }
    req.body = parsed.data;
    next();
  };
}

export function validateQuery<T>(schema: ZodSchema<T>): RequestHandler {
  return (req, res, next) => {
    const parsed = schema.safeParse(req.query);
    if (!parsed.success) {
      sendError(
        res,
        400,
        "VALIDATION_ERROR",
        "Query validation failed",
        parsed.error.flatten(),
      );
      return;
    }
    // Express 4 treats req.query as read-only; stash parsed values on a
    // dedicated property so handlers can opt in without fighting the typings.
    (req as typeof req & { validatedQuery?: unknown }).validatedQuery =
      parsed.data;
    next();
  };
}

export function validateParams<T>(schema: ZodSchema<T>): RequestHandler {
  return (req, res, next) => {
    const parsed = schema.safeParse(req.params);
    if (!parsed.success) {
      sendError(
        res,
        400,
        "VALIDATION_ERROR",
        "Route parameter validation failed",
        parsed.error.flatten(),
      );
      return;
    }
    (req as typeof req & { validatedParams?: unknown }).validatedParams =
      parsed.data;
    next();
  };
}
