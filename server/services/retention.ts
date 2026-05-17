/**
 * Post-formation retention: the moment the wizard flips `completed=true`,
 * seed the user's compliance reminder feed so they keep getting value
 * AFTER the one-shot formation flow has been consumed. Without this,
 * wizard completion = end of the user's reason to come back, and the
 * $9/mo Pro plan has nothing to renew against.
 *
 * Reminders we seed per completion (configurable by state):
 *  - Annual report (if the state requires one — dueDate parsed from
 *    state_compliance.annual_report_due_date)
 *  - Registered agent renewal (1y from wizard completion)
 *  - Franchise / business tax (if state_compliance.franchise_tax_info
 *    contains a parseable month)
 *  - Beneficial Ownership Information (BOI) initial filing — 90 days
 *    from completion for newly-formed entities (FinCEN rule)
 *
 * Idempotent: skips creation when a reminder with the same
 * (userId, requirementType, stateAbbr) already exists. Safe to invoke
 * multiple times.
 */
import { and, eq } from "drizzle-orm";
import { db } from "../db";
import {
  complianceReminders,
  stateCompliance,
} from "@shared/schema";
import { captureException, captureMessage } from "../lib/observability";

interface SeedInput {
  userId: string;
  stateAbbr: string;
  entityType?: string;
  completionDate?: Date;
}

interface PlannedReminder {
  title: string;
  requirementType: string;
  dueDate: Date;
  reminderDaysBefore?: number;
  notes?: string;
}

/** Parse "January 15" / "March 1" → next future occurrence Date. */
function parseAnnualDueDate(input: string | null, fromDate: Date): Date | null {
  if (!input) return null;
  const months = [
    "january",
    "february",
    "march",
    "april",
    "may",
    "june",
    "july",
    "august",
    "september",
    "october",
    "november",
    "december",
  ];
  const match = input.match(
    /(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{1,2})/i,
  );
  if (!match) return null;
  const monthIndex = months.indexOf(match[1].toLowerCase());
  const day = parseInt(match[2], 10);
  if (monthIndex < 0 || !Number.isFinite(day)) return null;
  const next = new Date(fromDate.getFullYear(), monthIndex, day);
  if (next.getTime() <= fromDate.getTime()) {
    next.setFullYear(next.getFullYear() + 1);
  }
  return next;
}

function addDays(base: Date, days: number): Date {
  const d = new Date(base);
  d.setDate(d.getDate() + days);
  return d;
}

export async function planRetentionReminders(
  input: SeedInput,
): Promise<PlannedReminder[]> {
  const now = input.completionDate ?? new Date();
  const planned: PlannedReminder[] = [];

  const [state] = await db
    .select()
    .from(stateCompliance)
    .where(eq(stateCompliance.stateAbbr, input.stateAbbr.toUpperCase()))
    .limit(1);

  if (state) {
    if (state.annualReportFee !== null && state.annualReportDueDate) {
      const due = parseAnnualDueDate(state.annualReportDueDate, now);
      if (due) {
        planned.push({
          title: `${state.stateName} Annual Report`,
          requirementType: "annual_report",
          dueDate: due,
          reminderDaysBefore: 30,
          notes: `Annual report filing for ${state.stateName}. Filing fee: ${
            state.annualReportFee !== null ? `$${state.annualReportFee}` : "varies"
          }.`,
        });
      }
    }

    if (state.franchiseTaxInfo && state.franchiseTaxInfo !== "None") {
      const due = parseAnnualDueDate(state.franchiseTaxInfo, now);
      if (due) {
        planned.push({
          title: `${state.stateName} Franchise / Business Tax`,
          requirementType: "franchise_tax",
          dueDate: due,
          reminderDaysBefore: 30,
          notes: state.franchiseTaxInfo,
        });
      }
    }
  }

  // Registered agent renewal — 1 year out from completion.
  planned.push({
    title: "Registered Agent Renewal",
    requirementType: "registered_agent_renewal",
    dueDate: addDays(now, 365),
    reminderDaysBefore: 30,
    notes: "Renew your registered agent service to keep your formation in good standing.",
  });

  // Beneficial Ownership Information (BOI) — FinCEN 90-day rule for
  // entities formed in 2024+. We add it as a one-shot reminder.
  planned.push({
    title: "FinCEN Beneficial Ownership Information (BOI) Filing",
    requirementType: "boi_initial",
    dueDate: addDays(now, 90),
    reminderDaysBefore: 14,
    notes: "Most newly-formed LLCs and corporations must file a BOI report with FinCEN within 90 days of formation. See https://fincen.gov/boi.",
  });

  return planned;
}

export async function seedRetentionReminders(input: SeedInput): Promise<{
  created: number;
  skipped: number;
}> {
  try {
    const planned = await planRetentionReminders(input);
    let created = 0;
    let skipped = 0;
    for (const r of planned) {
      const existing = await db
        .select({ id: complianceReminders.id })
        .from(complianceReminders)
        .where(
          and(
            eq(complianceReminders.userId, input.userId),
            eq(complianceReminders.requirementType, r.requirementType),
            eq(complianceReminders.stateAbbr, input.stateAbbr.toUpperCase()),
          ),
        )
        .limit(1);
      if (existing.length > 0) {
        skipped += 1;
        continue;
      }
      await db.insert(complianceReminders).values({
        userId: input.userId,
        title: r.title,
        stateAbbr: input.stateAbbr.toUpperCase(),
        requirementType: r.requirementType,
        dueDate: r.dueDate,
        reminderDaysBefore: r.reminderDaysBefore ?? 30,
        channel: "email",
        notes: r.notes ?? null,
      });
      created += 1;
    }
    captureMessage("info", "retention", "Seeded post-formation reminders", {
      userId: input.userId,
      stateAbbr: input.stateAbbr,
      created,
      skipped,
    });
    return { created, skipped };
  } catch (err) {
    captureException(err, "retention.seed", {
      userId: input.userId,
      stateAbbr: input.stateAbbr,
    });
    return { created: 0, skipped: 0 };
  }
}
