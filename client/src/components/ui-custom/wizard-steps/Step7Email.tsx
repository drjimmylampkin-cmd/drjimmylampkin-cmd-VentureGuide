import React from "react";
import { motion } from "framer-motion";
import {
  Mail,
  Handshake,
  Star,
  Check,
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
import { Badge } from "@/components/ui/badge";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { useWizard } from "./wizard-context";

export function Step7Email() {
  const {
    businessName,
    emailProvider,
    setEmailProvider,
    step7Partners,
    nextStep,
  } = useWizard();

  return (
    <motion.div
      key="step7"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
    >
      <Card className="border-slate-100 dark:border-slate-700 dark:bg-slate-800/50 shadow-lg">
        <CardHeader className="text-center pb-2">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-brand-50 flex items-center justify-center mb-4">
            <Mail className="h-7 w-7 text-brand-600" />
          </div>
          <CardTitle className="text-2xl">Get a Professional Email Address</CardTitle>
          <CardDescription className="text-base">
            A professional email builds credibility with customers and partners.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="p-4 bg-slate-50 dark:bg-slate-700/50 rounded-xl border border-slate-200 dark:border-slate-600">
            <p className="text-xs text-slate-500 mb-1">Your email should look like:</p>
            <p className="text-xl font-bold text-slate-900 font-mono">
              info@{businessName.toLowerCase().replace(/\s+/g, '') || 'mybusiness'}.com
            </p>
          </div>

          <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
            <p className="font-semibold text-blue-800 mb-2">Recommended Email Providers</p>
            <p className="text-sm text-blue-700">These providers offer professional business email with your custom domain.</p>
          </div>

          <RadioGroup value={emailProvider} onValueChange={setEmailProvider} className="space-y-3">
            <label htmlFor="google" className={`flex items-center space-x-3 p-4 rounded-xl border-2 cursor-pointer transition-all ${
              emailProvider === "google" ? "border-brand-500 bg-brand-50" : "border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600"
            }`}>
              <RadioGroupItem value="google" id="google" data-testid="radio-google" />
              <div className="flex-1">
                <span className="font-semibold text-slate-900 dark:text-white">Google Workspace</span>
                <p className="text-sm text-slate-500">workspace.google.com - Professional Gmail with your domain</p>
              </div>
            </label>
            <label htmlFor="godaddy" className={`flex items-center space-x-3 p-4 rounded-xl border-2 cursor-pointer transition-all ${
              emailProvider === "godaddy" ? "border-brand-500 bg-brand-50" : "border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600"
            }`}>
              <RadioGroupItem value="godaddy" id="godaddy" data-testid="radio-godaddy" />
              <div className="flex-1">
                <span className="font-semibold text-slate-900 dark:text-white">GoDaddy</span>
                <p className="text-sm text-slate-500">godaddy.com - Domain + email bundle available</p>
              </div>
            </label>
            <label htmlFor="microsoft" className={`flex items-center space-x-3 p-4 rounded-xl border-2 cursor-pointer transition-all ${
              emailProvider === "microsoft" ? "border-brand-500 bg-brand-50" : "border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600"
            }`}>
              <RadioGroupItem value="microsoft" id="microsoft" data-testid="radio-microsoft" />
              <div className="flex-1">
                <span className="font-semibold text-slate-900 dark:text-white">Microsoft 365</span>
                <p className="text-sm text-slate-500">microsoft.com - Outlook email with Office apps</p>
              </div>
            </label>
          </RadioGroup>

          {step7Partners && step7Partners.length > 0 && (
            <div className="border-t border-slate-100 dark:border-slate-700 pt-6">
              <div className="flex items-center gap-2 mb-4">
                <Handshake className="h-5 w-5 text-brand-600" />
                <p className="font-semibold text-slate-900 dark:text-white">Recommended Email Providers</p>
              </div>
              <div className="space-y-3">
                {step7Partners.map((partner) => (
                  <div key={partner.id} className={`p-4 rounded-xl border-2 ${partner.recommended === "true" ? "border-brand-200 bg-brand-50/50 dark:bg-brand-900/20" : "border-slate-200 dark:border-slate-700"}`}>
                    <div className="flex items-start justify-between mb-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-slate-900 dark:text-white">{partner.name}</span>
                          {partner.recommended === "true" && (
                            <Badge className="bg-brand-100 text-brand-700 border-brand-200 text-xs gap-1">
                              <Star className="h-3 w-3 fill-brand-500" /> Recommended
                            </Badge>
                          )}
                        </div>
                        <p className="text-sm text-slate-500 mt-1">{partner.description}</p>
                      </div>
                    </div>
                    {partner.features && (
                      <ul className="flex flex-wrap gap-x-4 gap-y-1 mt-2 mb-3">
                        {partner.features.slice(0, 3).map((f, i) => (
                          <li key={i} className="flex items-center gap-1 text-xs text-slate-600 dark:text-slate-400">
                            <Check className="h-3 w-3 text-emerald-500" /> {f}
                          </li>
                        ))}
                      </ul>
                    )}
                    <a href={`/api/partners/${partner.id}/redirect?ref=wizard-step7`} target="_blank" rel="noopener noreferrer">
                      <Button variant="outline" size="sm" className="gap-1" data-testid={`button-partner-step7-${partner.id}`}>
                        Visit {partner.name} <ExternalLink className="h-3 w-3" />
                      </Button>
                    </a>
                  </div>
                ))}
              </div>
            </div>
          )}

          <Button
            onClick={nextStep}
            disabled={!emailProvider}
            className="w-full h-12 bg-brand-600 hover:bg-brand-700"
            data-testid="button-next-step-6"
          >
            Continue to Business Website
            <ChevronRight className="h-4 w-4 ml-2" />
          </Button>
        </CardContent>
      </Card>
    </motion.div>
  );
}
