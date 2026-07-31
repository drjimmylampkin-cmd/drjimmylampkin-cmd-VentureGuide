import type { OpenAPIV3, OpenAPIV3_1 } from "openapi-types";

/**
 * OpenAPI 3.1 allows the numeric form of `exclusiveMinimum`, but the published
 * `openapi-types` path-item type intersects the 3.0 shape, which only permits a
 * boolean. The body is validated against the 3.1 type and then narrowed so the
 * surrounding 3.1 document still type-checks.
 */
const financingCalculatorRequestBodySpec: OpenAPIV3_1.RequestBodyObject = {
  required: true,
  content: {
    "application/json": {
      schema: {
        oneOf: [
          {
            type: "object",
            required: ["calculationType", "principal", "annualPercentageRate", "termMonths"],
            properties: {
              calculationType: { const: "amortizing" },
              principal: { type: "number", exclusiveMinimum: 0 },
              annualPercentageRate: { type: "number", minimum: 0, maximum: 100 },
              termMonths: { type: "integer", minimum: 1, maximum: 600 },
            },
          },
          {
            type: "object",
            required: ["calculationType", "advanceAmount", "factorRate", "estimatedTermDays"],
            properties: {
              calculationType: { const: "factor_rate" },
              advanceAmount: { type: "number", exclusiveMinimum: 0 },
              factorRate: { type: "number", exclusiveMinimum: 1, maximum: 5 },
              estimatedTermDays: { type: "integer", minimum: 1, maximum: 3650 },
            },
          },
        ],
      },
    },
  },
};

const financingCalculatorRequestBody =
  financingCalculatorRequestBodySpec as unknown as OpenAPIV3.RequestBodyObject;

const securitySchemes: OpenAPIV3_1.ComponentsObject["securitySchemes"] = {
  sessionCookie: {
    type: "apiKey",
    in: "cookie",
    name: "vg.sid",
    description: "Session cookie issued after login",
  },
};

const errorSchema: OpenAPIV3_1.SchemaObject = {
  type: "object",
  required: ["message"],
  properties: { message: { type: "string" } },
};

export const openApiSpec: OpenAPIV3_1.Document = {
  openapi: "3.1.0",
  info: {
    title: "VentureGuide API",
    version: "1.0.0",
    description:
      "AI-powered platform helping entrepreneurs start and grow businesses.",
  },
  servers: [
    { url: "/api", description: "Current server" },
    { url: "/api/v1", description: "Versioned alias" },
  ],
  components: {
    securitySchemes,
    schemas: {
      Error: errorSchema,
      User: {
        type: "object",
        properties: {
          id: { type: "string" },
          email: { type: "string", format: "email" },
          name: { type: "string" },
          role: { type: "string", enum: ["admin", "developer", "user"] },
          createdAt: { type: "string", format: "date-time" },
        },
      },
      Conversation: {
        type: "object",
        properties: {
          id: { type: "integer" },
          title: { type: "string" },
          userId: { type: "string" },
          createdAt: { type: "string", format: "date-time" },
        },
      },
      Message: {
        type: "object",
        properties: {
          id: { type: "integer" },
          conversationId: { type: "integer" },
          role: { type: "string", enum: ["user", "assistant"] },
          content: { type: "string" },
          createdAt: { type: "string", format: "date-time" },
        },
      },
      FundingOption: {
        type: "object",
        description:
          "Matches the funding_options table in shared/schema.ts. Note: `active` is currently stored as a text column ('true'/'false') pending the boolean migration; a boolean mirror column `active_bool` is in place for the future cutover.",
        properties: {
          id: { type: "integer" },
          name: { type: "string" },
          category: { type: "string" },
          iconType: { type: "string" },
          description: { type: "string" },
          features: { type: "array", items: { type: "string" } },
          ctaText: { type: "string" },
          url: { type: "string", format: "uri" },
          sourceAuthority: { type: "string" },
          active: { type: "string", enum: ["true", "false"] },
          createdAt: { type: "string", format: "date-time" },
          updatedAt: { type: "string", format: "date-time" },
        },
      },
      Resource: {
        type: "object",
        description: "Matches the resources table in shared/schema.ts.",
        properties: {
          id: { type: "integer" },
          title: { type: "string" },
          type: { type: "string" },
          format: { type: "string" },
          description: { type: "string" },
          url: { type: "string", format: "uri" },
          sourceAuthority: { type: "string" },
          active: { type: "string", enum: ["true", "false"] },
          createdAt: { type: "string", format: "date-time" },
          updatedAt: { type: "string", format: "date-time" },
        },
      },
      DocumentTemplate: {
        type: "object",
        description: "Matches the document_templates table in shared/schema.ts.",
        properties: {
          id: { type: "integer" },
          slug: { type: "string" },
          name: { type: "string" },
          description: { type: "string" },
          category: { type: "string" },
          proOnly: { type: "string", enum: ["true", "false"] },
          inputFields: {
            type: "array",
            items: {
              type: "object",
              required: ["name", "label", "type", "required"],
              properties: {
                name: { type: "string" },
                label: { type: "string" },
                type: {
                  type: "string",
                  enum: ["text", "textarea", "select", "number"],
                },
                placeholder: { type: "string" },
                required: { type: "boolean" },
                options: { type: "array", items: { type: "string" } },
              },
            },
          },
          active: { type: "string", enum: ["true", "false"] },
          createdAt: { type: "string", format: "date-time" },
          updatedAt: { type: "string", format: "date-time" },
        },
      },
      Partner: {
        type: "object",
        description: "Matches the partners table in shared/schema.ts.",
        properties: {
          id: { type: "integer" },
          name: { type: "string" },
          category: { type: "string" },
          description: { type: "string" },
          logoUrl: { type: "string" },
          affiliateUrl: { type: "string", format: "uri" },
          regularUrl: { type: "string", format: "uri" },
          commissionType: { type: "string" },
          recommended: { type: "string", enum: ["true", "false"] },
          recommendedReason: { type: "string" },
          wizardSteps: { type: "array", items: { type: "integer" } },
          features: { type: "array", items: { type: "string" } },
          active: { type: "string", enum: ["true", "false"] },
          createdAt: { type: "string", format: "date-time" },
          updatedAt: { type: "string", format: "date-time" },
        },
      },
      WizardProgress: {
        type: "object",
        properties: {
          step: { type: "integer" },
          businessName: { type: "string" },
          businessType: { type: "string" },
          state: { type: "string" },
          industry: { type: "string" },
          completed: { type: "boolean" },
        },
      },
      HealthStatus: {
        type: "object",
        properties: {
          status: { type: "string" },
          uptime: { type: "number" },
          timestamp: { type: "string", format: "date-time" },
          version: { type: "string" },
        },
      },
    },
  },
  security: [{ sessionCookie: [] }],
  paths: {
    "/health": {
      get: {
        tags: ["System"],
        summary: "Liveness probe",
        security: [],
        responses: {
          "200": {
            description: "Service is alive",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/HealthStatus" },
              },
            },
          },
        },
      },
    },
    "/ready": {
      get: {
        tags: ["System"],
        summary: "Readiness probe — checks DB connectivity",
        security: [],
        responses: {
          "200": { description: "Service is ready" },
          "503": { description: "Service degraded — DB unavailable" },
        },
      },
    },
    "/auth/register": {
      post: {
        tags: ["Auth"],
        summary: "Create a new account",
        description:
          "Body shape matches the Zod validator in server/routes/auth.ts. Username is required in addition to email/password — the OpenAPI doc previously listed name instead.",
        security: [],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["username", "email", "password"],
                properties: {
                  username: {
                    type: "string",
                    minLength: 3,
                    maxLength: 50,
                    pattern: "^[a-zA-Z0-9_]+$",
                  },
                  email: { type: "string", format: "email" },
                  password: {
                    type: "string",
                    minLength: 8,
                    description:
                      "Must contain uppercase, lowercase, and at least one number.",
                  },
                },
              },
            },
          },
        },
        responses: {
          "201": { description: "Account created" },
          "400": {
            description: "Validation error",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/Error" } },
            },
          },
          "409": { description: "Username or email already registered" },
        },
      },
    },
    "/auth/login": {
      post: {
        tags: ["Auth"],
        summary: "Log in and receive a session cookie",
        description:
          "Body shape matches the route. `username` accepts either a username or an email address — the route resolves both. The OpenAPI doc previously documented email + password only.",
        security: [],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["username", "password"],
                properties: {
                  username: {
                    type: "string",
                    description: "Username or email address.",
                  },
                  password: { type: "string" },
                },
              },
            },
          },
        },
        responses: {
          "200": { description: "Login successful" },
          "401": { description: "Invalid credentials" },
        },
      },
    },
    "/auth/logout": {
      post: {
        tags: ["Auth"],
        summary: "End the current session",
        responses: { "200": { description: "Logged out" } },
      },
    },
    "/auth/me": {
      get: {
        tags: ["Auth"],
        summary: "Get the authenticated user",
        responses: {
          "200": {
            description: "Authenticated user",
            content: { "application/json": { schema: { $ref: "#/components/schemas/User" } } },
          },
          "401": { description: "Unauthenticated" },
        },
      },
    },
    "/conversations": {
      get: {
        tags: ["Conversations"],
        summary: "List all conversations for the current user",
        responses: {
          "200": { description: "Array of conversations", content: { "application/json": { schema: { type: "array", items: { $ref: "#/components/schemas/Conversation" } } } } },
        },
      },
      post: {
        tags: ["Conversations"],
        summary: "Create a new conversation",
        requestBody: {
          required: true,
          content: { "application/json": { schema: { type: "object", properties: { title: { type: "string" } } } } },
        },
        responses: { "201": { description: "Conversation created" } },
      },
    },
    "/conversations/{id}/messages": {
      get: {
        tags: ["Conversations"],
        summary: "Get messages for a conversation",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
        responses: {
          "200": { description: "Messages", content: { "application/json": { schema: { type: "array", items: { $ref: "#/components/schemas/Message" } } } } },
        },
      },
      post: {
        tags: ["Conversations"],
        summary: "Send a message (SSE streaming response)",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
        requestBody: {
          required: true,
          content: { "application/json": { schema: { type: "object", required: ["content"], properties: { content: { type: "string" } } } } },
        },
        responses: {
          "200": { description: "Server-Sent Events stream", content: { "text/event-stream": {} } },
        },
      },
    },
    "/conversations/{id}/handoff": {
      post: {
        tags: ["Conversations"],
        summary: "Request human-agent handoff for a conversation",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
        responses: {
          "200": { description: "Handoff requested" },
          "400": { description: "Invalid conversation id" },
          "404": { description: "Conversation not found" },
        },
      },
    },
    "/users": {
      get: {
        tags: ["Auth"],
        summary: "List users (admin/developer only)",
        responses: {
          "200": { description: "Users" },
          "401": { description: "Unauthenticated" },
          "403": { description: "Insufficient permissions" },
        },
      },
    },
    "/auth/forgot-password": {
      post: {
        tags: ["Auth"],
        summary: "Request a password reset link",
        security: [],
        requestBody: {
          required: true,
          content: { "application/json": { schema: { type: "object", required: ["email"], properties: { email: { type: "string", format: "email" } } } } },
        },
        responses: {
          "200": { description: "Reset request accepted (always 200 to avoid user enumeration)" },
          "429": { description: "Rate limit exceeded" },
        },
      },
    },
    "/auth/password-reset-preview": {
      get: {
        tags: ["Auth"],
        summary: "Developer-only: preview pending password-reset tokens",
        parameters: [{ name: "email", in: "query", required: true, schema: { type: "string", format: "email" } }],
        responses: {
          "200": { description: "Preview payload" },
          "403": { description: "Forbidden in production" },
        },
      },
    },
    "/auth/reset-password": {
      post: {
        tags: ["Auth"],
        summary: "Complete a password reset using a token",
        security: [],
        requestBody: {
          required: true,
          content: { "application/json": { schema: { type: "object", required: ["token", "password"], properties: { token: { type: "string" }, password: { type: "string", minLength: 8 } } } } },
        },
        responses: {
          "200": { description: "Password updated" },
          "400": { description: "Invalid or expired token" },
        },
      },
    },
    "/auth/verify-email": {
      get: {
        tags: ["Auth"],
        summary: "Verify a user's email via token query param",
        security: [],
        parameters: [{ name: "token", in: "query", required: true, schema: { type: "string" } }],
        responses: {
          "200": { description: "Email verified" },
          "400": { description: "Invalid or expired token" },
        },
      },
    },
    "/auth/resend-verification": {
      post: {
        tags: ["Auth"],
        summary: "Re-send the authenticated user's email verification message",
        responses: {
          "200": { description: "Verification queued" },
          "401": { description: "Unauthenticated" },
        },
      },
    },
    "/auth/reset-link-example": {
      get: {
        tags: ["Auth"],
        summary: "Developer-only: example password reset link format",
        responses: {
          "200": { description: "Example link" },
          "403": { description: "Forbidden in production" },
        },
      },
    },
    "/auth/mfa/status": {
      get: {
        tags: ["Auth"],
        summary: "Report MFA enrollment state for the current user",
        responses: {
          "200": { description: "MFA status" },
          "401": { description: "Unauthenticated" },
        },
      },
    },
    "/auth/mfa/enroll": {
      post: {
        tags: ["Auth"],
        summary: "Start TOTP enrollment and return the provisioning secret",
        responses: {
          "200": { description: "Enrollment started" },
          "401": { description: "Unauthenticated" },
          "404": { description: "User not found" },
          "409": { description: "MFA already enabled" },
        },
      },
    },
    "/auth/mfa/verify-enrollment": {
      post: {
        tags: ["Auth"],
        summary: "Confirm TOTP enrollment with a generated code",
        requestBody: {
          required: true,
          content: { "application/json": { schema: { type: "object", required: ["code"], properties: { code: { type: "string" } } } } },
        },
        responses: {
          "200": { description: "MFA enabled with recovery codes" },
          "400": { description: "Missing MFA code" },
          "401": { description: "Unauthenticated or invalid code" },
          "429": { description: "Too many MFA attempts" },
        },
      },
    },
    "/auth/mfa/verify-login": {
      post: {
        tags: ["Auth"],
        summary: "Complete a login MFA challenge and create the session",
        security: [],
        requestBody: {
          required: true,
          content: { "application/json": { schema: { type: "object", required: ["challengeToken", "code"], properties: { challengeToken: { type: "string" }, code: { type: "string" } } } } },
        },
        responses: {
          "200": { description: "Authenticated" },
          "400": { description: "Invalid or expired challenge" },
          "401": { description: "Invalid MFA code" },
          "409": { description: "Challenge already used or factor changed" },
          "429": { description: "Too many MFA attempts" },
        },
      },
    },
    "/auth/mfa/disable": {
      post: {
        tags: ["Auth"],
        summary: "Disable MFA after password and code reauthentication",
        requestBody: {
          required: true,
          content: { "application/json": { schema: { type: "object", required: ["password", "code"], properties: { password: { type: "string" }, code: { type: "string" } } } } },
        },
        responses: {
          "200": { description: "MFA disabled" },
          "401": { description: "Reauthentication failed" },
          "409": { description: "MFA already disabled" },
          "429": { description: "Too many MFA attempts" },
        },
      },
    },
    "/auth/sessions": {
      get: {
        tags: ["Auth"],
        summary: "List the current user's active sessions",
        responses: {
          "200": { description: "Sessions" },
          "401": { description: "Unauthenticated" },
        },
      },
    },
    "/auth/sessions/{sessionId}": {
      delete: {
        tags: ["Auth"],
        summary: "Revoke one of the current user's sessions",
        parameters: [{ name: "sessionId", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          "200": { description: "Session revoked" },
          "401": { description: "Unauthenticated" },
          "404": { description: "Session not found" },
        },
      },
    },
    "/auth/sessions/revoke-all": {
      post: {
        tags: ["Auth"],
        summary: "Revoke every session for the current user",
        responses: {
          "200": { description: "Sessions revoked" },
          "401": { description: "Unauthenticated" },
        },
      },
    },
    "/auth/admin-invitation/accept": {
      post: {
        tags: ["Auth"],
        summary: "Accept an administrator invitation token",
        security: [],
        requestBody: {
          required: true,
          content: { "application/json": { schema: { type: "object", required: ["token"], properties: { token: { type: "string" } } } } },
        },
        responses: {
          "200": { description: "Invitation accepted" },
          "400": { description: "Invalid or expired invitation" },
          "429": { description: "Too many attempts" },
        },
      },
    },
    "/organizations": {
      get: {
        tags: ["Organizations"],
        summary: "List organizations the current user belongs to",
        responses: {
          "200": { description: "Organizations with role and entitlements" },
          "401": { description: "Unauthenticated" },
        },
      },
      post: {
        tags: ["Organizations"],
        summary: "Create an organization owned by the current user",
        requestBody: {
          required: true,
          content: { "application/json": { schema: { type: "object", required: ["name"], properties: { name: { type: "string", minLength: 2, maxLength: 120 }, slug: { type: "string", pattern: "^[a-z0-9-]{3,80}$" } } } } },
        },
        responses: {
          "201": { description: "Organization created" },
          "400": { description: "Invalid organization" },
          "401": { description: "Unauthenticated" },
          "403": { description: "Email verification required" },
        },
      },
    },
    "/organizations/{organizationId}": {
      get: {
        tags: ["Organizations"],
        summary: "Read one organization the current user belongs to",
        parameters: [{ name: "organizationId", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          "200": { description: "Organization" },
          "401": { description: "Unauthenticated" },
          "403": { description: "Not an organization member" },
          "404": { description: "Organization not found" },
        },
      },
    },
    "/organizations/{organizationId}/members": {
      get: {
        tags: ["Organizations"],
        summary: "List organization members",
        parameters: [{ name: "organizationId", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          "200": { description: "Members" },
          "401": { description: "Unauthenticated" },
          "403": { description: "Not an organization member" },
        },
      },
      post: {
        tags: ["Organizations"],
        summary: "Add a registered user to the organization",
        parameters: [{ name: "organizationId", in: "path", required: true, schema: { type: "string" } }],
        requestBody: {
          required: true,
          content: { "application/json": { schema: { type: "object", required: ["email"], properties: { email: { type: "string", format: "email" }, role: { type: "string", enum: ["owner", "admin", "member", "viewer"] } } } } },
        },
        responses: {
          "201": { description: "Member added" },
          "400": { description: "Invalid member" },
          "401": { description: "Unauthenticated" },
          "403": { description: "Insufficient organization permissions" },
          "404": { description: "Organization or user not found" },
          "409": { description: "Plan member limit reached" },
        },
      },
    },
    "/organizations/{organizationId}/members/{memberUserId}": {
      patch: {
        tags: ["Organizations"],
        summary: "Change an organization member's role",
        parameters: [
          { name: "organizationId", in: "path", required: true, schema: { type: "string" } },
          { name: "memberUserId", in: "path", required: true, schema: { type: "string" } },
        ],
        requestBody: {
          required: true,
          content: { "application/json": { schema: { type: "object", required: ["role"], properties: { role: { type: "string", enum: ["owner", "admin", "member", "viewer"] } } } } },
        },
        responses: {
          "200": { description: "Role updated" },
          "400": { description: "Invalid role" },
          "401": { description: "Unauthenticated" },
          "403": { description: "Insufficient organization permissions" },
          "404": { description: "Organization or member not found" },
          "409": { description: "The final owner cannot be demoted" },
        },
      },
      delete: {
        tags: ["Organizations"],
        summary: "Remove an organization member",
        parameters: [
          { name: "organizationId", in: "path", required: true, schema: { type: "string" } },
          { name: "memberUserId", in: "path", required: true, schema: { type: "string" } },
        ],
        responses: {
          "200": { description: "Member removed" },
          "401": { description: "Unauthenticated" },
          "403": { description: "Insufficient organization permissions" },
          "404": { description: "Organization or member not found" },
          "409": { description: "The final owner cannot be removed" },
        },
      },
    },
    "/organizations/{organizationId}/transfer-ownership": {
      post: {
        tags: ["Organizations"],
        summary: "Transfer ownership to another organization member",
        parameters: [{ name: "organizationId", in: "path", required: true, schema: { type: "string" } }],
        requestBody: {
          required: true,
          content: { "application/json": { schema: { type: "object", required: ["userId"], properties: { userId: { type: "string" } } } } },
        },
        responses: {
          "200": { description: "Ownership transferred" },
          "400": { description: "A different organization member is required" },
          "401": { description: "Unauthenticated" },
          "403": { description: "Owner role required" },
          "404": { description: "Organization or target member not found" },
        },
      },
    },
    "/mobile/auth/login": {
      post: {
        tags: ["Mobile"],
        summary: "Create a mobile session",
        security: [],
        responses: {
          "200": { description: "Authenticated" },
          "401": { description: "Invalid credentials" },
        },
      },
    },
    "/mobile/auth/logout": {
      post: {
        tags: ["Mobile"],
        summary: "Destroy the current mobile session",
        responses: { "200": { description: "Signed out" } },
      },
    },
    "/mobile/me": {
      get: {
        tags: ["Mobile"],
        summary: "Return the current mobile user",
        responses: {
          "200": { description: "Current user" },
          "401": { description: "Unauthenticated" },
        },
      },
    },
    "/mobile/dashboard": {
      get: {
        tags: ["Mobile"],
        summary: "Mobile dashboard summary",
        responses: {
          "200": { description: "Conversation count and checklist progress" },
          "401": { description: "Unauthenticated" },
        },
      },
    },
    "/mobile/formation/progress": {
      get: {
        tags: ["Mobile"],
        summary: "Mobile formation wizard progress",
        responses: {
          "200": { description: "Current formation progress" },
          "401": { description: "Unauthenticated" },
        },
      },
    },
    "/mobile/documents": {
      get: {
        tags: ["Mobile"],
        summary: "List saved documents for the current user",
        responses: {
          "200": { description: "Saved documents" },
          "401": { description: "Unauthenticated" },
        },
      },
    },
    "/mobile/push-token": {
      post: {
        tags: ["Mobile"],
        summary: "Register a push notification token for the current device",
        responses: {
          "200": { description: "Token registered" },
          "400": { description: "Push token missing" },
          "401": { description: "Unauthenticated" },
        },
      },
    },
    "/mobile/compliance/reminders": {
      get: {
        tags: ["Mobile"],
        summary: "List compliance reminders for the current user",
        responses: {
          "200": { description: "Reminders" },
          "401": { description: "Unauthenticated" },
        },
      },
    },
    "/funding": {
      get: {
        tags: ["Funding"],
        summary: "List curated provider directory entries (legacy path)",
        description:
          "Pro-only provider and affiliate directory. Directory entries are separate from educational recommendation scores.",
        responses: {
          "200": { description: "Curated provider directory entries" },
          "401": { description: "Unauthenticated" },
          "403": { description: "Pro access required" },
        },
      },
    },
    "/funding/directory": {
      get: {
        tags: ["Funding"],
        summary: "List curated provider directory entries",
        description:
          "Pro-only provider and affiliate directory. Directory entries never affect deterministic recommendation scores.",
        responses: {
          "200": { description: "Curated provider directory entries and disclosure" },
          "401": { description: "Unauthenticated" },
          "403": { description: "Pro access required" },
        },
      },
    },
    "/user/funding-profile": {
      get: {
        tags: ["Funding"],
        summary: "Get the authenticated user's financing profile",
        responses: {
          "200": { description: "Complete financing profile or null" },
          "401": { description: "Unauthenticated" },
          "403": { description: "Pro access required" },
        },
      },
      put: {
        tags: ["Funding"],
        summary: "Validate and save the complete financing profile",
        description:
          "Collects funding need, use, stage, revenue, cash flow, credit band, debt, collateral, preferences, adverse events, and document readiness. Voluntary ownership filters require consent.",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { type: "object", additionalProperties: true },
            },
          },
        },
        responses: {
          "200": { description: "Validated financing profile" },
          "400": { description: "Validation error" },
          "401": { description: "Unauthenticated" },
          "403": { description: "Pro access required" },
        },
      },
    },
    "/funding/recommendations": {
      get: {
        tags: ["Funding"],
        summary: "Get the latest persisted financing recommendation run",
        responses: {
          "200": { description: "Latest run, history count, and profile-change status" },
          "401": { description: "Unauthenticated" },
          "403": { description: "Pro access required" },
        },
      },
      post: {
        tags: ["Funding"],
        summary: "Generate and persist three to five financing paths",
        description:
          "Applies hard gates, then the deterministic 30/25/15/10/10/10 ranking model. Fit is relative and is not a provider decision probability.",
        responses: {
          "201": { description: "Persisted deterministic recommendation run" },
          "400": { description: "Profile missing or invalid" },
          "401": { description: "Unauthenticated" },
          "403": { description: "Pro access required" },
        },
      },
    },
    "/funding/re-evaluate": {
      post: {
        tags: ["Funding"],
        summary: "Re-evaluate financing paths after profile changes",
        responses: {
          "201": { description: "New persisted recommendation run" },
          "400": { description: "Profile missing or invalid" },
          "401": { description: "Unauthenticated" },
          "403": { description: "Pro access required" },
        },
      },
    },
    "/funding/eligibility": {
      get: {
        tags: ["Funding"],
        summary: "Get funding-readiness and hard-gate results",
        description:
          "Returns readiness, relative path fit, requirements already met, gaps, and excluded paths without claiming a provider decision.",
        responses: {
          "200": { description: "Funding-readiness and gate summary" },
          "400": { description: "Funding profile is required" },
          "401": { description: "Unauthenticated" },
          "403": { description: "Pro access required" },
        },
      },
    },
    "/funding/calculator": {
      post: {
        tags: ["Funding"],
        summary: "Calculate amortizing or factor-rate financing cost",
        description:
          "Uses only user- or provider-supplied terms. Factor-rate annualization is explicitly not APR.",
        requestBody: financingCalculatorRequestBody,
        responses: {
          "200": { description: "Payment, financing cost, and total repayment" },
          "400": { description: "Invalid calculation terms" },
          "401": { description: "Unauthenticated" },
          "403": { description: "Pro access required" },
        },
      },
    },
    "/funding/application-package": {
      post: {
        tags: ["Funding"],
        summary: "Build an educational application-preparation package",
        description:
          "Returns a use-of-funds statement, selected paths, document checklist, provider questions, and 30/60/90-day plan. It does not submit an application.",
        responses: {
          "201": { description: "Application-preparation package" },
          "400": { description: "Profile or selected paths are invalid" },
          "401": { description: "Unauthenticated" },
          "403": { description: "Pro access required" },
        },
      },
    },
    "/user/financing-recommendations": {
      get: {
        tags: ["Funding"],
        summary: "List saved server-generated financing paths",
        responses: {
          "200": { description: "Saved financing paths" },
          "401": { description: "Unauthenticated" },
          "403": { description: "Pro access required" },
        },
      },
      post: {
        tags: ["Funding"],
        summary: "Save a path from a persisted engine run",
        description:
          "Accepts a path id; client-supplied scores or recommendation objects are ignored.",
        responses: {
          "201": { description: "Saved financing path" },
          "400": { description: "No persisted recommendation for the path" },
          "401": { description: "Unauthenticated" },
          "403": { description: "Pro access required" },
        },
      },
    },
    "/user/financing-recommendations/{id}": {
      patch: {
        tags: ["Funding"],
        summary: "Update notes or preparation status for a saved path",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
        responses: {
          "200": { description: "Updated saved path" },
          "400": { description: "Validation error" },
          "404": { description: "Saved path not found" },
        },
      },
      delete: {
        tags: ["Funding"],
        summary: "Delete a saved financing path and its attached alerts",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
        responses: {
          "204": { description: "Deleted" },
          "404": { description: "Saved path not found" },
        },
      },
    },
    "/user/financing-alerts": {
      get: {
        tags: ["Funding"],
        summary: "List financing deadlines and follow-up alerts",
        responses: {
          "200": { description: "Financing alerts" },
          "401": { description: "Unauthenticated" },
          "403": { description: "Pro access required" },
        },
      },
      post: {
        tags: ["Funding"],
        summary: "Create a financing deadline or follow-up alert",
        responses: {
          "201": { description: "Created alert" },
          "400": { description: "Validation error" },
          "401": { description: "Unauthenticated" },
          "403": { description: "Pro access required" },
        },
      },
    },
    "/user/financing-alerts/{id}": {
      patch: {
        tags: ["Funding"],
        summary: "Update a financing alert",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
        responses: {
          "200": { description: "Updated alert" },
          "400": { description: "Validation error" },
          "404": { description: "Alert not found" },
        },
      },
      delete: {
        tags: ["Funding"],
        summary: "Delete a financing alert",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
        responses: {
          "204": { description: "Deleted" },
          "404": { description: "Alert not found" },
        },
      },
    },
    "/user/saved-funding-options": {
      get: {
        tags: ["Funding"],
        summary: "List legacy provider-directory bookmarks",
        responses: {
          "200": { description: "Saved provider-directory bookmarks" },
          "401": { description: "Unauthenticated" },
          "403": { description: "Pro access required" },
        },
      },
      post: {
        tags: ["Funding"],
        summary: "Save a legacy provider-directory bookmark",
        responses: {
          "201": { description: "Saved provider bookmark" },
          "400": { description: "Validation error" },
          "401": { description: "Unauthenticated" },
          "403": { description: "Pro access required" },
        },
      },
    },
    "/user/saved-funding-options/{id}": {
      delete: {
        tags: ["Funding"],
        summary: "Delete a legacy provider-directory bookmark",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
        responses: {
          "204": { description: "Deleted" },
          "404": { description: "Bookmark not found" },
        },
      },
    },
    "/agents/funding/refresh": {
      post: {
        tags: ["Funding"],
        summary: "Trigger a funding-options refresh agent (admin/developer only)",
        parameters: [{ name: "async", in: "query", schema: { type: "boolean" }, description: "If true, run via background job queue" }],
        responses: {
          "200": { description: "Refresh complete" },
          "202": { description: "Refresh queued" },
          "401": { description: "Unauthenticated" },
          "403": { description: "Insufficient permissions" },
        },
      },
    },
    "/resources": {
      get: {
        tags: ["Resources"],
        summary: "List business resources (paginated)",
        parameters: [
          { name: "limit", in: "query", schema: { type: "integer", default: 50, maximum: 200 } },
          { name: "offset", in: "query", schema: { type: "integer", default: 0 } },
        ],
        responses: {
          "200": { description: "Resources", content: { "application/json": { schema: { type: "object", properties: { data: { type: "array", items: { $ref: "#/components/schemas/Resource" } }, total: { type: "integer" }, limit: { type: "integer" }, offset: { type: "integer" } } } } } },
        },
      },
    },
    "/agents/resources/refresh": {
      post: {
        tags: ["Resources"],
        summary: "Trigger a resource-library refresh agent (admin/developer only)",
        parameters: [{ name: "async", in: "query", schema: { type: "boolean" } }],
        responses: {
          "200": { description: "Refresh complete" },
          "202": { description: "Refresh queued" },
          "401": { description: "Unauthenticated" },
          "403": { description: "Insufficient permissions" },
        },
      },
    },
    "/compliance/states": {
      get: {
        tags: ["Compliance"],
        summary: "List generalized compliance guidance for all 50 US states",
        responses: { "200": { description: "State compliance data" } },
      },
    },
    "/compliance/states/{abbr}": {
      get: {
        tags: ["Compliance"],
        summary: "Get compliance data for a single state",
        parameters: [{ name: "abbr", in: "path", required: true, schema: { type: "string", minLength: 2, maxLength: 2 } }],
        responses: {
          "200": { description: "State compliance data" },
          "404": { description: "State not found" },
        },
      },
    },
    "/agents/compliance/refresh": {
      post: {
        tags: ["Compliance"],
        summary: "Trigger a state-compliance refresh agent (admin/developer only)",
        parameters: [{ name: "async", in: "query", schema: { type: "boolean" } }],
        responses: {
          "200": { description: "Refresh complete" },
          "202": { description: "Refresh queued" },
          "401": { description: "Unauthenticated" },
          "403": { description: "Insufficient permissions" },
        },
      },
    },
    "/documents/types": {
      get: {
        tags: ["Documents"],
        summary: "List available document templates",
        responses: {
          "200": { description: "Templates", content: { "application/json": { schema: { type: "array", items: { $ref: "#/components/schemas/DocumentTemplate" } } } } },
        },
      },
    },
    "/generate-image": {
      post: {
        tags: ["AI"],
        summary: "Generate an image from a prompt",
        requestBody: {
          required: true,
          content: { "application/json": { schema: { type: "object", required: ["prompt"], properties: { prompt: { type: "string" }, size: { type: "string" } } } } },
        },
        responses: { "200": { description: "Generated image" }, "400": { description: "Prompt required" } },
      },
    },
    "/documents/generate": {
      post: {
        tags: ["Documents"],
        summary: "Generate a document from a template (Pro)",
        description:
          "Body shape matches the route's Zod validator in server/routes/documents.ts. Response includes the generated document plus AI provenance and a `saved` flag indicating whether it was persisted to the user's library.",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["templateSlug", "inputs"],
                properties: {
                  templateSlug: { type: "string", minLength: 1 },
                  inputs: {
                    type: "object",
                    additionalProperties: { type: "string" },
                  },
                },
              },
            },
          },
        },
        responses: {
          "200": { description: "Generated document with provenance" },
          "201": { description: "Generated document with provenance (legacy success status)" },
          "400": { description: "Validation error or missing required field" },
          "401": { description: "Unauthenticated" },
          "403": { description: "Pro subscription required" },
          "404": { description: "Template not found" },
          "503": { description: "AI provider degraded or disabled" },
        },
      },
    },
    "/formation/profile": {
      get: {
        tags: ["Formation"],
        summary: "Get the authenticated user's formation profile data",
        responses: { "200": { description: "Formation profile" }, "401": { description: "Unauthenticated" } },
      },
      put: {
        tags: ["Formation"],
        summary: "Update the authenticated user's formation profile data",
        responses: { "200": { description: "Updated" }, "201": { description: "Created" }, "401": { description: "Unauthenticated" } },
      },
    },
    "/formation/launch-package": {
      post: {
        tags: ["Formation"],
        summary: "Generate a post-formation launch package",
        responses: { "201": { description: "Launch package generated" }, "403": { description: "Pro required" } },
      },
    },
    "/formation/launch-package/latest": {
      get: {
        tags: ["Formation"],
        summary: "Get the latest launch package",
        responses: { "200": { description: "Latest launch package" }, "401": { description: "Unauthenticated" } },
      },
    },
    "/formation/launch-package/{id}/download": {
      get: {
        tags: ["Formation"],
        summary: "Download a launch package as markdown",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
        responses: { "200": { description: "Markdown file" }, "404": { description: "Not found" } },
      },
    },
    "/user/documents": {
      get: {
        tags: ["Documents"],
        summary: "List the authenticated user's saved documents",
        responses: {
          "200": { description: "Saved documents" },
          "401": { description: "Unauthenticated" },
        },
      },
    },
    "/user/documents/{id}": {
      get: {
        tags: ["Documents"],
        summary: "Fetch one of the authenticated user's saved documents",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
        responses: {
          "200": { description: "Document" },
          "404": { description: "Document not found" },
        },
      },
      patch: {
        tags: ["Documents"],
        summary: "Update a saved document",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
        responses: { "200": { description: "Updated" }, "404": { description: "Document not found" } },
      },
      delete: {
        tags: ["Documents"],
        summary: "Delete one of the authenticated user's saved documents",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
        responses: {
          "204": { description: "Deleted" },
          "401": { description: "Unauthenticated" },
          "404": { description: "Document not found" },
        },
      },
    },
    "/user/documents/{id}/download": {
      get: {
        tags: ["Documents"],
        summary: "Download a saved document",
        parameters: [
          { name: "id", in: "path", required: true, schema: { type: "integer" } },
          { name: "format", in: "query", schema: { type: "string", enum: ["txt", "json"] } },
        ],
        responses: { "200": { description: "Document export" }, "404": { description: "Document not found" } },
      },
    },
    "/tools/name-generator": {
      post: {
        tags: ["Tools"],
        summary: "AI-powered business name generator",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["industry"],
                properties: {
                  industry: { type: "string" },
                  keywords: { type: "string" },
                  state: { type: "string" },
                  entityType: { type: "string", enum: ["LLC", "Corporation", "Both"] },
                },
              },
            },
          },
        },
        responses: {
          "200": { description: "Filtered name suggestions" },
          "400": { description: "Invalid request" },
          "502": { description: "AI returned an unexpected response" },
          "503": { description: "AI service not configured" },
        },
      },
    },
    "/tools/usage": {
      get: {
        tags: ["Tools"],
        summary: "Get the current user's or visitor's monthly tool usage",
        security: [],
        responses: { "200": { description: "Tool usage" } },
      },
    },
    "/partners": {
      get: {
        tags: ["Partners"],
        summary: "List partner companies",
        security: [],
        parameters: [
          { name: "category", in: "query", schema: { type: "string" } },
          { name: "wizardStep", in: "query", schema: { type: "integer" } },
        ],
        responses: {
          "200": { description: "Partners", content: { "application/json": { schema: { type: "array", items: { $ref: "#/components/schemas/Partner" } } } } },
        },
      },
    },
    "/partners/{id}/redirect": {
      get: {
        tags: ["Partners"],
        summary: "Tracked redirect to an affiliate URL (logs partnerClicks)",
        security: [],
        parameters: [
          { name: "id", in: "path", required: true, schema: { type: "integer" } },
          { name: "ref", in: "query", schema: { type: "string" } },
        ],
        responses: {
          "302": { description: "Redirected to affiliate URL" },
          "400": { description: "Invalid partner id" },
          "404": { description: "Partner not found" },
        },
      },
    },
    "/partners/{id}/impression": {
      post: {
        tags: ["Partners"],
        summary: "Track a partner impression for attribution analytics",
        security: [],
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
        responses: { "201": { description: "Tracked" }, "404": { description: "Partner not found" } },
      },
    },
    "/wizard/progress": {
      get: {
        tags: ["Wizard"],
        summary: "Get business-formation wizard progress (Pro)",
        responses: {
          "200": { description: "Progress data" },
          "401": { description: "Unauthenticated" },
          "403": { description: "Pro subscription required" },
        },
      },
      put: {
        tags: ["Wizard"],
        summary: "Save wizard progress (Pro)",
        requestBody: {
          required: true,
          content: { "application/json": { schema: { type: "object", properties: { currentStep: { type: "integer" }, data: { type: "object" }, completed: { type: "boolean" } } } } },
        },
        responses: {
          "200": { description: "Progress saved" },
          "401": { description: "Unauthenticated" },
          "403": { description: "Pro subscription required" },
        },
      },
    },
    "/stripe/config": {
      get: {
        tags: ["Stripe"],
        summary: "Get Stripe publishable key",
        security: [],
        responses: { "200": { description: "Stripe configuration" } },
      },
    },
    "/stripe/create-checkout-session": {
      post: {
        tags: ["Stripe"],
        summary: "Create a Stripe Checkout session for Pro subscription",
        responses: {
          "200": {
            description: "Checkout URL to redirect the user to",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: { url: { type: "string", format: "uri" } },
                },
              },
            },
          },
          "401": { description: "Unauthenticated" },
          "500": { description: "Stripe not configured or checkout failed" },
        },
      },
    },
    "/stripe/create-portal-session": {
      post: {
        tags: ["Stripe"],
        summary: "Create a Stripe Customer Portal session",
        responses: {
          "200": { description: "Portal URL" },
          "400": { description: "User has no active Stripe customer" },
          "401": { description: "Unauthenticated" },
        },
      },
    },
    "/stripe/reconcile": {
      post: {
        tags: ["Stripe"],
        summary: "Reconcile the current user's subscription state against Stripe",
        responses: {
          "200": { description: "Reconciled entitlement state" },
          "401": { description: "Unauthenticated" },
          "503": { description: "Stripe could not be reached" },
        },
      },
    },
    "/stripe/webhook": {
      post: {
        tags: ["Stripe"],
        summary: "Stripe webhook receiver (signature-verified)",
        security: [],
        responses: {
          "200": { description: "Event processed" },
          "400": { description: "Missing/invalid signature or raw body" },
        },
      },
    },
    "/email-leads": {
      post: {
        tags: ["Marketing"],
        summary: "Capture an email lead from a public form",
        security: [],
        requestBody: {
          required: true,
          content: { "application/json": { schema: { type: "object", required: ["email", "source"], properties: { email: { type: "string", format: "email" }, source: { type: "string" }, context: { type: "object" } } } } },
        },
        responses: {
          "201": { description: "Lead captured" },
          "400": { description: "Validation error" },
        },
      },
    },
    "/admin/email-leads": {
      get: {
        tags: ["Admin"],
        summary: "List captured email leads (admin only)",
        parameters: [
          { name: "source", in: "query", schema: { type: "string" } },
          { name: "limit", in: "query", schema: { type: "integer", default: 50, maximum: 200 } },
          { name: "offset", in: "query", schema: { type: "integer", default: 0 } },
        ],
        responses: {
          "200": { description: "Lead list with total count" },
          "401": { description: "Unauthenticated" },
          "403": { description: "Insufficient permissions" },
        },
      },
    },
    "/admin/metrics": {
      get: {
        tags: ["Admin"],
        summary: "Admin metrics snapshot",
        responses: { "200": { description: "Metrics snapshot" }, "403": { description: "Insufficient permissions" } },
      },
    },
    "/admin/jobs": {
      get: {
        tags: ["Admin"],
        summary: "List background jobs",
        responses: { "200": { description: "Jobs" }, "403": { description: "Insufficient permissions" } },
      },
    },
    "/admin/jobs/{jobId}": {
      get: {
        tags: ["Admin"],
        summary: "Get a background job",
        parameters: [{ name: "jobId", in: "path", required: true, schema: { type: "string" } }],
        responses: { "200": { description: "Job" }, "404": { description: "Not found" } },
      },
    },
    "/admin/jobs/{jobId}/retry": {
      post: {
        tags: ["Admin"],
        summary: "Retry a failed background job record",
        parameters: [{ name: "jobId", in: "path", required: true, schema: { type: "string" } }],
        responses: { "200": { description: "Queued" }, "404": { description: "Not found" } },
      },
    },
    "/admin/jobs/dead-letter/v2": {
      get: {
        tags: ["Admin"],
        summary: "List dead-letter jobs from the durable job store",
        parameters: [{ name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: 500 } }],
        responses: {
          "200": { description: "Dead-letter jobs" },
          "403": { description: "Insufficient permissions" },
        },
      },
    },
    "/admin/jobs/{jobId}/replay": {
      post: {
        tags: ["Admin"],
        summary: "Replay a terminal durable job",
        parameters: [{ name: "jobId", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          "200": { description: "Job requeued" },
          "403": { description: "Insufficient permissions" },
          "409": { description: "Job cannot be replayed" },
        },
      },
    },
    "/admin/jobs/{jobId}/cancel-request": {
      post: {
        tags: ["Admin"],
        summary: "Request cancellation of a queued or running durable job",
        parameters: [{ name: "jobId", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          "200": { description: "Job cancelled" },
          "202": { description: "Cancellation requested for a running job" },
          "403": { description: "Insufficient permissions" },
          "409": { description: "Job cannot be cancelled" },
        },
      },
    },
    "/admin/operations/summary": {
      get: {
        tags: ["Admin"],
        summary: "Queue, outbox, and worker health summary",
        responses: {
          "200": { description: "Operations are healthy" },
          "403": { description: "Insufficient permissions" },
          "503": { description: "Stale workers or failed outbox events" },
        },
      },
    },
    "/admin/operations/workers": {
      get: {
        tags: ["Admin"],
        summary: "List worker heartbeats",
        parameters: [{ name: "maxAgeSeconds", in: "query", schema: { type: "integer", minimum: 30, maximum: 3600 } }],
        responses: {
          "200": { description: "Worker heartbeats" },
          "403": { description: "Insufficient permissions" },
        },
      },
    },
    "/admin/operations/retention/prune": {
      post: {
        tags: ["Admin"],
        summary: "Prune terminal jobs, delivered outbox events, and old auth events",
        requestBody: {
          required: false,
          content: { "application/json": { schema: { type: "object", properties: { retentionDays: { type: "integer", minimum: 7, maximum: 3650 } } } } },
        },
        responses: {
          "200": { description: "Prune counts" },
          "403": { description: "Insufficient permissions" },
        },
      },
    },
    "/admin/outbox": {
      get: {
        tags: ["Admin"],
        summary: "List transactional outbox events with metrics",
        parameters: [
          { name: "status", in: "query", schema: { type: "string" } },
          { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: 500 } },
        ],
        responses: {
          "200": { description: "Outbox events" },
          "403": { description: "Insufficient permissions" },
        },
      },
    },
    "/admin/outbox/{eventId}/replay": {
      post: {
        tags: ["Admin"],
        summary: "Replay a failed or cancelled outbox event",
        parameters: [{ name: "eventId", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          "200": { description: "Event requeued" },
          "403": { description: "Insufficient permissions" },
          "409": { description: "Only failed or cancelled events can be replayed" },
        },
      },
    },
    "/admin/workflows/{workflowRunId}/checkpoints": {
      get: {
        tags: ["Admin"],
        summary: "List checkpoints recorded for a workflow run",
        parameters: [{ name: "workflowRunId", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          "200": { description: "Checkpoints" },
          "403": { description: "Insufficient permissions" },
        },
      },
    },
    "/admin/analytics/overview": {
      get: {
        tags: ["Admin"],
        summary: "Admin analytics overview",
        responses: { "200": { description: "Overview metrics" } },
      },
    },
    "/admin/analytics/partners": {
      get: {
        tags: ["Admin"],
        summary: "Partner attribution analytics",
        responses: { "200": { description: "Partner analytics" } },
      },
    },
    "/admin/email-events": {
      get: {
        tags: ["Admin"],
        summary: "Email delivery event log",
        responses: { "200": { description: "Email events" } },
      },
    },
    "/admin/handoffs": {
      get: {
        tags: ["Admin"],
        summary: "List handoff requests",
        responses: { "200": { description: "Handoffs" } },
      },
    },
    "/admin/handoffs/{id}": {
      put: {
        tags: ["Admin"],
        summary: "Update a handoff request",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
        responses: { "200": { description: "Updated" }, "404": { description: "Not found" } },
      },
    },
    "/admin/tool-usage": {
      get: {
        tags: ["Admin"],
        summary: "List tool usage counters",
        responses: { "200": { description: "Usage rows" } },
      },
    },
    "/admin/route-contracts": {
      get: {
        tags: ["Admin"],
        summary: "List the authoritative HTTP route contract manifest",
        description:
          "Returns the inventory of routes the platform commits to expose. Useful for confirming feature completeness in production.",
        responses: {
          "200": { description: "Route contract manifest" },
          "401": { description: "Unauthenticated" },
          "403": { description: "Insufficient permissions" },
        },
      },
    },
    "/admin/capabilities": {
      get: {
        tags: ["Admin"],
        summary: "Capability health report",
        description:
          "Returns each registered platform capability with its required env vars, missing env vars, and a status (ready/degraded/disabled).",
        responses: {
          "200": { description: "Capability statuses" },
          "401": { description: "Unauthenticated" },
          "403": { description: "Insufficient permissions" },
        },
      },
    },
    "/actions/track": {
      post: {
        tags: ["Actions"],
        summary: "Record a user action event",
        description:
          "Unified click/CTA/form/wizard/document tracking. Anonymous-keyed and never blocks user UX on the client side.",
        responses: {
          "201": { description: "Action recorded" },
          "202": { description: "Tracking failed (non-blocking)" },
          "400": { description: "Validation error" },
        },
      },
    },
    "/actions/outbound": {
      get: {
        tags: ["Actions"],
        summary: "Safety-checked outbound redirect",
        description:
          "Resolves partner/funding_option/resource targets to their stored URL, validates the destination, records action + outbound events, then 302-redirects when allowed.",
        parameters: [
          { name: "targetType", in: "query", required: true, schema: { type: "string" } },
          { name: "targetId", in: "query", required: false, schema: { type: "string" } },
          { name: "url", in: "query", required: true, schema: { type: "string", format: "uri" } },
          { name: "placement", in: "query", required: false, schema: { type: "string" } },
          { name: "campaign", in: "query", required: false, schema: { type: "string" } },
          { name: "source", in: "query", required: false, schema: { type: "string" } },
        ],
        responses: {
          "302": { description: "Redirect to validated destination" },
          "400": { description: "Outbound link blocked" },
        },
      },
    },
    "/admin/actions/recent": {
      get: {
        tags: ["Admin"],
        summary: "Recent action events (admin/developer)",
        parameters: [
          { name: "limit", in: "query", required: false, schema: { type: "integer", minimum: 1, maximum: 500 } },
        ],
        responses: {
          "200": { description: "Recent events" },
          "401": { description: "Unauthenticated" },
          "403": { description: "Insufficient permissions" },
        },
      },
    },
    "/admin/actions/rollups": {
      get: {
        tags: ["Admin"],
        summary: "Read pre-computed action rollup rows",
        description:
          "Returns rows from action_rollups, filtered by granularity and optional dimension filters. Backed by the action-rollup worker which upserts rollups hourly/daily.",
        parameters: [
          { name: "granularity", in: "query", required: false, schema: { type: "string", enum: ["hour", "day", "week", "month"] } },
          { name: "from", in: "query", required: false, schema: { type: "string", format: "date-time" } },
          { name: "to", in: "query", required: false, schema: { type: "string", format: "date-time" } },
          { name: "actionType", in: "query", required: false, schema: { type: "string" } },
          { name: "targetType", in: "query", required: false, schema: { type: "string" } },
          { name: "targetId", in: "query", required: false, schema: { type: "string" } },
          { name: "campaign", in: "query", required: false, schema: { type: "string" } },
          { name: "placement", in: "query", required: false, schema: { type: "string" } },
        ],
        responses: {
          "200": { description: "Rollup rows" },
          "400": { description: "Validation error" },
          "401": { description: "Unauthenticated" },
          "403": { description: "Insufficient permissions" },
        },
      },
    },
    "/admin/actions/rollups/recompute": {
      post: {
        tags: ["Admin"],
        summary: "Force a recompute of the current hour and day buckets",
        responses: {
          "200": { description: "Recompute counts" },
          "401": { description: "Unauthenticated" },
          "403": { description: "Insufficient permissions" },
        },
      },
    },
    "/admin/actions/summary": {
      get: {
        tags: ["Admin"],
        summary: "Action counts grouped by action_type and target_type",
        responses: {
          "200": { description: "Grouped counts" },
          "401": { description: "Unauthenticated" },
          "403": { description: "Insufficient permissions" },
        },
      },
    },
    "/admin/actions/outbound": {
      get: {
        tags: ["Admin"],
        summary: "Recent outbound link events (admin/developer)",
        parameters: [
          { name: "limit", in: "query", required: false, schema: { type: "integer", minimum: 1, maximum: 500 } },
        ],
        responses: {
          "200": { description: "Outbound events" },
          "401": { description: "Unauthenticated" },
          "403": { description: "Insufficient permissions" },
        },
      },
    },
    "/admin/actions/outbound/summary": {
      get: {
        tags: ["Admin"],
        summary: "Outbound counts grouped by destination host with block totals",
        responses: {
          "200": { description: "Host-level rollup" },
          "401": { description: "Unauthenticated" },
          "403": { description: "Insufficient permissions" },
        },
      },
    },
    "/admin/ai/status": {
      get: {
        tags: ["Admin"],
        summary: "Admin AI status (LLM + agents)",
        responses: {
          "200": { description: "Status" },
          "401": { description: "Unauthenticated" },
          "403": { description: "Insufficient permissions" },
        },
      },
    },
    "/admin/ai/runs": {
      get: {
        tags: ["Admin"],
        summary: "List recent AI run audit rows",
        parameters: [
          { name: "limit", in: "query", required: false, schema: { type: "integer", minimum: 1, maximum: 500 } },
        ],
        responses: {
          "200": { description: "AI run audit rows" },
          "401": { description: "Unauthenticated" },
          "403": { description: "Insufficient permissions" },
        },
      },
    },
    "/admin/ai/costs": {
      get: {
        tags: ["Admin"],
        summary: "Durable AI spend summary aggregated from ai_runs",
        parameters: [
          { name: "days", in: "query", required: false, schema: { type: "integer", minimum: 1, maximum: 365 } },
        ],
        responses: {
          "200": { description: "Cost summary by model" },
          "401": { description: "Unauthenticated" },
          "403": { description: "Insufficient permissions" },
        },
      },
    },
    "/ai/status": {
      get: {
        tags: ["AI"],
        summary: "Public LLM configuration status",
        responses: {
          "200": { description: "AI status" },
          "429": { description: "Rate limited" },
        },
      },
    },
    "/ai/agents": {
      get: {
        tags: ["AI"],
        summary: "List registered AI agents",
        responses: {
          "200": { description: "Agents" },
          "429": { description: "Rate limited" },
        },
      },
    },
    "/ai/agents/naming/run": {
      post: {
        tags: ["AI"],
        summary: "Run the business naming agent",
        responses: {
          "200": { description: "Agent result" },
          "400": { description: "Validation error" },
          "429": { description: "Rate limited" },
        },
      },
    },
    "/ai/agents/tutor/run": {
      post: {
        tags: ["AI"],
        summary: "Run the AI tutor agent directly",
        responses: {
          "200": { description: "Agent result" },
          "400": { description: "Validation error" },
          "429": { description: "Rate limited" },
        },
      },
    },
    "/ai/agents/funding_refresh/run": {
      post: {
        tags: ["AI"],
        summary: "Run the funding refresh agent (admin/developer)",
        responses: {
          "200": { description: "Agent result" },
          "401": { description: "Unauthenticated" },
          "403": { description: "Insufficient permissions" },
          "429": { description: "Rate limited" },
        },
      },
    },
    "/ai/agents/resources_refresh/run": {
      post: {
        tags: ["AI"],
        summary: "Run the resources refresh agent (admin/developer)",
        responses: {
          "200": { description: "Agent result" },
          "401": { description: "Unauthenticated" },
          "403": { description: "Insufficient permissions" },
          "429": { description: "Rate limited" },
        },
      },
    },
    "/ai/agents/pipeline": {
      post: {
        tags: ["AI"],
        summary: "Run a pipeline of agents (admin/developer)",
        responses: {
          "200": { description: "Pipeline results" },
          "400": { description: "Validation error" },
          "401": { description: "Unauthenticated" },
          "403": { description: "Insufficient permissions" },
          "429": { description: "Rate limited" },
        },
      },
    },
    "/ai/tutor/sessions": {
      post: {
        tags: ["AI"],
        summary: "Create a new AI tutor session",
        responses: {
          "201": { description: "Session created" },
          "400": { description: "Validation error" },
          "401": { description: "Unauthenticated" },
          "429": { description: "Rate limited" },
        },
      },
    },
    "/ai/tutor/sessions/{id}": {
      get: {
        tags: ["AI"],
        summary: "Fetch a tutor session and its messages",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          "200": { description: "Session" },
          "401": { description: "Unauthenticated" },
          "404": { description: "Session not found" },
          "429": { description: "Rate limited" },
        },
      },
    },
    "/ai/tutor/sessions/{id}/messages": {
      post: {
        tags: ["AI"],
        summary: "Send a user message to a tutor session",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          "200": { description: "Tutor reply" },
          "400": { description: "Validation error" },
          "401": { description: "Unauthenticated" },
          "404": { description: "Session not found" },
          "429": { description: "Rate limited" },
          "503": { description: "AI degraded or disabled" },
        },
      },
    },
    "/formation/plan": {
      post: {
        tags: ["Formation"],
        summary: "Build and persist a formation launch plan",
        description:
          "Produces a deterministic, engine-backed formation checklist for the supplied business and stores it as a launch package.",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["businessName", "stateAbbr", "entityType", "industry"],
                properties: {
                  businessName: { type: "string", minLength: 2 },
                  stateAbbr: { type: "string", minLength: 2, maxLength: 2 },
                  entityType: {
                    type: "string",
                    enum: ["LLC", "Corporation", "Nonprofit", "Sole Proprietorship"],
                  },
                  industry: { type: "string", minLength: 2 },
                  owners: {
                    type: "array",
                    items: {
                      type: "object",
                      required: ["name", "ownershipPercent"],
                      properties: {
                        name: { type: "string" },
                        ownershipPercent: { type: "number" },
                      },
                    },
                  },
                },
              },
            },
          },
        },
        responses: {
          "201": { description: "Plan generated and persisted" },
          "400": { description: "Validation error" },
          "401": { description: "Unauthenticated" },
        },
      },
    },
    "/formation/packages": {
      get: {
        tags: ["Formation"],
        summary: "List the authenticated user's saved formation packages",
        responses: {
          "200": { description: "Saved packages" },
          "401": { description: "Unauthenticated" },
        },
      },
    },
    "/formation/packages/{id}": {
      get: {
        tags: ["Formation"],
        summary: "Fetch one of the authenticated user's formation packages",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
        responses: {
          "200": { description: "Package" },
          "401": { description: "Unauthenticated" },
          "404": { description: "Not found" },
        },
      },
      delete: {
        tags: ["Formation"],
        summary: "Delete one of the authenticated user's formation packages",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
        responses: {
          "200": { description: "Deleted" },
          "401": { description: "Unauthenticated" },
          "404": { description: "Not found" },
        },
      },
    },
    "/compliance/requirements": {
      get: {
        tags: ["Compliance"],
        summary: "Build compliance requirements for a state and entity type",
        description:
          "Returns deterministic, engine-backed compliance items. Output includes mandatory verification warnings — not legal or tax advice.",
        parameters: [
          { name: "stateAbbr", in: "query", required: true, schema: { type: "string", minLength: 2, maxLength: 2 } },
          { name: "entityType", in: "query", required: false, schema: { type: "string" } },
        ],
        responses: {
          "200": { description: "Requirements" },
          "400": { description: "Validation error" },
          "404": { description: "State compliance profile not found" },
        },
      },
    },
    "/compliance/evaluate": {
      post: {
        tags: ["Compliance"],
        summary: "Evaluate deterministic compliance obligations from business facts",
        description:
          "Runs the compliance rule engine. Each obligation carries an authority, an explanation, a due date when computable, and a non-legal-advice disclaimer.",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["stateAbbr", "entityType"],
                properties: {
                  stateAbbr: { type: "string", minLength: 2, maxLength: 2 },
                  entityType: {
                    type: "string",
                    enum: ["llc", "corporation", "nonprofit", "partnership"],
                  },
                  formationDate: { type: "string", format: "date-time" },
                  hasEmployees: { type: "boolean" },
                  sellsTaxableGoods: { type: "boolean" },
                  hasPhysicalLocation: { type: "boolean" },
                  industry: { type: "string" },
                },
              },
            },
          },
        },
        responses: {
          "200": { description: "Obligations with disclaimers" },
          "400": { description: "Validation error" },
          "401": { description: "Unauthenticated" },
        },
      },
    },
    "/licenses/discover": {
      post: {
        tags: ["Licenses"],
        summary: "Discover likely license requirements for a business",
        description:
          "Classifies city/county/state/federal license requirements with a confidence level. Every result includes a verification warning.",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["stateAbbr", "city", "industry"],
                properties: {
                  stateAbbr: { type: "string", minLength: 2, maxLength: 2 },
                  city: { type: "string" },
                  county: { type: "string" },
                  industry: { type: "string" },
                  businessActivities: { type: "array", items: { type: "string" } },
                  hasPhysicalLocation: { type: "boolean" },
                  sellsTaxableGoods: { type: "boolean" },
                  servesFood: { type: "boolean" },
                  providesProfessionalServices: { type: "boolean" },
                },
              },
            },
          },
        },
        responses: {
          "200": { description: "License requirements" },
          "400": { description: "Validation error" },
          "401": { description: "Unauthenticated" },
        },
      },
    },
    "/formation/providers": {
      get: {
        tags: ["Formation"],
        summary: "List configured formation filing providers",
        responses: {
          "200": { description: "Provider registry" },
          "401": { description: "Unauthenticated" },
        },
      },
    },
    "/formation/filings": {
      get: {
        tags: ["Formation"],
        summary: "List the authenticated user's formation filings",
        responses: {
          "200": { description: "Filings" },
          "401": { description: "Unauthenticated" },
        },
      },
      post: {
        tags: ["Formation"],
        summary: "Prepare or route a formation filing through the provider layer",
        description:
          "Prepares the request for a configured provider. Unless a live jurisdiction integration is explicitly enabled and returns external evidence, the route returns requires_manual_review; it must not be described as a completed or automatic submission.",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: [
                  "packageId",
                  "stateAbbr",
                  "entityType",
                  "legalName",
                  "principalAddress",
                  "registeredAgent",
                  "organizers",
                ],
                properties: {
                  packageId: { type: "integer" },
                  stateAbbr: { type: "string", minLength: 2, maxLength: 2 },
                  entityType: {
                    type: "string",
                    enum: ["llc", "corporation", "nonprofit", "partnership"],
                  },
                  legalName: { type: "string" },
                  principalAddress: { type: "object" },
                  registeredAgent: { type: "object" },
                  organizers: { type: "array", items: { type: "object" } },
                },
              },
            },
          },
        },
        responses: {
          "201": { description: "Filing recorded" },
          "400": { description: "Validation error" },
          "401": { description: "Unauthenticated" },
          "404": { description: "Formation package not found" },
          "502": { description: "Provider rejected the submission" },
        },
      },
    },
    "/formation/filings/{id}": {
      get: {
        tags: ["Formation"],
        summary: "Get a single formation filing",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
        responses: {
          "200": { description: "Filing" },
          "401": { description: "Unauthenticated" },
          "404": { description: "Not found" },
        },
      },
    },
    "/formation/filings/{id}/refresh-status": {
      post: {
        tags: ["Formation"],
        summary: "Refresh a filing's status from its provider",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
        responses: {
          "200": { description: "Updated filing" },
          "401": { description: "Unauthenticated" },
          "404": { description: "Not found" },
          "422": { description: "Filing has no external provider id" },
        },
      },
    },
    "/business-plans": {
      get: {
        tags: ["BusinessPlans"],
        summary: "List the authenticated user's business plans",
        responses: {
          "200": { description: "Plans" },
          "401": { description: "Unauthenticated" },
        },
      },
      post: {
        tags: ["BusinessPlans"],
        summary: "Create a business plan",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["title"],
                properties: {
                  title: { type: "string", minLength: 2 },
                  industry: { type: "string" },
                  stage: { type: "string" },
                  planData: { type: "object" },
                },
              },
            },
          },
        },
        responses: {
          "201": { description: "Created" },
          "400": { description: "Validation error" },
          "401": { description: "Unauthenticated" },
        },
      },
    },
    "/business-plans/{id}": {
      get: {
        tags: ["BusinessPlans"],
        summary: "Get a business plan",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
        responses: {
          "200": { description: "Plan" },
          "401": { description: "Unauthenticated" },
          "404": { description: "Not found" },
        },
      },
      put: {
        tags: ["BusinessPlans"],
        summary: "Update a business plan",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
        responses: {
          "200": { description: "Updated" },
          "400": { description: "Validation error" },
          "401": { description: "Unauthenticated" },
          "404": { description: "Not found" },
        },
      },
      delete: {
        tags: ["BusinessPlans"],
        summary: "Delete a business plan",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
        responses: {
          "200": { description: "Deleted" },
          "401": { description: "Unauthenticated" },
          "404": { description: "Not found" },
        },
      },
    },
    "/business-plans/{id}/score": {
      post: {
        tags: ["BusinessPlans"],
        summary: "Score business-plan preparation completeness",
        description:
          "Runs a deterministic detail-and-completeness rubric over stored plan data (request-body fields override per call). The result is preparation guidance, not investor validation or a prediction of funding success. Persists score and breakdown.",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
        responses: {
          "200": { description: "Scored plan" },
          "400": { description: "Plan missing fields required to score" },
          "401": { description: "Unauthenticated" },
          "404": { description: "Not found" },
        },
      },
    },
    "/user/checklist": {
      get: {
        tags: ["Checklist"],
        summary: "Get the authenticated user's post-formation checklist progress",
        responses: {
          "200": { description: "Completed item ids" },
          "401": { description: "Unauthenticated" },
        },
      },
      put: {
        tags: ["Checklist"],
        summary: "Update the authenticated user's checklist progress",
        requestBody: {
          required: true,
          content: { "application/json": { schema: { type: "object", required: ["completedItems"], properties: { completedItems: { type: "array", items: { type: "string" } } } } } },
        },
        responses: {
          "200": { description: "Updated" },
          "201": { description: "Created on first call" },
          "400": { description: "completedItems must be an array" },
          "401": { description: "Unauthenticated" },
        },
      },
    },
    "/user/compliance-reminders": {
      get: {
        tags: ["Compliance"],
        summary: "List compliance reminders",
        responses: { "200": { description: "Reminders" }, "401": { description: "Unauthenticated" } },
      },
      post: {
        tags: ["Compliance"],
        summary: "Create a compliance reminder",
        responses: { "201": { description: "Created" }, "400": { description: "Validation error" } },
      },
    },
    "/user/compliance-reminders/{id}": {
      put: {
        tags: ["Compliance"],
        summary: "Update a compliance reminder",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
        responses: { "200": { description: "Updated" }, "404": { description: "Not found" } },
      },
      delete: {
        tags: ["Compliance"],
        summary: "Delete a compliance reminder",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
        responses: { "200": { description: "Deleted" }, "404": { description: "Not found" } },
      },
    },
    "/user/compliance-reminders.ics": {
      get: {
        tags: ["Compliance"],
        summary: "Download compliance reminders as iCalendar",
        responses: { "200": { description: "Calendar export" } },
      },
    },
    "/user/compliance-reminders/send-due": {
      post: {
        tags: ["Compliance"],
        summary: "Queue due reminder email deliveries",
        responses: { "200": { description: "Queued due reminders" } },
      },
    },
    "/metrics": {
      get: {
        tags: ["System"],
        summary: "Protected JSON request/latency metrics snapshot",
        responses: {
          "200": { description: "Metrics snapshot" },
          "401": { description: "Unauthenticated" },
          "403": { description: "Insufficient operations permissions" },
        },
      },
    },
    "/metrics.prom": {
      get: {
        tags: ["System"],
        summary: "Prometheus text-format scrape endpoint",
        description:
          "Per-route counters and latency gauges in the 0.0.4 Prometheus text format. Aggregated by req.route.path so the metric label set stays bounded.",
        responses: {
          "200": {
            description: "Prometheus text payload",
            content: {
              "text/plain": {
                schema: { type: "string" },
              },
            },
          },
          "401": { description: "Unauthenticated" },
          "403": { description: "Insufficient permissions" },
        },
      },
    },
    "/jobs": {
      get: {
        tags: ["System"],
        summary: "List recent background jobs",
        responses: { "200": { description: "Recent jobs" } },
      },
    },
    "/jobs/{jobId}": {
      get: {
        tags: ["System"],
        summary: "Get a single background job by id",
        parameters: [{ name: "jobId", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          "200": { description: "Job details" },
          "404": { description: "Job not found" },
        },
      },
    },
    "/observability/client-error": {
      post: {
        tags: ["System"],
        summary: "Forward an error event from the browser to server-side observability",
        security: [],
        requestBody: {
          required: false,
          content: { "application/json": { schema: { type: "object", additionalProperties: true } } },
        },
        responses: { "202": { description: "Accepted" } },
      },
    },
    "/workflows/run": {
      post: {
        tags: ["Workflows"],
        summary: "Run a macroprocessing workflow (sync or async)",
        description:
          "Runs a registered workflow by orchestrating microprocessing engines. In `sync` mode the result is returned inline. In `async` mode the workflow is enqueued as a durable job for the standalone worker. ML steps default to shadow mode.",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["workflow"],
                properties: {
                  workflow: {
                    type: "string",
                    enum: [
                      "business_launch",
                      "funding_readiness",
                      "compliance_review",
                      "document_package",
                      "ml_scoring",
                    ],
                  },
                  input: { type: "object", additionalProperties: true },
                  mode: { type: "string", enum: ["sync", "async"] },
                  shadowMl: { type: "boolean" },
                },
              },
            },
          },
        },
        responses: {
          "200": { description: "Sync workflow completed" },
          "202": { description: "Async workflow enqueued" },
          "400": { description: "Validation error" },
          "401": { description: "Unauthenticated" },
        },
      },
    },
    "/admin/workflows/microtasks": {
      get: {
        tags: ["Workflows"],
        summary: "List registered microtask handlers",
        responses: {
          "200": { description: "Microtask inventory" },
          "401": { description: "Unauthenticated" },
          "403": { description: "Insufficient permissions" },
        },
      },
    },
    "/ml/predict": {
      post: {
        tags: ["ML"],
        summary: "Request an ML prediction via the model service boundary",
        description:
          "Proxies a feature payload to the configured Python/FastAPI ML service. If the service is not configured or is unreachable, the response is returned in shadow mode with a `fallback: \"ml_unavailable\"` marker rather than failing the request.",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  purpose: { type: "string" },
                  features: { type: "object", additionalProperties: true },
                  shadow: { type: "boolean" },
                },
              },
            },
          },
        },
        responses: {
          "200": { description: "Prediction returned" },
          "202": { description: "Shadow / fallback response (ML unavailable)" },
          "400": { description: "Validation error" },
          "401": { description: "Unauthenticated" },
        },
      },
    },
    "/admin/ml/health": {
      get: {
        tags: ["ML"],
        summary: "Check the advisory ML service health",
        responses: {
          "200": { description: "ML service status snapshot" },
          "401": { description: "Unauthenticated" },
          "403": { description: "Insufficient permissions" },
        },
      },
    },
  },
};
