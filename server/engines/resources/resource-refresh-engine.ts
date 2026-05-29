import { z } from "zod";
import { eq, sql } from "drizzle-orm";
import { db } from "../../db";
import { resources } from "@shared/schema";
import type { AiProvenance } from "@shared/ai-provenance";
import { generateAiText } from "../ai/ai-gateway";
import { verifyPublicUrl } from "../../providers/source-verifier";

const resourceCandidateSchema = z.object({
  title: z.string().min(1).max(200),
  type: z.enum(["Form", "Template", "Guide", "Tool"]),
  format: z.enum(["PDF", "DOCX", "Web"]),
  description: z.string().min(1).max(400),
  url: z.string().url().startsWith("http"),
  sourceAuthority: z.string().min(1),
});

export type ResourceCandidate = z.infer<typeof resourceCandidateSchema>;

export interface ResourceRefreshResult {
  added: number;
  rejected: number;
  unverified: number;
  errors: string[];
  provenance: AiProvenance;
}

const TRUSTED_DOMAINS = [
  "irs.gov",
  "sba.gov",
  "uspto.gov",
  "score.org",
  "grants.gov",
  "sam.gov",
  "ftc.gov",
  "sec.gov",
  "dol.gov",
  "treasury.gov",
  "usa.gov",
  "bls.gov",
  "census.gov",
];

const MIN_VERIFIED_TO_REFRESH = 8;

export function isTrustedResourceDomain(url: string): boolean {
  try {
    const hostname = new URL(url).hostname.toLowerCase();
    return TRUSTED_DOMAINS.some(
      (domain) => hostname === domain || hostname.endsWith(`.${domain}`),
    );
  } catch {
    return false;
  }
}

function parseJsonArray(text: string): unknown {
  return JSON.parse(
    text
      .replace(/```json\n?/g, "")
      .replace(/```\n?/g, "")
      .trim(),
  );
}

/**
 * Refresh the resource catalog using AI candidates + trusted-domain filter
 * + URL verification. Untrusted domains are rejected outright; trusted
 * domains are accepted only after verifyPublicUrl reports "verified."
 */
export async function refreshResourcesFromVerifiedCandidates(options: {
  verifier?: typeof verifyPublicUrl;
} = {}): Promise<ResourceRefreshResult> {
  const verifier = options.verifier ?? verifyPublicUrl;
  const errors: string[] = [];

  const ai = await generateAiText({
    purpose: "resource_discovery",
    system:
      "Generate candidate official business formation resources as JSON. Do not claim " +
      "verification. URLs will be independently checked.",
    user:
      "Return a JSON array of up to 20 candidate resources. Each item must have: " +
      "title, type (Form|Template|Guide|Tool), format (PDF|DOCX|Web), description, " +
      "url, sourceAuthority. Only suggest resources from official US government domains.",
    temperature: 0.2,
    maxTokens: 4096,
    requireLive: true,
  });

  if (ai.provenance.aiMode !== "live" || !ai.text) {
    return {
      added: 0,
      rejected: 0,
      unverified: 0,
      errors: ["AI resource candidate generation is unavailable."],
      provenance: ai.provenance,
    };
  }

  let parsed: unknown;
  try {
    parsed = parseJsonArray(ai.text);
  } catch (error) {
    return {
      added: 0,
      rejected: 0,
      unverified: 0,
      errors: [
        `Failed to parse AI resource candidates: ${
          error instanceof Error ? error.message : String(error)
        }`,
      ],
      provenance: ai.provenance,
    };
  }

  const candidates = z.array(resourceCandidateSchema).safeParse(parsed);
  if (!candidates.success) {
    return {
      added: 0,
      rejected: 0,
      unverified: 0,
      errors: ["AI resource candidates failed schema validation."],
      provenance: ai.provenance,
    };
  }

  const seenUrls = new Set<string>();
  const verified: ResourceCandidate[] = [];
  let rejected = 0;
  let unverified = 0;

  for (const candidate of candidates.data) {
    const lowerUrl = candidate.url.toLowerCase();
    if (seenUrls.has(lowerUrl)) {
      rejected++;
      errors.push(`Duplicate resource URL rejected: ${candidate.url}`);
      continue;
    }
    seenUrls.add(lowerUrl);

    if (!isTrustedResourceDomain(candidate.url)) {
      rejected++;
      errors.push(`Untrusted resource domain rejected: ${candidate.url}`);
      continue;
    }

    const verification = await verifier(candidate.url);
    if (verification.verificationStatus !== "verified") {
      unverified++;
      const detail =
        verification.statusCode !== undefined
          ? `status=${verification.statusCode}`
          : verification.error ?? "unknown";
      errors.push(`Unverified resource URL skipped: ${candidate.url} (${detail})`);
      continue;
    }

    verified.push(candidate);
  }

  if (verified.length < MIN_VERIFIED_TO_REFRESH) {
    return {
      added: 0,
      rejected,
      unverified,
      errors: [
        ...errors,
        `Too few verified resources (${verified.length}) to safely refresh the live catalog.`,
      ],
      provenance: ai.provenance,
    };
  }

  await db.transaction(async (tx) => {
    for (const resource of verified) {
      const existing = await tx
        .select({ id: resources.id })
        .from(resources)
        .where(eq(resources.title, resource.title))
        .limit(1);

      if (existing.length > 0) {
        await tx
          .update(resources)
          .set({
            type: resource.type,
            format: resource.format,
            description: resource.description,
            url: resource.url,
            sourceAuthority: resource.sourceAuthority,
            active: "true",
            updatedAt: sql`CURRENT_TIMESTAMP`,
          })
          .where(eq(resources.title, resource.title));
      } else {
        await tx.insert(resources).values({
          title: resource.title,
          type: resource.type,
          format: resource.format,
          description: resource.description,
          url: resource.url,
          sourceAuthority: resource.sourceAuthority,
          active: "true",
        });
      }
    }
  });

  return {
    added: verified.length,
    rejected,
    unverified,
    errors,
    provenance: ai.provenance,
  };
}
