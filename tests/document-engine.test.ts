import { beforeEach, describe, expect, it } from "vitest";
import type { DocumentTemplate } from "@shared/schema";
import {
  DocumentValidationError,
  generateDocument,
} from "../server/engines/documents/document-engine";
import { resetAiGatewayForTests } from "../server/engines/ai/ai-gateway";

function makeTemplate(
  overrides: Partial<DocumentTemplate> = {},
): DocumentTemplate {
  return {
    id: 1,
    slug: "operating-agreement",
    name: "Operating Agreement",
    description: "LLC operating agreement template.",
    category: "governance",
    proOnly: "false",
    inputFields: [
      { name: "businessName", label: "Business name", type: "text", required: true },
      { name: "title", label: "Title", type: "text", required: false },
    ],
    promptTemplate:
      "Generate an operating agreement for {{businessName}}. Use plain language.",
    active: "true",
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  } as DocumentTemplate;
}

describe("document engine", () => {
  beforeEach(() => {
    delete process.env.OPENAI_API_KEY;
    resetAiGatewayForTests();
  });

  it("throws DocumentValidationError when required fields are missing", async () => {
    const template = makeTemplate();
    await expect(
      generateDocument({ template, inputs: {} }),
    ).rejects.toBeInstanceOf(DocumentValidationError);

    try {
      await generateDocument({ template, inputs: {} });
    } catch (error) {
      const err = error as DocumentValidationError;
      expect(err.status).toBe(400);
      expect(err.details.missingFields).toContain("businessName");
    }
  });

  it("returns disabled-mode provenance when no AI key is configured", async () => {
    const template = makeTemplate();
    const result = await generateDocument({
      template,
      inputs: { businessName: "Acme Labs" },
    });
    expect(result.title).toBe("Operating Agreement");
    expect(result.provenance.aiMode).toBe("disabled");
    expect(result.provenance.warnings.length).toBeGreaterThan(0);
  });

  it("uses the provided title input as the document title when set", async () => {
    const template = makeTemplate();
    const result = await generateDocument({
      template,
      inputs: { businessName: "Acme", title: "Acme LLC Agreement" },
    });
    expect(result.title).toBe("Acme LLC Agreement");
  });
});
