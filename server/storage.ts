import {
  type User,
  type InsertUser,
  type Conversation,
  type Message,
  type FundingOption,
  type Resource,
  type StateCompliance,
  type DocumentTemplate,
  type Partner,
  type SavedDocument,
  type ComplianceReminder,
  type ChecklistProgress,
  type FormationLaunchPackage,
  type FundingProfile,
  type SavedFundingOption,
} from "@shared/schema";
import { db } from "./db";
import {
  users,
  conversations,
  messages,
  fundingOptions,
  resources,
  stateCompliance,
  documentTemplates,
  partners,
  savedDocuments,
  complianceReminders,
  checklistProgress,
  formationLaunchPackages,
  fundingProfiles,
  savedFundingOptions,
} from "@shared/schema";
import { eq, and, sql, desc } from "drizzle-orm";

export interface PaginationOptions {
  limit?: number;
  offset?: number;
}

export interface PaginatedResult<T> {
  data: T[];
  total: number;
  limit: number;
  offset: number;
}

export interface IStorage {
  // Users
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  getUserByStripeCustomerId(customerId: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  updateUser(
    id: string,
    updates: Partial<
      Pick<User, "role" | "stripeCustomerId" | "subscriptionStatus">
    >,
  ): Promise<User | undefined>;

  // Conversations
  listConversations(
    userId: string,
    opts?: PaginationOptions,
  ): Promise<PaginatedResult<Conversation>>;
  getConversation(id: number, userId: string): Promise<Conversation | undefined>;

  // Messages
  listMessages(
    conversationId: number,
    opts?: PaginationOptions,
  ): Promise<PaginatedResult<Message>>;

  // Funding Options
  listFundingOptions(opts?: PaginationOptions): Promise<PaginatedResult<FundingOption>>;

  // Resources
  listResources(opts?: PaginationOptions): Promise<PaginatedResult<Resource>>;

  // State Compliance
  listStateCompliance(opts?: PaginationOptions): Promise<PaginatedResult<StateCompliance>>;
  getStateComplianceByAbbr(abbr: string): Promise<StateCompliance | undefined>;

  // Document Templates
  listDocumentTemplates(): Promise<DocumentTemplate[]>;

  // Partners
  listPartners(): Promise<Partner[]>;

  // Saved Documents
  listSavedDocuments(
    userId: string,
    opts?: PaginationOptions,
  ): Promise<PaginatedResult<SavedDocument>>;
  getSavedDocument(id: number, userId: string): Promise<SavedDocument | undefined>;

  // Compliance Reminders
  listComplianceReminders(
    userId: string,
    opts?: PaginationOptions,
  ): Promise<PaginatedResult<ComplianceReminder>>;

  // Checklist Progress
  getChecklistProgress(userId: string): Promise<ChecklistProgress | undefined>;

  // Formation Launch Packages
  createFormationPackage(
    input: typeof formationLaunchPackages.$inferInsert,
  ): Promise<FormationLaunchPackage>;
  listFormationPackages(
    userId: string,
    opts?: PaginationOptions,
  ): Promise<PaginatedResult<FormationLaunchPackage>>;
  getFormationPackage(
    id: number,
    userId: string,
  ): Promise<FormationLaunchPackage | undefined>;
  deleteFormationPackage(id: number, userId: string): Promise<boolean>;

  // Saved Documents (writes)
  deleteSavedDocument(id: number, userId: string): Promise<boolean>;

  // Funding Profiles & Saved Funding Options
  upsertFundingProfile(
    userId: string,
    input: Partial<typeof fundingProfiles.$inferInsert>,
  ): Promise<FundingProfile>;
  saveFundingOption(
    userId: string,
    fundingOptionId: number,
    notes?: string,
  ): Promise<SavedFundingOption>;
  deleteSavedFundingOption(
    userId: string,
    fundingOptionId: number,
  ): Promise<boolean>;
}

function normalizePagination(opts?: PaginationOptions) {
  const limit = Math.min(Math.max(opts?.limit ?? 50, 1), 200);
  const offset = Math.max(opts?.offset ?? 0, 0);
  return { limit, offset };
}

export class DbStorage implements IStorage {
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.id, id))
      .limit(1);
    return user;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.username, username))
      .limit(1);
    return user;
  }

  async getUserByStripeCustomerId(
    customerId: string,
  ): Promise<User | undefined> {
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.stripeCustomerId, customerId))
      .limit(1);
    return user;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const [created] = await db.insert(users).values(insertUser).returning();
    return created;
  }

  async updateUser(
    id: string,
    updates: Partial<
      Pick<User, "role" | "stripeCustomerId" | "subscriptionStatus">
    >,
  ): Promise<User | undefined> {
    const [updated] = await db
      .update(users)
      .set(updates)
      .where(eq(users.id, id))
      .returning();
    return updated;
  }

  async listConversations(
    userId: string,
    opts?: PaginationOptions,
  ): Promise<PaginatedResult<Conversation>> {
    const { limit, offset } = normalizePagination(opts);
    const [data, [{ count }]] = await Promise.all([
      db.select().from(conversations)
        .where(eq(conversations.userId, userId))
        .orderBy(desc(conversations.createdAt))
        .limit(limit).offset(offset),
      db.select({ count: sql<number>`count(*)::int` }).from(conversations)
        .where(eq(conversations.userId, userId)),
    ]);
    return { data, total: count, limit, offset };
  }

  async getConversation(id: number, userId: string): Promise<Conversation | undefined> {
    const [conversation] = await db
      .select()
      .from(conversations)
      .where(and(eq(conversations.id, id), eq(conversations.userId, userId)))
      .limit(1);
    return conversation;
  }

  async listMessages(
    conversationId: number,
    opts?: PaginationOptions,
  ): Promise<PaginatedResult<Message>> {
    const { limit, offset } = normalizePagination(opts);
    const [data, [{ count }]] = await Promise.all([
      db.select().from(messages)
        .where(eq(messages.conversationId, conversationId))
        .orderBy(messages.createdAt)
        .limit(limit).offset(offset),
      db.select({ count: sql<number>`count(*)::int` }).from(messages)
        .where(eq(messages.conversationId, conversationId)),
    ]);
    return { data, total: count, limit, offset };
  }

  async listFundingOptions(
    opts?: PaginationOptions,
  ): Promise<PaginatedResult<FundingOption>> {
    const { limit, offset } = normalizePagination(opts);
    const [data, [{ count }]] = await Promise.all([
      db.select().from(fundingOptions)
        .where(eq(fundingOptions.active, "true"))
        .orderBy(fundingOptions.category, fundingOptions.name)
        .limit(limit).offset(offset),
      db.select({ count: sql<number>`count(*)::int` }).from(fundingOptions)
        .where(eq(fundingOptions.active, "true")),
    ]);
    return { data, total: count, limit, offset };
  }

  async listResources(
    opts?: PaginationOptions,
  ): Promise<PaginatedResult<Resource>> {
    const { limit, offset } = normalizePagination(opts);
    const [data, [{ count }]] = await Promise.all([
      db.select().from(resources)
        .where(eq(resources.active, "true"))
        .orderBy(resources.type, resources.title)
        .limit(limit).offset(offset),
      db.select({ count: sql<number>`count(*)::int` }).from(resources)
        .where(eq(resources.active, "true")),
    ]);
    return { data, total: count, limit, offset };
  }

  async listStateCompliance(
    opts?: PaginationOptions,
  ): Promise<PaginatedResult<StateCompliance>> {
    const { limit, offset } = normalizePagination(opts);
    const [data, [{ count }]] = await Promise.all([
      db.select().from(stateCompliance)
        .where(eq(stateCompliance.active, "true"))
        .orderBy(stateCompliance.stateName)
        .limit(limit).offset(offset),
      db.select({ count: sql<number>`count(*)::int` }).from(stateCompliance)
        .where(eq(stateCompliance.active, "true")),
    ]);
    return { data, total: count, limit, offset };
  }

  async getStateComplianceByAbbr(abbr: string): Promise<StateCompliance | undefined> {
    const [state] = await db
      .select()
      .from(stateCompliance)
      .where(and(eq(stateCompliance.stateAbbr, abbr), eq(stateCompliance.active, "true")))
      .limit(1);
    return state;
  }

  async listDocumentTemplates(): Promise<DocumentTemplate[]> {
    return db.select().from(documentTemplates)
      .where(eq(documentTemplates.active, "true"));
  }

  async listPartners(): Promise<Partner[]> {
    return db.select().from(partners)
      .where(eq(partners.active, "true"))
      .orderBy(partners.category, partners.name);
  }

  async listSavedDocuments(
    userId: string,
    opts?: PaginationOptions,
  ): Promise<PaginatedResult<SavedDocument>> {
    const { limit, offset } = normalizePagination(opts);
    const [data, [{ count }]] = await Promise.all([
      db.select().from(savedDocuments)
        .where(eq(savedDocuments.userId, userId))
        .orderBy(desc(savedDocuments.createdAt))
        .limit(limit).offset(offset),
      db.select({ count: sql<number>`count(*)::int` }).from(savedDocuments)
        .where(eq(savedDocuments.userId, userId)),
    ]);
    return { data, total: count, limit, offset };
  }

  async getSavedDocument(id: number, userId: string): Promise<SavedDocument | undefined> {
    const [doc] = await db
      .select()
      .from(savedDocuments)
      .where(and(eq(savedDocuments.id, id), eq(savedDocuments.userId, userId)))
      .limit(1);
    return doc;
  }

  async listComplianceReminders(
    userId: string,
    opts?: PaginationOptions,
  ): Promise<PaginatedResult<ComplianceReminder>> {
    const { limit, offset } = normalizePagination(opts);
    const [data, [{ count }]] = await Promise.all([
      db.select().from(complianceReminders)
        .where(eq(complianceReminders.userId, userId))
        .orderBy(complianceReminders.dueDate)
        .limit(limit).offset(offset),
      db.select({ count: sql<number>`count(*)::int` }).from(complianceReminders)
        .where(eq(complianceReminders.userId, userId)),
    ]);
    return { data, total: count, limit, offset };
  }

  async getChecklistProgress(userId: string): Promise<ChecklistProgress | undefined> {
    const [progress] = await db
      .select()
      .from(checklistProgress)
      .where(eq(checklistProgress.userId, userId))
      .limit(1);
    return progress;
  }

  async createFormationPackage(
    input: typeof formationLaunchPackages.$inferInsert,
  ): Promise<FormationLaunchPackage> {
    const [created] = await db
      .insert(formationLaunchPackages)
      .values(input)
      .returning();
    return created;
  }

  async listFormationPackages(
    userId: string,
    opts?: PaginationOptions,
  ): Promise<PaginatedResult<FormationLaunchPackage>> {
    const { limit, offset } = normalizePagination(opts);
    const [data, [{ count }]] = await Promise.all([
      db
        .select()
        .from(formationLaunchPackages)
        .where(eq(formationLaunchPackages.userId, userId))
        .orderBy(desc(formationLaunchPackages.createdAt))
        .limit(limit)
        .offset(offset),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(formationLaunchPackages)
        .where(eq(formationLaunchPackages.userId, userId)),
    ]);
    return { data, total: count, limit, offset };
  }

  async getFormationPackage(
    id: number,
    userId: string,
  ): Promise<FormationLaunchPackage | undefined> {
    const [record] = await db
      .select()
      .from(formationLaunchPackages)
      .where(
        and(
          eq(formationLaunchPackages.id, id),
          eq(formationLaunchPackages.userId, userId),
        ),
      )
      .limit(1);
    return record;
  }

  async deleteFormationPackage(
    id: number,
    userId: string,
  ): Promise<boolean> {
    const [deleted] = await db
      .delete(formationLaunchPackages)
      .where(
        and(
          eq(formationLaunchPackages.id, id),
          eq(formationLaunchPackages.userId, userId),
        ),
      )
      .returning({ id: formationLaunchPackages.id });
    return Boolean(deleted);
  }

  async deleteSavedDocument(id: number, userId: string): Promise<boolean> {
    const [deleted] = await db
      .delete(savedDocuments)
      .where(
        and(eq(savedDocuments.id, id), eq(savedDocuments.userId, userId)),
      )
      .returning({ id: savedDocuments.id });
    return Boolean(deleted);
  }

  async upsertFundingProfile(
    userId: string,
    input: Partial<typeof fundingProfiles.$inferInsert>,
  ): Promise<FundingProfile> {
    const [existing] = await db
      .select()
      .from(fundingProfiles)
      .where(eq(fundingProfiles.userId, userId))
      .limit(1);

    if (existing) {
      const [updated] = await db
        .update(fundingProfiles)
        .set({ ...input, updatedAt: new Date() })
        .where(eq(fundingProfiles.userId, userId))
        .returning();
      return updated;
    }

    const [created] = await db
      .insert(fundingProfiles)
      .values({
        userId,
        preferredCategories: [],
        profileData: {},
        ...input,
      })
      .returning();
    return created;
  }

  async saveFundingOption(
    userId: string,
    fundingOptionId: number,
    notes?: string,
  ): Promise<SavedFundingOption> {
    const [existing] = await db
      .select()
      .from(savedFundingOptions)
      .where(
        and(
          eq(savedFundingOptions.userId, userId),
          eq(savedFundingOptions.fundingOptionId, fundingOptionId),
        ),
      )
      .limit(1);

    if (existing) {
      if (notes && notes !== existing.notes) {
        const [updated] = await db
          .update(savedFundingOptions)
          .set({ notes })
          .where(eq(savedFundingOptions.id, existing.id))
          .returning();
        return updated;
      }
      return existing;
    }

    const [created] = await db
      .insert(savedFundingOptions)
      .values({
        userId,
        fundingOptionId,
        notes: notes ?? null,
      })
      .returning();
    return created;
  }

  async deleteSavedFundingOption(
    userId: string,
    fundingOptionId: number,
  ): Promise<boolean> {
    const [deleted] = await db
      .delete(savedFundingOptions)
      .where(
        and(
          eq(savedFundingOptions.userId, userId),
          eq(savedFundingOptions.fundingOptionId, fundingOptionId),
        ),
      )
      .returning({ id: savedFundingOptions.id });
    return Boolean(deleted);
  }
}

export const storage = new DbStorage();
