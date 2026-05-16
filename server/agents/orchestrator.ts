/**
 * AI Agent Orchestrator — routes incoming requests to the appropriate
 * specialised agent and returns a unified response.
 *
 * Agents:
 *  - conversation  — VentureGuide assistant chat (gpt-4.1 streaming)
 *  - naming        — Business name generator
 *  - funding       — Funding options data refresh
 *  - compliance    — State compliance data refresh
 *  - resources     — Resource library refresh
 *  - document      — Document template generation
 *
 * Each agent is stateless and returns a typed AgentResult.
 */

import { toolService, type NameGeneratorInput } from "../services/tool.service";
import { eventBus } from "../lib/event-bus";
import { withSpan } from "../observability/tracing";

// ─── Types ────────────────────────────────────────────────────────────────────

export type AgentType =
  | "naming"
  | "funding_refresh"
  | "compliance_refresh"
  | "resources_refresh";

export interface AgentResult<T = unknown> {
  success: boolean;
  agent: AgentType;
  data?: T;
  error?: string;
  durationMs: number;
}

// ─── Individual Agent Runners ─────────────────────────────────────────────────

async function runNamingAgent(input: NameGeneratorInput): Promise<AgentResult> {
  return withSpan(
    "agent.naming",
    async (span) => {
      const start = Date.now();
      span?.setAttribute("agent.type", "naming");
      if (input?.industry) span?.setAttribute("agent.input.industry", input.industry);
      try {
        const names = await toolService.generateBusinessNames(input);
        span?.setAttribute("agent.result.count", Array.isArray(names) ? names.length : 0);
        return { success: true, agent: "naming", data: names, durationMs: Date.now() - start };
      } catch (err) {
        return {
          success: false,
          agent: "naming",
          error: err instanceof Error ? err.message : "Unknown error",
          durationMs: Date.now() - start,
        };
      }
    },
  );
}

async function runFundingRefreshAgent(): Promise<AgentResult> {
  return withSpan("agent.funding_refresh", async (span) => {
    span?.setAttribute("agent.type", "funding_refresh");
    const start = Date.now();
    try {
      const { runFundingAgent } = await import("../fundingAgent");
      await runFundingAgent();
      eventBus.emit("agent.refresh", { agentType: "funding" });
      return { success: true, agent: "funding_refresh", durationMs: Date.now() - start };
    } catch (err) {
      return {
        success: false,
        agent: "funding_refresh",
        error: err instanceof Error ? err.message : "Unknown error",
        durationMs: Date.now() - start,
      };
    }
  });
}

async function runComplianceRefreshAgent(): Promise<AgentResult> {
  return withSpan("agent.compliance_refresh", async (span) => {
    span?.setAttribute("agent.type", "compliance_refresh");
    const start = Date.now();
    try {
      const { runComplianceAgent } = await import("../complianceAgent");
      await runComplianceAgent();
      eventBus.emit("agent.refresh", { agentType: "compliance" });
      return { success: true, agent: "compliance_refresh", durationMs: Date.now() - start };
    } catch (err) {
      return {
        success: false,
        agent: "compliance_refresh",
        error: err instanceof Error ? err.message : "Unknown error",
        durationMs: Date.now() - start,
      };
    }
  });
}

async function runResourcesRefreshAgent(): Promise<AgentResult> {
  return withSpan("agent.resources_refresh", async (span) => {
    span?.setAttribute("agent.type", "resources_refresh");
    const start = Date.now();
    try {
      const { runResourceAgent } = await import("../resourceAgent");
      await runResourceAgent();
      eventBus.emit("agent.refresh", { agentType: "resources" });
      return { success: true, agent: "resources_refresh", durationMs: Date.now() - start };
    } catch (err) {
      return {
        success: false,
        agent: "resources_refresh",
        error: err instanceof Error ? err.message : "Unknown error",
        durationMs: Date.now() - start,
      };
    }
  });
}

// ─── Orchestrator ─────────────────────────────────────────────────────────────

export const agentOrchestrator = {
  runNaming: runNamingAgent,
  runFundingRefresh: runFundingRefreshAgent,
  runComplianceRefresh: runComplianceRefreshAgent,
  runResourcesRefresh: runResourcesRefreshAgent,

  /**
   * Pipeline: run multiple agents sequentially and collect results.
   * Short-circuits on first failure if `stopOnError` is true.
   */
  async pipeline(
    agents: AgentType[],
    inputs: Partial<Record<AgentType, unknown>> = {},
    options: { stopOnError?: boolean } = {},
  ): Promise<AgentResult[]> {
    const results: AgentResult[] = [];
    for (const agentType of agents) {
      let result: AgentResult;
      switch (agentType) {
        case "naming":
          result = await runNamingAgent(inputs.naming as NameGeneratorInput);
          break;
        case "funding_refresh":
          result = await runFundingRefreshAgent();
          break;
        case "compliance_refresh":
          result = await runComplianceRefreshAgent();
          break;
        case "resources_refresh":
          result = await runResourcesRefreshAgent();
          break;
        default:
          result = { success: false, agent: agentType, error: `Unknown agent: ${agentType}`, durationMs: 0 };
      }
      results.push(result);
      if (!result.success && options.stopOnError) break;
    }
    return results;
  },
};
