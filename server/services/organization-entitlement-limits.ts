export type OrganizationLimitKind = "members" | "businessPlans";

type DatabaseError = {
  code?: unknown;
  message?: unknown;
};

export function organizationLimitViolation(
  error: unknown,
): OrganizationLimitKind | null {
  const candidate = error as DatabaseError | null;
  if (!candidate || candidate.code !== "P0001") return null;
  const message = String(candidate.message ?? "");
  if (message.includes("organization_members_limit_reached")) return "members";
  if (message.includes("organization_business_plans_limit_reached")) {
    return "businessPlans";
  }
  return null;
}

export function organizationLimitMessage(kind: OrganizationLimitKind): string {
  return kind === "members"
    ? "This organization has reached the member limit for its current plan."
    : "This organization has reached the business-plan limit for its current plan.";
}
