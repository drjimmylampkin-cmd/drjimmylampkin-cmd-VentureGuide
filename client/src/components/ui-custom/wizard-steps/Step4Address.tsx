import React from "react";
import { Link } from "wouter";
import { motion } from "framer-motion";
import {
  Building2,
  AlertTriangle,
  Check,
  ChevronRight,
  ShieldCheck,
  Phone,
  ExternalLink,
  Handshake,
  Star,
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
import {
  VIRTUAL_OFFICE_PROVIDERS,
  REGISTERED_AGENT_SERVICES,
  BUSINESS_PHONE_PROVIDERS,
} from "./wizard-data";

export function Step4Address() {
  const {
    addressType,
    setAddressType,
    showVirtualOffices,
    setShowVirtualOffices,
    showRegisteredAgents,
    setShowRegisteredAgents,
    showPhoneProviders,
    setShowPhoneProviders,
    step4Partners,
    nextStep,
  } = useWizard();

  return (
    <motion.div
      key="step4"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
    >
      <Card className="border-slate-100 dark:border-slate-700 dark:bg-slate-800/50 shadow-lg">
        <CardHeader className="text-center pb-2">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-brand-50 flex items-center justify-center mb-4">
            <Building2 className="h-7 w-7 text-brand-600" />
          </div>
          <CardTitle className="text-2xl">Choose Your Business Address</CardTitle>
          <CardDescription className="text-base">
            Your registered business address is public record and used for official correspondence.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="bg-rose-50 border border-rose-200 rounded-xl p-4">
            <div className="flex gap-3">
              <AlertTriangle className="h-5 w-5 text-rose-600 flex-shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-rose-800 mb-1">Important Restrictions</p>
                <ul className="text-sm text-rose-700 space-y-1">
                  <li>• No PO Boxes allowed</li>
                  <li>• Avoid using residential addresses (becomes public record)</li>
                </ul>
              </div>
            </div>
          </div>

          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4">
            <div className="flex gap-3">
              <Check className="h-5 w-5 text-emerald-600 flex-shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-emerald-800 mb-1">Best Options</p>
                <ul className="text-sm text-emerald-700 space-y-1">
                  <li>• Virtual office spaces (recommended)</li>
                  <li>• Registered agent's address</li>
                  <li>• Commercial office space</li>
                </ul>
              </div>
            </div>
          </div>

          <div className="border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden">
            <button
              type="button"
              onClick={() => setShowVirtualOffices(!showVirtualOffices)}
              className="w-full flex items-center justify-between px-4 py-3 bg-linear-to-r from-brand-50 to-blue-50 dark:from-brand-900/30 dark:to-blue-900/30 border-b border-slate-200 dark:border-slate-700 text-left"
            >
              <div className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-brand-600" />
                <span className="font-semibold text-slate-900 dark:text-white">Virtual Office Providers</span>
                <Badge variant="secondary" className="text-[10px]">10 Options</Badge>
              </div>
              <ChevronRight className={`h-4 w-4 text-slate-400 transition-transform ${showVirtualOffices ? "rotate-90" : ""}`} />
            </button>
            {showVirtualOffices && (
              <div className="max-h-[320px] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-700">
                {VIRTUAL_OFFICE_PROVIDERS.map((p, i) => (
                  <a key={i} href={p.url} target="_blank" rel="noopener noreferrer"
                    className="flex items-start gap-3 px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors group">
                    <div className="w-7 h-7 rounded-lg bg-brand-100 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <Building2 className="h-3.5 w-3.5 text-brand-600" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-medium text-sm text-slate-900 dark:text-white group-hover:text-brand-600 transition-colors">{p.name}</span>
                        <Badge variant="outline" className={`text-[10px] leading-none py-0.5 ${
                          p.price === "From $49/mo" || p.price.startsWith("From") ? "bg-emerald-50 text-emerald-700 border-emerald-200" :
                          "bg-slate-50 dark:bg-slate-700 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-600"
                        }`}>{p.price}</Badge>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">{p.description}</p>
                    </div>
                    <ExternalLink className="h-3.5 w-3.5 text-slate-300 group-hover:text-brand-500 flex-shrink-0 mt-1.5" />
                  </a>
                ))}
              </div>
            )}
          </div>

          <div className="border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden">
            <button
              type="button"
              onClick={() => setShowRegisteredAgents(!showRegisteredAgents)}
              className="w-full flex items-center justify-between px-4 py-3 bg-linear-to-r from-emerald-50 to-teal-50 dark:from-emerald-900/30 dark:to-teal-900/30 border-b border-slate-200 dark:border-slate-700 text-left"
            >
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
                <span className="font-semibold text-slate-900 dark:text-white">Registered Agent Services</span>
                <Badge variant="secondary" className="text-[10px]">10 Options</Badge>
              </div>
              <ChevronRight className={`h-4 w-4 text-slate-400 transition-transform ${showRegisteredAgents ? "rotate-90" : ""}`} />
            </button>
            {showRegisteredAgents && (
              <div className="max-h-[320px] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-700">
                {REGISTERED_AGENT_SERVICES.map((p, i) => (
                  <a key={i} href={p.url} target="_blank" rel="noopener noreferrer"
                    className="flex items-start gap-3 px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors group">
                    <div className="w-7 h-7 rounded-lg bg-emerald-100 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-medium text-sm text-slate-900 dark:text-white group-hover:text-brand-600 transition-colors">{p.name}</span>
                        <Badge variant="outline" className={`text-[10px] leading-none py-0.5 ${
                          p.price.includes("Free") ? "bg-emerald-50 text-emerald-700 border-emerald-200" :
                          "bg-slate-50 dark:bg-slate-700 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-600"
                        }`}>{p.price}</Badge>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">{p.description}</p>
                    </div>
                    <ExternalLink className="h-3.5 w-3.5 text-slate-300 group-hover:text-brand-500 flex-shrink-0 mt-1.5" />
                  </a>
                ))}
              </div>
            )}
          </div>

          <div className="border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden">
            <button
              type="button"
              onClick={() => setShowPhoneProviders(!showPhoneProviders)}
              className="w-full flex items-center justify-between px-4 py-3 bg-linear-to-r from-violet-50 to-purple-50 dark:from-violet-900/30 dark:to-purple-900/30 border-b border-slate-200 dark:border-slate-700 text-left"
            >
              <div className="flex items-center gap-2">
                <Phone className="h-4 w-4 text-violet-600" />
                <span className="font-semibold text-slate-900 dark:text-white">Business Phone Number</span>
                <Badge variant="secondary" className="text-[10px]">10 Options</Badge>
              </div>
              <ChevronRight className={`h-4 w-4 text-slate-400 transition-transform ${showPhoneProviders ? "rotate-90" : ""}`} />
            </button>
            {showPhoneProviders && (
              <div className="max-h-[320px] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-700">
                {BUSINESS_PHONE_PROVIDERS.map((p, i) => (
                  <a key={i} href={p.url} target="_blank" rel="noopener noreferrer"
                    className="flex items-start gap-3 px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors group">
                    <div className="w-7 h-7 rounded-lg bg-violet-100 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <Phone className="h-3.5 w-3.5 text-violet-600" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-medium text-sm text-slate-900 dark:text-white group-hover:text-brand-600 transition-colors">{p.name}</span>
                        <Badge variant="outline" className={`text-[10px] leading-none py-0.5 ${
                          p.price.includes("Free") ? "bg-emerald-50 text-emerald-700 border-emerald-200" :
                          "bg-slate-50 dark:bg-slate-700 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-600"
                        }`}>{p.price}</Badge>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">{p.description}</p>
                    </div>
                    <ExternalLink className="h-3.5 w-3.5 text-slate-300 group-hover:text-brand-500 flex-shrink-0 mt-1.5" />
                  </a>
                ))}
              </div>
            )}
          </div>

          <RadioGroup value={addressType} onValueChange={setAddressType} className="space-y-3">
            <label htmlFor="virtual" className={`flex items-center space-x-3 p-4 rounded-xl border-2 cursor-pointer transition-all ${
              addressType === "virtual" ? "border-brand-500 bg-brand-50" : "border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600"
            }`}>
              <RadioGroupItem value="virtual" id="virtual" data-testid="radio-virtual" />
              <div className="flex-1">
                <span className="font-semibold text-slate-900 dark:text-white">Virtual Office Space</span>
                <p className="text-sm text-slate-500">Professional address without physical presence</p>
              </div>
              <Badge variant="secondary" className="bg-emerald-100 text-emerald-700">Recommended</Badge>
            </label>
            <label htmlFor="agent" className={`flex items-center space-x-3 p-4 rounded-xl border-2 cursor-pointer transition-all ${
              addressType === "agent" ? "border-brand-500 bg-brand-50" : "border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600"
            }`}>
              <RadioGroupItem value="agent" id="agent" data-testid="radio-agent" />
              <div className="flex-1">
                <span className="font-semibold text-slate-900 dark:text-white">Registered Agent Address</span>
                <p className="text-sm text-slate-500">Use your registered agent's address</p>
              </div>
            </label>
            <label htmlFor="commercial" className={`flex items-center space-x-3 p-4 rounded-xl border-2 cursor-pointer transition-all ${
              addressType === "commercial" ? "border-brand-500 bg-brand-50" : "border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600"
            }`}>
              <RadioGroupItem value="commercial" id="commercial" data-testid="radio-commercial" />
              <div className="flex-1">
                <span className="font-semibold text-slate-900 dark:text-white">Commercial Office</span>
                <p className="text-sm text-slate-500">Physical office or coworking space</p>
              </div>
            </label>
          </RadioGroup>

          {step4Partners && step4Partners.length > 0 && (
            <div className="border-t border-slate-100 dark:border-slate-700 pt-6">
              <div className="flex items-center gap-2 mb-4">
                <Handshake className="h-5 w-5 text-brand-600" />
                <p className="font-semibold text-slate-900 dark:text-white">Recommended Registered Agents</p>
              </div>
              <div className="space-y-3">
                {step4Partners.map((partner) => (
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
                    {partner.recommended === "true" && partner.recommendedReason && (
                      <p className="text-xs text-brand-700 bg-brand-50 dark:bg-brand-900/20 rounded-lg px-3 py-2 mt-2">
                        {partner.recommendedReason}
                      </p>
                    )}
                    {partner.features && (
                      <ul className="flex flex-wrap gap-x-4 gap-y-1 mt-2 mb-3">
                        {partner.features.slice(0, 3).map((f, i) => (
                          <li key={i} className="flex items-center gap-1 text-xs text-slate-600 dark:text-slate-400">
                            <Check className="h-3 w-3 text-emerald-500" /> {f}
                          </li>
                        ))}
                      </ul>
                    )}
                    <a
                      href={`/api/partners/${partner.id}/redirect?ref=wizard-step4`}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <Button variant="outline" size="sm" className="gap-1">
                        Learn More <ExternalLink className="h-3 w-3" />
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

          <Button
            onClick={nextStep}
            disabled={!addressType}
            className="w-full h-12 bg-brand-600 hover:bg-brand-700"
            data-testid="button-next-step-4"
          >
            Continue to NAICS Code
            <ChevronRight className="h-4 w-4 ml-2" />
          </Button>
        </CardContent>
      </Card>
    </motion.div>
  );
}
