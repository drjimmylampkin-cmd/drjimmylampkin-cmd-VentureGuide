/**
 * Helpers for parsing JSON that LLMs sometimes wrap in markdown code
 * fences. Keep separate from the gateway so engines can re-use the
 * same stripping logic when they handle structured outputs.
 */
export function stripJsonCodeFence(raw: string): string {
  return raw
    .replace(/```json\n?/g, "")
    .replace(/```\n?/g, "")
    .trim();
}

export function parseLlmJson(raw: string): unknown {
  return JSON.parse(stripJsonCodeFence(raw));
}
