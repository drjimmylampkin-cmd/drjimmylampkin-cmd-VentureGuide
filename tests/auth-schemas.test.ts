import { describe, expect, it } from "vitest";
import {
  loginFormSchema,
  registerFormSchema,
  forgotPasswordFormSchema,
  resetPasswordFormSchema,
  emailCaptureFormSchema,
  chatMessageFormSchema,
} from "../shared/auth-schemas";

describe("loginFormSchema", () => {
  it("requires both fields", () => {
    const result = loginFormSchema.safeParse({ username: "", password: "" });
    expect(result.success).toBe(false);
  });

  it("accepts a valid login payload", () => {
    const result = loginFormSchema.safeParse({
      username: "alice",
      password: "anything",
    });
    expect(result.success).toBe(true);
  });
});

describe("registerFormSchema", () => {
  const valid = {
    username: "alice_99",
    email: "Alice@Example.com",
    password: "Str0ngPass!2026",
    confirmPassword: "Str0ngPass!2026",
  };

  it("accepts a fully valid payload and lower-cases the email", () => {
    const result = registerFormSchema.safeParse(valid);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.email).toBe("alice@example.com");
    }
  });

  it("rejects usernames with invalid characters", () => {
    const result = registerFormSchema.safeParse({ ...valid, username: "al ice" });
    expect(result.success).toBe(false);
  });

  it("rejects passwords missing required character classes", () => {
    const result = registerFormSchema.safeParse({
      ...valid,
      password: "alllowercase1",
      confirmPassword: "alllowercase1",
    });
    expect(result.success).toBe(false);
  });

  it("rejects passwords shorter than twelve characters or without a symbol", () => {
    const short = registerFormSchema.safeParse({
      ...valid,
      password: "Str0ngPass!",
      confirmPassword: "Str0ngPass!",
    });
    const noSymbol = registerFormSchema.safeParse({
      ...valid,
      password: "Str0ngPassword",
      confirmPassword: "Str0ngPassword",
    });

    expect(short.success).toBe(false);
    expect(noSymbol.success).toBe(false);
  });

  it("rejects mismatched confirmPassword", () => {
    const result = registerFormSchema.safeParse({
      ...valid,
      confirmPassword: "D1fferentPass!2026",
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      const issue = result.error.issues.find((i) =>
        i.path.includes("confirmPassword"),
      );
      expect(issue).toBeDefined();
    }
  });
});

describe("forgotPasswordFormSchema", () => {
  it("rejects malformed emails", () => {
    expect(
      forgotPasswordFormSchema.safeParse({ email: "not-an-email" }).success,
    ).toBe(false);
  });
});

describe("resetPasswordFormSchema", () => {
  it("rejects mismatched passwords", () => {
    const result = resetPasswordFormSchema.safeParse({
      password: "Str0ngPass!2026",
      confirmPassword: "D1fferent!2026",
    });
    expect(result.success).toBe(false);
  });

  it("accepts matching strong passwords", () => {
    const result = resetPasswordFormSchema.safeParse({
      password: "Str0ngPass!2026",
      confirmPassword: "Str0ngPass!2026",
    });
    expect(result.success).toBe(true);
  });
});

describe("emailCaptureFormSchema", () => {
  it("trims and lower-cases", () => {
    const result = emailCaptureFormSchema.safeParse({
      email: "  HELLO@Example.com  ",
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.email).toBe("hello@example.com");
    }
  });
});

describe("chatMessageFormSchema", () => {
  it("rejects empty and whitespace-only content", () => {
    expect(chatMessageFormSchema.safeParse({ content: "" }).success).toBe(false);
    expect(chatMessageFormSchema.safeParse({ content: "   " }).success).toBe(false);
  });

  it("rejects content over 2000 chars", () => {
    expect(
      chatMessageFormSchema.safeParse({ content: "a".repeat(2001) }).success,
    ).toBe(false);
  });

  it("accepts a normal message", () => {
    expect(
      chatMessageFormSchema.safeParse({ content: "Hello" }).success,
    ).toBe(true);
  });
});
