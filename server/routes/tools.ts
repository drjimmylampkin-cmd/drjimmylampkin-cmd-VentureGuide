import { captureException, captureMessage } from "../lib/observability";
import type { Express, Request, Response } from "express";
import { z } from "zod";
import { getOpenAIClient } from "./conversations";
import { db } from "../db";
import { toolUsage } from "@shared/schema";
import { and, eq, sql } from "drizzle-orm";
import { getSessionUserId } from "./auth";
import { getUserById } from "../auth";
import { isProRole } from "../roleConfig";

const nameGeneratorSchema = z.object({
  industry: z.string().min(1, "Industry is required"),
  keywords: z.string().optional(),
  state: z.string().optional(),
  entityType: z.enum(["LLC", "Corporation", "Both"]).optional(),
  nameStyle: z.string().max(80).optional(),
});

const NAME_GENERATOR_PROMPT = `You are VentureGuide's naming assistant for new entrepreneurs.
Return only valid JSON as an array of objects with this exact shape:
[{"name":"Example Management LLC","risk":"low","explanation":"Why it works"}]

Rules:
- Provide 8 options.
- Favor practical, low-risk names suitable for business formation.
- Avoid trademarks, celebrity names, and heavily regulated/high-risk wording.
- Prefer endings like Management, Consulting, Solutions, Holdings, Group, Partners, Enterprises, or LLC.
- Keep the explanations short, practical, and plain-English.`;

export function registerToolRoutes(app: Express): void {
  app.get("/api/tools/usage", async (req: Request, res: Response) => {
    const period = new Date().toISOString().slice(0, 7);
    const userId = getSessionUserId(req);
    const anonymousKey = req.ip ?? "unknown";
    const whereClause = userId
      ? and(eq(toolUsage.userId, userId), eq(toolUsage.tool, "name-generator"), eq(toolUsage.period, period))
      : and(eq(toolUsage.anonymousKey, anonymousKey), eq(toolUsage.tool, "name-generator"), eq(toolUsage.period, period));
    const [usage] = await db.select().from(toolUsage).where(whereClause).limit(1);
    res.json({ data: { tool: "name-generator", period, count: usage?.count ?? 0, limit: 5 } });
  });

  app.post("/api/tools/name-generator", async (req: Request, res: Response) => {
    try {
      const parsed = nameGeneratorSchema.safeParse(req.body);
      if (!parsed.success) {
        return res
          .status(400)
          .json({ error: "Invalid request", details: parsed.error.issues });
      }

      const userId = getSessionUserId(req);
      const user = userId ? await getUserById(userId) : null;
      const isPro = user ? isProRole(user.role) : false;
      const period = new Date().toISOString().slice(0, 7);
      const anonymousKey = req.ip ?? "unknown";
      const whereClause = userId
        ? and(eq(toolUsage.userId, userId), eq(toolUsage.tool, "name-generator"), eq(toolUsage.period, period))
        : and(eq(toolUsage.anonymousKey, anonymousKey), eq(toolUsage.tool, "name-generator"), eq(toolUsage.period, period));
      const [usage] = await db.select().from(toolUsage).where(whereClause).limit(1);
      const currentCount = usage?.count ?? 0;
      if (!isPro && currentCount >= 5) {
        return res.status(429).json({
          error: "Free monthly name generation limit reached.",
          limit: 5,
          used: currentCount,
          upgradeRequired: true,
        });
      }

      const { industry, keywords, state, entityType, nameStyle } = parsed.data;
      const openai = getOpenAIClient();
      if (!openai) {
        return res.status(503).json({
          error: "AI service unavailable",
          details:
            "OPENAI_API_KEY (or AI_INTEGRATIONS_OPENAI_API_KEY) is not configured.",
        });
      }

      let userPrompt = `Generate 8 business name suggestions for someone in the ${industry} industry.`;
      if (keywords)
        userPrompt += ` They want to incorporate these keywords or themes: ${keywords}.`;
      if (state) userPrompt += ` The business will be registered in ${state}.`;
      if (entityType && entityType !== "Both")
        userPrompt += ` The entity type will be ${entityType}.`;
      if (nameStyle && isPro)
        userPrompt += ` Preferred naming style: ${nameStyle}.`;

      const completion = await openai.chat.completions.create({
        model: "gpt-4.1",
        messages: [
          { role: "system", content: NAME_GENERATOR_PROMPT },
          { role: "user", content: userPrompt },
        ],
        temperature: 0.8,
        max_tokens: 1500,
      });

      const raw = completion.choices[0]?.message?.content?.trim() || "[]";
      const cleaned = raw
        .replace(/```json\n?/g, "")
        .replace(/```\n?/g, "")
        .trim();

      let jsonData: unknown;
      try {
        jsonData = JSON.parse(cleaned);
      } catch {
        captureMessage("error", "route.tools", `AI returned non-JSON output: ${cleaned.slice(0, 200)}`);
        return res
          .status(502)
          .json({
            error: "AI returned an unexpected format. Please try again.",
          });
      }

      const nameSchema = z
        .array(
          z.object({
            name: z.string().min(1),
            risk: z.enum(["low", "medium"]),
            explanation: z.string().min(1),
          }),
        )
        .min(5);

      const parsed2 = nameSchema.safeParse(jsonData);
      if (!parsed2.success) {
        captureMessage("error", "route.tools", `AI output validation failed: ${JSON.stringify(parsed2.error.issues)}`);
        return res
          .status(502)
          .json({
            error: "AI returned invalid name suggestions. Please try again.",
          });
      }

      const ALLOWED_SUFFIXES = [
        "Management",
        "Consulting",
        "Logistics",
        "Enterprises",
        "Solutions",
        "Group",
        "Partners",
        "Holdings",
        "LLC",
      ];
      const HIGH_RISK_TERMS = [
        "cannabis",
        "crypto",
        "gambling",
        "firearms",
        "adult",
        "cbd",
        "thc",
        "bitcoin",
        "casino",
        "dispensary",
      ];

      const filtered = parsed2.data.filter((s) => {
        const lower = s.name.toLowerCase();
        if (HIGH_RISK_TERMS.some((t) => lower.includes(t))) return false;
        return ALLOWED_SUFFIXES.some((suf) => s.name.endsWith(` ${suf}`));
      });

      if (filtered.length < 5) {
        return res
          .status(502)
          .json({
            error:
              "AI returned too few valid name suggestions. Please try again.",
          });
      }

      const names = filtered.slice(0, 10);
      if (usage) {
        await db.update(toolUsage)
          .set({ count: sql`${toolUsage.count} + 1`, updatedAt: new Date() })
          .where(eq(toolUsage.id, usage.id));
      } else {
        await db.insert(toolUsage).values({
          userId: userId ?? null,
          anonymousKey: userId ? null : anonymousKey,
          tool: "name-generator",
          period,
          count: 1,
        });
      }

      res.json({ data: names, usage: { count: currentCount + 1, limit: isPro ? null : 5, period } });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Unknown error";
      if (message.includes("AI returned")) {
        return res.status(502).json({ error: `${message}. Please try again.` });
      }
      captureException(error, "route.Error generating business names");
      res
        .status(500)
        .json({
          error: "Failed to generate business names. Please try again.",
        });
    }
  });
}
