import React from "react";
import { motion } from "framer-motion";
import {
  FileText,
  ShieldCheck,
  ExternalLink,
  AlertTriangle,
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
import { Checkbox } from "@/components/ui/checkbox";
import { useWizard } from "./wizard-context";

export function Step6Ein() {
  const {
    fullBusinessName,
    selectedState,
    addressType,
    naicsCode,
    einConfirmed,
    setEinConfirmed,
    nextStep,
  } = useWizard();

  return (
    <motion.div
      key="step6"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
    >
      <Card className="border-slate-100 dark:border-slate-700 dark:bg-slate-800/50 shadow-lg">
        <CardHeader className="text-center pb-2">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-brand-50 flex items-center justify-center mb-4">
            <FileText className="h-7 w-7 text-brand-600" />
          </div>
          <CardTitle className="text-2xl">Get Your EIN (Employer Identification Number)</CardTitle>
          <CardDescription className="text-base">
            Your EIN is like a Social Security Number for your business — required for taxes, hiring, and banking.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4">
            <div className="flex gap-3">
              <ShieldCheck className="h-5 w-5 text-emerald-600 flex-shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-emerald-800 mb-1">It's Free from the IRS</p>
                <p className="text-sm text-emerald-700">
                  Apply directly on the IRS website at no cost. Avoid paid services that charge for what the IRS offers for free.
                </p>
              </div>
            </div>
          </div>

          <div className="p-4 bg-slate-50 dark:bg-slate-700/50 rounded-xl border border-slate-200 dark:border-slate-600">
            <p className="font-semibold text-slate-900 dark:text-white mb-3">Information You'll Need for Form SS-4</p>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500">Legal Business Name:</span>
                <span className="font-medium text-slate-900 dark:text-white">{fullBusinessName || "Not set"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">State of Formation:</span>
                <span className="font-medium text-slate-900 dark:text-white">{selectedState?.name || "Not set"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Business Address:</span>
                <span className="font-medium text-slate-900 dark:text-white capitalize">{addressType || "Not set"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">NAICS/Industry Code:</span>
                <span className="font-medium text-slate-900 dark:text-white">{naicsCode || "Not set"}</span>
              </div>
            </div>
          </div>

          <div className="border border-slate-200 dark:border-slate-700 rounded-xl divide-y divide-slate-100 dark:divide-slate-700">
            <div className="p-4">
              <p className="font-semibold text-slate-900 dark:text-white mb-2">How to Apply for Your EIN</p>
            </div>
            <div className="p-4 flex gap-3">
              <div className="w-7 h-7 rounded-full bg-brand-100 flex items-center justify-center flex-shrink-0 text-xs font-bold text-brand-700">1</div>
              <div>
                <p className="font-medium text-slate-900 dark:text-white text-sm">Visit the IRS EIN Online Application</p>
                <p className="text-xs text-slate-500 mt-0.5">Available Monday–Friday, 7am–10pm Eastern Time</p>
              </div>
            </div>
            <div className="p-4 flex gap-3">
              <div className="w-7 h-7 rounded-full bg-brand-100 flex items-center justify-center flex-shrink-0 text-xs font-bold text-brand-700">2</div>
              <div>
                <p className="font-medium text-slate-900 dark:text-white text-sm">Select your entity type (LLC, Corporation, etc.)</p>
                <p className="text-xs text-slate-500 mt-0.5">Choose the structure that matches your Articles of Organization</p>
              </div>
            </div>
            <div className="p-4 flex gap-3">
              <div className="w-7 h-7 rounded-full bg-brand-100 flex items-center justify-center flex-shrink-0 text-xs font-bold text-brand-700">3</div>
              <div>
                <p className="font-medium text-slate-900 dark:text-white text-sm">Enter your business details from the steps above</p>
                <p className="text-xs text-slate-500 mt-0.5">Business name, address, responsible party, and activity</p>
              </div>
            </div>
            <div className="p-4 flex gap-3">
              <div className="w-7 h-7 rounded-full bg-emerald-100 flex items-center justify-center flex-shrink-0 text-xs font-bold text-emerald-700">4</div>
              <div>
                <p className="font-medium text-slate-900 dark:text-white text-sm">Receive your EIN immediately</p>
                <p className="text-xs text-slate-500 mt-0.5">Save your confirmation letter — you'll need this for banking</p>
              </div>
            </div>
          </div>

          <a
            href="https://www.irs.gov/businesses/small-businesses-self-employed/apply-for-an-employer-identification-number-ein-online"
            target="_blank"
            rel="noopener noreferrer"
            className="block"
          >
            <Button variant="outline" className="w-full h-12 gap-2 border-brand-200 text-brand-700 hover:bg-brand-50">
              <ExternalLink className="h-4 w-4" />
              Open IRS EIN Application (Free)
            </Button>
          </a>

          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
            <div className="flex gap-3">
              <AlertTriangle className="h-5 w-5 text-amber-600 flex-shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-amber-800 mb-1">Watch Out for Scams</p>
                <p className="text-sm text-amber-700">
                  Many websites charge $50–$300+ to file your SS-4. The IRS application is always free at irs.gov. Never pay a third party for an EIN.
                </p>
              </div>
            </div>
          </div>

          <div className={`flex items-start space-x-3 p-4 rounded-xl border-2 transition-all ${
            einConfirmed ? "border-emerald-500 bg-emerald-50" : "border-slate-200"
          }`}>
            <Checkbox
              id="ein-confirmed"
              checked={einConfirmed}
              onCheckedChange={(checked) => setEinConfirmed(checked === true)}
              className="mt-1"
            />
            <Label htmlFor="ein-confirmed" className="flex-1 cursor-pointer">
              <span className="font-semibold text-slate-900 dark:text-white">I have applied for or already have my EIN</span>
              <p className="text-sm text-slate-500">You can continue and come back to this step later</p>
            </Label>
          </div>

          <Button
            onClick={nextStep}
            className="w-full h-12 bg-brand-600 hover:bg-brand-700"
            data-testid="button-next-step-6"
          >
            Continue to Professional Email
            <ChevronRight className="h-4 w-4 ml-2" />
          </Button>
        </CardContent>
      </Card>
    </motion.div>
  );
}
