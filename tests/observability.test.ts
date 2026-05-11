import express from "express";
import { describe, expect, it } from "vitest";

import {
  observabilityMiddleware,
  getMetricsSnapshot,
} from "../server/observability";

function startServer(): Promise<{ url: string; close: () => Promise<void> }> {
  return new Promise((resolve, reject) => {
    const app = express();
    app.use(observabilityMiddleware);
    app.get("/ok", (_req, res) => res.status(200).json({ ok: true }));
    app.get("/fail", (_req, res) => res.status(500).json({ ok: false }));
    const server = app.listen(0, () => {
      const address = server.address();
      if (address && typeof address === "object") {
        resolve({
          url: `http://127.0.0.1:${address.port}`,
          close: () =>
            new Promise<void>((closeResolve, closeReject) => {
              server.close((err) => (err ? closeReject(err) : closeResolve()));
            }),
        });
      } else {
        reject(new Error("Failed to determine server address"));
      }
    });
  });
}

describe("observabilityMiddleware", () => {
  it("tracks total request counts and latency", async () => {
    const before = getMetricsSnapshot();
    const { url, close } = await startServer();
    try {
      await fetch(`${url}/ok`);
      await fetch(`${url}/fail`);
      // The middleware records on `res.finish`, which fires after the response
      // is fully flushed. A short wait lets that listener run.
      await new Promise((resolve) => setTimeout(resolve, 20));

      const after = getMetricsSnapshot();
      expect(after.totalRequests).toBe(before.totalRequests + 2);
      expect(after.avgLatencyMs).toBeGreaterThanOrEqual(0);
    } finally {
      await close();
    }
  });
});
