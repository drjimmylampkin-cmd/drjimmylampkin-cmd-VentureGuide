import type { DocumentTemplate } from "@shared/schema";
import type { AiProvenance } from "@shared/ai-provenance";
import { generateAiText } from "../ai/ai-gateway";

export interface GenerateDocumentInput {
  template: DocumentTemplate;
  inputs: Record<string, string>;
}

export interface GeneratedDocument {
  title: string;
  content: string;
  provenance: AiProvenance;
}

export class DocumentValidationError extends Error {
  status = 400;
  details: { missingFields: string[] };

  constructor(missingFields: string[]) {
    super("Missing required document fields.");
    this.name = "DocumentValidationError";
    this.details = { missingFields };
  }
}

function fillTemplate(
  promptTemplate: string,
  inputs: Record<string, string>,
): string {
  return promptTemplate.replace(
    /\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g,
    (_match, key: string) => inputs[key] ?? "",
  );
}

const SYSTEM_PROMPT =
  "You generate business formation support documents. Use clear, plain language. " +
  "Insert placeholders where user-specific legal or tax review is required. " +
  "Do not claim attorney review, do not fabricate citations, and do not present output as legal, tax, or accounting advice.";

export async function generateDocument(
  input: GenerateDocumentInput,
): Promise<GeneratedDocument> {
  const missingFields = (input.template.inputFields ?? [])
    .filter((field) => field.required && !input.inputs[field.name])
    .map((field) => field.name);

  if (missingFields.length > 0) {
    throw new DocumentValidationError(missingFields);
  }

  const prompt = fillTemplate(input.template.promptTemplate, input.inputs);

  const result = await generateAiText({
    purpose: "document_generation",
    system: SYSTEM_PROMPT,
    user: prompt,
    temperature: 0.2,
    maxTokens: 1800,
  });

  const titleFromInput =
    typeof input.inputs.title === "string" && input.inputs.title.trim().length > 0
      ? input.inputs.title.trim()
      : null;

  return {
    title: titleFromInput ?? input.template.name,
    content: result.text,
    provenance: result.provenance,
  };
}
