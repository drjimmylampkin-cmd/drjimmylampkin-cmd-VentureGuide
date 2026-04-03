import type { OpenAPIV3_1 } from "openapi-types";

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
        properties: {
          id: { type: "integer" },
          name: { type: "string" },
          type: { type: "string" },
          description: { type: "string" },
          amount: { type: "string" },
          requirements: { type: "string" },
          applicationUrl: { type: "string" },
          deadline: { type: "string" },
        },
      },
      Resource: {
        type: "object",
        properties: {
          id: { type: "integer" },
          title: { type: "string" },
          description: { type: "string" },
          category: { type: "string" },
          url: { type: "string" },
          isFree: { type: "boolean" },
        },
      },
      DocumentTemplate: {
        type: "object",
        properties: {
          id: { type: "integer" },
          name: { type: "string" },
          description: { type: "string" },
          category: { type: "string" },
          proOnly: { type: "boolean" },
        },
      },
      Partner: {
        type: "object",
        properties: {
          id: { type: "integer" },
          name: { type: "string" },
          description: { type: "string" },
          logoUrl: { type: "string" },
          websiteUrl: { type: "string" },
          category: { type: "string" },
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
        security: [],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["email", "password", "name"],
                properties: {
                  email: { type: "string", format: "email" },
                  password: { type: "string", minLength: 8 },
                  name: { type: "string" },
                },
              },
            },
          },
        },
        responses: {
          "201": { description: "Account created" },
          "400": { description: "Validation error", content: { "application/json": { schema: { $ref: "#/components/schemas/Error" } } } },
          "409": { description: "Email already registered" },
        },
      },
    },
    "/auth/login": {
      post: {
        tags: ["Auth"],
        summary: "Log in and receive a session cookie",
        security: [],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["email", "password"],
                properties: {
                  email: { type: "string", format: "email" },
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
    "/funding": {
      get: {
        tags: ["Funding"],
        summary: "List available funding options",
        parameters: [
          { name: "state", in: "query", schema: { type: "string" } },
          { name: "type", in: "query", schema: { type: "string" } },
        ],
        responses: {
          "200": { description: "Funding options", content: { "application/json": { schema: { type: "array", items: { $ref: "#/components/schemas/FundingOption" } } } } },
        },
      },
    },
    "/resources": {
      get: {
        tags: ["Resources"],
        summary: "List business resources",
        parameters: [{ name: "category", in: "query", schema: { type: "string" } }],
        responses: {
          "200": { description: "Resources", content: { "application/json": { schema: { type: "array", items: { $ref: "#/components/schemas/Resource" } } } } },
        },
      },
    },
    "/compliance/{state}": {
      get: {
        tags: ["Compliance"],
        summary: "Get compliance requirements for a US state",
        parameters: [{ name: "state", in: "path", required: true, schema: { type: "string" } }],
        responses: { "200": { description: "Compliance data" } },
      },
    },
    "/documents/templates": {
      get: {
        tags: ["Documents"],
        summary: "List available document templates",
        responses: {
          "200": { description: "Templates", content: { "application/json": { schema: { type: "array", items: { $ref: "#/components/schemas/DocumentTemplate" } } } } },
        },
      },
    },
    "/documents/generate": {
      post: {
        tags: ["Documents"],
        summary: "Generate a document from a template",
        requestBody: {
          required: true,
          content: { "application/json": { schema: { type: "object", required: ["templateId"], properties: { templateId: { type: "integer" }, variables: { type: "object" } } } } },
        },
        responses: { "201": { description: "Generated document" } },
      },
    },
    "/tools/generate-name": {
      post: {
        tags: ["Tools"],
        summary: "AI-powered business name generator",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["industry", "keywords", "style"],
                properties: {
                  industry: { type: "string" },
                  keywords: { type: "array", items: { type: "string" } },
                  style: { type: "string" },
                  count: { type: "integer", minimum: 1, maximum: 10 },
                },
              },
            },
          },
        },
        responses: { "200": { description: "Name suggestions" } },
      },
    },
    "/partners": {
      get: {
        tags: ["Partners"],
        summary: "List partner companies",
        responses: {
          "200": { description: "Partners", content: { "application/json": { schema: { type: "array", items: { $ref: "#/components/schemas/Partner" } } } } },
        },
      },
    },
    "/wizard/progress": {
      get: {
        tags: ["Wizard"],
        summary: "Get business setup wizard progress",
        responses: { "200": { description: "Progress data" } },
      },
      post: {
        tags: ["Wizard"],
        summary: "Save wizard progress",
        responses: { "200": { description: "Progress saved" } },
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
    "/stripe/webhook": {
      post: {
        tags: ["Stripe"],
        summary: "Stripe webhook receiver",
        security: [],
        responses: { "200": { description: "Event processed" } },
      },
    },
  },
};
