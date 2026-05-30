import { Link } from "wouter";
import { motion } from "framer-motion";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { EmailCapture } from "../email-capture";
import {
  ChevronRight,
  ClipboardList,
  Shield,
  DollarSign,
  Settings,
  TrendingUp,
  PartyPopper,
} from "lucide-react";
import type { WizardStateRef } from "./wizard-data";
import { trackWizardRouteClick } from "@/lib/wizard-tracking";

interface CompletionStepProps {
  fullBusinessName: string;
  selectedState: WizardStateRef | null;
  addressType: string;
  naicsCode: string;
}

const NEXT_STEPS = [
  { icon: Shield, label: "Legal & Compliance", desc: "EIN, insurance, contracts" },
  { icon: DollarSign, label: "Financial Setup", desc: "Bookkeeping, taxes, invoicing" },
  { icon: Settings, label: "Operations", desc: "Website, Google Business" },
  { icon: TrendingUp, label: "Growth & Marketing", desc: "First clients, networking" },
] as const;

export function CompletionStep({
  fullBusinessName,
  selectedState,
  addressType,
  naicsCode,
}: CompletionStepProps) {
  return (
    <motion.div
      key="step-complete"
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, y: -10 }}
      transition={{ duration: 0.5 }}
    >
      <Card className="border-emerald-200 shadow-lg overflow-hidden">
        <div className="bg-gradient-to-br from-emerald-500 to-emerald-700 text-white text-center py-10 px-6">
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ type: "spring", stiffness: 200, delay: 0.2 }}
          >
            <PartyPopper className="h-16 w-16 mx-auto mb-4 text-emerald-200" />
          </motion.div>
          <h2 className="text-3xl font-heading font-bold mb-2">Congratulations!</h2>
          <p className="text-emerald-100 text-lg">
            You've completed the 10-step business formation guide.
          </p>
        </div>

        <CardContent className="py-8 space-y-6">
          <div className="bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded-xl p-5">
            <p className="font-semibold text-slate-900 dark:text-white mb-4">
              Your Formation Summary
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <SummaryRow label="Business Name" value={fullBusinessName || "Not set"} />
              <SummaryRow label="State" value={selectedState?.name || "Not set"} />
              <SummaryRow label="Address Type" value={addressType || "Not set"} capitalize />
              <SummaryRow label="NAICS Code" value={naicsCode || "Not set"} />
            </div>
          </div>

          <div className="border-t border-slate-100 dark:border-slate-700 pt-6">
            <EmailCapture
              source="wizard-completion"
              context={{
                businessName: fullBusinessName,
                state: selectedState?.name,
                addressType,
                naicsCode,
              }}
              heading="Save your formation results"
              description="Enter your email to save your business formation summary and receive next-step guidance."
              variant="inline"
            />
          </div>

          <div className="border-t border-slate-100 dark:border-slate-700 pt-6">
            <div className="flex items-center gap-3 mb-4">
              <ClipboardList className="h-6 w-6 text-brand-600" />
              <div>
                <h3 className="font-bold text-slate-900 text-lg">What's Next?</h3>
                <p className="text-sm text-slate-500">
                  Essential steps to set your business up for success
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-6">
              {NEXT_STEPS.map((cat) => (
                <div
                  key={cat.label}
                  className="flex items-center gap-3 p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  <cat.icon className="h-5 w-5 text-slate-500 flex-shrink-0" />
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      {cat.label}
                    </p>
                    <p className="text-xs text-slate-500">{cat.desc}</p>
                  </div>
                </div>
              ))}
            </div>

            <Link
              href="/checklist"
              onClick={() =>
                trackWizardRouteClick({
                  href: "/checklist",
                  label: "View Full Post-Formation Checklist",
                  placement: "wizard_completion",
                })
              }
            >
              <Button className="w-full h-12 bg-brand-600 hover:bg-brand-700">
                <ClipboardList className="h-4 w-4 mr-2" />
                View Full Post-Formation Checklist
                <ChevronRight className="h-4 w-4 ml-2" />
              </Button>
            </Link>

            <div className="flex gap-3 mt-3">
              <Link
                href="/"
                className="flex-1"
                onClick={() =>
                  trackWizardRouteClick({
                    href: "/",
                    label: "Back to Home",
                    placement: "wizard_completion",
                  })
                }
              >
                <Button variant="outline" className="w-full">
                  Back to Home
                </Button>
              </Link>
              <Link
                href="/documents"
                className="flex-1"
                onClick={() =>
                  trackWizardRouteClick({
                    href: "/documents",
                    label: "Generate Documents",
                    placement: "wizard_completion",
                  })
                }
              >
                <Button variant="outline" className="w-full">
                  Generate Documents
                </Button>
              </Link>
            </div>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}

function SummaryRow({
  label,
  value,
  capitalize,
}: {
  label: string;
  value: string;
  capitalize?: boolean;
}) {
  return (
    <div className="flex justify-between p-2 bg-white dark:bg-slate-800 rounded-lg">
      <span className="text-slate-500">{label}</span>
      <span
        className={`font-medium text-slate-900 dark:text-white ${
          capitalize ? "capitalize" : ""
        }`}
      >
        {value}
      </span>
    </div>
  );
}
