import { describe, expect, it } from "vitest";
import { openApiSpec } from "../server/openapi";

type SchemaRecord = Record<string, unknown>;

function getSchema(name: string): SchemaRecord {
  const schemas = openApiSpec.components?.schemas as
    | Record<string, SchemaRecord>
    | undefined;
  const schema = schemas?.[name];
  if (!schema) {
    throw new Error(`OpenAPI schema "${name}" not found in spec`);
  }
  return schema;
}

function propertyKeys(schema: SchemaRecord): string[] {
  const props = (schema.properties ?? {}) as Record<string, unknown>;
  return Object.keys(props);
}

describe("OpenAPI components match the Drizzle schema", () => {
  it("FundingOption documents the columns from funding_options", () => {
    const keys = propertyKeys(getSchema("FundingOption"));
    expect(keys).toEqual(
      expect.arrayContaining([
        "id",
        "name",
        "category",
        "iconType",
        "description",
        "features",
        "ctaText",
        "url",
        "sourceAuthority",
        "active",
      ]),
    );
    // Regression guard: the old (drifted) names must NOT come back.
    expect(keys).not.toEqual(
      expect.arrayContaining(["applicationUrl", "amount", "requirements", "deadline"]),
    );
  });

  it("Resource documents the columns from resources", () => {
    const keys = propertyKeys(getSchema("Resource"));
    expect(keys).toEqual(
      expect.arrayContaining([
        "id",
        "title",
        "type",
        "format",
        "description",
        "url",
        "sourceAuthority",
        "active",
      ]),
    );
    expect(keys).not.toEqual(expect.arrayContaining(["isFree"]));
  });

  it("DocumentTemplate documents proOnly as a text enum (matching the current DB type)", () => {
    const schema = getSchema("DocumentTemplate");
    const props = schema.properties as Record<string, SchemaRecord>;
    expect(props.slug).toBeDefined();
    expect(props.inputFields).toBeDefined();
    expect(props.proOnly?.type).toBe("string");
    expect(props.proOnly?.enum).toEqual(["true", "false"]);
    expect(props.active?.type).toBe("string");
  });

  it("Partner documents affiliateUrl + regularUrl (matching the partners table)", () => {
    const keys = propertyKeys(getSchema("Partner"));
    expect(keys).toEqual(
      expect.arrayContaining([
        "id",
        "name",
        "category",
        "affiliateUrl",
        "regularUrl",
        "commissionType",
        "recommended",
      ]),
    );
    // websiteUrl (the legacy name in the spec) must not return.
    expect(keys).not.toEqual(expect.arrayContaining(["websiteUrl"]));
  });
});

describe("OpenAPI request bodies match the route validators", () => {
  function getRequestBodySchema(
    path: string,
    method: "get" | "post" | "put" | "patch" | "delete",
  ): SchemaRecord {
    const paths = openApiSpec.paths as Record<string, SchemaRecord> | undefined;
    const item = paths?.[path] as SchemaRecord | undefined;
    const op = item?.[method] as SchemaRecord | undefined;
    const body = op?.requestBody as SchemaRecord | undefined;
    const content = body?.content as Record<string, SchemaRecord> | undefined;
    const json = content?.["application/json"] as SchemaRecord | undefined;
    const schema = json?.schema as SchemaRecord | undefined;
    if (!schema) {
      throw new Error(`No JSON request body schema at ${method} ${path}`);
    }
    return schema;
  }

  it("/documents/generate requires templateSlug + inputs (not slug)", () => {
    const schema = getRequestBodySchema("/documents/generate", "post");
    expect(schema.required).toEqual(
      expect.arrayContaining(["templateSlug", "inputs"]),
    );
    const props = schema.properties as Record<string, unknown>;
    expect(props.templateSlug).toBeDefined();
    // Pin the drift: the old field name must not come back.
    expect(props.slug).toBeUndefined();
  });

  it("/auth/register requires username/email/password (not the legacy email/password/name)", () => {
    const schema = getRequestBodySchema("/auth/register", "post");
    expect(schema.required).toEqual(
      expect.arrayContaining(["username", "email", "password"]),
    );
    const props = schema.properties as Record<string, unknown>;
    expect(props.username).toBeDefined();
    expect(props.name).toBeUndefined();
  });

  it("/auth/login requires username + password and explains username accepts email", () => {
    const schema = getRequestBodySchema("/auth/login", "post");
    expect(schema.required).toEqual(["username", "password"]);
    const props = schema.properties as Record<string, SchemaRecord>;
    expect(props.username).toBeDefined();
    expect(String(props.username.description ?? "")).toMatch(
      /username.*email/i,
    );
  });
});
