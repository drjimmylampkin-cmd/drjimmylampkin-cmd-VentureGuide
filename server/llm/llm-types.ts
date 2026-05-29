import type { AiProvenance } from "@shared/ai-provenance";
import type { AiPurpose } from "@shared/ai-contracts";

export interface LLMMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface LLMTextInput {
  purpose: AiPurpose;
  messages: LLMMessage[];
  temperature?: number;
  maxTokens?: number;
  requireLive?: boolean;
  jsonMode?: boolean;
}

export interface LLMUsage {
  inputTokens?: number;
  outputTokens?: number;
  totalTokens?: number;
}

export interface LLMTextResult {
  text: string;
  provenance: AiProvenance;
  usage?: LLMUsage;
}
