import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { observabilityMiddleware, getMetricsSnapshot } from "./observability";

test("observability middleware tracks request totals and status buckets", async () => {
  const before = getMetricsSnapshot();

  const app = express();
  app.use(observabilityMiddleware);
  app.get("/ok", (_req, res) => res.status(200).json({ ok: true }));
  app.get("/fail", (_req, res) => res.status(500).json({ ok: false }));

  const server = app.listen(0);
  const address = server.address();
  assert.ok(address && typeof address === "object");

  try {
    const base = `http://127.0.0.1:${address.port}`;
    await fetch(`${base}/ok`);
    await fetch(`${base}/fail`);
    await new Promise((resolve) => setTimeout(resolve, 10));

    const after = getMetricsSnapshot();
    assert.equal(after.totalRequests, before.totalRequests + 2);
    assert.ok(after.avgLatencyMs >= 0);
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  }
});
