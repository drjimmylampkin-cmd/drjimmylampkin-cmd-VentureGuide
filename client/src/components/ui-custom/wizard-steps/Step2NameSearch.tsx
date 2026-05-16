import React from "react";
import { motion } from "framer-motion";
import {
  Search as SearchIcon,
  AlertTriangle,
  ExternalLink,
  ChevronRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { useWizard } from "./wizard-context";

export function Step2NameSearch() {
  const { fullBusinessName, nextStep } = useWizard();

  return (
    <motion.div
      key="step2"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
    >
      <Card className="border-slate-100 dark:border-slate-700 dark:bg-slate-800/50 shadow-lg">
        <CardHeader className="text-center pb-2">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-brand-50 flex items-center justify-center mb-4">
            <SearchIcon className="h-7 w-7 text-brand-600" />
          </div>
          <CardTitle className="text-2xl">Check Name Availability</CardTitle>
          <CardDescription className="text-base">
            Verify your business name against the authoritative trademark and state
            registries before filing.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="p-4 bg-slate-50 dark:bg-slate-700/50 rounded-xl border border-slate-200 dark:border-slate-600">
            <p className="text-xs text-slate-500 mb-1">Your Business Name</p>
            <p className="text-xl font-bold text-slate-900 dark:text-white" data-testid="text-business-name">
              {fullBusinessName || "Not set"}
            </p>
          </div>

          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
            <div className="flex gap-3">
              <AlertTriangle className="h-5 w-5 text-amber-600 flex-shrink-0 mt-0.5" />
              <p className="text-sm text-amber-800">
                Name availability is determined by federal trademark records and your
                state's Secretary of State database. Use the official sources below to
                confirm before you file.
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <Label className="text-sm font-medium text-slate-700">Search official sources</Label>
            <div className="grid gap-2">
              <a
                href={`https://tmsearch.uspto.gov/search/search-information?searchText=${encodeURIComponent(fullBusinessName || "")}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-blue-800 hover:bg-blue-100"
                data-testid="link-uspto-search"
              >
                <span className="flex items-center gap-2 font-medium">
                  <SearchIcon className="h-4 w-4" />
                  USPTO Trademark Search
                </span>
                <ExternalLink className="h-4 w-4" />
              </a>
              <a
                href="https://www.sba.gov/business-guide/launch-your-business/register-your-business"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-blue-800 hover:bg-blue-100"
                data-testid="link-sos-search"
              >
                <span className="flex items-center gap-2 font-medium">
                  <SearchIcon className="h-4 w-4" />
                  Find Your State's Secretary of State
                </span>
                <ExternalLink className="h-4 w-4" />
              </a>
              <a
                href="https://www.naics.com/search/"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-blue-800 hover:bg-blue-100"
                data-testid="link-naics-search"
              >
                <span className="flex items-center gap-2 font-medium">
                  <SearchIcon className="h-4 w-4" />
                  NAICS Code Lookup
                </span>
                <ExternalLink className="h-4 w-4" />
              </a>
            </div>
          </div>

          <Button
            onClick={nextStep}
            className="w-full h-12 bg-brand-600 hover:bg-brand-700"
            data-testid="button-next-step-2"
          >
            Continue to State Selection
            <ChevronRight className="h-4 w-4 ml-2" />
          </Button>
        </CardContent>
      </Card>
    </motion.div>
  );
}
