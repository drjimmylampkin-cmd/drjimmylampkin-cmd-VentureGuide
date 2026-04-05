/**
 * Conversation service — encapsulates all business logic for conversations
 * and AI message generation. Routes stay thin; this layer is testable
 * and reusable.
 */
import OpenAI from "openai";
import { db } from "../db";
import { conversations, messages } from "@shared/schema";
import { eq, desc } from "drizzle-orm";
import { AI_CONFIG } from "../config/constants";

let _openai: OpenAI | null = null;
export function getOpenAI(): OpenAI {
  if (!_openai) {
    _openai = new OpenAI({
      apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
      baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
      timeout: 30_000,
      maxRetries: 2,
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
  async listAll(userId?: string, limit = 50, offset = 0) {
    if (userId) {
      return db.select().from(conversations)
        .where(eq(conversations.userId, userId))
        .orderBy(desc(conversations.createdAt))
        .limit(limit)
        .offset(offset);
    }
    return db.select().from(conversations)
      .orderBy(desc(conversations.createdAt))
      .limit(limit)
      .offset(offset);
  },

  async create(input: CreateConversationInput, userId?: string) {
    const [conversation] = await db
      .insert(conversations)
      .values({ title: input.title ?? "New Chat", context: input.context ?? null, userId: userId ?? null })
      .returning();
    return conversation;
  },

  async getMessages(conversationId: number, limit = 100, offset = 0) {
    return db
      .select()
      .from(messages)
      .where(eq(messages.conversationId, conversationId))
      .orderBy(messages.createdAt)
      .limit(limit)
      .offset(offset);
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
    // Load only the most recent CHAT_HISTORY_LIMIT messages to cap context window size (M4)
    const history = await db
      .select()
      .from(messages)
      .where(eq(messages.conversationId, conversationId))
      .orderBy(desc(messages.createdAt))
      .limit(AI_CONFIG.CHAT_HISTORY_LIMIT);

    // Reverse so oldest messages come first (chronological order for the model)
    history.reverse();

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
