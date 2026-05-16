import React from "react";
import { Link } from "wouter";
import { motion } from "framer-motion";
import {
  Landmark,
  Check,
  Handshake,
  Star,
  ExternalLink,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { useWizard } from "./wizard-context";

export function Step10Bank() {
  const {
    fullBusinessName,
    selectedState,
    addressType,
    naicsCode,
    bankSelected,
    setBankSelected,
    step10Partners,
    setStep,
    saveProgress,
  } = useWizard();

  return (
    <motion.div
      key="step10"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
    >
      <Card className="border-slate-100 dark:border-slate-700 dark:bg-slate-800/50 shadow-lg">
        <CardHeader className="text-center pb-2">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-emerald-50 flex items-center justify-center mb-4">
            <Landmark className="h-7 w-7 text-emerald-600" />
          </div>
          <CardTitle className="text-2xl">Open Your Business Bank Account</CardTitle>
          <CardDescription className="text-base">
            The final step! A dedicated business account separates personal and business finances.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4">
            <div className="flex gap-3">
              <Check className="h-5 w-5 text-emerald-600 flex-shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-emerald-800 mb-1">You're Almost Done!</p>
                <p className="text-sm text-emerald-700">
                  Opening a business bank account protects your personal assets and makes accounting much easier.
                </p>
              </div>
            </div>
          </div>

          <div className="p-4 bg-slate-50 dark:bg-slate-700/50 rounded-xl border border-slate-200 dark:border-slate-600">
            <p className="font-semibold text-slate-900 dark:text-white mb-3">Summary of Your Business</p>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500">Business Name:</span>
                <span className="font-medium text-slate-900 dark:text-white">{fullBusinessName || "Not set"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">State:</span>
                <span className="font-medium text-slate-900 dark:text-white">{selectedState?.name || "Not set"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Address Type:</span>
                <span className="font-medium text-slate-900 dark:text-white capitalize">{addressType || "Not set"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">NAICS Code:</span>
                <span className="font-medium text-slate-900 dark:text-white">{naicsCode || "Not set"}</span>
              </div>
            </div>
          </div>

          <div>
            <Label className="text-sm font-medium text-slate-700 mb-3 block">Select a Bank</Label>
            <RadioGroup value={bankSelected} onValueChange={setBankSelected} className="space-y-3">
              {[
                { id: "chase", name: "Chase Business", desc: "Chase.com - Nationwide with many branches" },
                { id: "bofa", name: "Bank of America", desc: "BankOfAmerica.com - Full business banking suite" },
                { id: "wells", name: "Wells Fargo", desc: "WellsFargo.com - Small business focused" },
                { id: "bluevine", name: "Bluevine", desc: "Bluevine.com - Online business checking, no fees" },
                { id: "mercury", name: "Mercury", desc: "Mercury.com - Built for startups and online businesses" },
              ].map((bank) => (
                <label
                  key={bank.id}
                  htmlFor={bank.id}
                  className={`flex items-center space-x-3 p-4 rounded-xl border-2 cursor-pointer transition-all ${
                    bankSelected === bank.id ? "border-brand-500 bg-brand-50" : "border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600"
                  }`}
                >
                  <RadioGroupItem value={bank.id} id={bank.id} data-testid={`radio-bank-${bank.id}`} />
                  <div className="flex-1">
                    <span className="font-semibold text-slate-900 dark:text-white">{bank.name}</span>
                    <p className="text-sm text-slate-500">{bank.desc}</p>
                  </div>
                </label>
              ))}
            </RadioGroup>
          </div>

          {step10Partners && step10Partners.length > 0 && (
            <div className="border-t border-slate-100 dark:border-slate-700 pt-6">
              <div className="flex items-center gap-2 mb-4">
                <Handshake className="h-5 w-5 text-brand-600" />
                <p className="font-semibold text-slate-900 dark:text-white">Recommended Banking Partners</p>
              </div>
              <div className="space-y-3">
                {step10Partners.map((partner) => (
                  <div key={partner.id} className={`p-4 rounded-xl border-2 ${partner.recommended === "true" ? "border-brand-200 bg-brand-50/50 dark:bg-brand-900/20" : "border-slate-200 dark:border-slate-700"}`}>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-semibold text-slate-900 dark:text-white">{partner.name}</span>
                      {partner.recommended === "true" && (
                        <Badge className="bg-brand-100 text-brand-700 border-brand-200 text-xs gap-1">
                          <Star className="h-3 w-3 fill-brand-500" /> Recommended
                        </Badge>
                      )}
                    </div>
                    <p className="text-sm text-slate-500 mb-2">{partner.description}</p>
                    {partner.recommended === "true" && partner.recommendedReason && (
                      <p className="text-xs text-brand-700 bg-brand-50 dark:bg-brand-900/20 rounded-lg px-3 py-2 mb-2">
                        {partner.recommendedReason}
                      </p>
                    )}
                    {partner.features && (
                      <ul className="flex flex-wrap gap-x-4 gap-y-1 mb-3">
                        {partner.features.slice(0, 3).map((f, i) => (
                          <li key={i} className="flex items-center gap-1 text-xs text-slate-600 dark:text-slate-400">
                            <Check className="h-3 w-3 text-emerald-500" /> {f}
                          </li>
                        ))}
                      </ul>
                    )}
                    <a
                      href={`/api/partners/${partner.id}/redirect?ref=wizard-step10`}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <Button variant="outline" size="sm" className="gap-1">
                        Open Account <ExternalLink className="h-3 w-3" />
                      </Button>
                    </a>
                  </div>
                ))}
              </div>
              <p className="text-xs text-slate-400 mt-3">
                Links may be affiliate links. See our <Link href="/partners" className="underline hover:text-brand-600">partner page</Link> for details.
              </p>
            </div>
          )}

          <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
            <p className="font-semibold text-blue-800 mb-2">Documents You'll Need:</p>
            <ul className="text-sm text-blue-700 space-y-1">
              <li>• EIN (Employer Identification Number)</li>
              <li>• Articles of Organization/Incorporation</li>
              <li>• Operating Agreement (if LLC)</li>
              <li>• Government-issued ID</li>
            </ul>
          </div>

          <Button
            onClick={() => {
              setStep(11);
              saveProgress(11, { bankSelected }, true);
            }}
            disabled={!bankSelected}
            className="w-full h-12 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300"
            data-testid="button-complete"
          >
            <Check className="h-4 w-4 mr-2" />
            Complete Business Formation Guide
          </Button>
        </CardContent>
      </Card>
    </motion.div>
  );
}
