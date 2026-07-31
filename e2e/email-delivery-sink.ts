import { createServer } from "node:http";

/**
 * Local stand-in for the production email delivery webhook, used only by
 * playwright.production.config.ts. Registration fails closed with
 * 503 EMAIL_DELIVERY_UNAVAILABLE when no delivery endpoint is configured, so
 * without this the production E2E suite cannot get past its first test. The
 * server keeps the fail-closed behaviour intact and simply gives the outbox a
 * real endpoint to post to; delivered payloads are exposed on /messages so a
 * test can read a verification link.
 */
const port = Number(process.env.E2E_EMAIL_SINK_PORT ?? 5099);
const messages: unknown[] = [];

const server = createServer((req, res) => {
  const url = req.url ?? "/";

  if (req.method === "GET" && url.startsWith("/health")) {
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ ok: true, delivered: messages.length }));
    return;
  }

  if (req.method === "GET" && url.startsWith("/messages")) {
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ messages }));
    return;
  }

  if (req.method === "POST") {
    const chunks: Buffer[] = [];
    req.on("data", (chunk: Buffer) => chunks.push(chunk));
    req.on("end", () => {
      const raw = Buffer.concat(chunks).toString("utf8");
      try {
        messages.push(JSON.parse(raw));
      } catch {
        messages.push({ raw });
      }
      res.writeHead(202, { "content-type": "application/json" });
      res.end(JSON.stringify({ accepted: true }));
    });
    return;
  }

  res.writeHead(404, { "content-type": "application/json" });
  res.end(JSON.stringify({ error: "not found" }));
});

server.listen(port, "127.0.0.1", () => {
  console.log(`[e2e] email delivery sink listening on ${port}`);
});
