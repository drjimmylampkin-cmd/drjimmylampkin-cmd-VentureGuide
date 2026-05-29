import { z } from "zod";
import { aiProvenanceSchema } from "./ai-provenance";

export const aiPurposeSchema = z.enum([
  "chat",
  "tutor",
  "business_naming",
  "document_generation",
  "funding_recommendation",
  "resource_discovery",
  "compliance_explanation",
  "agent_orchestration",
]);

export type AiPurpose = z.infer<typeof aiPurposeSchema>;

export const aiTutorTopicSchema = z.enum([
  "business_formation",
  "business_naming",
  "compliance",
  "funding",
  "documents",
  "tax_basics",
  "marketing_basics",
]);

export type AiTutorTopic = z.infer<typeof aiTutorTopicSchema>;

export const aiTutorSessionCreateSchema = z.object({
  topic: aiTutorTopicSchema,
  skillLevel: z
    .enum(["beginner", "intermediate", "advanced"])
    .default("beginner"),
  goal: z.string().min(3).max(500).optional(),
});

export type AiTutorSessionCreateInput = z.infer<
  typeof aiTutorSessionCreateSchema
>;

export const aiTutorMessageSchema = z.object({
  message: z.string().min(1).max(4000),
});

export const aiAgentNameSchema = z.enum([
  "naming",
  "tutor",
  "funding_refresh",
  "resources_refresh",
]);

export type AiAgentName = z.infer<typeof aiAgentNameSchema>;

export const aiAgentRunSchema = z.object({
  input: z.record(z.unknown()).default({}),
});

export const aiAgentPipelineSchema = z.object({
  agents: z.array(aiAgentNameSchema).min(1).max(8),
  inputs: z.record(z.unknown()).default({}),
  stopOnError: z.boolean().default(false),
});

export const aiTextResponseSchema = z.object({
  text: z.string(),
  provenance: aiProvenanceSchema,
  warnings: z.array(z.string()).default([]),
});

export type AiTextResponse = z.infer<typeof aiTextResponseSchema>;
