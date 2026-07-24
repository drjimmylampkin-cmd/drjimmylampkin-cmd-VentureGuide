#!/usr/bin/env tsx

const baseUrl = process.env.SMOKE_BASE_URL;
const username = process.env.SMOKE_ADMIN_USERNAME;
const password = process.env.SMOKE_ADMIN_PASSWORD;
const timeoutMs = Number(process.env.SMOKE_ASYNC_TIMEOUT_MS ?? 120_000);
const pollMs = Number(process.env.SMOKE_ASYNC_POLL_MS ?? 2_000);

if (!baseUrl) throw new Error("SMOKE_BASE_URL is required");
if (!username || !password) {
  throw new Error("SMOKE_ADMIN_USERNAME and SMOKE_ADMIN_PASSWORD are required");
}

const origin = new URL(baseUrl).origin;

function url(path: string): string {
  return new URL(path, baseUrl).toString();
}

async function parseJson(response: Response): Promise<any> {
  const text = await response.text();
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(`${response.url} returned non-JSON content: ${text.slice(0, 300)}`);
  }
}

const login = await fetch(url("/api/auth/login"), {
  method: "POST",
  headers: { "Content-Type": "application/json", Origin: origin },
  body: JSON.stringify({ username, password }),
});
if (!login.ok) {
  throw new Error(`Login failed with HTTP ${login.status}: ${JSON.stringify(await parseJson(login))}`);
}
const cookie = login.headers.get("set-cookie")?.split(";")[0];
if (!cookie) throw new Error("Login succeeded but did not return a session cookie");

const workflowResponse = await fetch(url("/api/workflows/run"), {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    Cookie: cookie,
    Origin: origin,
  },
  body: JSON.stringify({
    workflow: "business_launch",
    mode: "async",
    shadowMl: true,
    input: {
      businessName: "VentureGuide Production Smoke LLC",
      stateAbbr: "NV",
      entityType: "LLC",
      industry: "Professional Services",
      city: "Las Vegas",
      county: "Clark",
      owners: [{ name: "Smoke Owner", ownershipPercent: 100 }],
      hasEmployees: false,
      sellsTaxableGoods: false,
      hasPhysicalLocation: false,
      servesFood: false,
      providesProfessionalServices: true,
      profile: {
        businessStage: "operating",
        monthlyRevenue: 25_000,
        creditScoreRange: "good",
        fundingNeed: 40_000,
        preferredCategories: ["microloan"],
      },
      options: [
        {
          id: 1,
          name: "Production Smoke Microloan",
          category: "microloan",
          description: "Small-business working capital for operating companies.",
          features: ["startup friendly", "working capital"],
        },
      ],
    },
  }),
});
const acceptedBody = await parseJson(workflowResponse);
if (workflowResponse.status !== 202 || acceptedBody?.ok !== true) {
  throw new Error(
    `Async workflow was not accepted: HTTP ${workflowResponse.status} ${JSON.stringify(acceptedBody)}`,
  );
}

const jobId = acceptedBody?.data?.jobId;
if (typeof jobId !== "string" || !jobId) {
  throw new Error(`Async workflow did not return a job ID: ${JSON.stringify(acceptedBody)}`);
}

const started = Date.now();
let observedRunning = false;
let finalJob: any;
while (Date.now() - started < timeoutMs) {
  const jobResponse = await fetch(url(`/api/jobs/${encodeURIComponent(jobId)}`), {
    headers: { Cookie: cookie },
  });
  const body = await parseJson(jobResponse);
  if (!jobResponse.ok) {
    throw new Error(`Job status failed with HTTP ${jobResponse.status}: ${JSON.stringify(body)}`);
  }
  const job = body?.data ?? body;
  if (job?.status === "running") observedRunning = true;
  if (["completed", "failed", "cancelled"].includes(job?.status)) {
    finalJob = job;
    break;
  }
  await new Promise((resolve) => setTimeout(resolve, pollMs));
}

if (!finalJob) {
  throw new Error(`Job ${jobId} did not finish within ${timeoutMs}ms`);
}
if (finalJob.status !== "completed") {
  throw new Error(`Job ${jobId} ended as ${finalJob.status}: ${finalJob.error ?? "unknown error"}`);
}
if (!Number.isInteger(finalJob.attempts) || finalJob.attempts < 1) {
  throw new Error(`Job ${jobId} did not record a processing attempt`);
}

const workflowResult = finalJob.result;
if (!workflowResult?.ok || !Array.isArray(workflowResult.results)) {
  throw new Error(`Job ${jobId} has an invalid workflow result: ${JSON.stringify(workflowResult)}`);
}
const failedTasks = workflowResult.results.filter((result: any) => result?.ok !== true);
if (failedTasks.length > 0) {
  throw new Error(`Job ${jobId} contains failed microtasks: ${JSON.stringify(failedTasks)}`);
}

console.log(
  JSON.stringify({
    ok: true,
    jobId,
    status: finalJob.status,
    attempts: finalJob.attempts,
    observedRunning,
    tasks: workflowResult.results.map((result: any) => result.task),
  }),
);
