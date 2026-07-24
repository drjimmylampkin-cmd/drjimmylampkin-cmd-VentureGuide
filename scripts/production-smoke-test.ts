#!/usr/bin/env tsx

const baseUrl = process.env.SMOKE_BASE_URL;
const expectedRelease = process.env.EXPECTED_RELEASE_SHA;
const adminUsername = process.env.SMOKE_ADMIN_USERNAME;
const adminPassword = process.env.SMOKE_ADMIN_PASSWORD;
const workerUrls = (process.env.SMOKE_WORKER_URLS ?? "")
  .split(",")
  .map((value) => value.trim())
  .filter(Boolean);
const mlUrl = process.env.SMOKE_ML_URL;
const mlToken = process.env.SMOKE_ML_TOKEN;

if (!baseUrl) throw new Error("SMOKE_BASE_URL is required");
const origin = new URL(baseUrl).origin;

function url(path: string): string {
  return new URL(path, baseUrl).toString();
}

async function json(response: Response): Promise<any> {
  const text = await response.text();
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(`${response.url} returned non-JSON content: ${text.slice(0, 300)}`);
  }
}

async function checkPublic(path: string): Promise<any> {
  const response = await fetch(url(path), { redirect: "follow" });
  if (!response.ok) throw new Error(`${path} failed with HTTP ${response.status}`);
  console.log(`OK ${path} ${response.status}`);
  const contentType = response.headers.get("content-type") ?? "";
  return contentType.includes("application/json") ? json(response) : null;
}

const health = await checkPublic("/api/health");
const ready = await checkPublic("/api/ready");
await checkPublic("/privacy");
await checkPublic("/terms");
await checkPublic("/acceptable-use");

if (health?.status !== "ok" || ready?.status !== "ready") {
  throw new Error(`Application is not healthy: ${JSON.stringify({ health, ready })}`);
}

if (expectedRelease) {
  for (const payload of [health, ready]) {
    if (payload?.releaseSha !== expectedRelease) {
      throw new Error(
        `Release mismatch: expected ${expectedRelease}, received ${payload?.releaseSha ?? "missing"}`,
      );
    }
  }
  console.log(`OK release ${expectedRelease}`);
}

let cookie: string | undefined;
if (adminUsername && adminPassword) {
  const login = await fetch(url("/api/auth/login"), {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: origin },
    body: JSON.stringify({ username: adminUsername, password: adminPassword }),
  });
  if (!login.ok) throw new Error(`Admin login failed with HTTP ${login.status}`);
  cookie = login.headers.get("set-cookie")?.split(";")[0];
  if (!cookie) throw new Error("Admin login did not return a session cookie");

  for (const path of [
    "/api/metrics.prom",
    "/api/admin/jobs",
    "/api/admin/jobs/metrics",
    "/api/admin/ml/health",
  ]) {
    const response = await fetch(url(path), { headers: { Cookie: cookie } });
    if (!response.ok) throw new Error(`${path} failed with HTTP ${response.status}`);
    console.log(`OK ${path} ${response.status}`);
  }
}

for (const workerUrl of workerUrls) {
  for (const path of ["/health", "/ready", "/metrics"]) {
    const response = await fetch(new URL(path, workerUrl));
    if (!response.ok) {
      throw new Error(`Worker ${workerUrl}${path} failed with HTTP ${response.status}`);
    }
    console.log(`OK worker ${workerUrl}${path} ${response.status}`);
  }
}

if (mlUrl) {
  for (const path of ["/health", "/ready"]) {
    const response = await fetch(new URL(path, mlUrl));
    if (!response.ok) throw new Error(`ML ${path} failed with HTTP ${response.status}`);
    console.log(`OK ML ${path} ${response.status}`);
  }

  if (mlToken) {
    const prediction = await fetch(new URL("/predict", mlUrl), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${mlToken}`,
      },
      body: JSON.stringify({
        purpose: "funding_readiness",
        shadow: true,
        features: {
          monthlyRevenue: 25_000,
          fundingNeed: 40_000,
          creditScoreRange: "good",
          businessStage: "growth",
          yearsOperating: 3,
        },
      }),
    });
    const payload = await json(prediction);
    if (!prediction.ok || payload?.ok !== true || !payload?.challenger) {
      throw new Error(`ML prediction verification failed: ${JSON.stringify(payload)}`);
    }
    console.log(`OK ML prediction ${payload.model_version}`);
  }
}

console.log(
  JSON.stringify({
    ok: true,
    releaseSha: health.releaseSha,
    adminVerified: Boolean(cookie),
    workersVerified: workerUrls.length,
    mlVerified: Boolean(mlUrl),
  }),
);
