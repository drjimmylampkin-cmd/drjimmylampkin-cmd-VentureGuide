import { captureMessage } from "./observability";

const BLOCKED_PATTERNS = [
  /\b(kill|murder|harm)\s+(yourself|someone|people)\b/i,
  /\b(make|build|create)\s+(a\s+)?(bomb|weapon|explosive)\b/i,
  /\b(hack|exploit|breach)\s+(into|a)\b/i,
];

const FLAGGED_PATTERNS = [
  /\b(invest|guarantee|promise)\s+(returns?|profit)\b/i,
  /\bnot\s+financial\s+advice\b/i,
];

export interface ModerationResult {
  safe: boolean;
  flagged: boolean;
  reason?: string;
}

export function moderateContent(text: string): ModerationResult {
  for (const pattern of BLOCKED_PATTERNS) {
    if (pattern.test(text)) {
      captureMessage("warn", "ai.moderation", `Blocked content matched pattern: ${pattern.source}`);
      return { safe: false, flagged: true, reason: "Content blocked by safety filter" };
    }
  }

  for (const pattern of FLAGGED_PATTERNS) {
    if (pattern.test(text)) {
      captureMessage("info", "ai.moderation", `Flagged content matched pattern: ${pattern.source}`);
      return { safe: true, flagged: true, reason: "Content flagged for review" };
    }
  }

  return { safe: true, flagged: false };
}

export function sanitizeAIResponse(text: string): string {
  return text
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/javascript:/gi, "")
    .replace(/on\w+\s*=/gi, "");
}
