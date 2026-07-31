import type { AiAgentName } from "@shared/ai-contracts";
import { aiAgentNameSchema } from "@shared/ai-contracts";
import {
  generateBusinessNames,
  nameGeneratorInputSchema,
} from "../engines/naming/name-generator-engine";
import { refreshFundingOptionsFromVerifiedCandidates } from "../engines/funding/funding-refresh-engine";
import { refreshResourcesFromVerifiedCandidates } from "../engines/resources/resource-refresh-engine";
import { generateTutorReply } from "../engines/tutor/tutor-engine";

export { aiAgentNameSchema };

export interface AgentRunResult<T = unknown> {
  success: boolean;
  agent: AiAgentName;
  data?: T;
  error?: string;
  durationMs: number;
  warnings: string[];
  provenance?: unknown;
}

export interface AgentDefinition {
  name: AiAgentName;
  label: string;
  description: string;
  requiresAdmin: boolean;
  run(input: unknown): Promise<AgentRunResult>;
}

async function timed<T>(
  agent: AiAgentName,
  fn: () => Promise<{
    data?: T;
    warnings?: string[];
    provenance?: unknown;
  }>,
): Promise<AgentRunResult<T>> {
  const startedAt = Date.now();
  try {
    const result = await fn();
    return {
      success: true,
      agent,
      data: result.data,
      warnings: result.warnings ?? [],
      provenance: result.provenance,
      durationMs: Date.now() - startedAt,
    };
  } catch (error) {
    return {
      success: false,
      agent,
      error: error instanceof Error ? error.message : String(error),
      warnings: [],
      durationMs: Date.now() - startedAt,
    };
  }
}

export const agentRegistry: Record<AiAgentName, AgentDefinition> = {
  naming: {
    name: "naming",
    label: "Business Naming Agent",
    description: "Generates and validates low-risk business names.",
    requiresAdmin: false,
    async run(input) {
      return timed("naming", async () => {
        const parsed = nameGeneratorInputSchema.parse(
          (input as { data?: unknown } | undefined)?.data ?? input,
        );
        const payload = input as
          | { isPro?: boolean; userId?: string }
          | undefined;
        const isPro = Boolean(payload?.isPro);
        if (!payload?.userId) {
          throw new Error("Naming agent requires an authenticated user.");
        }
        const data = await generateBusinessNames({
          data: parsed,
          isPro,
          userId: payload.userId,
        });
        return {
          data,
          warnings: data.warnings,
          provenance: data.provenance,
        };
      });
    },
  },

  tutor: {
    name: "tutor",
    label: "AI Tutor Agent",
    description: "Provides structured business learning support.",
    requiresAdmin: false,
    async run(input) {
      return timed("tutor", async () => {
        const payload = input as {
          topic?: string;
          skillLevel?: string;
          goal?: string;
          history?: Array<{ role: "user" | "assistant"; content: string }>;
          userMessage?: string;
          userId?: string;
        };
        if (!payload.topic || !payload.userMessage) {
          throw new Error("Tutor agent requires topic and userMessage.");
        }
        if (!payload.userId) {
          throw new Error("Tutor agent requires an authenticated user.");
        }
        const result = await generateTutorReply({
          userId: payload.userId,
          topic: payload.topic,
          skillLevel: payload.skillLevel ?? "beginner",
          goal: payload.goal,
          history: payload.history ?? [],
          userMessage: payload.userMessage,
        });
        return {
          data: result,
          warnings: result.provenance.warnings,
          provenance: result.provenance,
        };
      });
    },
  },

  funding_refresh: {
    name: "funding_refresh",
    label: "Funding Refresh Agent",
    description:
      "Refreshes the funding catalog. AI proposes candidates; URLs are verified before any DB write.",
    requiresAdmin: true,
    async run() {
      return timed("funding_refresh", async () => {
        const data = await refreshFundingOptionsFromVerifiedCandidates();
        return {
          data,
          warnings: data.errors,
          provenance: data.provenance,
        };
      });
    },
  },

  resources_refresh: {
    name: "resources_refresh",
    label: "Resources Refresh Agent",
    description:
      "Refreshes the resource library. Untrusted domains are rejected; remaining URLs are verified before any DB write.",
    requiresAdmin: true,
    async run() {
      return timed("resources_refresh", async () => {
        const data = await refreshResourcesFromVerifiedCandidates();
        return {
          data,
          warnings: data.errors,
          provenance: data.provenance,
        };
      });
    },
  },
};

export function listAgents(): Array<Omit<AgentDefinition, "run">> {
  return Object.values(agentRegistry).map((agent) => ({
    name: agent.name,
    label: agent.label,
    description: agent.description,
    requiresAdmin: agent.requiresAdmin,
  }));
}
