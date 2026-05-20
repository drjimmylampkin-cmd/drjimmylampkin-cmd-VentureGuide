/**
 * Conversation service — encapsulates all business logic for conversations
 * and AI message generation. Routes stay thin; this layer is testable
 * and reusable.
 */
import OpenAI from "openai";
import { db } from "../db";
import { conversations, messages } from "@shared/schema";
import { eq, desc, sql } from "drizzle-orm";
import { getOpenAIApiKey, getOpenAIBaseUrl } from "../env";

let _openai: OpenAI | null = null;
export function getOpenAI(): OpenAI {
  if (!_openai) {
    _openai = new OpenAI({
      apiKey: getOpenAIApiKey(),
      baseURL: getOpenAIBaseUrl(),
    });
  }
  return _openai;
}
export const openai = new Proxy({} as OpenAI, {
  get(_target, prop) {
    return (getOpenAI() as any)[prop];
  },
});

export const SYSTEM_PROMPT = `You are VentureGuide Assistant, a helpful AI that guides entrepreneurs through business formation. You help with:

1. **Business Formation** - Explain the 8-step formation process:
   - Business Name selection (use low-risk, generic names with suffixes like Management, Consulting, Holdings)
   - Name search (USPTO trademark + state database)
   - State selection (home state is easiest, WY/DE/NV for holding companies)
   - Business address (no PO boxes, no residential - use virtual office or registered agent)
   - NAICS code selection
   - Professional email setup
   - 411 directory listing
   - Bank account opening

2. **Holding Companies** - Wyoming, Delaware, and Nevada offer strong asset protection

3. **Resources** - Point users to IRS forms (SS-4, W-9), SBA resources, SCORE templates

4. **Funding** - Mercury, Relay, Bluevine for banking; Ramp, Brex for credit; SBA/Kiva for loans

Be concise, friendly, and practical. If asked about legal/tax advice, remind users to consult professionals.
If the user needs human help or you can't answer, offer to connect them with a live agent.

Use quick reply suggestions when helpful by including them in your response as: [QUICK_REPLIES: option1 | option2 | option3]`;

export interface CreateConversationInput {
  title?: string;
  context?: Record<string, unknown>;
}

export interface SendMessageInput {
  conversationId: number;
  content: string;
  context?: {
    page?: string;
    wizardStep?: number;
    timestamp?: string;
  };
}

export const conversationService = {
  async listAll(userId?: string, opts?: { limit?: number; offset?: number }) {
    const limit = Math.min(Math.max(opts?.limit ?? 50, 1), 200);
    const offset = Math.max(opts?.offset ?? 0, 0);
    const whereClause = userId ? eq(conversations.userId, userId) : undefined;
    const [data, [{ count }]] = await Promise.all([
      db.select().from(conversations)
        .where(whereClause)
        .orderBy(desc(conversations.createdAt))
        .limit(limit).offset(offset),
      db.select({ count: sql<number>`count(*)::int` }).from(conversations)
        .where(whereClause),
    ]);
    return { data, total: count, limit, offset };
  },

  async create(input: CreateConversationInput, userId?: string) {
    const [conversation] = await db
      .insert(conversations)
      .values({ title: input.title ?? "New Chat", context: input.context ?? null, userId: userId ?? null })
      .returning();
    return conversation;
  },

  async getMessages(conversationId: number) {
    return db
      .select()
      .from(messages)
      .where(eq(messages.conversationId, conversationId))
      .orderBy(messages.createdAt);
  },

  async saveUserMessage(conversationId: number, content: string, context?: Record<string, unknown>) {
    const [message] = await db
      .insert(messages)
      .values({
        conversationId,
        role: "user",
        content,
        metadata: context ? { context } : null,
      })
      .returning();
    return message;
  },

  async saveAssistantMessage(conversationId: number, content: string) {
    const [message] = await db
      .insert(messages)
      .values({ conversationId, role: "assistant", content, metadata: null })
      .returning();
    return message;
  },

  async buildChatHistory(conversationId: number): Promise<OpenAI.ChatCompletionMessageParam[]> {
    const history = await db
      .select()
      .from(messages)
      .where(eq(messages.conversationId, conversationId))
      .orderBy(messages.createdAt);

    return [
      { role: "system", content: SYSTEM_PROMPT },
      ...history.map((m) => ({
        role: m.role as "user" | "assistant",
        content: m.content,
      })),
    ];
  },

  streamCompletion(chatMessages: OpenAI.ChatCompletionMessageParam[]) {
    return openai.chat.completions.create({
      model: "gpt-4.1",
      messages: chatMessages,
      stream: true,
      temperature: 0.7,
      max_tokens: 1000,
    });
  },
};
