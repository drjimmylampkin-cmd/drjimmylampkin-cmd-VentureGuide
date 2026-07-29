import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { strongPasswordSchema } from "../shared/auth-schemas";

const root = process.cwd();
const source = (relativePath: string) =>
  readFileSync(path.join(root, relativePath), "utf8");

describe("authentication flow contracts", () => {
  it("keeps hardened auth handlers ahead of compatibility support routes", () => {
    const routes = source("server/routes.ts");
    expect(routes.indexOf("registerSecureRegistration(app)")).toBeLessThan(
      routes.indexOf("registerAuthRoutes(app)"),
    );
    expect(routes.indexOf("registerHardenedAuthRoutes(app)")).toBeLessThan(
      routes.indexOf("registerAuthRoutes(app)"),
    );
    expect(routes.indexOf("registerAgentCompatRoutes(app)")).toBeLessThan(
      routes.indexOf("registerFundingRoutes(app)"),
    );
    expect(routes.indexOf("registerAgentCompatRoutes(app)")).toBeLessThan(
      routes.indexOf("registerResourceRoutes(app)"),
    );
    expect(routes.indexOf("registerAgentCompatRoutes(app)")).toBeLessThan(
      routes.indexOf("registerComplianceRoutes(app)"),
    );
  });

  it("uses the same strong password floor in browser-facing validation", () => {
    expect(strongPasswordSchema.safeParse("Short1!").success).toBe(false);
    expect(
      strongPasswordSchema.safeParse("LongEnoughPassword1!").success,
    ).toBe(true);
    expect(
      strongPasswordSchema.safeParse("longenoughpassword1!").success,
    ).toBe(false);
    expect(
      strongPasswordSchema.safeParse("LongEnoughPassword!!").success,
    ).toBe(false);
  });

  it("exposes every emailed or bootstrap setup URL in the web router", () => {
    const app = source("client/src/App.tsx");
    expect(app).toContain('<Route path="/verify-email"');
    expect(app).toContain('<Route path="/admin-invitation"');
    expect(app).toContain('<Route path="/mfa-setup"');
    expect(app).toContain("<AdminRoute component={Admin}");
  });

  it("keeps native authentication on the canonical login and MFA routes", () => {
    const mobileAuth = source("mobile/src/shared/auth.ts");
    expect(mobileAuth).toContain('"/api/auth/login"');
    expect(mobileAuth).toContain('"/api/auth/mfa/verify-login"');
    expect(mobileAuth).toContain('"/api/auth/me"');
    expect(mobileAuth).not.toContain(
      'return StorageService.getObject<MobileUser>("mobileUser")',
    );
  });

  it("consumes recovery and invitation tokens transactionally", () => {
    const tokenAction = source(
      "server/services/security-token-action.service.ts",
    );
    expect(tokenAction).toContain("FOR UPDATE");
    expect(tokenAction).toContain('await client.query("COMMIT")');
    expect(source("server/routes/admin-invitation.ts")).toContain(
      "consumeSecurityTokenWithAction",
    );
    expect(source("server/routes/auth-hardening.ts")).toContain(
      "consumeSecurityTokenWithAction",
    );
  });

  it("keeps initial-admin bootstrap recoverable until invitation acceptance", () => {
    const bootstrap = source("scripts/bootstrap-admin.ts");
    const invitation = source("server/routes/admin-invitation.ts");
    expect(bootstrap).toContain('status: "invitation_pending"');
    expect(bootstrap).toContain("initial_admin_invitation_reissued");
    expect(invitation).toContain('status: "accepted"');
  });
});
