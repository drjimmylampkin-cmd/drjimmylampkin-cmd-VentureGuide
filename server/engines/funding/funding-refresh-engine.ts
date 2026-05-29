import { z } from "zod";
import { eq, sql } from "drizzle-orm";
import { db } from "../../db";
import { fundingOptions } from "@shared/schema";
import type { AiProvenance } from "@shared/ai-provenance";
import { generateAiText } from "../ai/ai-gateway";
import { verifyPublicUrl } from "../../providers/source-verifier";

const fundingCandidateSchema = z.object({
  name: z.string().min(1).max(200),
  category: z.string().min(1).max(80),
  iconType: z.enum(["landmark", "credit-card", "pie-chart", "dollar"]),
  description: z.string().min(1).max(400),
  features: z.array(z.string().min(1)).min(1).max(8),
  ctaText: z.string().min(1).max(60),
  url: z.string().url().startsWith("http"),
  sourceAuthority: z.string().min(1),
});

export type FundingCandidate = z.infer<typeof fundingCandidateSchema>;

export interface FundingRefreshResult {
  added: number;
  rejected: number;
  unverified: number;
  errors: string[];
  provenance: AiProvenance;
}

function parseJsonArray(text: string): unknown {
  return JSON.parse(
    text
      .replace(/```json\n?/g, "")
      .replace(/```\n?/g, "")
      .trim(),
  );
}

const MIN_VERIFIED_TO_REFRESH = 5;

/**
 * Refresh the funding catalog using a candidate-then-verify workflow.
 *
 * AI proposes candidates. Each URL is independently checked via
 * verifyPublicUrl(). Only verified candidates are written to the DB.
 * If fewer than MIN_VERIFIED_TO_REFRESH candidates verify, the entire
 * refresh aborts — refusing to silently degrade the live catalog.
 */
export async function refreshFundingOptionsFromVerifiedCandidates(options: {
  verifier?: typeof verifyPublicUrl;
} = {}): Promise<FundingRefreshResult> {
  const verifier = options.verifier ?? verifyPublicUrl;
  const errors: string[] = [];

  const ai = await generateAiText({
    purpose: "funding_recommendation",
    system:
      "Generate candidate business funding options as JSON. Do not claim verification. " +
      "URLs will be independently checked before storage.",
    user:
      "Return a JSON array of up to 15 candidate funding options. Each item must have: " +
      "name, category, iconType (one of: landmark, credit-card, pie-chart, dollar), " +
      "description, features (array of short strings), ctaText, url, sourceAuthority.",
    temperature: 0.2,
    maxTokens: 4096,
    requireLive: true,
  });

  if (ai.provenance.aiMode !== "live" || !ai.text) {
    return {
      added: 0,
      rejected: 0,
      unverified: 0,
      errors: ["AI candidate generation is unavailable."],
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
        `Failed to parse AI funding candidates: ${
          error instanceof Error ? error.message : String(error)
        }`,
      ],
      provenance: ai.provenance,
    };
  }

  const candidates = z.array(fundingCandidateSchema).safeParse(parsed);
  if (!candidates.success) {
    return {
      added: 0,
      rejected: 0,
      unverified: 0,
      errors: ["AI funding candidates failed schema validation."],
      provenance: ai.provenance,
    };
  }

  const seen = new Set<string>();
  const verified: FundingCandidate[] = [];
  let rejected = 0;
  let unverified = 0;

  for (const candidate of candidates.data) {
    const key = `${candidate.name.toLowerCase()}|${candidate.url.toLowerCase()}`;
    if (seen.has(key)) {
      rejected++;
      errors.push(`Duplicate candidate rejected: ${candidate.name}`);
      continue;
    }
    seen.add(key);

    const verification = await verifier(candidate.url);
    if (verification.verificationStatus !== "verified") {
      unverified++;
      const detail =
        verification.statusCode !== undefined
          ? `status=${verification.statusCode}`
          : verification.error ?? "unknown";
      errors.push(`Unverified funding URL skipped: ${candidate.url} (${detail})`);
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
        `Too few verified funding candidates (${verified.length}) to safely refresh the live catalog.`,
      ],
      provenance: ai.provenance,
    };
  }

  await db.transaction(async (tx) => {
    for (const option of verified) {
      const existing = await tx
        .select({ id: fundingOptions.id })
        .from(fundingOptions)
        .where(eq(fundingOptions.name, option.name))
        .limit(1);

      if (existing.length > 0) {
        await tx
          .update(fundingOptions)
          .set({
            category: option.category,
            iconType: option.iconType,
            description: option.description,
            features: option.features,
            ctaText: option.ctaText,
            url: option.url,
            sourceAuthority: option.sourceAuthority,
            active: "true",
            updatedAt: sql`CURRENT_TIMESTAMP`,
          })
          .where(eq(fundingOptions.name, option.name));
      } else {
        await tx.insert(fundingOptions).values({
          name: option.name,
          category: option.category,
          iconType: option.iconType,
          description: option.description,
          features: option.features,
          ctaText: option.ctaText,
          url: option.url,
          sourceAuthority: option.sourceAuthority,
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
