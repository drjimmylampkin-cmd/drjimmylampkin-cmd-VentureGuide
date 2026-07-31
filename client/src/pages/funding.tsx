import React, { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  Calculator,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  DollarSign,
  Download,
  ExternalLink,
  FileText,
  Landmark,
  Loader2,
  RefreshCw,
  Save,
  Scale,
  ShieldCheck,
  Sparkles,
  Target,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import {
  financingProfileSchema,
  type FinancingAlert,
  type FinancingCalculationResult,
  type FinancingPathId,
  type FinancingProfileInput,
  type FinancingRecommendation,
  type FinancingRecommendationRun,
  type SavedFinancingRecommendation,
} from "@shared/financing";
import { Layout } from "@/components/layout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import {
  fundingApi,
  partnersApi,
  type FundingOption,
  type Partner,
} from "@/lib/api";
import { trackAction } from "@/lib/actions";

const DEFAULT_PROFILE: FinancingProfileInput = {
  fundingAmount: 25_000,
  intendedUse: "working_capital",
  intendedUseDetails: "",
  businessStage: "early_revenue",
  formationStatus: "formed",
  monthsInBusiness: 12,
  monthlyRevenue: 8_000,
  annualRevenue: 96_000,
  monthlyCashFlow: 1_500,
  profitable: true,
  creditBand: "unknown",
  existingMonthlyDebtPayments: 0,
  industry: "",
  state: "",
  collateralTypes: [],
  availableCollateralValue: 0,
  outstandingInvoiceValue: 0,
  ownerContributionAvailable: 0,
  ownershipAttributes: [],
  demographicsConsent: false,
  certifications: [],
  desiredFundingSpeed: "within_90_days",
  preferredMonthlyPayment: null,
  personalGuaranteeWilling: false,
  equityWilling: false,
  adverseCreditEvents: [],
  monthsSinceMostRecentAdverseEvent: null,
  canDocumentIncome: false,
  canProvideBankStatements: false,
  revenuePredictability: "unknown",
  hasBusinessPlan: false,
  hasFinancialStatements: false,
  hasTaxReturns: false,
  hasAccountsReceivableAging: false,
  hasCollateralDocumentation: false,
  preferredPaths: [],
  includeHighCostLastResort: false,
  recommendationCount: 5,
};

const PURPOSES: Array<[FinancingProfileInput["intendedUse"], string]> = [
  ["startup_costs", "Startup costs"],
  ["working_capital", "Working capital"],
  ["equipment", "Equipment"],
  ["inventory", "Inventory"],
  ["real_estate", "Real estate"],
  ["business_acquisition", "Business acquisition"],
  ["contract_fulfillment", "Contract fulfillment"],
  ["research_development", "Research and development"],
  ["marketing_growth", "Marketing and growth"],
  ["refinance", "Refinance existing business debt"],
  ["other", "Other"],
];

const PATH_LABELS: Record<FinancingPathId, string> = {
  owner_bootstrap: "Owner funding / bootstrapping",
  grants_non_dilutive: "Grants / non-dilutive",
  cdfi_microloan: "CDFI / microloan",
  sba_backed: "SBA-backed financing",
  bank_credit_union: "Bank / credit union",
  business_line_of_credit: "Business line of credit",
  equipment_invoice_financing: "Equipment / invoice financing",
  revenue_based: "Revenue-based financing",
  crowdfunding_equity: "Crowdfunding / equity",
  high_cost_short_term: "High-cost short-term",
};

const COLLATERAL_OPTIONS: Array<
  [FinancingProfileInput["collateralTypes"][number], string]
> = [
  ["equipment", "Equipment"],
  ["real_estate", "Real estate"],
  ["inventory", "Inventory"],
  ["accounts_receivable", "Accounts receivable"],
  ["cash", "Cash"],
  ["other", "Other"],
];

const OWNERSHIP_OPTIONS: Array<
  [FinancingProfileInput["ownershipAttributes"][number], string]
> = [
  ["woman_owned", "Woman-owned"],
  ["minority_owned", "Minority-owned"],
  ["veteran_owned", "Veteran-owned"],
  ["service_disabled_veteran_owned", "Service-disabled veteran-owned"],
  ["tribal_owned", "Tribal-owned"],
  ["rural_business", "Rural business"],
  ["disability_owned", "Disability-owned"],
  ["prefer_not_to_say", "Prefer not to say"],
];

const ADVERSE_EVENT_OPTIONS: Array<
  [FinancingProfileInput["adverseCreditEvents"][number], string]
> = [
  ["bankruptcy", "Bankruptcy"],
  ["business_default", "Business default"],
  ["personal_default", "Personal default"],
  ["tax_lien", "Tax lien"],
  ["judgment", "Judgment"],
];

const FUNDING_TO_PARTNER_ALIASES: Record<string, string> = {
  "mercury business banking": "mercury",
  "relay business banking": "relay",
  "bluevine business checking": "bluevine",
  "lili business banking": "lili",
  "ramp corporate card": "ramp",
  "brex business credit": "brex",
  "sba microloans": "sba microloans",
  "kiva 0% interest loans": "kiva",
  "nav business financing": "nav",
};

function formatMoney(value: number | undefined): string {
  if (value === undefined) return "—";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(value);
}

function humanize(value: string): string {
  return value
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function paymentSummary(recommendation: FinancingRecommendation): string {
  const payment = recommendation.paymentEstimate;
  if (payment.status === "not_applicable") return "No scheduled debt payment";
  if (payment.status === "quote_required") {
    return "Written quote required for payment and total repayment";
  }
  if (payment.status === "principal_only_floor") {
    return `${formatMoney(
      payment.monthlyMinimum,
    )}/month principal-only floor; total repayment at least ${formatMoney(
      payment.totalRepaymentMinimum,
    )}`;
  }
  return `${formatMoney(payment.monthlyMinimum)}–${formatMoney(
    payment.monthlyMaximum,
  )}/month; total ${formatMoney(
    payment.totalRepaymentMinimum,
  )}–${formatMoney(payment.totalRepaymentMaximum)}`;
}

function findMatchingPartnerId(
  fundingName: string,
  partners: Partner[],
): number | null {
  const normalized = fundingName.toLowerCase();
  for (const partner of partners) {
    const partnerName = partner.name.toLowerCase();
    if (
      normalized === partnerName ||
      normalized.startsWith(partnerName) ||
      partnerName.startsWith(normalized)
    ) {
      return partner.id;
    }
  }
  const alias = FUNDING_TO_PARTNER_ALIASES[normalized];
  const partner = alias
    ? partners.find((item) => item.name.toLowerCase() === alias)
    : undefined;
  return partner?.id ?? null;
}

function providerHref(option: FundingOption, partners: Partner[]): string {
  const partnerId = findMatchingPartnerId(option.name, partners);
  return partnerId
    ? `/api/partners/${partnerId}/redirect?ref=funding`
    : option.url;
}

function Field({
  label,
  description,
  children,
}: {
  label: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      {children}
      {description && (
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {description}
        </p>
      )}
    </div>
  );
}

function CheckField({
  id,
  label,
  checked,
  onChange,
  description,
}: {
  id: string;
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  description?: string;
}) {
  return (
    <div className="flex items-start gap-3 rounded-lg border p-3">
      <Checkbox
        id={id}
        checked={checked}
        onCheckedChange={(value) => onChange(value === true)}
      />
      <div className="space-y-1">
        <Label htmlFor={id} className="cursor-pointer leading-5">
          {label}
        </Label>
        {description && (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {description}
          </p>
        )}
      </div>
    </div>
  );
}

function RecommendationCard({
  recommendation,
  saved,
  selected,
  saving,
  onSave,
  onSelect,
}: {
  recommendation: FinancingRecommendation;
  saved: boolean;
  selected: boolean;
  saving: boolean;
  onSave: () => void;
  onSelect: (checked: boolean) => void;
}) {
  return (
    <Card
      className={
        recommendation.lastResort
          ? "border-red-400 bg-red-50/40 dark:bg-red-950/10"
          : "border-slate-200"
      }
    >
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="mb-2 flex items-center gap-2">
              <Badge>#{recommendation.rank}</Badge>
              <Badge variant="secondary">
                {recommendation.fitScore}/100 relative fit
              </Badge>
              {recommendation.estimatedCost.verified && (
                <Badge variant="outline" className="gap-1">
                  <ShieldCheck className="h-3 w-3" /> Source checked
                </Badge>
              )}
              {recommendation.lastResort && (
                <Badge variant="destructive">Last resort</Badge>
              )}
            </div>
            <CardTitle>{recommendation.name}</CardTitle>
            <CardDescription className="mt-2">
              {recommendation.fundingPurpose}
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-2 rounded-md border px-3 py-2">
              <Checkbox
                id={`compare-${recommendation.pathId}`}
                checked={selected}
                onCheckedChange={(value) => onSelect(value === true)}
              />
              <Label htmlFor={`compare-${recommendation.pathId}`}>
                Compare
              </Label>
            </div>
            <Button
              variant={saved ? "secondary" : "default"}
              onClick={onSave}
              disabled={saving || saved}
            >
              {saving ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Save className="mr-2 h-4 w-4" />
              )}
              {saved ? "Saved" : "Save"}
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-900">
            <p className="text-xs font-medium uppercase text-slate-500">
              Conservative range
            </p>
            <p className="mt-1 font-semibold">
              {formatMoney(recommendation.recommendedAmount.minimum)}–
              {formatMoney(recommendation.recommendedAmount.maximum)}
            </p>
          </div>
          <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-900">
            <p className="text-xs font-medium uppercase text-slate-500">
              Estimated cost
            </p>
            <p className="mt-1 text-sm font-semibold">
              {recommendation.estimatedCost.label}
            </p>
          </div>
          <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-900">
            <p className="text-xs font-medium uppercase text-slate-500">
              Payment
            </p>
            <p className="mt-1 text-sm font-semibold">
              {paymentSummary(recommendation)}
            </p>
          </div>
          <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-900">
            <p className="text-xs font-medium uppercase text-slate-500">
              Typical speed
            </p>
            <p className="mt-1 text-sm font-semibold">
              {recommendation.typicalSpeed}
            </p>
          </div>
        </div>

        <p className="text-xs text-slate-500">
          {recommendation.recommendedAmount.basis}
        </p>

        <div className="grid gap-6 md:grid-cols-3">
          <div>
            <h4 className="mb-2 flex items-center gap-2 font-semibold">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              Eligibility already met
            </h4>
            <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-300">
              {recommendation.eligibilityMet.length === 0 && (
                <li>No confirmed requirement is assumed yet.</li>
              )}
              {recommendation.eligibilityMet.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
          <div>
            <h4 className="mb-2 flex items-center gap-2 font-semibold">
              <ClipboardList className="h-4 w-4 text-amber-600" />
              Readiness gaps
            </h4>
            <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-300">
              {recommendation.readinessGaps.length === 0 && (
                <li>No modeled readiness gap was identified.</li>
              )}
              {recommendation.readinessGaps.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
          <div>
            <h4 className="mb-2 flex items-center gap-2 font-semibold">
              <AlertTriangle className="h-4 w-4 text-red-600" />
              Risk warnings
            </h4>
            <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-300">
              {recommendation.riskWarnings.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        </div>

        <div>
          <h4 className="mb-2 font-semibold">Next actions</h4>
          <ol className="space-y-2 text-sm text-slate-600 dark:text-slate-300">
            {recommendation.nextActions.map((item, index) => (
              <li key={item} className="flex gap-2">
                <span className="font-semibold">{index + 1}.</span>
                <span>{item}</span>
              </li>
            ))}
          </ol>
        </div>

        <div className="border-t pt-4">
          <p className="mb-2 text-xs font-semibold uppercase text-slate-500">
            Source and freshness
          </p>
          <div className="flex flex-wrap gap-2">
            {recommendation.sources.map((source) => (
              <a
                key={`${source.authority}-${source.url}`}
                href={source.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs text-brand-700 hover:bg-brand-50 dark:text-brand-300"
              >
                {source.authority} · checked {source.reviewedAt}
                {source.freshness === "provider_quote_required"
                  ? " · provider quote required"
                  : ""}
                <ExternalLink className="h-3 w-3" />
              </a>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function ProfileEditor({
  profile,
  setProfile,
  onSave,
  saving,
}: {
  profile: FinancingProfileInput;
  setProfile: React.Dispatch<React.SetStateAction<FinancingProfileInput>>;
  onSave: () => void;
  saving: boolean;
}) {
  const update = <K extends keyof FinancingProfileInput>(
    key: K,
    value: FinancingProfileInput[K],
  ) => setProfile((current) => ({ ...current, [key]: value }));

  const toggleArray = <
    K extends
      | "collateralTypes"
      | "ownershipAttributes"
      | "adverseCreditEvents"
      | "preferredPaths",
  >(
    key: K,
    value: FinancingProfileInput[K][number],
    checked: boolean,
  ) => {
    setProfile((current) => {
      const values = current[key] as string[];
      return {
        ...current,
        [key]: checked
          ? [...new Set([...values, value])]
          : values.filter((item) => item !== value),
      };
    });
  };

  return (
    <div className="space-y-8">
      <Card>
        <CardHeader>
          <CardTitle>Funding need and business</CardTitle>
          <CardDescription>
            These facts drive hard gates and product-purpose matching.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-5 md:grid-cols-2">
          <Field label="Funding amount">
            <Input
              type="number"
              min={1}
              value={profile.fundingAmount}
              onChange={(event) =>
                update("fundingAmount", Number(event.target.value))
              }
            />
          </Field>
          <Field label="Intended use">
            <select
              className="h-10 w-full rounded-md border bg-background px-3 text-sm"
              value={profile.intendedUse}
              onChange={(event) =>
                update(
                  "intendedUse",
                  event.target.value as FinancingProfileInput["intendedUse"],
                )
              }
            >
              {PURPOSES.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
          <div className="md:col-span-2">
            <Field
              label="Detailed use of funds"
              description="Include line items, vendors, timing, and expected business impact."
            >
              <Textarea
                rows={4}
                maxLength={1_000}
                value={profile.intendedUseDetails}
                onChange={(event) =>
                  update("intendedUseDetails", event.target.value)
                }
              />
            </Field>
          </div>
          <Field label="Business stage">
            <select
              className="h-10 w-full rounded-md border bg-background px-3 text-sm"
              value={profile.businessStage}
              onChange={(event) =>
                update(
                  "businessStage",
                  event.target.value as FinancingProfileInput["businessStage"],
                )
              }
            >
              {[
                "idea",
                "pre_revenue",
                "early_revenue",
                "growth",
                "established",
              ].map((value) => (
                <option key={value} value={value}>
                  {humanize(value)}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Formation status">
            <select
              className="h-10 w-full rounded-md border bg-background px-3 text-sm"
              value={profile.formationStatus}
              onChange={(event) =>
                update(
                  "formationStatus",
                  event.target.value as FinancingProfileInput["formationStatus"],
                )
              }
            >
              {["not_started", "in_progress", "formed"].map((value) => (
                <option key={value} value={value}>
                  {humanize(value)}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Months in business">
            <Input
              type="number"
              min={0}
              value={profile.monthsInBusiness}
              onChange={(event) =>
                update("monthsInBusiness", Number(event.target.value))
              }
            />
          </Field>
          <Field label="Industry">
            <Input
              value={profile.industry}
              placeholder="e.g. Commercial landscaping"
              onChange={(event) => update("industry", event.target.value)}
            />
          </Field>
          <Field label="State">
            <Input
              value={profile.state}
              maxLength={2}
              placeholder="CA"
              onChange={(event) =>
                update("state", event.target.value.toUpperCase())
              }
            />
          </Field>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Revenue, cash flow, and credit band</CardTitle>
          <CardDescription>
            Use posted business figures. The score is screening guidance, not a
            provider decision.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-5 md:grid-cols-3">
          <Field label="Monthly revenue">
            <Input
              type="number"
              min={0}
              value={profile.monthlyRevenue}
              onChange={(event) =>
                update("monthlyRevenue", Number(event.target.value))
              }
            />
          </Field>
          <Field label="Annual revenue">
            <Input
              type="number"
              min={0}
              value={profile.annualRevenue}
              onChange={(event) =>
                update("annualRevenue", Number(event.target.value))
              }
            />
          </Field>
          <Field label="Monthly cash flow after expenses">
            <Input
              type="number"
              value={profile.monthlyCashFlow}
              onChange={(event) =>
                update("monthlyCashFlow", Number(event.target.value))
              }
            />
          </Field>
          <Field label="Owner credit band">
            <select
              className="h-10 w-full rounded-md border bg-background px-3 text-sm"
              value={profile.creditBand}
              onChange={(event) =>
                update(
                  "creditBand",
                  event.target.value as FinancingProfileInput["creditBand"],
                )
              }
            >
              <option value="unknown">Unknown / not provided</option>
              <option value="below_600">Below 600</option>
              <option value="600_649">600–649</option>
              <option value="650_699">650–699</option>
              <option value="700_749">700–749</option>
              <option value="750_plus">750+</option>
            </select>
          </Field>
          <Field label="Existing monthly debt payments">
            <Input
              type="number"
              min={0}
              value={profile.existingMonthlyDebtPayments}
              onChange={(event) =>
                update(
                  "existingMonthlyDebtPayments",
                  Number(event.target.value),
                )
              }
            />
          </Field>
          <Field label="Revenue predictability">
            <select
              className="h-10 w-full rounded-md border bg-background px-3 text-sm"
              value={profile.revenuePredictability}
              onChange={(event) =>
                update(
                  "revenuePredictability",
                  event.target
                    .value as FinancingProfileInput["revenuePredictability"],
                )
              }
            >
              {["unknown", "low", "moderate", "high"].map((value) => (
                <option key={value} value={value}>
                  {humanize(value)}
                </option>
              ))}
            </select>
          </Field>
          <CheckField
            id="profitable"
            label="Business is currently profitable"
            checked={profile.profitable}
            onChange={(value) => update("profitable", value)}
          />
          <CheckField
            id="income-docs"
            label="Revenue can be documented"
            checked={profile.canDocumentIncome}
            onChange={(value) => update("canDocumentIncome", value)}
          />
          <CheckField
            id="bank-statements"
            label="Business bank statements are available"
            checked={profile.canProvideBankStatements}
            onChange={(value) => update("canProvideBankStatements", value)}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Assets, receivables, and owner contribution</CardTitle>
          <CardDescription>
            Values constrain asset-backed paths; they never create a provider
            offer.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid gap-5 md:grid-cols-3">
            <Field label="Available collateral value">
              <Input
                type="number"
                min={0}
                value={profile.availableCollateralValue}
                onChange={(event) =>
                  update(
                    "availableCollateralValue",
                    Number(event.target.value),
                  )
                }
              />
            </Field>
            <Field label="Outstanding eligible invoices">
              <Input
                type="number"
                min={0}
                value={profile.outstandingInvoiceValue}
                onChange={(event) =>
                  update(
                    "outstandingInvoiceValue",
                    Number(event.target.value),
                  )
                }
              />
            </Field>
            <Field label="Owner contribution available">
              <Input
                type="number"
                min={0}
                value={profile.ownerContributionAvailable}
                onChange={(event) =>
                  update(
                    "ownerContributionAvailable",
                    Number(event.target.value),
                  )
                }
              />
            </Field>
          </div>
          <div>
            <Label>Collateral types</Label>
            <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {COLLATERAL_OPTIONS.map(([value, label]) => (
                <CheckField
                  key={value}
                  id={`collateral-${value}`}
                  label={label}
                  checked={profile.collateralTypes.includes(value)}
                  onChange={(checked) =>
                    toggleArray("collateralTypes", value, checked)
                  }
                />
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Preferences and risk boundaries</CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid gap-5 md:grid-cols-3">
            <Field label="Desired funding speed">
              <select
                className="h-10 w-full rounded-md border bg-background px-3 text-sm"
                value={profile.desiredFundingSpeed}
                onChange={(event) =>
                  update(
                    "desiredFundingSpeed",
                    event.target
                      .value as FinancingProfileInput["desiredFundingSpeed"],
                  )
                }
              >
                {[
                  "flexible",
                  "within_90_days",
                  "within_30_days",
                  "within_14_days",
                  "within_7_days",
                ].map((value) => (
                  <option key={value} value={value}>
                    {humanize(value)}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Preferred maximum monthly payment">
              <Input
                type="number"
                min={0}
                value={profile.preferredMonthlyPayment ?? ""}
                placeholder="Optional"
                onChange={(event) =>
                  update(
                    "preferredMonthlyPayment",
                    event.target.value === ""
                      ? null
                      : Number(event.target.value),
                  )
                }
              />
            </Field>
            <Field label="Number of recommendations">
              <select
                className="h-10 w-full rounded-md border bg-background px-3 text-sm"
                value={profile.recommendationCount}
                onChange={(event) =>
                  update("recommendationCount", Number(event.target.value))
                }
              >
                {[3, 4, 5].map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <div className="grid gap-3 md:grid-cols-3">
            <CheckField
              id="personal-guarantee"
              label="Willing to provide a personal guarantee"
              checked={profile.personalGuaranteeWilling}
              onChange={(value) =>
                update("personalGuaranteeWilling", value)
              }
            />
            <CheckField
              id="equity"
              label="Willing to give up equity"
              checked={profile.equityWilling}
              onChange={(value) => update("equityWilling", value)}
            />
            <CheckField
              id="high-cost"
              label="Show high-cost last-resort path"
              checked={profile.includeHighCostLastResort}
              onChange={(value) =>
                update("includeHighCostLastResort", value)
              }
              description="Only appears for urgent needs with revenue and is always ranked last."
            />
          </div>
          <div>
            <Label>Preferred paths</Label>
            <div className="mt-2 grid gap-2 md:grid-cols-2">
              {(Object.entries(PATH_LABELS) as Array<
                [FinancingPathId, string]
              >).map(([value, label]) => (
                <CheckField
                  key={value}
                  id={`path-${value}`}
                  label={label}
                  checked={profile.preferredPaths.includes(value)}
                  onChange={(checked) =>
                    toggleArray("preferredPaths", value, checked)
                  }
                />
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Prior credit events</CardTitle>
          <CardDescription>
            Used only as a conservative readiness factor. A provider must apply
            its own current rules.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid gap-2 md:grid-cols-2 lg:grid-cols-3">
            {ADVERSE_EVENT_OPTIONS.map(([value, label]) => (
              <CheckField
                key={value}
                id={`adverse-${value}`}
                label={label}
                checked={profile.adverseCreditEvents.includes(value)}
                onChange={(checked) =>
                  toggleArray("adverseCreditEvents", value, checked)
                }
              />
            ))}
          </div>
          {profile.adverseCreditEvents.length > 0 && (
            <Field label="Months since most recent event">
              <Input
                type="number"
                min={0}
                value={profile.monthsSinceMostRecentAdverseEvent ?? ""}
                onChange={(event) =>
                  update(
                    "monthsSinceMostRecentAdverseEvent",
                    event.target.value === ""
                      ? null
                      : Number(event.target.value),
                  )
                }
              />
            </Field>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Voluntary ownership opportunity filters</CardTitle>
          <CardDescription>
            Optional. These attributes can only broaden grant and CDFI searches;
            they never lower a score.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <CheckField
            id="demographics-consent"
            label="Use the voluntary attributes I select for opportunity discovery"
            checked={profile.demographicsConsent}
            onChange={(value) => {
              update("demographicsConsent", value);
              if (!value) update("ownershipAttributes", []);
            }}
          />
          {profile.demographicsConsent && (
            <div className="grid gap-2 md:grid-cols-2">
              {OWNERSHIP_OPTIONS.map(([value, label]) => (
                <CheckField
                  key={value}
                  id={`ownership-${value}`}
                  label={label}
                  checked={profile.ownershipAttributes.includes(value)}
                  onChange={(checked) => {
                    if (value === "prefer_not_to_say" && checked) {
                      update("ownershipAttributes", ["prefer_not_to_say"]);
                      return;
                    }
                    const withoutPrefer = profile.ownershipAttributes.filter(
                      (item) => item !== "prefer_not_to_say",
                    );
                    update(
                      "ownershipAttributes",
                      checked
                        ? [...withoutPrefer, value]
                        : withoutPrefer.filter((item) => item !== value),
                    );
                  }}
                />
              ))}
            </div>
          )}
          <Field
            label="Current certifications"
            description="Comma-separated; examples include WOSB, VOSB, or state certifications."
          >
            <Input
              value={profile.certifications.join(", ")}
              onChange={(event) =>
                update(
                  "certifications",
                  event.target.value
                    .split(",")
                    .map((item) => item.trim())
                    .filter(Boolean),
                )
              }
            />
          </Field>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Document readiness</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-2">
          {[
            ["hasBusinessPlan", "Business plan and projections"],
            ["hasFinancialStatements", "Profit-and-loss and balance sheet"],
            ["hasTaxReturns", "Relevant business and owner tax returns"],
            ["hasAccountsReceivableAging", "Accounts-receivable aging"],
            [
              "hasCollateralDocumentation",
              "Collateral ownership, valuation, and lien records",
            ],
          ].map(([key, label]) => (
            <CheckField
              key={key}
              id={key}
              label={label}
              checked={Boolean(
                profile[key as keyof FinancingProfileInput],
              )}
              onChange={(value) =>
                update(
                  key as
                    | "hasBusinessPlan"
                    | "hasFinancialStatements"
                    | "hasTaxReturns"
                    | "hasAccountsReceivableAging"
                    | "hasCollateralDocumentation",
                  value,
                )
              }
            />
          ))}
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button size="lg" onClick={onSave} disabled={saving}>
          {saving ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <Save className="mr-2 h-4 w-4" />
          )}
          Save funding profile
        </Button>
      </div>
    </div>
  );
}

export default function Funding() {
  const queryClient = useQueryClient();
  const hydrated = useRef(false);
  const [activeTab, setActiveTab] = useState("overview");
  const [profile, setProfile] =
    useState<FinancingProfileInput>(DEFAULT_PROFILE);
  const [selectedPaths, setSelectedPaths] = useState<FinancingPathId[]>([]);
  const [category, setCategory] = useState<string>("all");
  const [calculatorType, setCalculatorType] = useState<
    "amortizing" | "factor_rate"
  >("amortizing");
  const [calculatorValues, setCalculatorValues] = useState({
    principal: 25_000,
    annualPercentageRate: 10,
    termMonths: 60,
    advanceAmount: 25_000,
    factorRate: 1.25,
    estimatedTermDays: 180,
  });
  const [alertDraft, setAlertDraft] = useState({
    savedRecommendationId: "",
    title: "",
    dueAt: "",
  });

  const profileQuery = useQuery({
    queryKey: ["funding", "profile"],
    queryFn: () => fundingApi.getProfile(),
  });
  const latestQuery = useQuery({
    queryKey: ["funding", "latest"],
    queryFn: () => fundingApi.getLatestRecommendations(),
  });
  const savedQuery = useQuery({
    queryKey: ["funding", "saved"],
    queryFn: () => fundingApi.listSavedRecommendations(),
  });
  const alertsQuery = useQuery({
    queryKey: ["funding", "alerts"],
    queryFn: () => fundingApi.listAlerts(),
  });
  const directoryQuery = useQuery({
    queryKey: ["funding", "directory"],
    queryFn: () => fundingApi.list(),
  });
  const partnersQuery = useQuery({
    queryKey: ["partners"],
    queryFn: () => partnersApi.list(),
  });

  useEffect(() => {
    if (!hydrated.current && profileQuery.data) {
      hydrated.current = true;
      if (profileQuery.data.data) setProfile(profileQuery.data.data);
    }
  }, [profileQuery.data]);

  // Surface schema failures: the mutations below parse before issuing a
  // request, so an unreported ZodError looks like a dead button.
  const parseProfile = (): FinancingProfileInput => {
    const parsed = financingProfileSchema.safeParse(profile);
    if (parsed.success) return parsed.data;
    const issue = parsed.error.issues[0];
    if (!issue) {
      throw new Error("Complete the funding profile before continuing.");
    }
    const field = issue.path.join(".");
    throw new Error(
      field
        ? `Complete the funding profile before continuing (${field}: ${issue.message})`
        : `Complete the funding profile before continuing: ${issue.message}`,
    );
  };

  const saveProfileMutation = useMutation({
    mutationFn: () => fundingApi.saveProfile(parseProfile()),
    onSuccess: async () => {
      toast.success("Funding profile saved");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["funding", "profile"] }),
        queryClient.invalidateQueries({ queryKey: ["funding", "latest"] }),
      ]);
    },
    onError: (error) => toast.error(error.message),
  });

  const generateMutation = useMutation({
    mutationFn: async () => {
      const parsed = parseProfile();
      await fundingApi.saveProfile(parsed);
      return fundingApi.generateRecommendations(parsed);
    },
    onSuccess: async (result) => {
      setSelectedPaths(
        result.data.bundle.recommendations
          .slice(0, 3)
          .map((item) => item.pathId),
      );
      toast.success("Financing paths ranked");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["funding", "latest"] }),
        queryClient.invalidateQueries({ queryKey: ["funding", "profile"] }),
      ]);
      setActiveTab("recommendations");
    },
    onError: (error) => toast.error(error.message),
  });

  const reEvaluateMutation = useMutation({
    mutationFn: () => fundingApi.reEvaluate(parseProfile()),
    onSuccess: async () => {
      toast.success("Recommendations recalculated");
      await queryClient.invalidateQueries({ queryKey: ["funding", "latest"] });
      setActiveTab("recommendations");
    },
    onError: (error) => toast.error(error.message),
  });

  const saveRecommendationMutation = useMutation({
    mutationFn: (pathId: FinancingPathId) =>
      fundingApi.saveRecommendation(pathId),
    onSuccess: async () => {
      toast.success("Recommendation saved");
      await queryClient.invalidateQueries({ queryKey: ["funding", "saved"] });
    },
    onError: (error) => toast.error(error.message),
  });

  const updateSavedMutation = useMutation({
    mutationFn: ({
      id,
      status,
    }: {
      id: string;
      status: SavedFinancingRecommendation["status"];
    }) => fundingApi.updateSavedRecommendation(id, { status }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["funding", "saved"] });
    },
    onError: (error) => toast.error(error.message),
  });

  const deleteSavedMutation = useMutation({
    mutationFn: (id: string) => fundingApi.deleteSavedRecommendation(id),
    onSuccess: async () => {
      toast.success("Saved path removed");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["funding", "saved"] }),
        queryClient.invalidateQueries({ queryKey: ["funding", "alerts"] }),
      ]);
    },
    onError: (error) => toast.error(error.message),
  });

  const createAlertMutation = useMutation({
    mutationFn: () =>
      fundingApi.createAlert({
        savedRecommendationId:
          alertDraft.savedRecommendationId || undefined,
        title: alertDraft.title,
        dueAt: new Date(alertDraft.dueAt).toISOString(),
      }),
    onSuccess: async () => {
      setAlertDraft({
        savedRecommendationId: "",
        title: "",
        dueAt: "",
      });
      toast.success("Deadline alert saved");
      await queryClient.invalidateQueries({ queryKey: ["funding", "alerts"] });
    },
    onError: (error) => toast.error(error.message),
  });

  const updateAlertMutation = useMutation({
    mutationFn: ({
      id,
      status,
    }: {
      id: string;
      status: FinancingAlert["status"];
    }) => fundingApi.updateAlert(id, { status }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["funding", "alerts"] });
    },
    onError: (error) => toast.error(error.message),
  });

  const deleteAlertMutation = useMutation({
    mutationFn: (id: string) => fundingApi.deleteAlert(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["funding", "alerts"] });
    },
    onError: (error) => toast.error(error.message),
  });

  const calculatorMutation = useMutation<
    { data: FinancingCalculationResult },
    Error
  >({
    mutationFn: () =>
      calculatorType === "amortizing"
        ? fundingApi.calculate({
            calculationType: "amortizing",
            principal: calculatorValues.principal,
            annualPercentageRate: calculatorValues.annualPercentageRate,
            termMonths: calculatorValues.termMonths,
          })
        : fundingApi.calculate({
            calculationType: "factor_rate",
            advanceAmount: calculatorValues.advanceAmount,
            factorRate: calculatorValues.factorRate,
            estimatedTermDays: calculatorValues.estimatedTermDays,
          }),
    onError: (error) => toast.error(error.message),
  });

  const applicationMutation = useMutation({
    mutationFn: () =>
      fundingApi.buildApplicationPackage(selectedPaths, profile),
    onSuccess: ({ data }) => {
      const blob = new Blob([JSON.stringify(data, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `ventureguide-financing-package-${new Date()
        .toISOString()
        .slice(0, 10)}.json`;
      anchor.click();
      URL.revokeObjectURL(url);
      toast.success("Application preparation package downloaded");
    },
    onError: (error) => toast.error(error.message),
  });

  const latestRun: FinancingRecommendationRun | null =
    latestQuery.data?.data ?? null;
  const recommendations = latestRun?.bundle.recommendations ?? [];
  const saved = savedQuery.data?.data ?? [];
  const alerts = alertsQuery.data?.data ?? [];
  const savedPaths = new Set(saved.map((item) => item.pathId));

  const comparisonPaths = useMemo(
    () =>
      recommendations
        .filter((item) => selectedPaths.includes(item.pathId))
        .slice(0, 5),
    [recommendations, selectedPaths],
  );

  const directoryOptions = directoryQuery.data?.data ?? [];
  const categories = [...new Set(directoryOptions.map((item) => item.category))];
  const filteredDirectory =
    category === "all"
      ? directoryOptions
      : directoryOptions.filter((item) => item.category === category);
  const partners = partnersQuery.data?.data ?? [];

  const loading =
    profileQuery.isLoading ||
    latestQuery.isLoading ||
    savedQuery.isLoading ||
    alertsQuery.isLoading;

  return (
    <Layout>
      <div className="bg-slate-950 py-16 text-white">
        <div className="container mx-auto px-4">
          <Badge className="mb-4 bg-brand-600">
            Deterministic financing guidance
          </Badge>
          <h1 className="max-w-4xl text-4xl font-bold md:text-5xl">
            Build a safer financing strategy
          </h1>
          <p className="mt-5 max-w-3xl text-lg text-slate-300">
            Compare three to five financing paths after hard eligibility gates,
            cash-flow screening, purpose, cost, timing, and your risk
            preferences. Fit scores are relative matches—not provider decision
            probabilities.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Button
              size="lg"
              onClick={() => setActiveTab("profile")}
              className="gap-2"
            >
              <Target className="h-4 w-4" />
              Complete funding profile
            </Button>
            <Button
              size="lg"
              variant="secondary"
              onClick={() => generateMutation.mutate()}
              disabled={generateMutation.isPending}
              className="gap-2"
            >
              {generateMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              Rank financing paths
            </Button>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 py-10">
        {loading ? (
          <div className="flex justify-center py-24">
            <Loader2 className="h-8 w-8 animate-spin text-brand-600" />
          </div>
        ) : (
          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <TabsList className="mb-8 h-auto w-full flex-wrap justify-start">
              <TabsTrigger value="overview">Overview</TabsTrigger>
              <TabsTrigger value="profile">Profile</TabsTrigger>
              <TabsTrigger value="recommendations">
                Recommendations
              </TabsTrigger>
              <TabsTrigger value="compare">Compare</TabsTrigger>
              <TabsTrigger value="calculator">Calculator</TabsTrigger>
              <TabsTrigger value="saved">Saved & alerts</TabsTrigger>
              <TabsTrigger value="directory">Provider directory</TabsTrigger>
            </TabsList>

            {latestQuery.data?.profileChangedSinceRun && (
              <Card className="mb-6 border-brand-300 bg-brand-50/70 dark:bg-brand-950/10">
                <CardContent className="flex flex-wrap items-center justify-between gap-4 py-4">
                  <div className="flex gap-3">
                    <RefreshCw className="mt-0.5 h-5 w-5 text-brand-700" />
                    <div>
                      <p className="font-semibold">
                        Your saved profile changed after this ranking
                      </p>
                      <p className="text-sm text-slate-600 dark:text-slate-300">
                        Re-evaluate to apply the latest funding need, revenue,
                        credit band, and preferences.
                      </p>
                    </div>
                  </div>
                  <Button
                    onClick={() => reEvaluateMutation.mutate()}
                    disabled={reEvaluateMutation.isPending}
                  >
                    Re-evaluate now
                  </Button>
                </CardContent>
              </Card>
            )}

            <TabsContent value="overview" className="space-y-8">
              <div className="grid gap-5 md:grid-cols-3">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-lg">
                      <FileText className="h-5 w-5" /> Funding profile
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-3xl font-bold">
                      {profileQuery.data?.data ? "Saved" : "Not complete"}
                    </p>
                    <p className="mt-2 text-sm text-slate-500">
                      {formatMoney(profile.fundingAmount)} for{" "}
                      {humanize(profile.intendedUse)}
                    </p>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-lg">
                      <Scale className="h-5 w-5" /> Funding readiness
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-3xl font-bold">
                      {latestRun
                        ? `${latestRun.bundle.readiness.score}/100`
                        : "Not scored"}
                    </p>
                    {latestRun && (
                      <Progress
                        className="mt-3"
                        value={latestRun.bundle.readiness.score}
                      />
                    )}
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-lg">
                      <CalendarClock className="h-5 w-5" /> Saved work
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-3xl font-bold">
                      {saved.length} paths · {alerts.length} alerts
                    </p>
                    <p className="mt-2 text-sm text-slate-500">
                      Protected by your Pro account on the server.
                    </p>
                  </CardContent>
                </Card>
              </div>

              {latestRun ? (
                <>
                  <Card>
                    <CardHeader>
                      <div className="flex flex-wrap items-center justify-between gap-4">
                        <div>
                          <CardTitle>
                            Funding preparation score:{" "}
                            {latestRun.bundle.readiness.score}/100
                          </CardTitle>
                          <CardDescription>
                            {humanize(latestRun.bundle.readiness.band)} ·{" "}
                            {latestRun.bundle.readiness.completedChecks} of{" "}
                            {latestRun.bundle.readiness.totalChecks} modeled
                            checks complete
                          </CardDescription>
                        </div>
                        <Button
                          variant="outline"
                          onClick={() => reEvaluateMutation.mutate()}
                          disabled={reEvaluateMutation.isPending}
                        >
                          <RefreshCw className="mr-2 h-4 w-4" />
                          Re-evaluate
                        </Button>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-6">
                      <Progress value={latestRun.bundle.readiness.score} />
                      <div className="grid gap-5 md:grid-cols-3">
                        {[
                          [
                            "Next 30 days",
                            latestRun.bundle.readiness.plan.days30,
                          ],
                          [
                            "Days 31–60",
                            latestRun.bundle.readiness.plan.days60,
                          ],
                          [
                            "Days 61–90",
                            latestRun.bundle.readiness.plan.days90,
                          ],
                        ].map(([title, actions]) => (
                          <div key={title as string} className="rounded-lg border p-4">
                            <h3 className="font-semibold">{title as string}</h3>
                            <ul className="mt-3 space-y-2 text-sm text-slate-600 dark:text-slate-300">
                              {(actions as string[]).map((action) => (
                                <li key={action} className="flex gap-2">
                                  <ChevronRight className="mt-0.5 h-4 w-4 shrink-0" />
                                  {action}
                                </li>
                              ))}
                            </ul>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader>
                      <CardTitle>Default blended strategy</CardTitle>
                      <CardDescription>
                        A planning mix avoids forcing the entire need into one
                        expensive product.
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      {latestRun.bundle.blendedStrategy.components.length ===
                      0 ? (
                        <p className="text-sm text-slate-500">
                          Complete readiness gaps before constructing a blend.
                        </p>
                      ) : (
                        <div className="grid gap-3 md:grid-cols-3">
                          {latestRun.bundle.blendedStrategy.components.map(
                            (component) => (
                              <div
                                key={component.pathId}
                                className="rounded-lg border p-4"
                              >
                                <Badge variant="outline">
                                  {component.contingent
                                    ? "Contingent"
                                    : "Committed"}
                                </Badge>
                                <p className="mt-3 font-semibold">
                                  {PATH_LABELS[component.pathId]}
                                </p>
                                <p className="text-2xl font-bold">
                                  {formatMoney(component.targetAmount)}
                                </p>
                                <p className="mt-2 text-xs text-slate-500">
                                  {component.explanation}
                                </p>
                              </div>
                            ),
                          )}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </>
              ) : (
                <Card>
                  <CardContent className="flex flex-col items-center py-16 text-center">
                    <Target className="h-12 w-12 text-brand-600" />
                    <h2 className="mt-4 text-2xl font-bold">
                      No financing run yet
                    </h2>
                    <p className="mt-2 max-w-xl text-slate-500">
                      Complete the profile, then generate ranked financing
                      paths with readiness actions and a blended strategy.
                    </p>
                    <Button
                      className="mt-6"
                      onClick={() => setActiveTab("profile")}
                    >
                      Start profile
                    </Button>
                  </CardContent>
                </Card>
              )}
            </TabsContent>

            <TabsContent value="profile">
              <ProfileEditor
                profile={profile}
                setProfile={setProfile}
                onSave={() => saveProfileMutation.mutate()}
                saving={saveProfileMutation.isPending}
              />
            </TabsContent>

            <TabsContent value="recommendations" className="space-y-6">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h2 className="text-2xl font-bold">
                    Ranked financing paths
                  </h2>
                  <p className="mt-2 max-w-3xl text-sm text-slate-500">
                    Ordered after hard gates, then 30% eligibility, 25%
                    affordability, 15% cost, 10% purpose, 10% speed, and 10%
                    collateral/guarantee/dilution preferences.
                  </p>
                </div>
                <Button
                  onClick={() => reEvaluateMutation.mutate()}
                  disabled={reEvaluateMutation.isPending}
                >
                  <RefreshCw className="mr-2 h-4 w-4" />
                  Re-evaluate current profile
                </Button>
              </div>

              {recommendations.length === 0 ? (
                <Card>
                  <CardContent className="py-12 text-center">
                    <p className="text-slate-500">
                      Generate recommendations from your completed profile.
                    </p>
                    <Button
                      className="mt-4"
                      onClick={() => generateMutation.mutate()}
                    >
                      Generate recommendations
                    </Button>
                  </CardContent>
                </Card>
              ) : (
                recommendations.map((recommendation) => (
                  <RecommendationCard
                    key={recommendation.pathId}
                    recommendation={recommendation}
                    saved={savedPaths.has(recommendation.pathId)}
                    selected={selectedPaths.includes(recommendation.pathId)}
                    saving={
                      saveRecommendationMutation.isPending &&
                      saveRecommendationMutation.variables ===
                        recommendation.pathId
                    }
                    onSave={() =>
                      saveRecommendationMutation.mutate(
                        recommendation.pathId,
                      )
                    }
                    onSelect={(checked) =>
                      setSelectedPaths((current) =>
                        checked
                          ? [...new Set([...current, recommendation.pathId])]
                          : current.filter(
                              (item) => item !== recommendation.pathId,
                            ),
                      )
                    }
                  />
                ))
              )}

              {latestRun &&
                latestRun.bundle.excludedPaths.length > 0 && (
                  <Card>
                    <CardHeader>
                      <CardTitle>Paths removed by hard gates</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      {latestRun.bundle.excludedPaths.map((item) => (
                        <div
                          key={item.pathId}
                          className="flex gap-3 rounded-lg border p-3"
                        >
                          <AlertTriangle className="mt-0.5 h-4 w-4 text-amber-600" />
                          <div>
                            <p className="font-medium">
                              {PATH_LABELS[item.pathId]}
                            </p>
                            <p className="text-sm text-slate-500">
                              {item.reason}
                            </p>
                          </div>
                        </div>
                      ))}
                    </CardContent>
                  </Card>
                )}

              {latestRun && (
                <Card>
                  <CardHeader>
                    <CardTitle>Grant and CDFI discovery plan</CardTitle>
                    <CardDescription>
                      Location and voluntary qualification filters—not claimed
                      open opportunities.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid gap-4 md:grid-cols-3">
                      {latestRun.bundle.opportunityDiscovery.searches.map(
                        (search) => (
                          <div key={search.category} className="rounded-lg border p-4">
                            <h3 className="font-semibold">{search.title}</h3>
                            <ul className="my-3 space-y-2 text-sm text-slate-600 dark:text-slate-300">
                              {search.instructions.map((instruction) => (
                                <li key={instruction}>{instruction}</li>
                              ))}
                            </ul>
                            <a
                              href={search.url}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-sm font-medium text-brand-700"
                            >
                              Open authoritative source
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          </div>
                        ),
                      )}
                    </div>
                    <p className="text-xs text-slate-500">
                      {latestRun.bundle.opportunityDiscovery.disclosure}
                    </p>
                  </CardContent>
                </Card>
              )}
            </TabsContent>

            <TabsContent value="compare" className="space-y-6">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h2 className="text-2xl font-bold">
                    Side-by-side comparison
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Select up to five recommendation cards to compare.
                  </p>
                </div>
                <Button
                  variant="outline"
                  disabled={
                    selectedPaths.length === 0 ||
                    applicationMutation.isPending
                  }
                  onClick={() => applicationMutation.mutate()}
                >
                  {applicationMutation.isPending ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <Download className="mr-2 h-4 w-4" />
                  )}
                  Download application package
                </Button>
              </div>
              {comparisonPaths.length === 0 ? (
                <Card>
                  <CardContent className="py-12 text-center text-slate-500">
                    Select paths on the Recommendations tab.
                  </CardContent>
                </Card>
              ) : (
                <div className="overflow-x-auto rounded-lg border">
                  <table className="w-full min-w-[900px] text-left text-sm">
                    <thead className="bg-slate-100 dark:bg-slate-900">
                      <tr>
                        <th className="p-4">Measure</th>
                        {comparisonPaths.map((item) => (
                          <th key={item.pathId} className="p-4">
                            {item.name}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {[
                        [
                          "Relative fit",
                          (item: FinancingRecommendation) =>
                            `${item.fitScore}/100`,
                        ],
                        [
                          "Conservative range",
                          (item: FinancingRecommendation) =>
                            `${formatMoney(
                              item.recommendedAmount.minimum,
                            )}–${formatMoney(
                              item.recommendedAmount.maximum,
                            )}`,
                        ],
                        [
                          "Cost",
                          (item: FinancingRecommendation) =>
                            item.estimatedCost.label,
                        ],
                        ["Payment", paymentSummary],
                        [
                          "Speed",
                          (item: FinancingRecommendation) => item.typicalSpeed,
                        ],
                        [
                          "Readiness gaps",
                          (item: FinancingRecommendation) =>
                            item.readinessGaps.join(" • ") || "None modeled",
                        ],
                        [
                          "Primary risks",
                          (item: FinancingRecommendation) =>
                            item.riskWarnings.join(" • "),
                        ],
                      ].map(([label, render]) => (
                        <tr key={label as string}>
                          <th className="p-4 align-top font-semibold">
                            {label as string}
                          </th>
                          {comparisonPaths.map((item) => (
                            <td key={item.pathId} className="p-4 align-top">
                              {(render as (
                                recommendation: FinancingRecommendation,
                              ) => string)(item)}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </TabsContent>

            <TabsContent value="calculator" className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Calculator className="h-5 w-5" /> Cost and repayment
                    calculator
                  </CardTitle>
                  <CardDescription>
                    Enter a current written quote. VentureGuide does not insert
                    unverified rates.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-5">
                  <div className="flex gap-2">
                    <Button
                      variant={
                        calculatorType === "amortizing"
                          ? "default"
                          : "outline"
                      }
                      onClick={() => setCalculatorType("amortizing")}
                    >
                      APR loan
                    </Button>
                    <Button
                      variant={
                        calculatorType === "factor_rate"
                          ? "default"
                          : "outline"
                      }
                      onClick={() => setCalculatorType("factor_rate")}
                    >
                      Factor-rate advance
                    </Button>
                  </div>
                  {calculatorType === "amortizing" ? (
                    <div className="grid gap-4 md:grid-cols-3">
                      <Field label="Principal">
                        <Input
                          type="number"
                          value={calculatorValues.principal}
                          onChange={(event) =>
                            setCalculatorValues((current) => ({
                              ...current,
                              principal: Number(event.target.value),
                            }))
                          }
                        />
                      </Field>
                      <Field label="APR">
                        <Input
                          type="number"
                          step="0.01"
                          value={calculatorValues.annualPercentageRate}
                          onChange={(event) =>
                            setCalculatorValues((current) => ({
                              ...current,
                              annualPercentageRate: Number(event.target.value),
                            }))
                          }
                        />
                      </Field>
                      <Field label="Term in months">
                        <Input
                          type="number"
                          value={calculatorValues.termMonths}
                          onChange={(event) =>
                            setCalculatorValues((current) => ({
                              ...current,
                              termMonths: Number(event.target.value),
                            }))
                          }
                        />
                      </Field>
                    </div>
                  ) : (
                    <div className="grid gap-4 md:grid-cols-3">
                      <Field label="Advance amount">
                        <Input
                          type="number"
                          value={calculatorValues.advanceAmount}
                          onChange={(event) =>
                            setCalculatorValues((current) => ({
                              ...current,
                              advanceAmount: Number(event.target.value),
                            }))
                          }
                        />
                      </Field>
                      <Field label="Factor rate">
                        <Input
                          type="number"
                          step="0.01"
                          value={calculatorValues.factorRate}
                          onChange={(event) =>
                            setCalculatorValues((current) => ({
                              ...current,
                              factorRate: Number(event.target.value),
                            }))
                          }
                        />
                      </Field>
                      <Field label="Estimated term in days">
                        <Input
                          type="number"
                          value={calculatorValues.estimatedTermDays}
                          onChange={(event) =>
                            setCalculatorValues((current) => ({
                              ...current,
                              estimatedTermDays: Number(event.target.value),
                            }))
                          }
                        />
                      </Field>
                    </div>
                  )}
                  <Button
                    onClick={() => calculatorMutation.mutate()}
                    disabled={calculatorMutation.isPending}
                  >
                    Calculate
                  </Button>
                  {calculatorMutation.data && (
                    <div className="grid gap-4 rounded-lg bg-slate-50 p-5 md:grid-cols-3 dark:bg-slate-900">
                      {calculatorMutation.data.data.calculationType ===
                      "amortizing" ? (
                        <>
                          <div>
                            <p className="text-xs uppercase text-slate-500">
                              Monthly payment
                            </p>
                            <p className="text-2xl font-bold">
                              {formatMoney(
                                calculatorMutation.data.data.monthlyPayment,
                              )}
                            </p>
                          </div>
                          <div>
                            <p className="text-xs uppercase text-slate-500">
                              Total repayment
                            </p>
                            <p className="text-2xl font-bold">
                              {formatMoney(
                                calculatorMutation.data.data.totalRepayment,
                              )}
                            </p>
                          </div>
                          <div>
                            <p className="text-xs uppercase text-slate-500">
                              Financing cost
                            </p>
                            <p className="text-2xl font-bold">
                              {formatMoney(
                                calculatorMutation.data.data
                                  .totalFinancingCost,
                              )}
                            </p>
                          </div>
                        </>
                      ) : (
                        <>
                          <div>
                            <p className="text-xs uppercase text-slate-500">
                              Estimated daily payment
                            </p>
                            <p className="text-2xl font-bold">
                              {formatMoney(
                                calculatorMutation.data.data
                                  .estimatedDailyPayment,
                              )}
                            </p>
                          </div>
                          <div>
                            <p className="text-xs uppercase text-slate-500">
                              Total repayment
                            </p>
                            <p className="text-2xl font-bold">
                              {formatMoney(
                                calculatorMutation.data.data.totalRepayment,
                              )}
                            </p>
                          </div>
                          <div>
                            <p className="text-xs uppercase text-slate-500">
                              Simple annualized cost
                            </p>
                            <p className="text-2xl font-bold">
                              {
                                calculatorMutation.data.data
                                  .simpleAnnualizedCostPercentage
                              }
                              %
                            </p>
                          </div>
                          <p className="md:col-span-3 text-sm text-red-700 dark:text-red-300">
                            {calculatorMutation.data.data.warning}
                          </p>
                        </>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="saved" className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle>Saved financing paths</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {saved.length === 0 ? (
                    <p className="text-sm text-slate-500">
                      Save a ranked recommendation to track preparation and
                      applications.
                    </p>
                  ) : (
                    saved.map((item) => (
                      <div
                        key={item.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-4"
                      >
                        <div>
                          <p className="font-semibold">
                            {item.recommendation.name}
                          </p>
                          <p className="text-sm text-slate-500">
                            Saved {new Date(item.createdAt).toLocaleDateString()}{" "}
                            · {item.recommendation.fitScore}/100 relative fit
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <select
                            className="h-9 rounded-md border bg-background px-2 text-sm"
                            value={item.status}
                            onChange={(event) =>
                              updateSavedMutation.mutate({
                                id: item.id,
                                status: event.target
                                  .value as SavedFinancingRecommendation["status"],
                              })
                            }
                          >
                            {["saved", "preparing", "applied", "closed"].map(
                              (status) => (
                                <option key={status} value={status}>
                                  {humanize(status)}
                                </option>
                              ),
                            )}
                          </select>
                          <Button
                            size="icon"
                            variant="ghost"
                            aria-label="Remove saved financing path"
                            onClick={() => deleteSavedMutation.mutate(item.id)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Deadline and follow-up alerts</CardTitle>
                  <CardDescription>
                    Save grant deadlines, document follow-ups, and application
                    checkpoints.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-5">
                  <div className="grid gap-3 md:grid-cols-3">
                    <Field label="Related saved path">
                      <select
                        className="h-10 w-full rounded-md border bg-background px-3 text-sm"
                        value={alertDraft.savedRecommendationId}
                        onChange={(event) =>
                          setAlertDraft((current) => ({
                            ...current,
                            savedRecommendationId: event.target.value,
                          }))
                        }
                      >
                        <option value="">General financing alert</option>
                        {saved.map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.recommendation.name}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field label="Alert title">
                      <Input
                        value={alertDraft.title}
                        onChange={(event) =>
                          setAlertDraft((current) => ({
                            ...current,
                            title: event.target.value,
                          }))
                        }
                      />
                    </Field>
                    <Field label="Due date and time">
                      <Input
                        type="datetime-local"
                        value={alertDraft.dueAt}
                        onChange={(event) =>
                          setAlertDraft((current) => ({
                            ...current,
                            dueAt: event.target.value,
                          }))
                        }
                      />
                    </Field>
                  </div>
                  <Button
                    disabled={
                      !alertDraft.title ||
                      !alertDraft.dueAt ||
                      createAlertMutation.isPending
                    }
                    onClick={() => createAlertMutation.mutate()}
                  >
                    <CalendarClock className="mr-2 h-4 w-4" />
                    Save alert
                  </Button>
                  <div className="space-y-3">
                    {alerts.map((alert) => (
                      <div
                        key={alert.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-4"
                      >
                        <div>
                          <p className="font-semibold">{alert.title}</p>
                          <p className="text-sm text-slate-500">
                            {new Date(alert.dueAt).toLocaleString()} ·{" "}
                            {humanize(alert.status)}
                          </p>
                        </div>
                        <div className="flex gap-2">
                          {alert.status === "active" && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() =>
                                updateAlertMutation.mutate({
                                  id: alert.id,
                                  status: "completed",
                                })
                              }
                            >
                              Complete
                            </Button>
                          )}
                          <Button
                            size="icon"
                            variant="ghost"
                            aria-label="Delete alert"
                            onClick={() =>
                              deleteAlertMutation.mutate(alert.id)
                            }
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>

              {latestRun && (
                <Card>
                  <CardHeader>
                    <CardTitle>Document checklist</CardTitle>
                  </CardHeader>
                  <CardContent className="grid gap-3 md:grid-cols-2">
                    {latestRun.bundle.readiness.documentChecklist.map(
                      (item) => (
                        <div
                          key={item.id}
                          className="flex gap-3 rounded-lg border p-3"
                        >
                          {item.status === "ready" ? (
                            <CheckCircle2 className="mt-0.5 h-5 w-5 text-emerald-600" />
                          ) : (
                            <ClipboardList className="mt-0.5 h-5 w-5 text-amber-600" />
                          )}
                          <div>
                            <div className="flex items-center gap-2">
                              <p className="font-medium">{item.label}</p>
                              <Badge variant="outline">
                                {humanize(item.status)}
                              </Badge>
                            </div>
                            <p className="mt-1 text-xs text-slate-500">
                              {item.reason}
                            </p>
                          </div>
                        </div>
                      ),
                    )}
                  </CardContent>
                </Card>
              )}
            </TabsContent>

            <TabsContent value="directory" className="space-y-6">
              <Card className="border-amber-300 bg-amber-50/60 dark:bg-amber-950/10">
                <CardContent className="flex gap-3 py-5">
                  <AlertTriangle className="h-5 w-5 shrink-0 text-amber-700" />
                  <div>
                    <p className="font-semibold">
                      Provider and affiliate directory
                    </p>
                    <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                      This directory is separate from educational rankings.
                      Listings do not affect fit scores. Some links may produce
                      compensation to VentureGuide at no added cost to you.
                    </p>
                  </div>
                </CardContent>
              </Card>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant={category === "all" ? "default" : "outline"}
                  onClick={() => setCategory("all")}
                >
                  All
                </Button>
                {categories.map((value) => (
                  <Button
                    key={value}
                    size="sm"
                    variant={category === value ? "default" : "outline"}
                    onClick={() => setCategory(value)}
                  >
                    {humanize(value)}
                  </Button>
                ))}
              </div>
              {directoryQuery.isLoading ? (
                <Loader2 className="mx-auto h-8 w-8 animate-spin" />
              ) : (
                <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
                  {filteredDirectory.map((option) => {
                    const href = providerHref(option, partners);
                    return (
                      <Card key={option.id}>
                        <CardHeader>
                          <div className="mb-2 flex items-center justify-between">
                            <Landmark className="h-6 w-6 text-brand-600" />
                            <Badge variant="outline">Provider listing</Badge>
                          </div>
                          <CardTitle>{option.name}</CardTitle>
                          <CardDescription>
                            {option.description}
                          </CardDescription>
                        </CardHeader>
                        <CardContent>
                          <ul className="mb-5 space-y-2 text-sm text-slate-600 dark:text-slate-300">
                            {option.features.map((feature) => (
                              <li key={feature} className="flex gap-2">
                                <Check className="mt-0.5 h-4 w-4 text-emerald-600" />
                                {feature}
                              </li>
                            ))}
                          </ul>
                          <a
                            href={href}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => {
                              void trackAction({
                                actionType: "funding_click",
                                targetType: "funding_option",
                                targetId: String(option.id),
                                source: "funding",
                                placement: "provider_directory",
                                campaign: option.category,
                                metadata: { href },
                              });
                            }}
                          >
                            <Button className="w-full">
                              {option.ctaText}
                              <ExternalLink className="ml-2 h-4 w-4" />
                            </Button>
                          </a>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              )}
            </TabsContent>
          </Tabs>
        )}
      </div>
    </Layout>
  );
}
