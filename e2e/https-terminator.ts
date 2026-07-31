import { createServer as createHttpsServer } from "node:https";
import { request as httpRequest } from "node:http";
import selfsigned from "selfsigned";

/**
 * TLS terminator for the production E2E harness. The built server issues
 * Secure session cookies, which a client will not store over plain HTTP, so
 * without a TLS hop the suite cannot hold a session at all. Deployments put a
 * proxy in front of the app for exactly this reason; this reproduces that hop
 * locally with a throwaway certificate instead of relaxing the cookie.
 */
const listenPort = Number(process.env.E2E_TLS_PORT ?? 5443);
const upstreamPort = Number(process.env.E2E_PORT ?? 5000);

const { private: key, cert } = selfsigned.generate(
  [{ name: "commonName", value: "127.0.0.1" }],
  {
    days: 1,
    keySize: 2048,
    extensions: [
      {
        name: "subjectAltName",
        altNames: [
          { type: 2, value: "localhost" },
          { type: 7, ip: "127.0.0.1" },
        ],
      },
    ],
  },
);

createHttpsServer({ key, cert }, (req, res) => {
  const upstream = httpRequest(
    {
      host: "127.0.0.1",
      port: upstreamPort,
      path: req.url,
      method: req.method,
      headers: {
        ...req.headers,
        "x-forwarded-proto": "https",
        "x-forwarded-for": "127.0.0.1",
      },
    },
    (upstreamRes) => {
      res.writeHead(upstreamRes.statusCode ?? 502, upstreamRes.headers);
      upstreamRes.pipe(res);
    },
  );
  upstream.on("error", (error) => {
    res.writeHead(502, { "content-type": "text/plain" });
    res.end(`upstream error: ${error.message}`);
  });
  req.pipe(upstream);
}).listen(listenPort, "127.0.0.1", () => {
  console.log(`[e2e] https terminator on ${listenPort} -> ${upstreamPort}`);
});
