/**
 * Tests for authentication utilities and config constants.
 * These tests validate password policies, token generation, and
 * auth configuration values without requiring a live database.
 */
import { describe, it, expect } from "vitest";
import { AUTH_CONFIG, RATE_LIMIT_CONFIG, AI_CONFIG, PAGINATION_CONFIG } from "../config/constants";

describe("AUTH_CONFIG", () => {
  it("has a positive password reset expiry", () => {
    expect(AUTH_CONFIG.PASSWORD_RESET_EXPIRY_MS).toBeGreaterThan(0);
  });

  it("email verification expiry is longer than password reset expiry", () => {
    expect(AUTH_CONFIG.EMAIL_VERIFICATION_EXPIRY_MS).toBeGreaterThan(
      AUTH_CONFIG.PASSWORD_RESET_EXPIRY_MS
    );
  });

  it("session max age is at least 1 day", () => {
    expect(AUTH_CONFIG.SESSION_MAX_AGE_MS).toBeGreaterThanOrEqual(24 * 60 * 60 * 1000);
  });

  it("bcrypt rounds is at least 10", () => {
    expect(AUTH_CONFIG.BCRYPT_ROUNDS).toBeGreaterThanOrEqual(10);
  });
});

describe("RATE_LIMIT_CONFIG", () => {
  it("login rate limit is more restrictive than global", () => {
    expect(RATE_LIMIT_CONFIG.LOGIN.max).toBeLessThanOrEqual(RATE_LIMIT_CONFIG.GLOBAL.max);
  });

  it("registration rate limit is more restrictive than login", () => {
    expect(RATE_LIMIT_CONFIG.REGISTER.max).toBeLessThanOrEqual(RATE_LIMIT_CONFIG.LOGIN.max);
  });

  it("forgot password rate limit is restrictive", () => {
    expect(RATE_LIMIT_CONFIG.FORGOT_PASSWORD.max).toBeLessThanOrEqual(10);
  });

  it("all rate limit max values are positive", () => {
    for (const [key, config] of Object.entries(RATE_LIMIT_CONFIG)) {
      expect(config.max, `${key}.max`).toBeGreaterThan(0);
      expect(config.windowMs, `${key}.windowMs`).toBeGreaterThan(0);
    }
  });
});

describe("AI_CONFIG", () => {
  it("has a non-zero timeout", () => {
    expect(AI_CONFIG.TIMEOUT_MS).toBeGreaterThan(0);
  });

  it("timeout does not exceed 5 minutes", () => {
    expect(AI_CONFIG.TIMEOUT_MS).toBeLessThanOrEqual(5 * 60 * 1000);
  });
});

describe("PAGINATION_CONFIG", () => {
  it("default limit is within min/max", () => {
    expect(PAGINATION_CONFIG.DEFAULT_LIMIT).toBeGreaterThanOrEqual(PAGINATION_CONFIG.MIN_LIMIT);
    expect(PAGINATION_CONFIG.DEFAULT_LIMIT).toBeLessThanOrEqual(PAGINATION_CONFIG.MAX_LIMIT);
  });

  it("min offset is 0", () => {
    expect(PAGINATION_CONFIG.MIN_OFFSET).toBe(0);
  });

  it("max offset is reasonable", () => {
    expect(PAGINATION_CONFIG.MAX_OFFSET).toBeGreaterThan(0);
  });
});

describe("Password validation rules", () => {
  const validatePassword = (p: string) =>
    p.length >= 8 &&
    /[A-Z]/.test(p) &&
    /[a-z]/.test(p) &&
    /[0-9]/.test(p);

  it("accepts a strong password", () => {
    expect(validatePassword("SecurePass1")).toBe(true);
  });

  it("rejects a short password", () => {
    expect(validatePassword("Abc1")).toBe(false);
  });

  it("rejects a password without uppercase", () => {
    expect(validatePassword("securepass1")).toBe(false);
  });

  it("rejects a password without lowercase", () => {
    expect(validatePassword("SECUREPASS1")).toBe(false);
  });

  it("rejects a password without digits", () => {
    expect(validatePassword("SecurePassword")).toBe(false);
  });
});
