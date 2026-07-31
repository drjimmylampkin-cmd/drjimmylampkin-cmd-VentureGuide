#!/usr/bin/env node

import { readFileSync } from "node:fs";

const args = Object.fromEntries(
  process.argv.slice(2).map((argument) => {
    const separator = argument.indexOf("=");
    if (!argument.startsWith("--") || separator < 0) {
      throw new Error(`Invalid argument: ${argument}`);
    }
    return [argument.slice(2, separator), argument.slice(separator + 1)];
  }),
);

const expectedSha = String(args["expected-sha"] || "").trim().toLowerCase();
const prPath = String(args["pr-json"] || "").trim();

function fail(message) {
  console.error(`Evidence claim verification failed: ${message}`);
  process.exit(1);
}

if (!/^[0-9a-f]{40}$/.test(expectedSha)) {
  fail("expected-sha must be an exact 40-character lowercase commit SHA");
}
if (!prPath) fail("pr-json is required");

const payload = JSON.parse(readFileSync(prPath, "utf8"));
const pullRequest = payload.pull_request ?? payload;
const headSha = String(pullRequest?.head?.sha || "").trim().toLowerCase();
if (headSha !== expectedSha) {
  fail(`PR head is ${headSha || "missing"}, not candidate ${expectedSha}`);
}

const rawText = `${pullRequest.title || ""}\n${pullRequest.body || ""}`;
const text = rawText.replace(/<!--[\s\S]*?-->/g, "");

function field(name) {
  const match = text.match(new RegExp(`^${name}\\s*:\\s*(.+?)\\s*$`, "im"));
  return match?.[1]?.trim() ?? "";
}

const status = field("Evidence status").toLowerCase();
const candidateSha = field("Candidate SHA").toLowerCase();
const localVerification = field("Local verification");
const ciRun = field("CI run");
const stagingEvidence = field("Staging evidence");
const productionEvidence = field("Production evidence");

const statuses = [
  "implemented_in_source",
  "locally_tested",
  "ci_verified",
  "staging_verified",
  "production_verified",
];
const level = statuses.indexOf(status);
if (level < 0) fail(`Evidence status must be one of: ${statuses.join(", ")}`);
if (candidateSha !== expectedSha) {
  fail(`Candidate SHA field must equal the current PR head ${expectedSha}`);
}

const absent = (value) =>
  !value || /^(?:n\/a|none|not run|pending(?: manual dispatch)?)$/i.test(value);

if (level >= 1 && absent(localVerification)) {
  fail("locally_tested and higher require a concrete Local verification command and result");
}

const actionsRun = /^https:\/\/github\.com\/[^/]+\/[^/]+\/actions\/runs\/\d+(?:\/attempts\/\d+)?$/;
if (level >= 2 && !actionsRun.test(ciRun)) {
  fail("ci_verified and higher require an immutable GitHub Actions run URL");
}

function immutableEvidence(value, label) {
  if (absent(value)) fail(`${label} is required for status ${status}`);
  let url;
  try {
    url = new URL(value);
  } catch {
    fail(`${label} must be an absolute URL`);
  }
  const immutable =
    /\/actions\/runs\/\d+/.test(url.pathname) ||
    /\/releases\/tag\//.test(url.pathname) ||
    value.toLowerCase().includes(expectedSha);
  if (!immutable) {
    fail(`${label} must identify an immutable run, release, artifact, or exact candidate SHA`);
  }
}

if (level >= 3) immutableEvidence(stagingEvidence, "Staging evidence");
if (level >= 4) immutableEvidence(productionEvidence, "Production evidence");

const finalStateClaim =
  /\b(?:complete|production[- ]ready|fully operational|operational end[- ]to[- ]end|end[- ]to[- ]end)\b/i;
if (finalStateClaim.test(text) && status !== "production_verified") {
  fail("a final-state product or release claim requires production_verified evidence");
}

console.log(
  `Evidence claim verified: status=${status} candidate=${expectedSha} PR=#${pullRequest.number ?? "unknown"}`,
);
