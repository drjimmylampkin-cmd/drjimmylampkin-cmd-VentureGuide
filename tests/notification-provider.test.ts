import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ConsoleNotificationProvider } from "../server/services/notifications/console-provider";
import { SendGridNotificationProvider } from "../server/services/notifications/sendgrid-provider";
import { resolveNotificationProvider } from "../server/services/notifications";

const ENV_KEYS = ["NODE_ENV", "EMAIL_PROVIDER", "SENDGRID_API_KEY", "EMAIL_FROM"] as const;

describe("notification providers", () => {
  const original: Record<string, string | undefined> = {};

  beforeEach(() => {
    for (const key of ENV_KEYS) original[key] = process.env[key];
  });

  afterEach(() => {
    for (const key of ENV_KEYS) {
      if (original[key] === undefined) delete process.env[key];
      else process.env[key] = original[key];
    }
  });

  it("console provider refuses to run in production (fail closed)", async () => {
    process.env.NODE_ENV = "production";
    const provider = new ConsoleNotificationProvider();
    await expect(
      provider.sendEmail({ to: "a@b.com", subject: "Hi", text: "body" }),
    ).rejects.toThrow(/not allowed in production/i);
  });

  it("console provider logs in non-production", async () => {
    process.env.NODE_ENV = "development";
    const provider = new ConsoleNotificationProvider();
    const result = await provider.sendEmail({
      to: "a@b.com",
      subject: "Hi",
      text: "body",
    });
    expect(result.provider).toBe("console");
  });

  it("factory defaults to the console provider", () => {
    delete process.env.EMAIL_PROVIDER;
    expect(resolveNotificationProvider()).toBeInstanceOf(
      ConsoleNotificationProvider,
    );
  });

  it("factory fails closed when SendGrid is selected without credentials", () => {
    process.env.EMAIL_PROVIDER = "sendgrid";
    delete process.env.SENDGRID_API_KEY;
    delete process.env.EMAIL_FROM;
    expect(() => resolveNotificationProvider()).toThrow(
      /SENDGRID_API_KEY and EMAIL_FROM are required/i,
    );
  });

  it("factory returns the SendGrid provider when fully configured", () => {
    process.env.EMAIL_PROVIDER = "sendgrid";
    process.env.SENDGRID_API_KEY = "SG.test";
    process.env.EMAIL_FROM = "noreply@ventureguide.test";
    expect(resolveNotificationProvider()).toBeInstanceOf(
      SendGridNotificationProvider,
    );
  });
});
