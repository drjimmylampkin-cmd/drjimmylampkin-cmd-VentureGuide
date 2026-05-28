import express, { type Request, type Response } from "express";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { sendError, sendOk } from "../server/lib/api-response";

function appWith(handler: (req: Request, res: Response) => void) {
  const app = express();
  app.use((req, _res, next) => {
    (req as Request & { requestId?: string }).requestId = "req_test";
    next();
  });
  app.get("/x", handler);
  return app;
}

describe("api response envelope", () => {
  it("wraps successful responses in the ok envelope", async () => {
    const app = appWith((_req, res) => {
      sendOk(res, { value: 1 });
    });
    const response = await request(app).get("/x");
    expect(response.status).toBe(200);
    expect(response.body.ok).toBe(true);
    expect(response.body.data).toEqual({ value: 1 });
    expect(response.body.meta.requestId).toBe("req_test");
    expect(typeof response.body.meta.timestamp).toBe("string");
  });

  it("wraps error responses in the failure envelope", async () => {
    const app = appWith((_req, res) => {
      sendError(res, 404, "NOT_FOUND", "Missing", { id: 42 });
    });
    const response = await request(app).get("/x");
    expect(response.status).toBe(404);
    expect(response.body.ok).toBe(false);
    expect(response.body.error.code).toBe("NOT_FOUND");
    expect(response.body.error.message).toBe("Missing");
    expect(response.body.error.details).toEqual({ id: 42 });
    expect(response.body.meta.requestId).toBe("req_test");
  });

  it("omits details when not provided", async () => {
    const app = appWith((_req, res) => {
      sendError(res, 401, "UNAUTHORIZED", "no auth");
    });
    const response = await request(app).get("/x");
    expect(response.status).toBe(401);
    expect(response.body.error.details).toBeUndefined();
  });

  it("allows custom success status codes", async () => {
    const app = appWith((_req, res) => {
      sendOk(res, { created: true }, 201);
    });
    const response = await request(app).get("/x");
    expect(response.status).toBe(201);
    expect(response.body.data).toEqual({ created: true });
  });
});
