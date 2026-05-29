import { describe, expect, it } from "vitest";
import {
  buildRedirectUrl,
  validateOutboundUrl,
  validateUrlProtocol,
} from "../server/engines/actions/action-engine";

describe("validateOutboundUrl — strict allowlist", () => {
  it("rejects invalid URLs", () => {
    expect(validateOutboundUrl("not a url").allowed).toBe(false);
  });

  it("blocks the javascript: protocol", () => {
    const result = validateOutboundUrl("javascript:alert(1)");
    expect(result.allowed).toBe(false);
    expect(result.reason).toMatch(/javascript/);
  });

  it("blocks the data: protocol", () => {
    const result = validateOutboundUrl("data:text/html,<script>alert(1)</script>");
    expect(result.allowed).toBe(false);
  });

  it("blocks the file: protocol", () => {
    const result = validateOutboundUrl("file:///etc/passwd");
    expect(result.allowed).toBe(false);
  });

  it("rejects ftp", () => {
    expect(validateOutboundUrl("ftp://example.com/").allowed).toBe(false);
  });

  it("allows allowlisted official government hosts", () => {
    expect(validateOutboundUrl("https://www.sba.gov/funding-programs").allowed).toBe(
      true,
    );
    expect(validateOutboundUrl("https://irs.gov/forms").allowed).toBe(true);
  });

  it("allows subdomains of allowlisted hosts", () => {
    expect(validateOutboundUrl("https://accounts.intuit.com/").allowed).toBe(true);
  });

  it("rejects hosts that are not on the allowlist", () => {
    const result = validateOutboundUrl("https://medium.com/article");
    expect(result.allowed).toBe(false);
    expect(result.reason).toMatch(/allowlisted/);
    expect(result.host).toBe("medium.com");
  });
});

describe("validateUrlProtocol — protocol-only check for curated rows", () => {
  it("blocks javascript: even for curated rows", () => {
    expect(validateUrlProtocol("javascript:alert(1)").allowed).toBe(false);
  });

  it("allows any https host (partner admin already curated it)", () => {
    expect(
      validateUrlProtocol("https://obscure-partner.example/landing").allowed,
    ).toBe(true);
  });
});

describe("buildRedirectUrl", () => {
  it("returns the URL string when allowed", () => {
    const url = buildRedirectUrl("https://www.sba.gov/");
    expect(url).toMatch(/^https:\/\/www\.sba\.gov\//);
  });

  it("throws a structured error when blocked", () => {
    try {
      buildRedirectUrl("javascript:1");
      expect.fail("should have thrown");
    } catch (error) {
      expect((error as { status?: number }).status).toBe(400);
    }
  });
});
