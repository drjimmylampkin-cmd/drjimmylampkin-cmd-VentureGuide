import React from "react";
import { motion } from "framer-motion";
import { Hash, Lightbulb, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { useWizard } from "./wizard-context";
import { NAICS_CODES } from "./wizard-data";

export function Step5NaicsCode() {
  const { naicsCode, setNaicsCode, nextStep } = useWizard();

  return (
    <motion.div
      key="step5"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
    >
      <Card className="border-slate-100 dark:border-slate-700 dark:bg-slate-800/50 shadow-lg">
        <CardHeader className="text-center pb-2">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-brand-50 flex items-center justify-center mb-4">
            <Hash className="h-7 w-7 text-brand-600" />
          </div>
          <CardTitle className="text-2xl">Choose Your NAICS Code</CardTitle>
          <CardDescription className="text-base">
            The NAICS code identifies your industry for government reporting and tax purposes.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
            <div className="flex gap-3">
              <Lightbulb className="h-5 w-5 text-blue-600 flex-shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-blue-800 mb-1">What is a NAICS Code?</p>
                <p className="text-sm text-blue-700">
                  North American Industry Classification System (NAICS) is used by the federal government to classify businesses. Select the code that best describes your primary business activity.
                </p>
              </div>
            </div>
          </div>

          <div>
            <Label className="text-sm font-medium text-slate-700 mb-2 block">Select Your Industry</Label>
            <Select value={naicsCode} onValueChange={setNaicsCode}>
              <SelectTrigger className="w-full h-12" data-testid="select-naics">
                <SelectValue placeholder="Choose your industry code" />
              </SelectTrigger>
              <SelectContent className="max-h-64">
                {NAICS_CODES.map((code) => (
                  <SelectItem key={code.code} value={code.code}>
                    {code.code} - {code.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {naicsCode && (
            <div className="p-4 bg-emerald-50 rounded-xl border border-emerald-200">
              <p className="text-xs text-emerald-600 mb-1">Selected NAICS Code</p>
              <p className="text-xl font-bold text-emerald-800">
                {naicsCode} - {NAICS_CODES.find(c => c.code === naicsCode)?.name}
              </p>
            </div>
          )}

          <Button
            onClick={nextStep}
            disabled={!naicsCode}
            className="w-full h-12 bg-brand-600 hover:bg-brand-700"
            data-testid="button-next-step-5"
          >
            Continue to EIN Application
            <ChevronRight className="h-4 w-4 ml-2" />
          </Button>
        </CardContent>
      </Card>
    </motion.div>
  );
}
