import { sql } from "drizzle-orm";
import { pgTable, text, varchar, serial, integer, timestamp, jsonb, numeric, uniqueIndex, boolean, index } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  email: text("email").notNull().unique(),
  password: text("password").notNull(),
  role: text("role").notNull().default("user"),
  stripeCustomerId: text("stripe_customer_id").unique(),
  subscriptionStatus: text("subscription_status").notNull().default("inactive"),
  emailVerified: text("email_verified").notNull().default("false"),
  emailVerificationToken: text("email_verification_token"),
  emailVerificationExpiry: timestamp("email_verification_expiry"),
  passwordResetToken: text("password_reset_token"),
  passwordResetExpiry: timestamp("password_reset_expiry"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertUserSchema = createInsertSchema(users).pick({
  username: true,
  email: true,
  password: true,
  role: true,
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;
export type UserRole = "admin" | "developer" | "pro" | "user";

export const conversations = pgTable("conversations", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").references(() => users.id, { onDelete: "set null" }),
  title: text("title").notNull(),
  status: text("status").default("active").notNull(),
  context: jsonb("context"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
}, (table) => [
  index("conversations_user_id_idx").on(table.userId),
]);

export const messages = pgTable("messages", {
  id: serial("id").primaryKey(),
  conversationId: integer("conversation_id").notNull().references(() => conversations.id, { onDelete: "cascade" }),
  role: text("role").notNull(),
  content: text("content").notNull(),
  metadata: jsonb("metadata"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
}, (table) => [
  index("messages_conversation_id_idx").on(table.conversationId),
]);

export const fundingOptions = pgTable("funding_options", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  category: text("category").notNull(),
  iconType: text("icon_type").notNull().default("dollar"),
  description: text("description").notNull(),
  features: jsonb("features").notNull().$type<string[]>(),
  ctaText: text("cta_text").notNull(),
  url: text("url").notNull(),
  sourceAuthority: text("source_authority"),
  active: text("active").notNull().default("true"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertFundingOptionSchema = createInsertSchema(fundingOptions).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type FundingOption = typeof fundingOptions.$inferSelect;
export type InsertFundingOption = z.infer<typeof insertFundingOptionSchema>;

export const resources = pgTable("resources", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  type: text("type").notNull(),
  format: text("format").notNull(),
  description: text("description").notNull(),
  url: text("url").notNull(),
  sourceAuthority: text("source_authority"),
  active: text("active").notNull().default("true"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertResourceSchema = createInsertSchema(resources).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type Resource = typeof resources.$inferSelect;
export type InsertResource = z.infer<typeof insertResourceSchema>;

export const stateCompliance = pgTable("state_compliance", {
  id: serial("id").primaryKey(),
  stateAbbr: text("state_abbr").notNull().unique(),
  stateName: text("state_name").notNull(),
  entityTypes: jsonb("entity_types").notNull().$type<string[]>(),
  formationFeeLlc: integer("formation_fee_llc"),
  formationFeeCorp: integer("formation_fee_corp"),
  annualReportFee: integer("annual_report_fee"),
  annualReportDueDate: text("annual_report_due_date"),
  franchiseTaxInfo: text("franchise_tax_info"),
  sosUrl: text("sos_url").notNull(),
  registeredAgentCostMin: integer("registered_agent_cost_min"),
  registeredAgentCostMax: integer("registered_agent_cost_max"),
  filingSpeedDays: text("filing_speed_days"),
  notes: text("notes"),
  active: text("active").notNull().default("true"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertStateComplianceSchema = createInsertSchema(stateCompliance).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type StateCompliance = typeof stateCompliance.$inferSelect;
export type InsertStateCompliance = z.infer<typeof insertStateComplianceSchema>;

export const documentTemplates = pgTable("document_templates", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  description: text("description").notNull(),
  category: text("category").notNull(),
  proOnly: text("pro_only").notNull().default("false"),
  inputFields: jsonb("input_fields").notNull().$type<DocumentInputField[]>(),
  promptTemplate: text("prompt_template").notNull(),
  active: text("active").notNull().default("true"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export interface DocumentInputField {
  name: string;
  label: string;
  type: "text" | "textarea" | "select" | "number";
  placeholder?: string;
  required: boolean;
  options?: string[];
}

export const insertDocumentTemplateSchema = createInsertSchema(documentTemplates).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type DocumentTemplate = typeof documentTemplates.$inferSelect;
export type InsertDocumentTemplate = z.infer<typeof insertDocumentTemplateSchema>;

export const partners = pgTable("partners", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  category: text("category").notNull(),
  description: text("description").notNull(),
  logoUrl: text("logo_url"),
  affiliateUrl: text("affiliate_url").notNull(),
  regularUrl: text("regular_url").notNull(),
  commissionType: text("commission_type"),
  recommended: text("recommended").notNull().default("false"),
  recommendedReason: text("recommended_reason"),
  wizardSteps: jsonb("wizard_steps").$type<number[]>(),
  features: jsonb("features").$type<string[]>(),
  active: text("active").notNull().default("true"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertPartnerSchema = createInsertSchema(partners).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type Partner = typeof partners.$inferSelect;
export type InsertPartner = z.infer<typeof insertPartnerSchema>;

export const partnerClicks = pgTable("partner_clicks", {
  id: serial("id").primaryKey(),
  partnerId: integer("partner_id").notNull().references(() => partners.id, { onDelete: "cascade" }),
  referrerPage: text("referrer_page"),
  clickedAt: timestamp("clicked_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
}, (table) => [
  index("partner_clicks_partner_id_idx").on(table.partnerId),
]);

export const insertPartnerClickSchema = createInsertSchema(partnerClicks).omit({
  id: true,
  clickedAt: true,
});

export type PartnerClick = typeof partnerClicks.$inferSelect;
export type InsertPartnerClick = z.infer<typeof insertPartnerClickSchema>;

export const emailLeads = pgTable("email_leads", {
  id: serial("id").primaryKey(),
  email: text("email").notNull(),
  source: text("source").notNull(),
  context: jsonb("context"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertEmailLeadSchema = createInsertSchema(emailLeads).omit({
  id: true,
  createdAt: true,
});

export type EmailLead = typeof emailLeads.$inferSelect;
export type InsertEmailLead = z.infer<typeof insertEmailLeadSchema>;

export const notificationEvents = pgTable("notification_events", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").references(() => users.id, { onDelete: "set null" }),
  email: text("email").notNull(),
  type: text("type").notNull(),
  subject: text("subject").notNull(),
  status: text("status").notNull().default("queued"),
  provider: text("provider"),
  metadata: jsonb("metadata").$type<Record<string, unknown>>(),
  error: text("error"),
  sentAt: timestamp("sent_at"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
}, (table) => [
  index("notification_events_user_id_idx").on(table.userId),
  index("notification_events_type_idx").on(table.type),
]);

export type NotificationEvent = typeof notificationEvents.$inferSelect;

export const wizardProgress = pgTable("wizard_progress", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  currentStep: integer("current_step").notNull().default(1),
  data: jsonb("data").notNull().$type<Record<string, unknown>>().default({}),
  completed: boolean("completed").notNull().default(false),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
}, (table) => [
  uniqueIndex("wizard_progress_user_id_idx").on(table.userId),
]);

export type WizardProgress = typeof wizardProgress.$inferSelect;

export const formationLaunchPackages = pgTable("formation_launch_packages", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  stateAbbr: text("state_abbr"),
  entityType: text("entity_type"),
  businessName: text("business_name"),
  packageData: jsonb("package_data").notNull().$type<Record<string, unknown>>(),
  content: text("content").notNull(),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
}, (table) => [
  index("formation_launch_packages_user_id_idx").on(table.userId),
]);

export type FormationLaunchPackage = typeof formationLaunchPackages.$inferSelect;

export const savedDocuments = pgTable("saved_documents", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  templateSlug: text("template_slug").notNull(),
  templateName: text("template_name").notNull(),
  category: text("category").notNull(),
  title: text("title").notNull(),
  content: text("content").notNull(),
  inputs: jsonb("inputs").notNull().$type<Record<string, string>>(),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
}, (table) => [
  index("saved_documents_user_id_idx").on(table.userId),
]);

export type SavedDocument = typeof savedDocuments.$inferSelect;

export const complianceReminders = pgTable("compliance_reminders", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  stateAbbr: text("state_abbr"),
  requirementType: text("requirement_type").notNull(),
  dueDate: timestamp("due_date").notNull(),
  reminderDaysBefore: integer("reminder_days_before").notNull().default(30),
  channel: text("channel").notNull().default("email"),
  status: text("status").notNull().default("active"),
  notes: text("notes"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
}, (table) => [
  index("compliance_reminders_user_id_idx").on(table.userId),
  index("compliance_reminders_due_date_idx").on(table.dueDate),
]);

export type ComplianceReminder = typeof complianceReminders.$inferSelect;

export const handoffRequests = pgTable("handoff_requests", {
  id: serial("id").primaryKey(),
  conversationId: integer("conversation_id").notNull().references(() => conversations.id, { onDelete: "cascade" }),
  userId: varchar("user_id").references(() => users.id, { onDelete: "set null" }),
  reason: text("reason"),
  status: text("status").notNull().default("open"),
  assignedTo: varchar("assigned_to").references(() => users.id, { onDelete: "set null" }),
  internalNotes: text("internal_notes"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  resolvedAt: timestamp("resolved_at"),
}, (table) => [
  index("handoff_requests_status_idx").on(table.status),
  index("handoff_requests_conversation_id_idx").on(table.conversationId),
]);

export type HandoffRequest = typeof handoffRequests.$inferSelect;

export const toolUsage = pgTable("tool_usage", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").references(() => users.id, { onDelete: "cascade" }),
  anonymousKey: text("anonymous_key"),
  tool: text("tool").notNull(),
  period: text("period").notNull(),
  count: integer("count").notNull().default(0),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
}, (table) => [
  uniqueIndex("tool_usage_user_tool_period_idx").on(table.userId, table.tool, table.period),
  uniqueIndex("tool_usage_anon_tool_period_idx").on(table.anonymousKey, table.tool, table.period),
]);

export type ToolUsage = typeof toolUsage.$inferSelect;

export const fundingProfiles = pgTable("funding_profiles", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  businessStage: text("business_stage"),
  monthlyRevenue: integer("monthly_revenue"),
  creditScoreRange: text("credit_score_range"),
  fundingNeed: integer("funding_need"),
  preferredCategories: jsonb("preferred_categories").notNull().$type<string[]>().default([]),
  profileData: jsonb("profile_data").notNull().$type<Record<string, unknown>>().default({}),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
}, (table) => [
  uniqueIndex("funding_profiles_user_id_idx").on(table.userId),
]);

export type FundingProfile = typeof fundingProfiles.$inferSelect;

export const savedFundingOptions = pgTable("saved_funding_options", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  fundingOptionId: integer("funding_option_id").notNull().references(() => fundingOptions.id, { onDelete: "cascade" }),
  notes: text("notes"),
  status: text("status").notNull().default("saved"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
}, (table) => [
  uniqueIndex("saved_funding_options_user_option_idx").on(table.userId, table.fundingOptionId),
]);

export type SavedFundingOption = typeof savedFundingOptions.$inferSelect;

export const partnerImpressions = pgTable("partner_impressions", {
  id: serial("id").primaryKey(),
  partnerId: integer("partner_id").notNull().references(() => partners.id, { onDelete: "cascade" }),
  userId: varchar("user_id").references(() => users.id, { onDelete: "set null" }),
  placement: text("placement"),
  campaign: text("campaign"),
  referrerPage: text("referrer_page"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
}, (table) => [
  index("partner_impressions_partner_id_idx").on(table.partnerId),
]);

export type PartnerImpression = typeof partnerImpressions.$inferSelect;

export const jobs = pgTable("jobs", {
  id: varchar("id").primaryKey(),
  type: text("type").notNull(),
  status: text("status").notNull().default("queued"),
  payload: jsonb("payload").notNull().$type<Record<string, unknown>>(),
  result: jsonb("result").$type<Record<string, unknown>>(),
  error: text("error"),
  attempts: integer("attempts").notNull().default(0),
  maxAttempts: integer("max_attempts").notNull().default(3),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
}, (table) => [
  index("jobs_status_idx").on(table.status),
  index("jobs_created_at_idx").on(table.createdAt),
]);

export type Job = typeof jobs.$inferSelect;

export const checklistProgress = pgTable("checklist_progress", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  completedItems: jsonb("completed_items").notNull().$type<string[]>().default([]),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
}, (table) => [
  uniqueIndex("checklist_progress_user_id_idx").on(table.userId),
]);

export type ChecklistProgress = typeof checklistProgress.$inferSelect;

export const stripeEvents = pgTable("stripe_events", {
  id: varchar("id").primaryKey(),
  type: text("type").notNull(),
  processedAt: timestamp("processed_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
}, (table) => [
  index("stripe_events_type_idx").on(table.type),
]);

export type StripeEvent = typeof stripeEvents.$inferSelect;

export const aiRuns = pgTable(
  "ai_runs",
  {
    id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
    userId: varchar("user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    purpose: text("purpose").notNull(),
    provider: text("provider"),
    model: text("model"),
    aiMode: text("ai_mode").notNull(),
    status: text("status").notNull().default("completed"),
    inputHash: text("input_hash"),
    outputHash: text("output_hash"),
    promptTokens: integer("prompt_tokens"),
    completionTokens: integer("completion_tokens"),
    totalTokens: integer("total_tokens"),
    latencyMs: integer("latency_ms"),
    warnings: jsonb("warnings").notNull().$type<string[]>().default([]),
    metadata: jsonb("metadata")
      .notNull()
      .$type<Record<string, unknown>>()
      .default({}),
    error: text("error"),
    createdAt: timestamp("created_at")
      .default(sql`CURRENT_TIMESTAMP`)
      .notNull(),
  },
  (table) => [
    index("ai_runs_user_id_idx").on(table.userId),
    index("ai_runs_purpose_idx").on(table.purpose),
    index("ai_runs_created_at_idx").on(table.createdAt),
  ],
);

export type AiRun = typeof aiRuns.$inferSelect;

export const aiTutorSessions = pgTable(
  "ai_tutor_sessions",
  {
    id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
    userId: varchar("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    topic: text("topic").notNull(),
    skillLevel: text("skill_level").notNull().default("beginner"),
    goal: text("goal"),
    status: text("status").notNull().default("active"),
    progress: jsonb("progress")
      .notNull()
      .$type<Record<string, unknown>>()
      .default({}),
    createdAt: timestamp("created_at")
      .default(sql`CURRENT_TIMESTAMP`)
      .notNull(),
    updatedAt: timestamp("updated_at")
      .default(sql`CURRENT_TIMESTAMP`)
      .notNull(),
  },
  (table) => [
    index("ai_tutor_sessions_user_id_idx").on(table.userId),
    index("ai_tutor_sessions_topic_idx").on(table.topic),
  ],
);

export type AiTutorSession = typeof aiTutorSessions.$inferSelect;

export const aiTutorMessages = pgTable(
  "ai_tutor_messages",
  {
    id: serial("id").primaryKey(),
    sessionId: varchar("session_id")
      .notNull()
      .references(() => aiTutorSessions.id, { onDelete: "cascade" }),
    role: text("role").notNull(),
    content: text("content").notNull(),
    metadata: jsonb("metadata")
      .notNull()
      .$type<Record<string, unknown>>()
      .default({}),
    createdAt: timestamp("created_at")
      .default(sql`CURRENT_TIMESTAMP`)
      .notNull(),
  },
  (table) => [
    index("ai_tutor_messages_session_id_idx").on(table.sessionId),
  ],
);

export type AiTutorMessage = typeof aiTutorMessages.$inferSelect;

export const actionEvents = pgTable(
  "action_events",
  {
    id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
    userId: varchar("user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    anonymousKey: text("anonymous_key"),
    sessionId: text("session_id"),
    requestId: text("request_id"),
    actionType: text("action_type").notNull(),
    targetType: text("target_type").notNull(),
    targetId: text("target_id"),
    source: text("source"),
    placement: text("placement"),
    campaign: text("campaign"),
    path: text("path"),
    referrer: text("referrer"),
    userAgent: text("user_agent"),
    ipHash: text("ip_hash"),
    metadata: jsonb("metadata")
      .notNull()
      .$type<Record<string, unknown>>()
      .default({}),
    createdAt: timestamp("created_at")
      .default(sql`CURRENT_TIMESTAMP`)
      .notNull(),
  },
  (table) => [
    index("action_events_user_id_idx").on(table.userId),
    index("action_events_action_type_idx").on(table.actionType),
    index("action_events_target_idx").on(table.targetType, table.targetId),
    index("action_events_created_at_idx").on(table.createdAt),
  ],
);

export type ActionEvent = typeof actionEvents.$inferSelect;

export const outboundLinkEvents = pgTable(
  "outbound_link_events",
  {
    id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
    actionEventId: varchar("action_event_id").references(() => actionEvents.id, {
      onDelete: "set null",
    }),
    userId: varchar("user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    anonymousKey: text("anonymous_key"),
    targetType: text("target_type").notNull(),
    targetId: text("target_id"),
    destinationUrl: text("destination_url").notNull(),
    destinationHost: text("destination_host").notNull(),
    redirectStatus: integer("redirect_status").notNull().default(302),
    blocked: boolean("blocked").notNull().default(false),
    blockReason: text("block_reason"),
    placement: text("placement"),
    campaign: text("campaign"),
    referrer: text("referrer"),
    createdAt: timestamp("created_at")
      .default(sql`CURRENT_TIMESTAMP`)
      .notNull(),
  },
  (table) => [
    index("outbound_link_events_user_id_idx").on(table.userId),
    index("outbound_link_events_target_idx").on(
      table.targetType,
      table.targetId,
    ),
    index("outbound_link_events_host_idx").on(table.destinationHost),
    index("outbound_link_events_created_at_idx").on(table.createdAt),
  ],
);

export type OutboundLinkEvent = typeof outboundLinkEvents.$inferSelect;

export const actionRollups = pgTable(
  "action_rollups",
  {
    id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
    bucketStart: timestamp("bucket_start").notNull(),
    bucketEnd: timestamp("bucket_end").notNull(),
    granularity: text("granularity").notNull(), // hour | day | week | month
    actionType: text("action_type"),
    targetType: text("target_type"),
    targetId: text("target_id"),
    source: text("source"),
    placement: text("placement"),
    campaign: text("campaign"),
    destinationHost: text("destination_host"),
    eventCount: integer("event_count").notNull().default(0),
    uniqueUsers: integer("unique_users").notNull().default(0),
    anonymousUsers: integer("anonymous_users").notNull().default(0),
    blockedCount: integer("blocked_count").notNull().default(0),
    metadata: jsonb("metadata")
      .notNull()
      .$type<Record<string, unknown>>()
      .default({}),
    computedAt: timestamp("computed_at")
      .default(sql`CURRENT_TIMESTAMP`)
      .notNull(),
  },
  (table) => [
    // 0017 declares this index NULLS NOT DISTINCT so the rollup upsert matches
    // rows whose dimensions are NULL; this drizzle version cannot express that.
    uniqueIndex("action_rollups_unique_idx").on(
      table.bucketStart,
      table.bucketEnd,
      table.granularity,
      table.actionType,
      table.targetType,
      table.targetId,
      table.source,
      table.placement,
      table.campaign,
      table.destinationHost,
    ),
    index("action_rollups_bucket_idx").on(table.bucketStart, table.bucketEnd),
    index("action_rollups_action_type_idx").on(table.actionType),
    index("action_rollups_target_idx").on(table.targetType, table.targetId),
  ],
);

export type ActionRollup = typeof actionRollups.$inferSelect;

export const insertConversationSchema = createInsertSchema(conversations).omit({
  id: true,
  createdAt: true,
});

export const insertMessageSchema = createInsertSchema(messages).omit({
  id: true,
  createdAt: true,
});

export type Conversation = typeof conversations.$inferSelect;
export type InsertConversation = z.infer<typeof insertConversationSchema>;
export type Message = typeof messages.$inferSelect;
export type InsertMessage = z.infer<typeof insertMessageSchema>;

// ── Enterprise build-out: tenancy, filings, plans, AI quotas ────────────────

export const organizations = pgTable("organizations", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  plan: text("plan").notNull().default("free"),
  stripeCustomerId: text("stripe_customer_id").unique(),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export type Organization = typeof organizations.$inferSelect;

export const organizationMembers = pgTable(
  "organization_members",
  {
    id: serial("id").primaryKey(),
    organizationId: varchar("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    userId: varchar("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: text("role").notNull().default("member"),
    createdAt: timestamp("created_at")
      .default(sql`CURRENT_TIMESTAMP`)
      .notNull(),
  },
  (table) => [
    uniqueIndex("organization_members_org_user_idx").on(
      table.organizationId,
      table.userId,
    ),
  ],
);

export type OrganizationMember = typeof organizationMembers.$inferSelect;

export const formationFilings = pgTable(
  "formation_filings",
  {
    id: serial("id").primaryKey(),
    userId: varchar("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    organizationId: varchar("organization_id"),
    packageId: integer("package_id")
      .notNull()
      .references(() => formationLaunchPackages.id, { onDelete: "cascade" }),
    provider: text("provider").notNull(),
    stateAbbr: text("state_abbr").notNull(),
    entityType: text("entity_type").notNull(),
    legalName: text("legal_name").notNull(),
    status: text("status").notNull().default("queued"),
    externalFilingId: text("external_filing_id"),
    confirmationNumber: text("confirmation_number"),
    receiptUrl: text("receipt_url"),
    requestPayload: jsonb("request_payload")
      .notNull()
      .$type<Record<string, unknown>>(),
    providerResponse: jsonb("provider_response").$type<
      Record<string, unknown>
    >(),
    error: text("error"),
    submittedAt: timestamp("submitted_at"),
    completedAt: timestamp("completed_at"),
    createdAt: timestamp("created_at")
      .default(sql`CURRENT_TIMESTAMP`)
      .notNull(),
    updatedAt: timestamp("updated_at")
      .default(sql`CURRENT_TIMESTAMP`)
      .notNull(),
  },
  (table) => [
    index("formation_filings_user_id_idx").on(table.userId),
    index("formation_filings_package_id_idx").on(table.packageId),
    index("formation_filings_status_idx").on(table.status),
    index("formation_filings_state_idx").on(table.stateAbbr),
  ],
);

export type FormationFiling = typeof formationFilings.$inferSelect;

export const businessPlans = pgTable(
  "business_plans",
  {
    id: serial("id").primaryKey(),
    userId: varchar("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    organizationId: varchar("organization_id"),
    title: text("title").notNull(),
    industry: text("industry"),
    stage: text("stage").notNull().default("idea"),
    planData: jsonb("plan_data")
      .notNull()
      .$type<Record<string, unknown>>()
      .default({}),
    score: integer("score"),
    scoreBreakdown: jsonb("score_breakdown").$type<Record<string, unknown>>(),
    createdAt: timestamp("created_at")
      .default(sql`CURRENT_TIMESTAMP`)
      .notNull(),
    updatedAt: timestamp("updated_at")
      .default(sql`CURRENT_TIMESTAMP`)
      .notNull(),
  },
  (table) => [index("business_plans_user_id_idx").on(table.userId)],
);

export type BusinessPlan = typeof businessPlans.$inferSelect;

export const aiUsageQuotas = pgTable(
  "ai_usage_quotas",
  {
    id: serial("id").primaryKey(),
    userId: varchar("user_id").references(() => users.id, {
      onDelete: "cascade",
    }),
    organizationId: varchar("organization_id"),
    period: text("period").notNull(),
    maxRequests: integer("max_requests").notNull(),
    maxTokens: integer("max_tokens").notNull(),
    usedRequests: integer("used_requests").notNull().default(0),
    usedTokens: integer("used_tokens").notNull().default(0),
    updatedAt: timestamp("updated_at")
      .default(sql`CURRENT_TIMESTAMP`)
      .notNull(),
    createdAt: timestamp("created_at")
      .default(sql`CURRENT_TIMESTAMP`)
      .notNull(),
  },
  (table) => [
    uniqueIndex("ai_usage_quotas_user_period_idx").on(
      table.userId,
      table.period,
    ),
  ],
);

export type AiUsageQuota = typeof aiUsageQuotas.$inferSelect;
