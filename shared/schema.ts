import { sql } from "drizzle-orm";
import { pgTable, text, varchar, serial, integer, timestamp, jsonb, numeric, uniqueIndex, boolean } from "drizzle-orm/pg-core";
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
  emailVerified: boolean("email_verified").notNull().default(false),
  emailVerificationToken: text("email_verification_token"),
  emailVerificationExpiry: timestamp("email_verification_expiry"),
  passwordResetToken: text("password_reset_token"),
  passwordResetExpiry: timestamp("password_reset_expiry"),
  // MFA (TOTP) — production security hardening
  mfaEnabled: boolean("mfa_enabled").notNull().default(false),
  mfaSecret: text("mfa_secret"),
  // Activation tracking
  firstValueAt: timestamp("first_value_at"),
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
});

export const messages = pgTable("messages", {
  id: serial("id").primaryKey(),
  conversationId: integer("conversation_id").notNull().references(() => conversations.id, { onDelete: "cascade" }),
  role: text("role").notNull(),
  content: text("content").notNull(),
  metadata: jsonb("metadata"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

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
  active: boolean("active").notNull().default(true),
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
  active: boolean("active").notNull().default(true),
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
  active: boolean("active").notNull().default(true),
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
  proOnly: boolean("pro_only").notNull().default(false),
  inputFields: jsonb("input_fields").notNull().$type<DocumentInputField[]>(),
  promptTemplate: text("prompt_template").notNull(),
  active: boolean("active").notNull().default(true),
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
  recommended: boolean("recommended").notNull().default(false),
  recommendedReason: text("recommended_reason"),
  wizardSteps: jsonb("wizard_steps").$type<number[]>(),
  features: jsonb("features").$type<string[]>(),
  active: boolean("active").notNull().default(true),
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
});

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
});

export type SavedDocument = typeof savedDocuments.$inferSelect;

export const checklistProgress = pgTable("checklist_progress", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  completedItems: jsonb("completed_items").notNull().$type<string[]>().default([]),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
}, (table) => [
  uniqueIndex("checklist_progress_user_id_idx").on(table.userId),
]);

export type ChecklistProgress = typeof checklistProgress.$inferSelect;

export const auditLogs = pgTable("audit_logs", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").references(() => users.id, { onDelete: "set null" }),
  action: text("action").notNull(),
  resourceType: text("resource_type"),
  resourceId: varchar("resource_id"),
  details: jsonb("details"),
  ipAddress: varchar("ip_address"),
  userAgent: text("user_agent"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export type AuditLog = typeof auditLogs.$inferSelect;

// Stripe webhook event deduplication — prevents double-processing on retries (L2)
export const webhookEvents = pgTable("webhook_events", {
  id: serial("id").primaryKey(),
  eventId: text("event_id").notNull().unique(),
  eventType: text("event_type").notNull(),
  processedAt: timestamp("processed_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export type WebhookEvent = typeof webhookEvents.$inferSelect;

// User activation events — tracks the conversion funnel (onboarding → value → upgrade)
export const activationEvents = pgTable("activation_events", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").references(() => users.id, { onDelete: "cascade" }),
  event: text("event").notNull(), // e.g. "wizard_completed", "document_generated", "conversation_started", "upgraded"
  metadata: jsonb("metadata"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export type ActivationEvent = typeof activationEvents.$inferSelect;

// Growth signals — stores upsell/retention/expansion recommendations per user
export const growthSignals = pgTable("growth_signals", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  signal: text("signal").notNull(), // "UPSELL" | "RETENTION" | "EXPANSION"
  reason: text("reason").notNull(),
  actioned: boolean("actioned").notNull().default(false),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  actionedAt: timestamp("actioned_at"),
});

export type GrowthSignal = typeof growthSignals.$inferSelect;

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
