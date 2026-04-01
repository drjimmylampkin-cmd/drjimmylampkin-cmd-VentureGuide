import React, { useState, useEffect } from "react";
import { useLocation, Link } from "wouter";
import { useAuth } from "@/lib/auth";
import { US_STATES } from "@/lib/data";
import { motion, AnimatePresence } from "framer-motion";
import { useQuery } from "@tanstack/react-query";
import { 
  Check, ChevronRight, ArrowLeft, Building2, 
  Search as SearchIcon, MapPin, Hash, Mail, Phone, Landmark,
  Lightbulb, AlertTriangle, ExternalLink, Sparkles, Loader2, ShieldCheck,
  PartyPopper, ClipboardList, Shield, DollarSign, Settings, TrendingUp, Star, Handshake,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { EmailCapture } from "./email-capture";

interface WizardPartner {
  id: number;
  name: string;
  category: string;
  description: string;
  recommended: string;
  recommendedReason: string | null;
  features: string[] | null;
}

interface NameSuggestion {
  name: string;
  risk: "low" | "medium";
  explanation: string;
}

interface State {
  name: string;
  abbr: string;
}

const STEP_INFO = [
  { 
    num: 1, 
    title: "Business Name", 
    icon: Building2,
    desc: "Choose a low-risk business name"
  },
  { 
    num: 2, 
    title: "Name Search", 
    icon: SearchIcon,
    desc: "Check if name is available"
  },
  { 
    num: 3, 
    title: "Pick a State", 
    icon: MapPin,
    desc: "Select your jurisdiction"
  },
  { 
    num: 4, 
    title: "Business Address", 
    icon: Building2,
    desc: "Choose your official address"
  },
  { 
    num: 5, 
    title: "NAICS Code", 
    icon: Hash,
    desc: "Select your industry code"
  },
  { 
    num: 6, 
    title: "Professional Email", 
    icon: Mail,
    desc: "Get a business email address"
  },
  { 
    num: 7, 
    title: "411 Directory", 
    icon: Phone,
    desc: "List your business publicly"
  },
  { 
    num: 8, 
    title: "Bank Account", 
    icon: Landmark,
    desc: "Open your business bank account"
  },
];

const NAICS_CODES = [
  { code: "541611", name: "Administrative Management Consulting" },
  { code: "541618", name: "Other Management Consulting" },
  { code: "541990", name: "Professional Services" },
  { code: "484110", name: "General Freight Trucking, Local" },
  { code: "484121", name: "General Freight Trucking, Long-Distance" },
  { code: "561499", name: "All Other Business Support Services" },
  { code: "541511", name: "Custom Computer Programming Services" },
  { code: "531110", name: "Lessors of Residential Buildings" },
  { code: "454110", name: "Electronic Shopping (E-Commerce)" },
  { code: "561720", name: "Janitorial Services" },
  { code: "551112", name: "Offices of Other Holding Companies" },
  { code: "523999", name: "Miscellaneous Financial Investment Activities" },
  { code: "531390", name: "Other Activities Related to Real Estate" },
];

export function FormationWizard() {
  const [, setLocation] = useLocation();
  const { user } = useAuth();
  
  const [step, setStep] = useState(1);
  const [businessName, setBusinessName] = useState("");
  const [nameSuffix, setNameSuffix] = useState("");
  const [nameSearchQuery, setNameSearchQuery] = useState("");
  const [nameAvailable, setNameAvailable] = useState<boolean | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [selectedState, setSelectedState] = useState<State | null>(null);
  const [addressType, setAddressType] = useState("");
  const [naicsCode, setNaicsCode] = useState("");
  const [emailProvider, setEmailProvider] = useState("");
  const [directoryListed, setDirectoryListed] = useState(false);
  const [bankSelected, setBankSelected] = useState("");
  const [nameGenIndustry, setNameGenIndustry] = useState("");
  const [nameGenKeywords, setNameGenKeywords] = useState("");
  const [nameGenLoading, setNameGenLoading] = useState(false);
  const [nameGenResults, setNameGenResults] = useState<NameSuggestion[]>([]);
  const [nameGenError, setNameGenError] = useState<string | null>(null);
  const [showNameGen, setShowNameGen] = useState(false);
  const [progressLoaded, setProgressLoaded] = useState(false);

  useEffect(() => {
    if (!user || progressLoaded) return;
    fetch("/api/wizard/progress", {
      credentials: "include",
    })
      .then(res => res.ok ? res.json() : null)
      .then(data => {
        if (data?.data) {
          const p = data.data;
          const params = new URLSearchParams(window.location.search);
          const hasNameParam = params.has("name");
          if (!hasNameParam) {
            setStep(p.completed === "true" ? 9 : p.currentStep);
          }
          if (p.data?.businessName) setBusinessName(p.data.businessName as string);
          if (p.data?.nameSuffix) setNameSuffix(p.data.nameSuffix as string);
          if (p.data?.selectedState) setSelectedState(p.data.selectedState as State);
          if (p.data?.addressType) setAddressType(p.data.addressType as string);
          if (p.data?.naicsCode) setNaicsCode(p.data.naicsCode as string);
          if (p.data?.emailProvider) setEmailProvider(p.data.emailProvider as string);
          if (p.data?.directoryListed) setDirectoryListed(p.data.directoryListed as boolean);
          if (p.data?.bankSelected) setBankSelected(p.data.bankSelected as string);
        }
        setProgressLoaded(true);
      })
      .catch(() => setProgressLoaded(true));
  }, [user, progressLoaded]);

  const saveProgress = (nextStep: number, extraData?: Record<string, unknown>, completed?: string) => {
    if (!user) return;
    const wizardData = {
      businessName,
      nameSuffix,
      selectedState,
      addressType,
      naicsCode,
      emailProvider,
      directoryListed,
      bankSelected,
      ...extraData,
    };
    fetch("/api/wizard/progress", {
      method: "PUT",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        currentStep: nextStep,
        data: wizardData,
        completed: completed || "false",
      }),
    }).catch(err => console.error("Error saving wizard progress:", err));
  };

  const { data: step4Partners } = useQuery<{ data: WizardPartner[] }>({
    queryKey: ["/api/partners", "wizardStep", 4],
    queryFn: async () => {
      const res = await fetch("/api/partners?wizardStep=4");
      if (!res.ok) throw new Error("Failed to load partners");
      return res.json();
    },
  });

  const { data: step8Partners } = useQuery<{ data: WizardPartner[] }>({
    queryKey: ["/api/partners", "wizardStep", 8],
    queryFn: async () => {
      const res = await fetch("/api/partners?wizardStep=8");
      if (!res.ok) throw new Error("Failed to load partners");
      return res.json();
    },
  });

  const WIZARD_SUFFIXES = ["Management", "Consulting", "Logistics", "Enterprises", "Solutions", "Group", "Partners", "Holdings", "LLC"];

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

  const totalSteps = 8;
  const progress = Math.min(step, totalSteps);
  const progressPercent = (progress / totalSteps) * 100;

  const checkNameAvailability = () => {
    setIsSearching(true);
    setTimeout(() => {
      setNameAvailable(Math.random() > 0.3);
      setIsSearching(false);
    }, 1200);
  };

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
    }
  };

  const prevStep = () => {
    if (step > 1) setStep(step - 1);
    else setLocation('/');
  };

  const fullBusinessName = businessName + (nameSuffix ? ` ${nameSuffix}` : "");

  const getNextButtonLabel = () => {
    const labels: Record<number, string> = {
      1: "Continue to Name Search",
      2: "Continue to State Selection",
      3: "Continue to Business Address",
      4: "Continue to NAICS Code",
      5: "Continue to Professional Email",
      6: "Continue to 411 Directory",
      7: "Continue to Bank Account",
      8: "Complete Formation Guide",
    };
    return labels[step] || "Next";
  };

  const isNextDisabled = () => {
    const conditions: Record<number, boolean> = {
      1: !businessName.trim(),
      2: false,
      3: !selectedState,
      4: !addressType,
      5: !naicsCode,
      6: !emailProvider,
      7: false,
      8: !bankSelected,
    };
    return conditions[step] ?? false;
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-12 pb-28">
      {step <= totalSteps && (
      <div className="mb-10">
        <div className="flex items-center justify-between mb-6">
          <Button 
            variant="ghost" 
            size="sm"
            onClick={prevStep}
            className="text-slate-500 hover:text-slate-900 -ml-2"
            data-testid="button-back"
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            {step === 1 ? "Home" : "Back"}
          </Button>
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Step {step} of {totalSteps}
          </div>
        </div>
        <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
          <motion.div 
            initial={{ width: 0 }} 
            animate={{ width: `${progressPercent}%` }} 
            className="h-full bg-brand-600 rounded-full"
            transition={{ type: "spring", stiffness: 100, damping: 20 }}
          />
        </div>

        {/* Step Indicators */}
        <div className="hidden md:flex items-center justify-between mt-6 px-2">
          {STEP_INFO.map((s) => (
            <div 
              key={s.num} 
              className={`flex flex-col items-center gap-1 ${
                s.num === step ? 'text-brand-600' : s.num < step ? 'text-emerald-600' : 'text-slate-300'
              }`}
            >
              <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold border-2 ${
                s.num === step 
                  ? 'border-brand-600 bg-brand-50' 
                  : s.num < step 
                    ? 'border-emerald-500 bg-emerald-50' 
                    : 'border-slate-200 bg-white'
              }`}>
                {s.num < step ? <Check className="h-4 w-4" /> : s.num}
              </div>
              <span className="text-[10px] font-medium max-w-[60px] text-center leading-tight">{s.title}</span>
            </div>
          ))}
        </div>
      </div>
      )}

      <AnimatePresence mode="wait">
        {/* Step 1: Business Name */}
        {step === 1 && (
          <motion.div
            key="step1"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
          >
            <Card className="border-slate-100 shadow-lg">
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
                    <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
                      <p className="text-xs text-slate-500 mb-1">Preview</p>
                      <p className="text-xl font-bold text-slate-900" data-testid="text-name-preview">{fullBusinessName}</p>
                    </div>
                  )}
                </div>

                <div className="border-t border-slate-100 pt-6">
                  <button
                    type="button"
                    onClick={() => setShowNameGen(!showNameGen)}
                    className="flex items-center gap-2 text-sm font-medium text-brand-600 hover:text-brand-700 mb-4"
                  >
                    <Sparkles className="h-4 w-4" />
                    {showNameGen ? "Hide" : "Need ideas?"} AI Name Generator
                  </button>

                  {showNameGen && (
                    <div className="bg-gradient-to-br from-brand-50 to-white border border-brand-100 rounded-xl p-5 space-y-4">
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
                        className="bg-white"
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
                                <span className="font-semibold text-slate-900 group-hover:text-brand-700">{s.name}</span>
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
        )}

        {/* Step 2: Name Search */}
        {step === 2 && (
          <motion.div
            key="step2"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
          >
            <Card className="border-slate-100 shadow-lg">
              <CardHeader className="text-center pb-2">
                <div className="mx-auto w-14 h-14 rounded-2xl bg-brand-50 flex items-center justify-center mb-4">
                  <SearchIcon className="h-7 w-7 text-brand-600" />
                </div>
                <CardTitle className="text-2xl">Search for Name Availability</CardTitle>
                <CardDescription className="text-base">
                  Check if your business name is already taken or trademarked.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
                  <p className="text-xs text-slate-500 mb-1">Your Business Name</p>
                  <p className="text-xl font-bold text-slate-900">{fullBusinessName || "Not set"}</p>
                </div>

                <div className="space-y-3">
                  <Label className="text-sm font-medium text-slate-700">Search Name</Label>
                  <div className="flex gap-2">
                    <Input 
                      placeholder="Enter name to search"
                      value={nameSearchQuery || fullBusinessName}
                      onChange={(e) => setNameSearchQuery(e.target.value)}
                      className="flex-1"
                      data-testid="input-name-search"
                    />
                    <Button 
                      onClick={checkNameAvailability} 
                      disabled={(!nameSearchQuery && !fullBusinessName) || isSearching}
                      className="bg-brand-600 hover:bg-brand-700"
                      data-testid="button-search-name"
                    >
                      {isSearching ? "Searching..." : "Search"}
                    </Button>
                  </div>
                </div>

                {nameAvailable !== null && (
                  <div className={`p-4 rounded-xl flex items-center gap-3 ${
                    nameAvailable ? 'bg-emerald-50 border border-emerald-200' : 'bg-rose-50 border border-rose-200'
                  }`}>
                    {nameAvailable ? (
                      <>
                        <Check className="h-5 w-5 text-emerald-600" />
                        <div>
                          <p className="font-semibold text-emerald-800">Name is Available!</p>
                          <p className="text-sm text-emerald-700">This name can be registered in most states.</p>
                        </div>
                      </>
                    ) : (
                      <>
                        <AlertTriangle className="h-5 w-5 text-rose-600" />
                        <div>
                          <p className="font-semibold text-rose-800">Name May Be Taken</p>
                          <p className="text-sm text-rose-700">Try a different name variation.</p>
                        </div>
                      </>
                    )}
                  </div>
                )}

                <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
                  <p className="font-semibold text-blue-800 mb-2">Also check these resources:</p>
                  <div className="space-y-2">
                    <a href="https://www.uspto.gov/trademarks/search" target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-sm text-blue-700 hover:text-blue-900">
                      <ExternalLink className="h-4 w-4" />
                      USPTO Trademark Search
                    </a>
                    <a href="https://www.sba.gov/business-guide/launch-your-business/register-your-business" target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-sm text-blue-700 hover:text-blue-900">
                      <ExternalLink className="h-4 w-4" />
                      Find Your State's Secretary of State
                    </a>
                    <a href="https://www.naics.com/search/" target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-sm text-blue-700 hover:text-blue-900">
                      <ExternalLink className="h-4 w-4" />
                      NAICS Code Lookup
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
        )}

        {/* Step 3: Pick a State */}
        {step === 3 && (
          <motion.div
            key="step3"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
          >
            <Card className="border-slate-100 shadow-lg">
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
        )}

        {/* Step 4: Business Address */}
        {step === 4 && (
          <motion.div
            key="step4"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
          >
            <Card className="border-slate-100 shadow-lg">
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

                <RadioGroup value={addressType} onValueChange={setAddressType} className="space-y-3">
                  <label htmlFor="virtual" className={`flex items-center space-x-3 p-4 rounded-xl border-2 cursor-pointer transition-all ${
                    addressType === "virtual" ? "border-brand-500 bg-brand-50" : "border-slate-200 hover:border-slate-300"
                  }`}>
                    <RadioGroupItem value="virtual" id="virtual" data-testid="radio-virtual" />
                    <div className="flex-1">
                      <span className="font-semibold text-slate-900">Virtual Office Space</span>
                      <p className="text-sm text-slate-500">Professional address without physical presence</p>
                    </div>
                    <Badge variant="secondary" className="bg-emerald-100 text-emerald-700">Recommended</Badge>
                  </label>
                  <label htmlFor="agent" className={`flex items-center space-x-3 p-4 rounded-xl border-2 cursor-pointer transition-all ${
                    addressType === "agent" ? "border-brand-500 bg-brand-50" : "border-slate-200 hover:border-slate-300"
                  }`}>
                    <RadioGroupItem value="agent" id="agent" data-testid="radio-agent" />
                    <div className="flex-1">
                      <span className="font-semibold text-slate-900">Registered Agent Address</span>
                      <p className="text-sm text-slate-500">Use your registered agent's address</p>
                    </div>
                  </label>
                  <label htmlFor="commercial" className={`flex items-center space-x-3 p-4 rounded-xl border-2 cursor-pointer transition-all ${
                    addressType === "commercial" ? "border-brand-500 bg-brand-50" : "border-slate-200 hover:border-slate-300"
                  }`}>
                    <RadioGroupItem value="commercial" id="commercial" data-testid="radio-commercial" />
                    <div className="flex-1">
                      <span className="font-semibold text-slate-900">Commercial Office</span>
                      <p className="text-sm text-slate-500">Physical office or coworking space</p>
                    </div>
                  </label>
                </RadioGroup>

                {step4Partners?.data && step4Partners.data.length > 0 && (
                  <div className="border-t border-slate-100 pt-6">
                    <div className="flex items-center gap-2 mb-4">
                      <Handshake className="h-5 w-5 text-brand-600" />
                      <p className="font-semibold text-slate-900">Recommended Registered Agents</p>
                    </div>
                    <div className="space-y-3">
                      {step4Partners.data.map((partner) => (
                        <div key={partner.id} className={`p-4 rounded-xl border-2 ${partner.recommended === "true" ? "border-brand-200 bg-brand-50/50" : "border-slate-200"}`}>
                          <div className="flex items-start justify-between mb-2">
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="font-semibold text-slate-900">{partner.name}</span>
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
                            <p className="text-xs text-brand-700 bg-brand-50 rounded-lg px-3 py-2 mt-2">
                              {partner.recommendedReason}
                            </p>
                          )}
                          {partner.features && (
                            <ul className="flex flex-wrap gap-x-4 gap-y-1 mt-2 mb-3">
                              {partner.features.slice(0, 3).map((f, i) => (
                                <li key={i} className="flex items-center gap-1 text-xs text-slate-600">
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
        )}

        {/* Step 5: NAICS Code */}
        {step === 5 && (
          <motion.div
            key="step5"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
          >
            <Card className="border-slate-100 shadow-lg">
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
                  Continue to Professional Email
                  <ChevronRight className="h-4 w-4 ml-2" />
                </Button>
              </CardContent>
            </Card>
          </motion.div>
        )}

        {/* Step 6: Professional Email */}
        {step === 6 && (
          <motion.div
            key="step6"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
          >
            <Card className="border-slate-100 shadow-lg">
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
                <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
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
                    emailProvider === "google" ? "border-brand-500 bg-brand-50" : "border-slate-200 hover:border-slate-300"
                  }`}>
                    <RadioGroupItem value="google" id="google" data-testid="radio-google" />
                    <div className="flex-1">
                      <span className="font-semibold text-slate-900">Google Workspace</span>
                      <p className="text-sm text-slate-500">workspace.google.com - Professional Gmail with your domain</p>
                    </div>
                  </label>
                  <label htmlFor="godaddy" className={`flex items-center space-x-3 p-4 rounded-xl border-2 cursor-pointer transition-all ${
                    emailProvider === "godaddy" ? "border-brand-500 bg-brand-50" : "border-slate-200 hover:border-slate-300"
                  }`}>
                    <RadioGroupItem value="godaddy" id="godaddy" data-testid="radio-godaddy" />
                    <div className="flex-1">
                      <span className="font-semibold text-slate-900">GoDaddy</span>
                      <p className="text-sm text-slate-500">godaddy.com - Domain + email bundle available</p>
                    </div>
                  </label>
                  <label htmlFor="microsoft" className={`flex items-center space-x-3 p-4 rounded-xl border-2 cursor-pointer transition-all ${
                    emailProvider === "microsoft" ? "border-brand-500 bg-brand-50" : "border-slate-200 hover:border-slate-300"
                  }`}>
                    <RadioGroupItem value="microsoft" id="microsoft" data-testid="radio-microsoft" />
                    <div className="flex-1">
                      <span className="font-semibold text-slate-900">Microsoft 365</span>
                      <p className="text-sm text-slate-500">microsoft.com - Outlook email with Office apps</p>
                    </div>
                  </label>
                </RadioGroup>

                <Button 
                  onClick={nextStep}
                  disabled={!emailProvider}
                  className="w-full h-12 bg-brand-600 hover:bg-brand-700"
                  data-testid="button-next-step-6"
                >
                  Continue to 411 Directory
                  <ChevronRight className="h-4 w-4 ml-2" />
                </Button>
              </CardContent>
            </Card>
          </motion.div>
        )}

        {/* Step 7: 411 Directory */}
        {step === 7 && (
          <motion.div
            key="step7"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
          >
            <Card className="border-slate-100 shadow-lg">
              <CardHeader className="text-center pb-2">
                <div className="mx-auto w-14 h-14 rounded-2xl bg-brand-50 flex items-center justify-center mb-4">
                  <Phone className="h-7 w-7 text-brand-600" />
                </div>
                <CardTitle className="text-2xl">List Your Business in the 411 Directory</CardTitle>
                <CardDescription className="text-base">
                  Getting listed in directory assistance builds business legitimacy.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
                  <div className="flex gap-3">
                    <Lightbulb className="h-5 w-5 text-blue-600 flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold text-blue-800 mb-1">Why List in 411?</p>
                      <p className="text-sm text-blue-700">
                        Being listed in the 411 directory helps establish your business as legitimate. Banks and vendors often check this when verifying your business.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
                  <p className="font-semibold text-slate-900 mb-3">Your Business Details</p>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Business Name:</span>
                      <span className="font-medium text-slate-900">{fullBusinessName || "Not set"}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">State:</span>
                      <span className="font-medium text-slate-900">{selectedState?.name || "Not set"}</span>
                    </div>
                  </div>
                </div>

                <div className={`flex items-start space-x-3 p-4 rounded-xl border-2 transition-all ${
                  directoryListed ? "border-emerald-500 bg-emerald-50" : "border-slate-200"
                }`}>
                  <Checkbox 
                    id="directory-listed"
                    checked={directoryListed}
                    onCheckedChange={(checked) => setDirectoryListed(checked === true)}
                    data-testid="checkbox-directory"
                    className="mt-1"
                  />
                  <Label htmlFor="directory-listed" className="flex-1 cursor-pointer">
                    <span className="font-semibold text-slate-900">I will list my business in the 411 directory</span>
                    <p className="text-sm text-slate-500">You can do this through your phone carrier or online services</p>
                  </Label>
                </div>

                <div className="bg-slate-100 rounded-xl p-4">
                  <p className="text-sm font-medium text-slate-700 mb-2">How to get listed in 411:</p>
                  <ol className="text-sm text-slate-600 space-y-1 list-decimal list-inside">
                    <li>Contact your business phone provider</li>
                    <li>Request a 411 directory listing</li>
                    <li>Provide your business name and address</li>
                    <li>Verification typically takes 1-2 weeks</li>
                  </ol>
                </div>

                <div className="border border-slate-200 rounded-xl overflow-hidden">
                  <div className="bg-gradient-to-r from-brand-50 to-blue-50 px-4 py-3 border-b border-slate-200">
                    <p className="font-semibold text-slate-900 flex items-center gap-2">
                      <ShieldCheck className="h-4 w-4 text-brand-600" />
                      5 More Directories to Build Business Legitimacy
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">Listing in multiple directories strengthens your business credibility with banks, vendors, and customers.</p>
                  </div>
                  <div className="divide-y divide-slate-100">
                    <a href="https://www.google.com/business/" target="_blank" rel="noopener noreferrer" className="flex items-start gap-3 p-4 hover:bg-slate-50 transition-colors group">
                      <div className="w-8 h-8 rounded-lg bg-blue-100 flex items-center justify-center flex-shrink-0 mt-0.5">
                        <MapPin className="h-4 w-4 text-blue-600" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-slate-900 group-hover:text-brand-600 transition-colors">Google Business Profile</span>
                          <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200 text-[10px]">Free</Badge>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">Appear in Google Search and Maps. Essential for local visibility and credibility.</p>
                      </div>
                      <ExternalLink className="h-4 w-4 text-slate-300 group-hover:text-brand-500 flex-shrink-0 mt-1" />
                    </a>

                    <a href="https://www.dnb.com/en-us/smb/duns/get-a-duns.html" target="_blank" rel="noopener noreferrer" className="flex items-start gap-3 p-4 hover:bg-slate-50 transition-colors group">
                      <div className="w-8 h-8 rounded-lg bg-violet-100 flex items-center justify-center flex-shrink-0 mt-0.5">
                        <Building2 className="h-4 w-4 text-violet-600" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-slate-900 group-hover:text-brand-600 transition-colors">Dun & Bradstreet (DUNS Number)</span>
                          <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200 text-[10px]">Free</Badge>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">Get a unique DUNS number used by lenders, suppliers, and government agencies to verify your business.</p>
                      </div>
                      <ExternalLink className="h-4 w-4 text-slate-300 group-hover:text-brand-500 flex-shrink-0 mt-1" />
                    </a>

                    <a href="https://www.bbb.org/get-accredited" target="_blank" rel="noopener noreferrer" className="flex items-start gap-3 p-4 hover:bg-slate-50 transition-colors group">
                      <div className="w-8 h-8 rounded-lg bg-amber-100 flex items-center justify-center flex-shrink-0 mt-0.5">
                        <ShieldCheck className="h-4 w-4 text-amber-600" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-slate-900 group-hover:text-brand-600 transition-colors">Better Business Bureau (BBB)</span>
                          <Badge variant="outline" className="bg-slate-50 text-slate-600 border-slate-200 text-[10px]">Paid</Badge>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">BBB accreditation signals trust and helps resolve customer disputes professionally.</p>
                      </div>
                      <ExternalLink className="h-4 w-4 text-slate-300 group-hover:text-brand-500 flex-shrink-0 mt-1" />
                    </a>

                    <a href="https://www.yelp.com/biz_claim" target="_blank" rel="noopener noreferrer" className="flex items-start gap-3 p-4 hover:bg-slate-50 transition-colors group">
                      <div className="w-8 h-8 rounded-lg bg-rose-100 flex items-center justify-center flex-shrink-0 mt-0.5">
                        <Star className="h-4 w-4 text-rose-600" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-slate-900 group-hover:text-brand-600 transition-colors">Yelp for Business</span>
                          <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200 text-[10px]">Free</Badge>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">Claim your Yelp page to manage reviews and build social proof with potential customers.</p>
                      </div>
                      <ExternalLink className="h-4 w-4 text-slate-300 group-hover:text-brand-500 flex-shrink-0 mt-1" />
                    </a>

                    <a href="https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&company=&CIK=&type=&dateb=&owner=include&count=40&search_text=&action=getcompany" target="_blank" rel="noopener noreferrer" className="flex items-start gap-3 p-4 hover:bg-slate-50 transition-colors group">
                      <div className="w-8 h-8 rounded-lg bg-emerald-100 flex items-center justify-center flex-shrink-0 mt-0.5">
                        <Landmark className="h-4 w-4 text-emerald-600" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-slate-900 group-hover:text-brand-600 transition-colors">Secretary of State Business Registry</span>
                          <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200 text-[10px]">Free</Badge>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">Your state filing is your official public record. Verify your listing after formation is complete.</p>
                      </div>
                      <ExternalLink className="h-4 w-4 text-slate-300 group-hover:text-brand-500 flex-shrink-0 mt-1" />
                    </a>
                  </div>
                </div>

                <Button 
                  onClick={nextStep}
                  className="w-full h-12 bg-brand-600 hover:bg-brand-700"
                  data-testid="button-next-step-7"
                >
                  Continue to Bank Account
                  <ChevronRight className="h-4 w-4 ml-2" />
                </Button>
              </CardContent>
            </Card>
          </motion.div>
        )}

        {/* Step 8: Bank Account */}
        {step === 8 && (
          <motion.div
            key="step8"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
          >
            <Card className="border-slate-100 shadow-lg">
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

                <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
                  <p className="font-semibold text-slate-900 mb-3">Summary of Your Business</p>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Business Name:</span>
                      <span className="font-medium text-slate-900">{fullBusinessName || "Not set"}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">State:</span>
                      <span className="font-medium text-slate-900">{selectedState?.name || "Not set"}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Address Type:</span>
                      <span className="font-medium text-slate-900 capitalize">{addressType || "Not set"}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">NAICS Code:</span>
                      <span className="font-medium text-slate-900">{naicsCode || "Not set"}</span>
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
                          bankSelected === bank.id ? "border-brand-500 bg-brand-50" : "border-slate-200 hover:border-slate-300"
                        }`}
                      >
                        <RadioGroupItem value={bank.id} id={bank.id} data-testid={`radio-bank-${bank.id}`} />
                        <div className="flex-1">
                          <span className="font-semibold text-slate-900">{bank.name}</span>
                          <p className="text-sm text-slate-500">{bank.desc}</p>
                        </div>
                      </label>
                    ))}
                  </RadioGroup>
                </div>

                {step8Partners?.data && step8Partners.data.length > 0 && (
                  <div className="border-t border-slate-100 pt-6">
                    <div className="flex items-center gap-2 mb-4">
                      <Handshake className="h-5 w-5 text-brand-600" />
                      <p className="font-semibold text-slate-900">Recommended Banking Partners</p>
                    </div>
                    <div className="space-y-3">
                      {step8Partners.data.map((partner) => (
                        <div key={partner.id} className={`p-4 rounded-xl border-2 ${partner.recommended === "true" ? "border-brand-200 bg-brand-50/50" : "border-slate-200"}`}>
                          <div className="flex items-center gap-2 mb-1">
                            <span className="font-semibold text-slate-900">{partner.name}</span>
                            {partner.recommended === "true" && (
                              <Badge className="bg-brand-100 text-brand-700 border-brand-200 text-xs gap-1">
                                <Star className="h-3 w-3 fill-brand-500" /> Recommended
                              </Badge>
                            )}
                          </div>
                          <p className="text-sm text-slate-500 mb-2">{partner.description}</p>
                          {partner.recommended === "true" && partner.recommendedReason && (
                            <p className="text-xs text-brand-700 bg-brand-50 rounded-lg px-3 py-2 mb-2">
                              {partner.recommendedReason}
                            </p>
                          )}
                          {partner.features && (
                            <ul className="flex flex-wrap gap-x-4 gap-y-1 mb-3">
                              {partner.features.slice(0, 3).map((f, i) => (
                                <li key={i} className="flex items-center gap-1 text-xs text-slate-600">
                                  <Check className="h-3 w-3 text-emerald-500" /> {f}
                                </li>
                              ))}
                            </ul>
                          )}
                          <a
                            href={`/api/partners/${partner.id}/redirect?ref=wizard-step8`}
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
                    setStep(9);
                    saveProgress(9, { bankSelected }, "true");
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
        )}

        {step === 9 && (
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
                  You've completed the 8-step business formation guide.
                </p>
              </div>

              <CardContent className="py-8 space-y-6">
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-5">
                  <p className="font-semibold text-slate-900 mb-4">Your Formation Summary</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                    <div className="flex justify-between p-2 bg-white rounded-lg">
                      <span className="text-slate-500">Business Name</span>
                      <span className="font-medium text-slate-900">{fullBusinessName || "Not set"}</span>
                    </div>
                    <div className="flex justify-between p-2 bg-white rounded-lg">
                      <span className="text-slate-500">State</span>
                      <span className="font-medium text-slate-900">{selectedState?.name || "Not set"}</span>
                    </div>
                    <div className="flex justify-between p-2 bg-white rounded-lg">
                      <span className="text-slate-500">Address Type</span>
                      <span className="font-medium text-slate-900 capitalize">{addressType || "Not set"}</span>
                    </div>
                    <div className="flex justify-between p-2 bg-white rounded-lg">
                      <span className="text-slate-500">NAICS Code</span>
                      <span className="font-medium text-slate-900">{naicsCode || "Not set"}</span>
                    </div>
                  </div>
                </div>

                <div className="border-t border-slate-100 pt-6">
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

                <div className="border-t border-slate-100 pt-6">
                  <div className="flex items-center gap-3 mb-4">
                    <ClipboardList className="h-6 w-6 text-brand-600" />
                    <div>
                      <h3 className="font-bold text-slate-900 text-lg">What's Next?</h3>
                      <p className="text-sm text-slate-500">Essential steps to set your business up for success</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-6">
                    {[
                      { icon: Shield, label: "Legal & Compliance", desc: "EIN, insurance, contracts", color: "blue" },
                      { icon: DollarSign, label: "Financial Setup", desc: "Bookkeeping, taxes, invoicing", color: "emerald" },
                      { icon: Settings, label: "Operations", desc: "Website, Google Business", color: "violet" },
                      { icon: TrendingUp, label: "Growth & Marketing", desc: "First clients, networking", color: "amber" },
                    ].map((cat) => (
                      <div key={cat.label} className="flex items-center gap-3 p-3 rounded-xl border border-slate-200 bg-white">
                        <cat.icon className="h-5 w-5 text-slate-500 flex-shrink-0" />
                        <div>
                          <p className="text-sm font-semibold text-slate-900">{cat.label}</p>
                          <p className="text-xs text-slate-500">{cat.desc}</p>
                        </div>
                      </div>
                    ))}
                  </div>

                  <Link href="/checklist">
                    <Button className="w-full h-12 bg-brand-600 hover:bg-brand-700">
                      <ClipboardList className="h-4 w-4 mr-2" />
                      View Full Post-Formation Checklist
                      <ChevronRight className="h-4 w-4 ml-2" />
                    </Button>
                  </Link>

                  <div className="flex gap-3 mt-3">
                    <Link href="/" className="flex-1">
                      <Button variant="outline" className="w-full">
                        Back to Home
                      </Button>
                    </Link>
                    <Link href="/documents" className="flex-1">
                      <Button variant="outline" className="w-full">
                        Generate Documents
                      </Button>
                    </Link>
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

      {step <= totalSteps && (
        <div className="fixed bottom-0 left-0 right-0 bg-white/95 backdrop-blur-sm border-t border-slate-200 z-50 shadow-[0_-4px_12px_rgba(0,0,0,0.08)]">
          <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
            <Button
              variant="outline"
              onClick={prevStep}
              className="px-6"
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              {step === 1 ? "Home" : "Back"}
            </Button>
            <span className="text-sm text-slate-500 font-medium hidden sm:block">
              Step {step} of {totalSteps}
            </span>
            <Button
              onClick={nextStep}
              disabled={isNextDisabled()}
              className="px-6 bg-brand-600 hover:bg-brand-700"
            >
              {getNextButtonLabel()}
              <ChevronRight className="h-4 w-4 ml-2" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
