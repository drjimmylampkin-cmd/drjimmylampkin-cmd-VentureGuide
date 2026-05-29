import express from "express";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import {
  validateBody,
  validateParams,
  validateQuery,
} from "../server/middleware/validate";
import { sendOk } from "../server/lib/api-response";

function makeApp() {
  const app = express();
  app.use(express.json());
  return app;
}

describe("validate middleware", () => {
  it("rejects invalid body with VALIDATION_ERROR", async () => {
    const app = makeApp();
    const schema = z.object({ name: z.string().min(1) });
    app.post("/x", validateBody(schema), (_req, res) => {
      sendOk(res, { ok: true });
    });

    const response = await request(app).post("/x").send({ name: "" });
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("passes parsed body to handlers", async () => {
    const app = makeApp();
    const schema = z.object({
      stateAbbr: z.string().transform((v) => v.toUpperCase()),
    });
    app.post("/x", validateBody(schema), (req, res) => {
      sendOk(res, req.body);
    });

    const response = await request(app).post("/x").send({ stateAbbr: "ca" });
    expect(response.status).toBe(200);
    expect(response.body.data.stateAbbr).toBe("CA");
  });

  it("stashes parsed query on validatedQuery", async () => {
    const app = makeApp();
    const schema = z.object({ n: z.coerce.number().int() });
    app.get("/x", validateQuery(schema), (req, res) => {
      const validated = (req as typeof req & { validatedQuery?: { n: number } })
        .validatedQuery;
      sendOk(res, validated ?? {});
    });

    const response = await request(app).get("/x?n=42");
    expect(response.status).toBe(200);
    expect(response.body.data.n).toBe(42);
  });

  it("rejects invalid params with VALIDATION_ERROR", async () => {
    const app = makeApp();
    const schema = z.object({ id: z.coerce.number().int().positive() });
    app.get("/x/:id", validateParams(schema), (_req, res) => {
      sendOk(res, { ok: true });
    });

    const response = await request(app).get("/x/abc");
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
  });
});
