import type { AiTutorSessionCreateInput, AiTutorTopic } from "@shared/ai-contracts";
import { generateLLMText } from "../../llm/llm-gateway";
import type { LLMTextResult } from "../../llm/llm-types";
import { tutorCurriculum, type TutorLesson } from "./tutor-curriculum";

export interface TutorOpening {
  topic: AiTutorTopic;
  skillLevel: AiTutorSessionCreateInput["skillLevel"];
  goal?: string | null;
  lessons: TutorLesson[];
  openingMessage: string;
}

function humanizeTopic(topic: string): string {
  return topic.replaceAll("_", " ");
}

export function buildTutorOpening(
  input: AiTutorSessionCreateInput,
): TutorOpening {
  const lessons = tutorCurriculum[input.topic] ?? [];
  const goalSentence = input.goal
    ? ` Your goal: ${input.goal}.`
    : "";
  return {
    topic: input.topic,
    skillLevel: input.skillLevel,
    goal: input.goal ?? null,
    lessons,
    openingMessage:
      `Welcome to your ${humanizeTopic(input.topic)} tutor session.` +
      ` I'll teach at a ${input.skillLevel} level, ask short check-in questions,` +
      ` and help you build practical next steps.${goalSentence}`,
  };
}

export interface TutorReplyInput {
  userId: string;
  topic: string;
  skillLevel: string;
  goal?: string | null;
  history: Array<{ role: "user" | "assistant"; content: string }>;
  userMessage: string;
}

function buildSystemPrompt(input: TutorReplyInput): string {
  const curriculum =
    tutorCurriculum[input.topic as AiTutorTopic] ?? [];
  const curriculumText = curriculum
    .map(
      (lesson) =>
        `- ${lesson.title}: ${lesson.objective}. Checkpoints: ${lesson.checkpoints.join(", ")}`,
    )
    .join("\n");

  return [
    "You are VentureGuide AI Tutor.",
    `Teach entrepreneurs step-by-step about ${humanizeTopic(input.topic)}.`,
    `Skill level: ${input.skillLevel}.`,
    `Goal: ${input.goal ?? "Help the user understand and take practical next steps."}`,
    "Tutor behavior:",
    "- Teach in small steps.",
    "- Ask exactly one check-in question at the end of each response.",
    "- Use concrete examples relevant to business formation.",
    "- Do not provide legal, tax, accounting, or compliance advice as authoritative.",
    "- Recommend official-source or professional verification when needed.",
    curriculumText ? `Curriculum:\n${curriculumText}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

export async function generateTutorReply(
  input: TutorReplyInput,
): Promise<LLMTextResult> {
  return generateLLMText({
    userId: input.userId,
    purpose: "tutor",
    messages: [
      { role: "system", content: buildSystemPrompt(input) },
      ...input.history.slice(-12),
      { role: "user", content: input.userMessage },
    ],
    temperature: 0.4,
    maxTokens: 900,
  });
}
