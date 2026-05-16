import React from "react";
import { Link } from "wouter";
import { motion } from "framer-motion";
import {
  MapPin,
  Lightbulb,
  Building2,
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { US_STATES } from "@/lib/data";
import { useWizard } from "./wizard-context";

export function Step3PickState() {
  const { selectedState, setSelectedState, nextStep } = useWizard();

  return (
    <motion.div
      key="step3"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
    >
      <Card className="border-slate-100 dark:border-slate-700 dark:bg-slate-800/50 shadow-lg">
        <CardHeader className="text-center pb-2">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-brand-50 flex items-center justify-center mb-4">
            <MapPin className="h-7 w-7 text-brand-600" />
          </div>
          <CardTitle className="text-2xl">Pick Your State</CardTitle>
          <CardDescription className="text-base">
            When first starting your business, the easiest option is to choose the state you live in.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
            <div className="flex gap-3">
              <Lightbulb className="h-5 w-5 text-blue-600 flex-shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-blue-800 mb-1">Pro Tip</p>
                <p className="text-sm text-blue-700">
                  Starting with your home state simplifies taxes and compliance. You can always expand to other states later.
                </p>
              </div>
            </div>
          </div>

          <div className="bg-purple-50 border border-purple-200 rounded-xl p-4">
            <div className="flex gap-3">
              <Building2 className="h-5 w-5 text-purple-600 flex-shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-purple-800 mb-1">For Holding Companies</p>
                <p className="text-sm text-purple-700">
                  Wyoming, Delaware, and Nevada offer strong asset protection, privacy, and favorable tax treatment for holding companies.
                </p>
              </div>
            </div>
          </div>

          <div>
            <Label className="text-sm font-medium text-slate-700 mb-2 block">Select State</Label>
            <Select value={selectedState?.abbr || ""} onValueChange={(abbr) => {
              const state = US_STATES.find(s => s.abbr === abbr);
              if (state) setSelectedState(state);
            }}>
              <SelectTrigger className="w-full h-12" data-testid="select-state">
                <SelectValue placeholder="Choose your state" />
              </SelectTrigger>
              <SelectContent className="max-h-64">
                {US_STATES.map((state) => (
                  <SelectItem key={state.abbr} value={state.abbr}>
                    {state.name} ({state.abbr})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {selectedState && (
            <div className="p-4 bg-emerald-50 rounded-xl border border-emerald-200">
              <p className="text-xs text-emerald-600 mb-1">Selected State</p>
              <p className="text-xl font-bold text-emerald-800">{selectedState.name}</p>
              <Link
                href={`/compliance?state=${selectedState.abbr}`}
                className="inline-flex items-center gap-1 mt-2 text-sm text-emerald-700 hover:text-emerald-900 font-medium"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                View fees & compliance deadlines for {selectedState.name}
              </Link>
            </div>
          )}

          <Button
            onClick={nextStep}
            disabled={!selectedState}
            className="w-full h-12 bg-brand-600 hover:bg-brand-700"
            data-testid="button-next-step-3"
          >
            Continue to Business Address
            <ChevronRight className="h-4 w-4 ml-2" />
          </Button>
        </CardContent>
      </Card>
    </motion.div>
  );
}
