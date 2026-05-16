import React, { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/lib/auth";
import { motion, AnimatePresence } from "framer-motion";
import { useQuery } from "@tanstack/react-query";
import {
  Check,
  ArrowLeft,
  Building2,
  Search as SearchIcon,
  MapPin,
  Hash,
  Mail,
  Phone,
  Landmark,
  FileText,
  MonitorSmartphone,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { CompletionStep } from "./wizard-steps/CompletionStep";
import { WizardNav } from "./wizard-steps/WizardNav";
import {
  WIZARD_NEXT_BUTTON_LABELS,
  WIZARD_SUFFIXES,
  WIZARD_TOTAL_STEPS,
  type NameSuggestion,
  type WizardPartner,
  type WizardStateRef as State,
} from "./wizard-steps/wizard-data";
import {
  WizardProvider,
  type WizardContextValue,
} from "./wizard-steps/wizard-context";
import { Step1BusinessName } from "./wizard-steps/Step1BusinessName";
import { Step2NameSearch } from "./wizard-steps/Step2NameSearch";
import { Step3PickState } from "./wizard-steps/Step3PickState";
import { Step4Address } from "./wizard-steps/Step4Address";
import { Step5NaicsCode } from "./wizard-steps/Step5NaicsCode";
import { Step6Ein } from "./wizard-steps/Step6Ein";
import { Step7Email } from "./wizard-steps/Step7Email";
import { Step8Website } from "./wizard-steps/Step8Website";
import { Step9Directory } from "./wizard-steps/Step9Directory";
import { Step10Bank } from "./wizard-steps/Step10Bank";

const STEP_INFO = [
  { num: 1, title: "Business Name", icon: Building2, desc: "Choose a low-risk business name" },
  { num: 2, title: "Name Search", icon: SearchIcon, desc: "Check if name is available" },
  { num: 3, title: "Pick a State", icon: MapPin, desc: "Select your jurisdiction" },
  { num: 4, title: "Business Address", icon: Building2, desc: "Choose your official address" },
  { num: 5, title: "NAICS Code", icon: Hash, desc: "Select your industry code" },
  { num: 6, title: "EIN (Tax ID)", icon: FileText, desc: "Get your Employer ID Number" },
  { num: 7, title: "Professional Email", icon: Mail, desc: "Get a business email address" },
  { num: 8, title: "Business Website", icon: MonitorSmartphone, desc: "Build your online presence" },
  { num: 9, title: "411 Directory", icon: Phone, desc: "List your business publicly" },
  { num: 10, title: "Bank Account", icon: Landmark, desc: "Open your business bank account" },
];

const STEP_COMPONENTS: Record<number, React.ComponentType> = {
  1: Step1BusinessName,
  2: Step2NameSearch,
  3: Step3PickState,
  4: Step4Address,
  5: Step5NaicsCode,
  6: Step6Ein,
  7: Step7Email,
  8: Step8Website,
  9: Step9Directory,
  10: Step10Bank,
};

export function FormationWizard() {
  const [, setLocation] = useLocation();
  const { user } = useAuth();

  const [step, setStep] = useState(1);
  const [businessName, setBusinessName] = useState("");
  const [nameSuffix, setNameSuffix] = useState("");
  const [selectedState, setSelectedState] = useState<State | null>(null);
  const [addressType, setAddressType] = useState("");
  const [naicsCode, setNaicsCode] = useState("");
  const [emailProvider, setEmailProvider] = useState("");
  const [directoryListed, setDirectoryListed] = useState(false);
  const [directoryFilter, setDirectoryFilter] = useState<string>("All");
  const [showVirtualOffices, setShowVirtualOffices] = useState(false);
  const [showRegisteredAgents, setShowRegisteredAgents] = useState(false);
  const [showPhoneProviders, setShowPhoneProviders] = useState(false);
  const [bankSelected, setBankSelected] = useState("");
  const [einConfirmed, setEinConfirmed] = useState(false);
  const [websiteBuilder, setWebsiteBuilder] = useState("");
  const [nameGenIndustry, setNameGenIndustry] = useState("");
  const [nameGenKeywords, setNameGenKeywords] = useState("");
  const [nameGenLoading, setNameGenLoading] = useState(false);
  const [nameGenResults, setNameGenResults] = useState<NameSuggestion[]>([]);
  const [nameGenError, setNameGenError] = useState<string | null>(null);
  const [showNameGen, setShowNameGen] = useState(false);
  const [progressLoaded, setProgressLoaded] = useState(false);

  useEffect(() => {
    if (!user || progressLoaded) return;
    fetch("/api/wizard/progress", { credentials: "include" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.data) {
          const p = data.data;
          const params = new URLSearchParams(window.location.search);
          if (!params.has("name")) {
            setStep(p.completed ? 11 : p.currentStep);
          }
          if (p.data?.businessName) setBusinessName(p.data.businessName as string);
          if (p.data?.nameSuffix) setNameSuffix(p.data.nameSuffix as string);
          if (p.data?.selectedState) setSelectedState(p.data.selectedState as State);
          if (p.data?.addressType) setAddressType(p.data.addressType as string);
          if (p.data?.naicsCode) setNaicsCode(p.data.naicsCode as string);
          if (p.data?.einConfirmed) setEinConfirmed(p.data.einConfirmed as boolean);
          if (p.data?.emailProvider) setEmailProvider(p.data.emailProvider as string);
          if (p.data?.websiteBuilder) setWebsiteBuilder(p.data.websiteBuilder as string);
          if (p.data?.directoryListed) setDirectoryListed(p.data.directoryListed as boolean);
          if (p.data?.bankSelected) setBankSelected(p.data.bankSelected as string);
        }
        setProgressLoaded(true);
      })
      .catch(() => setProgressLoaded(true));
  }, [user, progressLoaded]);

  const saveProgress = (
    nextStep: number,
    extraData?: Record<string, unknown>,
    completed?: boolean,
  ) => {
    if (!user) return;
    const wizardData = {
      businessName,
      nameSuffix,
      selectedState,
      addressType,
      naicsCode,
      einConfirmed,
      emailProvider,
      websiteBuilder,
      directoryListed,
      bankSelected,
      ...extraData,
    };
    fetch("/api/wizard/progress", {
      method: "PUT",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        currentStep: nextStep,
        data: wizardData,
        completed: completed ?? false,
      }),
    }).catch((err) => console.error("Error saving wizard progress:", err));
  };

  const partnersQuery = (wizardStep: number) =>
    useQuery<{ data: WizardPartner[] }>({
      queryKey: ["/api/partners", "wizardStep", wizardStep],
      queryFn: async () => {
        const res = await fetch(`/api/partners?wizardStep=${wizardStep}`);
        if (!res.ok) throw new Error("Failed to load partners");
        return res.json();
      },
    });

  // React 19 / RHF — these are stable identifiers, calling the hook
  // four times in fixed order is allowed (each call site is itself a
  // hook).
  const { data: step4Partners } = partnersQuery(4);
  const { data: step7Partners } = partnersQuery(7);
  const { data: step8Partners } = partnersQuery(8);
  const { data: step10Partners } = partnersQuery(10);

  const parseSuffix = (fullName: string): { baseName: string; suffix: string } => {
    for (const suf of WIZARD_SUFFIXES) {
      if (fullName.endsWith(` ${suf}`)) {
        return { baseName: fullName.slice(0, -(suf.length + 1)), suffix: suf };
      }
    }
    return { baseName: fullName, suffix: "" };
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const nameParam = params.get("name");
    if (nameParam) {
      const { baseName, suffix } = parseSuffix(nameParam);
      setBusinessName(baseName);
      setNameSuffix(suffix);
    }
  }, []);

  const totalSteps = WIZARD_TOTAL_STEPS;
  const progress = Math.min(step, totalSteps);
  const progressPercent = (progress / totalSteps) * 100;

  const generateNames = async () => {
    if (!nameGenIndustry) return;
    setNameGenLoading(true);
    setNameGenError(null);
    setNameGenResults([]);
    try {
      const res = await fetch("/api/tools/name-generator", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ industry: nameGenIndustry, keywords: nameGenKeywords || undefined }),
      });
      const data = await res.json();
      if (!res.ok) {
        setNameGenError(data.error || "Failed to generate names");
        return;
      }
      setNameGenResults(data.data);
    } catch {
      setNameGenError("Network error. Please try again.");
    } finally {
      setNameGenLoading(false);
    }
  };

  const selectSuggestedName = (fullName: string) => {
    const { baseName, suffix } = parseSuffix(fullName);
    setBusinessName(baseName);
    setNameSuffix(suffix);
  };

  const nextStep = () => {
    if (step < totalSteps) {
      const next = step + 1;
      setStep(next);
      saveProgress(next);
    } else if (step === totalSteps) {
      setStep(11);
      saveProgress(11, { bankSelected }, true);
    }
  };

  const prevStep = () => {
    if (step > 1) setStep(step - 1);
    else setLocation("/");
  };

  const fullBusinessName = businessName + (nameSuffix ? ` ${nameSuffix}` : "");

  const getNextButtonLabel = () => WIZARD_NEXT_BUTTON_LABELS[step] || "Next";

  const isNextDisabled = () => {
    const conditions: Record<number, boolean> = {
      1: !businessName.trim(),
      2: false,
      3: !selectedState,
      4: !addressType,
      5: !naicsCode,
      6: false,
      7: !emailProvider,
      8: false,
      9: false,
      10: !bankSelected,
    };
    return conditions[step] ?? false;
  };

  const contextValue: WizardContextValue = {
    step,
    totalSteps,
    setStep,
    nextStep,
    prevStep,
    isNextDisabled,
    getNextButtonLabel,
    saveProgress,
    businessName,
    setBusinessName,
    nameSuffix,
    setNameSuffix,
    fullBusinessName,
    parseSuffix,
    selectSuggestedName,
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
    selectedState,
    setSelectedState,
    addressType,
    setAddressType,
    showVirtualOffices,
    setShowVirtualOffices,
    showRegisteredAgents,
    setShowRegisteredAgents,
    step4Partners: step4Partners?.data,
    naicsCode,
    setNaicsCode,
    einConfirmed,
    setEinConfirmed,
    emailProvider,
    setEmailProvider,
    step7Partners: step7Partners?.data,
    websiteBuilder,
    setWebsiteBuilder,
    showPhoneProviders,
    setShowPhoneProviders,
    step8Partners: step8Partners?.data,
    directoryListed,
    setDirectoryListed,
    directoryFilter,
    setDirectoryFilter,
    bankSelected,
    setBankSelected,
    step10Partners: step10Partners?.data,
  };

  const ActiveStep = STEP_COMPONENTS[step];

  return (
    <WizardProvider value={contextValue}>
      <div className="max-w-4xl mx-auto px-4 py-12 pb-28">
        {step <= totalSteps && (
          <div className="mb-10">
            <div className="flex items-center justify-between mb-6">
              <Button
                variant="ghost"
                size="sm"
                onClick={prevStep}
                className="text-slate-500 hover:text-slate-900 dark:hover:text-white -ml-2"
                data-testid="button-back"
              >
                <ArrowLeft className="h-4 w-4 mr-2" />
                {step === 1 ? "Home" : "Back"}
              </Button>
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Step {step} of {totalSteps}
              </div>
            </div>
            <div className="h-1.5 w-full bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${progressPercent}%` }}
                className="h-full bg-brand-600 rounded-full"
                transition={{ type: "spring", stiffness: 100, damping: 20 }}
              />
            </div>

            <div className="hidden md:flex items-center justify-between mt-6 px-2">
              {STEP_INFO.map((s) => (
                <div
                  key={s.num}
                  className={`flex flex-col items-center gap-1 ${
                    s.num === step
                      ? "text-brand-600"
                      : s.num < step
                        ? "text-emerald-600"
                        : "text-slate-300"
                  }`}
                >
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold border-2 ${
                      s.num === step
                        ? "border-brand-600 bg-brand-50"
                        : s.num < step
                          ? "border-emerald-500 bg-emerald-50"
                          : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                    }`}
                  >
                    {s.num < step ? <Check className="h-4 w-4" /> : s.num}
                  </div>
                  <span className="text-[10px] font-medium max-w-[60px] text-center leading-tight">
                    {s.title}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        <AnimatePresence mode="wait">
          {ActiveStep && <ActiveStep key={`step-${step}`} />}

          {step === 11 && (
            <CompletionStep
              fullBusinessName={fullBusinessName}
              selectedState={selectedState}
              addressType={addressType}
              naicsCode={naicsCode}
            />
          )}
        </AnimatePresence>

        {step <= totalSteps && (
          <WizardNav
            step={step}
            totalSteps={totalSteps}
            nextLabel={getNextButtonLabel()}
            nextDisabled={isNextDisabled()}
            onPrev={prevStep}
            onNext={nextStep}
          />
        )}
      </div>
    </WizardProvider>
  );
}
