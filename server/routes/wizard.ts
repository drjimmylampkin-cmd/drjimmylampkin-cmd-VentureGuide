import { captureException, captureMessage } from "../lib/observability";
import type { Express, Request, Response } from "express";
import { db } from "../db";
import { formationLaunchPackages, partners, savedDocuments, stateCompliance, wizardProgress } from "@shared/schema";
import { wizardDataSchema } from "@shared/wizard-schemas";
import { seedRetentionReminders } from "../services/retention";
import { eq, and, desc, sql } from "drizzle-orm";
import { getSessionUserId } from "./auth";
import { getUserById } from "../auth";
import { isProRole } from "../roleConfig";

export function registerWizardRoutes(app: Express): void {
  app.get("/api/wizard/progress", async (req: Request, res: Response) => {
    try {
      const userId = getSessionUserId(req);

      if (!userId) {
        return res.status(401).json({ error: "Authentication required" });
      }

      const user = await getUserById(userId.toString());
      if (!user || !isProRole(user.role)) {
        return res.status(403).json({ error: "Pro subscription required to access the formation wizard." });
      }

      const [progress] = await db.select().from(wizardProgress)
        .where(eq(wizardProgress.userId, userId))
        .limit(1);

      res.json({ data: progress || null });
    } catch (error) {
      captureException(error, "route.Error fetching wizard progress");
      res.status(500).json({ error: "Failed to fetch wizard progress" });
    }
  });

  app.put("/api/wizard/progress", async (req: Request, res: Response) => {
    try {
      const userId = getSessionUserId(req);

      if (!userId) {
        return res.status(401).json({ error: "Authentication required" });
      }

      const user = await getUserById(userId.toString());
      if (!user || !isProRole(user.role)) {
        return res.status(403).json({ error: "Pro subscription required to access the formation wizard." });
      }

      const { currentStep, data: rawWizardData, completed } = req.body;

      if (typeof currentStep !== "number" || currentStep < 1 || currentStep > 10) {
        return res.status(400).json({ error: "Invalid step number" });
      }

      // Validate the wizard payload against the shared schema before
      // persisting. Catches malformed clients that would otherwise
      // poison the `data` jsonb column.
      const parsed = wizardDataSchema.safeParse(rawWizardData ?? {});
      if (!parsed.success) {
        return res.status(400).json({
          error: "Invalid wizard data",
          issues: parsed.error.issues.map((i) => ({
            path: i.path.join("."),
            message: i.message,
          })),
        });
      }
      const wizardData = parsed.data;

      const [existing] = await db.select().from(wizardProgress)
        .where(eq(wizardProgress.userId, userId))
        .limit(1);

      const wasCompleted = existing?.completed === true;
      const isNowCompleted = (completed ?? existing?.completed) === true;
      const justCompleted = !wasCompleted && isNowCompleted;

      if (existing) {
        const [updated] = await db.update(wizardProgress)
          .set({
            currentStep,
            data: wizardData || existing.data,
            completed: completed ?? existing.completed,
            updatedAt: sql`CURRENT_TIMESTAMP`,
          })
          .where(eq(wizardProgress.userId, userId))
          .returning();

        if (justCompleted) {
          // Fire-and-forget seeding: don't block the wizard's response,
          // but log any failures via captureException inside the helper.
          const state = (wizardData as { selectedState?: { abbr?: string } })
            ?.selectedState;
          if (state?.abbr) {
            void seedRetentionReminders({
              userId,
              stateAbbr: state.abbr,
              completionDate: new Date(),
            });
          }
        }
        res.json({ data: updated });
      } else {
        const [created] = await db.insert(wizardProgress)
          .values({
            userId,
            currentStep,
            data: wizardData || {},
            completed: completed ?? false,
          })
          .returning();
        if (justCompleted) {
          const state = (wizardData as { selectedState?: { abbr?: string } })
            ?.selectedState;
          if (state?.abbr) {
            void seedRetentionReminders({
              userId,
              stateAbbr: state.abbr,
              completionDate: new Date(),
            });
          }
        }
        res.json({ data: created });
      }
    } catch (error) {
      captureException(error, "route.Error saving wizard progress");
      res.status(500).json({ error: "Failed to save wizard progress" });
    }
  });

  app.get("/api/user/documents", async (req: Request, res: Response) => {
    try {
      const userId = getSessionUserId(req);

      if (!userId) {
        return res.status(401).json({ error: "Authentication required" });
      }

      const docs = await db.select().from(savedDocuments)
        .where(eq(savedDocuments.userId, userId))
        .orderBy(desc(savedDocuments.createdAt));

      res.json({ data: docs });
    } catch (error) {
      captureException(error, "route.Error fetching user documents");
      res.status(500).json({ error: "Failed to fetch documents" });
    }
  });

  app.delete("/api/user/documents/:id", async (req: Request, res: Response) => {
    try {
      const userId = getSessionUserId(req);

      if (!userId) {
        return res.status(401).json({ error: "Authentication required" });
      }

      const docId = parseInt(req.params.id);
      if (isNaN(docId)) {
        return res.status(400).json({ error: "Invalid document ID" });
      }

      const [doc] = await db.select().from(savedDocuments)
        .where(and(eq(savedDocuments.id, docId), eq(savedDocuments.userId, userId)))
        .limit(1);

      if (!doc) {
        return res.status(404).json({ error: "Document not found" });
      }

      await db.delete(savedDocuments)
        .where(and(eq(savedDocuments.id, docId), eq(savedDocuments.userId, userId)));

      res.json({ success: true });
    } catch (error) {
      captureException(error, "route.Error deleting document");
      res.status(500).json({ error: "Failed to delete document" });
    }
  });

  app.get("/api/formation/profile", async (req: Request, res: Response) => {
    try {
      const userId = getSessionUserId(req);
      if (!userId) return res.status(401).json({ error: "Authentication required" });
      const [progress] = await db.select().from(wizardProgress)
        .where(eq(wizardProgress.userId, userId))
        .limit(1);
      res.json({ data: progress?.data ?? {} });
    } catch (error) {
      captureException(error, "route.Error fetching formation profile");
      res.status(500).json({ error: "Failed to fetch formation profile" });
    }
  });

  app.put("/api/formation/profile", async (req: Request, res: Response) => {
    try {
      const userId = getSessionUserId(req);
      if (!userId) return res.status(401).json({ error: "Authentication required" });
      const [existing] = await db.select().from(wizardProgress)
        .where(eq(wizardProgress.userId, userId))
        .limit(1);
      if (existing) {
        const [updated] = await db.update(wizardProgress)
          .set({ data: req.body ?? {}, updatedAt: new Date() })
          .where(eq(wizardProgress.userId, userId))
          .returning();
        return res.json({ data: updated.data });
      }
      const [created] = await db.insert(wizardProgress)
        .values({ userId, currentStep: 1, data: req.body ?? {}, completed: false })
        .returning();
      res.status(201).json({ data: created.data });
    } catch (error) {
      captureException(error, "route.Error updating formation profile");
      res.status(500).json({ error: "Failed to update formation profile" });
    }
  });

  app.post("/api/formation/launch-package", async (req: Request, res: Response) => {
    try {
      const userId = getSessionUserId(req);
      if (!userId) return res.status(401).json({ error: "Authentication required" });
      const user = await getUserById(userId.toString());
      if (!user || !isProRole(user.role)) {
        return res.status(403).json({ error: "Pro subscription required to generate a launch package." });
      }

      const [progress] = await db.select().from(wizardProgress)
        .where(eq(wizardProgress.userId, userId))
        .limit(1);
      const profile = { ...(progress?.data ?? {}), ...(req.body?.profile ?? {}) } as Record<string, unknown>;
      const selectedState = profile.selectedState as { abbr?: string; name?: string } | string | undefined;
      const stateAbbr = typeof selectedState === "string" ? selectedState : selectedState?.abbr;
      const stateRows = stateAbbr
        ? await db.select().from(stateCompliance)
          .where(and(eq(stateCompliance.stateAbbr, stateAbbr.toUpperCase()), eq(stateCompliance.active, "true")))
          .limit(1)
        : [];
      const partnerRows = await db.select().from(partners)
        .where(eq(partners.active, "true"))
        .limit(5);
      const documentRows = await db.select().from(savedDocuments)
        .where(eq(savedDocuments.userId, userId))
        .orderBy(desc(savedDocuments.createdAt))
        .limit(10);

      const businessName = String(profile.businessName ?? profile.name ?? "Your business");
      const entityType = String(profile.entityType ?? profile.businessType ?? "Business entity");
      const state = stateRows[0];
      const packageData = {
        profile,
        compliance: state ?? null,
        recommendedPartners: partnerRows,
        documents: documentRows.map((doc) => ({ id: doc.id, title: doc.title, category: doc.category })),
        nextSteps: [
          "Confirm business name availability with your state",
          "File formation paperwork with the Secretary of State",
          "Apply for an EIN",
          "Open a business bank account",
          "Schedule recurring compliance reminders",
        ],
      };
      const content = [
        `# ${businessName} Launch Package`,
        "",
        `Entity type: ${entityType}`,
        `Formation state: ${state?.stateName ?? stateAbbr ?? "Not selected"}`,
        "",
        "## Compliance snapshot",
        state
          ? `Annual report due: ${state.annualReportDueDate ?? "Check state guidance"}\nFormation fee: ${state.formationFeeLlc ?? state.formationFeeCorp ?? "Varies"}`
          : "Select a formation state to populate compliance details.",
        "",
        "## Next steps",
        ...(packageData.nextSteps as string[]).map((step, index) => `${index + 1}. ${step}`),
        "",
        "## Recommended partners",
        ...partnerRows.map((partner) => `- ${partner.name}: ${partner.description}`),
        "",
        "This package is informational and not legal, tax, or financial advice.",
      ].join("\n");

      const [created] = await db.insert(formationLaunchPackages)
        .values({
          userId,
          title: `${businessName} Launch Package`,
          stateAbbr: stateAbbr?.toUpperCase() ?? null,
          entityType,
          businessName,
          packageData,
          content,
        })
        .returning();

      res.status(201).json({ data: created });
    } catch (error) {
      captureException(error, "route.Error generating launch package");
      res.status(500).json({ error: "Failed to generate launch package" });
    }
  });

  app.get("/api/formation/launch-package/latest", async (req: Request, res: Response) => {
    const userId = getSessionUserId(req);
    if (!userId) return res.status(401).json({ error: "Authentication required" });
    const [pkg] = await db.select().from(formationLaunchPackages)
      .where(eq(formationLaunchPackages.userId, userId))
      .orderBy(desc(formationLaunchPackages.createdAt))
      .limit(1);
    res.json({ data: pkg ?? null });
  });

  app.get("/api/formation/launch-package/:id/download", async (req: Request, res: Response) => {
    const userId = getSessionUserId(req);
    if (!userId) return res.status(401).json({ error: "Authentication required" });
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: "Invalid package ID" });
    const [pkg] = await db.select().from(formationLaunchPackages)
      .where(and(eq(formationLaunchPackages.id, id), eq(formationLaunchPackages.userId, userId)))
      .limit(1);
    if (!pkg) return res.status(404).json({ error: "Launch package not found" });
    res.setHeader("Content-Type", "text/markdown; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename=ventureguide-launch-package-${pkg.id}.md`);
    res.send(pkg.content);
  });
}
