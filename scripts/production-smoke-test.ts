const baseUrl = process.env.SMOKE_BASE_URL;

if (!baseUrl) {
  throw new Error("SMOKE_BASE_URL is required");
}

const endpoints = [
  "/api/health",
  "/api/ready",
  "/api/metrics.prom",
  "/privacy",
  "/terms",
  "/acceptable-use",
];

async function check(path: string) {
  const url = new URL(path, baseUrl).toString();
  const res = await fetch(url);

  if (!res.ok) {
    throw new Error(`${path} failed with HTTP ${res.status}`);
  }

  console.log(`OK ${path} ${res.status}`);
}

for (const endpoint of endpoints) {
  await check(endpoint);
}
