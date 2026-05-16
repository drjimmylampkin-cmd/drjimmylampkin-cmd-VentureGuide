import React from "react";
import { motion } from "framer-motion";
import {
  Building2,
  AlertTriangle,
  Lightbulb,
  Sparkles,
  Loader2,
  ShieldCheck,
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
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { useWizard } from "./wizard-context";

export function Step1BusinessName() {
  const {
    businessName,
    setBusinessName,
    nameSuffix,
    setNameSuffix,
    fullBusinessName,
    nameGenIndustry,
    setNameGenIndustry,
    nameGenKeywords,
    setNameGenKeywords,
    nameGenLoading,
    nameGenResults,
    nameGenError,
    showNameGen,
    setShowNameGen,
    generateNames,
    selectSuggestedName,
    nextStep,
  } = useWizard();

  return (
    <motion.div
      key="step1"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
    >
      <Card className="border-slate-100 dark:border-slate-700 dark:bg-slate-800/50 shadow-lg">
        <CardHeader className="text-center pb-2">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-brand-50 flex items-center justify-center mb-4">
            <Building2 className="h-7 w-7 text-brand-600" />
          </div>
          <CardTitle className="text-2xl">Choose Your Business Name</CardTitle>
          <CardDescription className="text-base">
            Choose a low-risk, generic name to avoid issues with banking and payment processing.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
            <div className="flex gap-3">
              <AlertTriangle className="h-5 w-5 text-amber-600 flex-shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-amber-800 mb-1">Avoid High-Risk Names</p>
                <p className="text-sm text-amber-700">
                  The more generic your business name, the better. Avoid names that suggest high-risk industries.
                </p>
              </div>
            </div>
          </div>

          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4">
            <div className="flex gap-3">
              <Lightbulb className="h-5 w-5 text-emerald-600 flex-shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-emerald-800 mb-2">Recommended Name Suffixes</p>
                <div className="flex flex-wrap gap-2">
                  {["Management", "Consulting", "Logistics", "Enterprises", "Solutions", "Group", "Partners", "Holdings"].map((suffix) => (
                    <Badge
                      key={suffix}
                      variant="outline"
                      className="bg-white border-emerald-300 text-emerald-700 cursor-pointer hover:bg-emerald-100"
                      onClick={() => setNameSuffix(suffix)}
                      data-testid={`badge-suffix-${suffix.toLowerCase()}`}
                    >
                      {suffix}
                    </Badge>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <Label htmlFor="businessName" className="text-sm font-medium text-slate-700">Business Name</Label>
              <div className="flex gap-2 mt-2">
                <Input
                  id="businessName"
                  placeholder="Enter your business name"
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  className="flex-1"
                  data-testid="input-business-name"
                />
                <Select value={nameSuffix} onValueChange={setNameSuffix}>
                  <SelectTrigger className="w-40" data-testid="select-suffix">
                    <SelectValue placeholder="Suffix" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Management">Management</SelectItem>
                    <SelectItem value="Consulting">Consulting</SelectItem>
                    <SelectItem value="Logistics">Logistics</SelectItem>
                    <SelectItem value="Enterprises">Enterprises</SelectItem>
                    <SelectItem value="Solutions">Solutions</SelectItem>
                    <SelectItem value="Group">Group</SelectItem>
                    <SelectItem value="Partners">Partners</SelectItem>
                    <SelectItem value="Holdings">Holdings</SelectItem>
                    <SelectItem value="LLC">LLC</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {fullBusinessName.trim() && (
              <div className="p-4 bg-slate-50 dark:bg-slate-700/50 rounded-xl border border-slate-200 dark:border-slate-600">
                <p className="text-xs text-slate-500 mb-1">Preview</p>
                <p className="text-xl font-bold text-slate-900 dark:text-white" data-testid="text-name-preview">{fullBusinessName}</p>
              </div>
            )}
          </div>

          <div className="border-t border-slate-100 dark:border-slate-700 pt-6">
            <button
              type="button"
              onClick={() => setShowNameGen(!showNameGen)}
              className="flex items-center gap-2 text-sm font-medium text-brand-600 hover:text-brand-700 mb-4"
            >
              <Sparkles className="h-4 w-4" />
              {showNameGen ? "Hide" : "Need ideas?"} AI Name Generator
            </button>

            {showNameGen && (
              <div className="bg-linear-to-br from-brand-50 to-white border border-brand-100 rounded-xl p-5 space-y-4">
                <div className="flex gap-2">
                  <Select value={nameGenIndustry} onValueChange={setNameGenIndustry}>
                    <SelectTrigger className="flex-1">
                      <SelectValue placeholder="Select your industry" />
                    </SelectTrigger>
                    <SelectContent>
                      {["Consulting", "Technology", "E-Commerce", "Real Estate", "Marketing", "Healthcare", "Education", "Finance", "Construction", "Logistics", "Food & Beverage", "Retail", "Manufacturing", "Creative Services", "Fitness & Wellness", "Cleaning Services", "Trucking", "Property Management", "General Business"].map((ind) => (
                        <SelectItem key={ind} value={ind}>{ind}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button
                    onClick={generateNames}
                    disabled={!nameGenIndustry || nameGenLoading}
                    className="bg-brand-600 hover:bg-brand-700"
                  >
                    {nameGenLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                  </Button>
                </div>
                <Input
                  placeholder="Optional keywords (e.g. summit, peak, river)"
                  value={nameGenKeywords}
                  onChange={(e) => setNameGenKeywords(e.target.value)}
                  className="bg-white dark:bg-slate-800"
                />

                {nameGenLoading && (
                  <div className="flex items-center justify-center py-6">
                    <Loader2 className="h-5 w-5 animate-spin text-brand-600 mr-2" />
                    <span className="text-sm text-slate-500">Generating suggestions...</span>
                  </div>
                )}

                {nameGenError && (
                  <p className="text-sm text-red-600">{nameGenError}</p>
                )}

                {nameGenResults.length > 0 && (
                  <div className="space-y-2 max-h-72 overflow-y-auto">
                    {nameGenResults.map((s, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => selectSuggestedName(s.name)}
                        className="w-full text-left p-3 rounded-lg border border-slate-200 hover:border-brand-300 hover:bg-brand-50 transition-all group"
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-semibold text-slate-900 dark:text-white group-hover:text-brand-700">{s.name}</span>
                          <Badge
                            variant="outline"
                            className={s.risk === "low"
                              ? "bg-emerald-50 border-emerald-300 text-emerald-700 text-xs"
                              : "bg-amber-50 border-amber-300 text-amber-700 text-xs"
                            }
                          >
                            {s.risk === "low" ? <><ShieldCheck className="h-3 w-3 mr-1" />Low Risk</> : <><AlertTriangle className="h-3 w-3 mr-1" />Medium</>}
                          </Badge>
                        </div>
                        <p className="text-xs text-slate-500">{s.explanation}</p>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          <Button
            onClick={nextStep}
            disabled={!businessName.trim()}
            className="w-full h-12 bg-brand-600 hover:bg-brand-700"
            data-testid="button-next-step-1"
          >
            Continue to Name Search
            <ChevronRight className="h-4 w-4 ml-2" />
          </Button>
        </CardContent>
      </Card>
    </motion.div>
  );
}
