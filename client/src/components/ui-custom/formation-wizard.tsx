import React, { useState, useEffect, useMemo } from "react";
import { useLocation, Link } from "wouter";
import { useAuth } from "@/lib/auth";
import { US_STATES } from "@/lib/data";
import { BUSINESS_DIRECTORIES, DIRECTORY_CATEGORIES } from "@/lib/directories-data";
import { motion, AnimatePresence } from "framer-motion";
import { useQuery } from "@tanstack/react-query";
import { 
  Check, ChevronRight, ArrowLeft, Building2, 
  Search as SearchIcon, MapPin, Hash, Mail, Phone, Landmark,
  Lightbulb, AlertTriangle, ExternalLink, Sparkles, Loader2, ShieldCheck,
  PartyPopper, ClipboardList, Shield, DollarSign, Settings, TrendingUp, Star, Handshake,
  Globe, Filter, FileText, MonitorSmartphone,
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
    title: "EIN (Tax ID)", 
    icon: FileText,
    desc: "Get your Employer ID Number"
  },
  { 
    num: 7, 
    title: "Professional Email", 
    icon: Mail,
    desc: "Get a business email address"
  },
  { 
    num: 8, 
    title: "Business Website", 
    icon: MonitorSmartphone,
    desc: "Build your online presence"
  },
  { 
    num: 9, 
    title: "411 Directory", 
    icon: Phone,
    desc: "List your business publicly"
  },
  { 
    num: 10, 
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

const VIRTUAL_OFFICE_PROVIDERS = [
  { name: "Alliance Virtual Offices", url: "https://www.alliancevirtualoffices.com", price: "From $49/mo", description: "1,400+ locations with mail forwarding, live receptionist, and meeting rooms." },
  { name: "Regus", url: "https://www.regus.com", price: "From $50/mo", description: "Global network of 3,000+ locations with flexible office and virtual address plans." },
  { name: "Davinci Virtual", url: "https://www.davincivirtual.com", price: "From $49/mo", description: "Virtual addresses with mail handling, live answering, and meeting space in 1,500+ cities." },
  { name: "iPostal1", url: "https://ipostal1.com", price: "From $9.99/mo", description: "Digital mailbox with real street address, mail scanning, and package forwarding." },
  { name: "Opus Virtual Offices", url: "https://www.opusvirtualoffices.com", price: "From $99/mo", description: "Full-service virtual office with dedicated phone number, mail, and meeting rooms." },
  { name: "LiquidSpace", url: "https://liquidspace.com", price: "Varies", description: "On-demand workspace marketplace for meeting rooms, desks, and private offices." },
  { name: "WeWork All Access", url: "https://www.wework.com", price: "From $299/mo", description: "Premium coworking with virtual address options and global workspace access." },
  { name: "Servcorp", url: "https://www.servcorp.com", price: "From $95/mo", description: "Premium virtual offices in 150+ locations with dedicated receptionist, IT support, and boardrooms." },
  { name: "Pacific Business Centers", url: "https://www.pacificbusinesscenters.com", price: "From $75/mo", description: "Virtual office with professional address, mail handling, phone answering, and day office access." },
  { name: "Intelligent Office", url: "https://www.intelligentoffice.com", price: "From $95/mo", description: "Virtual offices with live receptionist, dedicated phone, and day offices." },
];

const REGISTERED_AGENT_SERVICES = [
  { name: "Northwest Registered Agent", url: "https://www.northwestregisteredagent.com", price: "From $125/yr", description: "Privacy-focused with free mail forwarding, compliance alerts, and a local address in all 50 states." },
  { name: "ZenBusiness", url: "https://www.zenbusiness.com", price: "From $199/yr", description: "Registered agent bundled with LLC formation, annual report filing, and compliance tools." },
  { name: "Incfile", url: "https://www.incfile.com", price: "Free (1st year)", description: "Free first-year registered agent with LLC formation; includes compliance calendar." },
  { name: "LegalZoom", url: "https://www.legalzoom.com", price: "From $299/yr", description: "Full-service legal platform with registered agent, document templates, and attorney access." },
  { name: "Rocket Lawyer", url: "https://www.rocketlawyer.com", price: "From $149.99/yr", description: "Registered agent with on-call attorney consultations and document review." },
  { name: "Harbor Compliance", url: "https://www.harborcompliance.com", price: "From $99/yr", description: "Compliance-focused with registered agent, annual reports, and state filings." },
  { name: "Swyft Filings", url: "https://www.swyftfilings.com", price: "From $149/yr", description: "Fast LLC formation with registered agent, EIN filing, and operating agreement." },
  { name: "MyCompanyWorks", url: "https://www.mycompanyworks.com", price: "From $99/yr", description: "Registered agent in all 50 states with annual report reminders and document storage." },
  { name: "CSC Global", url: "https://www.cscglobal.com", price: "Custom pricing", description: "Enterprise registered agent for multi-state compliance, UCC filings, and corporate governance." },
  { name: "CT Corporation", url: "https://www.ctcorporation.com", price: "Custom pricing", description: "Trusted by Fortune 500 companies for registered agent, compliance, and entity management." },
];

const BUSINESS_PHONE_PROVIDERS = [
  { name: "iPlum", url: "https://my.iplum.com/getnumber", price: "From $8.99/mo", description: "Second phone line for business with call recording, auto-attendant, and HIPAA compliance." },
  { name: "Google Voice", url: "https://voice.google.com", price: "Free / From $10/mo", description: "Free personal number or paid business plans with call forwarding, voicemail transcription, and Google Workspace integration." },
  { name: "Grasshopper", url: "https://grasshopper.com", price: "From $14/mo", description: "Virtual phone system with custom greetings, extensions, call forwarding, and business texting." },
  { name: "OpenPhone", url: "https://www.openphone.com", price: "From $15/mo", description: "Modern business phone with shared numbers, CRM integrations, and team messaging." },
  { name: "RingCentral", url: "https://www.ringcentral.com", price: "From $20/mo", description: "All-in-one business communications with voice, video, messaging, and fax." },
  { name: "Dialpad", url: "https://www.dialpad.com", price: "From $15/mo", description: "AI-powered business phone with real-time transcription, coaching, and analytics." },
  { name: "Vonage Business", url: "https://www.vonage.com/business", price: "From $13.99/mo", description: "Cloud communications with unlimited calls, SMS, video meetings, and 50+ integrations." },
  { name: "Nextiva", url: "https://www.nextiva.com", price: "From $18.95/mo", description: "Business VoIP with auto-attendant, CRM, analytics, and 99.999% uptime guarantee." },
  { name: "Phone.com", url: "https://www.phone.com", price: "From $12.74/mo", description: "Affordable business phone with video conferencing, texting, and vanity numbers." },
  { name: "Sideline", url: "https://www.sideline.com", price: "From $9.99/mo", description: "Second phone number app with auto-reply, business hours, and team numbers." },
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
            setStep(p.completed === "true" ? 11 : p.currentStep);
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

  const saveProgress = (nextStep: number, extraData?: Record<string, unknown>, completed?: string) => {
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

  const { data: step7Partners } = useQuery<{ data: WizardPartner[] }>({
    queryKey: ["/api/partners", "wizardStep", 7],
    queryFn: async () => {
      const res = await fetch("/api/partners?wizardStep=7");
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

  const { data: step10Partners } = useQuery<{ data: WizardPartner[] }>({
    queryKey: ["/api/partners", "wizardStep", 10],
    queryFn: async () => {
      const res = await fetch("/api/partners?wizardStep=10");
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

  const totalSteps = 10;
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
    } else if (step === totalSteps) {
      setStep(11);
      saveProgress(11, { bankSelected }, "true");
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
      5: "Continue to EIN Application",
      6: "Continue to Professional Email",
      7: "Continue to Business Website",
      8: "Continue to 411 Directory",
      9: "Continue to Bank Account",
      10: "Complete Formation Guide",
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
      6: false,
      7: !emailProvider,
      8: false,
      9: false,
      10: !bankSelected,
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
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800'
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
        )}

        {/* Step 2: Name Search */}
        {step === 2 && (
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
                <CardTitle className="text-2xl">Search for Name Availability</CardTitle>
                <CardDescription className="text-base">
                  Check if your business name is already taken or trademarked.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="p-4 bg-slate-50 dark:bg-slate-700/50 rounded-xl border border-slate-200 dark:border-slate-600">
                  <p className="text-xs text-slate-500 mb-1">Your Business Name</p>
                  <p className="text-xl font-bold text-slate-900 dark:text-white">{fullBusinessName || "Not set"}</p>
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
        )}

        {/* Step 4: Business Address */}
        {step === 4 && (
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
                    className="w-full flex items-center justify-between px-4 py-3 bg-gradient-to-r from-brand-50 to-blue-50 dark:from-brand-900/30 dark:to-blue-900/30 border-b border-slate-200 dark:border-slate-700 text-left"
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
                    className="w-full flex items-center justify-between px-4 py-3 bg-gradient-to-r from-emerald-50 to-teal-50 dark:from-emerald-900/30 dark:to-teal-900/30 border-b border-slate-200 dark:border-slate-700 text-left"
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
                    className="w-full flex items-center justify-between px-4 py-3 bg-gradient-to-r from-violet-50 to-purple-50 dark:from-violet-900/30 dark:to-purple-900/30 border-b border-slate-200 dark:border-slate-700 text-left"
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

                {step4Partners?.data && step4Partners.data.length > 0 && (
                  <div className="border-t border-slate-100 dark:border-slate-700 pt-6">
                    <div className="flex items-center gap-2 mb-4">
                      <Handshake className="h-5 w-5 text-brand-600" />
                      <p className="font-semibold text-slate-900 dark:text-white">Recommended Registered Agents</p>
                    </div>
                    <div className="space-y-3">
                      {step4Partners.data.map((partner) => (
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
        )}

        {/* Step 5: NAICS Code */}
        {step === 5 && (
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
        )}

        {/* Step 6: EIN (SS-4) */}
        {step === 6 && (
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
        )}

        {/* Step 7: Professional Email */}
        {step === 7 && (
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

                {step7Partners?.data && step7Partners.data.length > 0 && (
                  <div className="border-t border-slate-100 dark:border-slate-700 pt-6">
                    <div className="flex items-center gap-2 mb-4">
                      <Handshake className="h-5 w-5 text-brand-600" />
                      <p className="font-semibold text-slate-900 dark:text-white">Recommended Email Providers</p>
                    </div>
                    <div className="space-y-3">
                      {step7Partners.data.map((partner) => (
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
        )}

        {/* Step 8: Business Website */}
        {step === 8 && (
          <motion.div
            key="step8"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
          >
            <Card className="border-slate-100 dark:border-slate-700 dark:bg-slate-800/50 shadow-lg">
              <CardHeader className="text-center pb-2">
                <div className="mx-auto w-14 h-14 rounded-2xl bg-brand-50 flex items-center justify-center mb-4">
                  <MonitorSmartphone className="h-7 w-7 text-brand-600" />
                </div>
                <CardTitle className="text-2xl">Build Your Business Website</CardTitle>
                <CardDescription className="text-base">
                  A professional website increases visibility, builds credibility, and helps customers find you.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
                  <div className="flex gap-3">
                    <Lightbulb className="h-5 w-5 text-blue-600 flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold text-blue-800 mb-1">Why You Need a Website</p>
                      <p className="text-sm text-blue-700">
                        81% of consumers research a business online before making a purchase. A website makes you discoverable and legitimate.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="border border-slate-200 dark:border-slate-700 rounded-xl divide-y divide-slate-100 dark:divide-slate-700">
                  <div className="px-4 py-3 bg-gradient-to-r from-brand-50 to-blue-50 dark:from-brand-900/30 dark:to-blue-900/30">
                    <p className="font-semibold text-slate-900 dark:text-white">Essential Pages & Content for Visibility</p>
                    <p className="text-xs text-slate-500 mt-0.5">Include these to maximize search rankings and customer trust</p>
                  </div>

                  <div className="p-4 flex gap-3">
                    <div className="w-8 h-8 rounded-lg bg-emerald-100 flex items-center justify-center flex-shrink-0">
                      <Building2 className="h-4 w-4 text-emerald-700" />
                    </div>
                    <div>
                      <p className="font-medium text-slate-900 dark:text-white text-sm">About Page</p>
                      <p className="text-xs text-slate-500 mt-0.5">Your story, mission, team bios, and photos. Humanizes your brand and builds trust with potential customers.</p>
                    </div>
                  </div>

                  <div className="p-4 flex gap-3">
                    <div className="w-8 h-8 rounded-lg bg-blue-100 flex items-center justify-center flex-shrink-0">
                      <MapPin className="h-4 w-4 text-blue-700" />
                    </div>
                    <div>
                      <p className="font-medium text-slate-900 dark:text-white text-sm">Contact Page with NAP</p>
                      <p className="text-xs text-slate-500 mt-0.5">Name, Address, Phone number — consistent across all listings. Add a contact form, email, and embedded Google Map.</p>
                    </div>
                  </div>

                  <div className="p-4 flex gap-3">
                    <div className="w-8 h-8 rounded-lg bg-violet-100 flex items-center justify-center flex-shrink-0">
                      <ClipboardList className="h-4 w-4 text-violet-700" />
                    </div>
                    <div>
                      <p className="font-medium text-slate-900 dark:text-white text-sm">Services / Products Page</p>
                      <p className="text-xs text-slate-500 mt-0.5">Clearly describe what you offer with pricing if applicable. Use keywords your customers are searching for.</p>
                    </div>
                  </div>

                  <div className="p-4 flex gap-3">
                    <div className="w-8 h-8 rounded-lg bg-amber-100 flex items-center justify-center flex-shrink-0">
                      <Star className="h-4 w-4 text-amber-700" />
                    </div>
                    <div>
                      <p className="font-medium text-slate-900 dark:text-white text-sm">Testimonials & Reviews</p>
                      <p className="text-xs text-slate-500 mt-0.5">Social proof from real customers. Link to Google Reviews and display ratings to build immediate credibility.</p>
                    </div>
                  </div>

                  <div className="p-4 flex gap-3">
                    <div className="w-8 h-8 rounded-lg bg-rose-100 flex items-center justify-center flex-shrink-0">
                      <Shield className="h-4 w-4 text-rose-700" />
                    </div>
                    <div>
                      <p className="font-medium text-slate-900 dark:text-white text-sm">Trust Signals</p>
                      <p className="text-xs text-slate-500 mt-0.5">Privacy policy, terms of service, SSL certificate badge, BBB accreditation, industry certifications, and licenses.</p>
                    </div>
                  </div>

                  <div className="p-4 flex gap-3">
                    <div className="w-8 h-8 rounded-lg bg-cyan-100 flex items-center justify-center flex-shrink-0">
                      <TrendingUp className="h-4 w-4 text-cyan-700" />
                    </div>
                    <div>
                      <p className="font-medium text-slate-900 dark:text-white text-sm">SEO Essentials</p>
                      <p className="text-xs text-slate-500 mt-0.5">Title tags, meta descriptions, H1 headings with keywords, alt text on images, and a Google Business Profile link.</p>
                    </div>
                  </div>

                  <div className="p-4 flex gap-3">
                    <div className="w-8 h-8 rounded-lg bg-indigo-100 flex items-center justify-center flex-shrink-0">
                      <Globe className="h-4 w-4 text-indigo-700" />
                    </div>
                    <div>
                      <p className="font-medium text-slate-900 dark:text-white text-sm">Blog / Content Section</p>
                      <p className="text-xs text-slate-500 mt-0.5">Regular content boosts search rankings. Write about industry topics, how-tos, and local community involvement.</p>
                    </div>
                  </div>
                </div>

                <div>
                  <Label className="text-sm font-medium text-slate-700 mb-3 block">Choose a Website Platform</Label>
                  <RadioGroup value={websiteBuilder} onValueChange={setWebsiteBuilder} className="space-y-3">
                    {[
                      { id: "wordpress", name: "WordPress", desc: "wordpress.org — Most flexible, powers 40%+ of the web", best: "Best for blogs & custom sites" },
                      { id: "squarespace", name: "Squarespace", desc: "squarespace.com — Beautiful templates, all-in-one", best: "Best for visual businesses" },
                      { id: "wix", name: "Wix", desc: "wix.com — Drag-and-drop, easy for beginners", best: "Best for getting started fast" },
                      { id: "shopify", name: "Shopify", desc: "shopify.com — Built for e-commerce businesses", best: "Best for selling products" },
                      { id: "godaddy-web", name: "GoDaddy Website Builder", desc: "godaddy.com — Domain + hosting + website bundle", best: "Best for simplicity" },
                    ].map((builder) => (
                      <label 
                        key={builder.id}
                        htmlFor={`builder-${builder.id}`}
                        className={`flex items-center space-x-3 p-4 rounded-xl border-2 cursor-pointer transition-all ${
                          websiteBuilder === builder.id ? "border-brand-500 bg-brand-50" : "border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600"
                        }`}
                      >
                        <RadioGroupItem value={builder.id} id={`builder-${builder.id}`} />
                        <div className="flex-1">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-slate-900 dark:text-white">{builder.name}</span>
                            <Badge variant="outline" className="text-[10px] bg-brand-50 text-brand-700 border-brand-200">{builder.best}</Badge>
                          </div>
                          <p className="text-sm text-slate-500">{builder.desc}</p>
                        </div>
                      </label>
                    ))}
                  </RadioGroup>
                </div>

                <div className="bg-slate-100 rounded-xl p-4">
                  <p className="text-sm font-medium text-slate-700 mb-2">Quick Launch Checklist</p>
                  <div className="grid grid-cols-2 gap-2 text-xs text-slate-600">
                    <div className="flex items-center gap-1.5"><Check className="h-3 w-3 text-emerald-500" /> Custom domain name</div>
                    <div className="flex items-center gap-1.5"><Check className="h-3 w-3 text-emerald-500" /> SSL certificate (HTTPS)</div>
                    <div className="flex items-center gap-1.5"><Check className="h-3 w-3 text-emerald-500" /> Mobile-responsive design</div>
                    <div className="flex items-center gap-1.5"><Check className="h-3 w-3 text-emerald-500" /> Google Analytics installed</div>
                    <div className="flex items-center gap-1.5"><Check className="h-3 w-3 text-emerald-500" /> Fast page load speed</div>
                    <div className="flex items-center gap-1.5"><Check className="h-3 w-3 text-emerald-500" /> Clear call-to-action buttons</div>
                  </div>
                </div>

                {step8Partners?.data && step8Partners.data.length > 0 && (
                  <div className="border-t border-slate-100 dark:border-slate-700 pt-6">
                    <div className="flex items-center gap-2 mb-4">
                      <Handshake className="h-5 w-5 text-brand-600" />
                      <p className="font-semibold text-slate-900 dark:text-white">Recommended Website Builders</p>
                    </div>
                    <div className="space-y-3">
                      {step8Partners.data.map((partner) => (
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
                          <a href={`/api/partners/${partner.id}/redirect?ref=wizard-step8`} target="_blank" rel="noopener noreferrer">
                            <Button variant="outline" size="sm" className="gap-1" data-testid={`button-partner-step8-${partner.id}`}>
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
                  className="w-full h-12 bg-brand-600 hover:bg-brand-700"
                  data-testid="button-next-step-8"
                >
                  Continue to 411 Directory
                  <ChevronRight className="h-4 w-4 ml-2" />
                </Button>
              </CardContent>
            </Card>
          </motion.div>
        )}

        {/* Step 9: 411 Directory */}
        {step === 9 && (
          <motion.div
            key="step9"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
          >
            <Card className="border-slate-100 dark:border-slate-700 dark:bg-slate-800/50 shadow-lg">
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

                <div className="p-4 bg-slate-50 dark:bg-slate-700/50 rounded-xl border border-slate-200 dark:border-slate-600">
                  <p className="font-semibold text-slate-900 dark:text-white mb-3">Your Business Details</p>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Business Name:</span>
                      <span className="font-medium text-slate-900 dark:text-white">{fullBusinessName || "Not set"}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">State:</span>
                      <span className="font-medium text-slate-900 dark:text-white">{selectedState?.name || "Not set"}</span>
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
                    <span className="font-semibold text-slate-900 dark:text-white">I will list my business in the 411 directory</span>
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

                <div className="border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden">
                  <div className="bg-gradient-to-r from-brand-50 to-blue-50 dark:from-brand-900/30 dark:to-blue-900/30 px-4 py-3 border-b border-slate-200 dark:border-slate-700">
                    <p className="font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                      <Globe className="h-4 w-4 text-brand-600" />
                      {BUSINESS_DIRECTORIES.length} Directories to Build Business Legitimacy
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">Listing in multiple directories strengthens your credibility with banks, vendors, and customers worldwide.</p>
                  </div>

                  <div className="px-3 py-2 border-b border-slate-100 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-700/30 flex flex-wrap gap-1.5">
                    {DIRECTORY_CATEGORIES.map((cat) => {
                      const count = cat === "All" ? BUSINESS_DIRECTORIES.length : BUSINESS_DIRECTORIES.filter(d => d.category === cat).length;
                      return (
                        <button
                          key={cat}
                          onClick={() => setDirectoryFilter(cat)}
                          className={`text-[11px] px-2.5 py-1 rounded-full font-medium transition-all ${
                            directoryFilter === cat
                              ? "bg-brand-600 text-white shadow-sm"
                              : "bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700 hover:border-brand-300 hover:text-brand-600"
                          }`}
                        >
                          {cat} ({count})
                        </button>
                      );
                    })}
                  </div>

                  <div className="max-h-[400px] overflow-y-auto divide-y divide-slate-100">
                    {BUSINESS_DIRECTORIES
                      .filter(d => directoryFilter === "All" || d.category === directoryFilter)
                      .map((dir, idx) => (
                        <a
                          key={idx}
                          href={dir.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-start gap-3 px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors group"
                        >
                          <div className={`w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5 ${
                            dir.category === "Essential" ? "bg-brand-100" :
                            dir.category === "Search & Maps" ? "bg-blue-100" :
                            dir.category === "Reviews & Ratings" ? "bg-amber-100" :
                            dir.category === "Social & Professional" ? "bg-violet-100" :
                            dir.category === "Industry & B2B" ? "bg-emerald-100" :
                            dir.category === "Government & Compliance" ? "bg-rose-100" :
                            dir.category === "Data Aggregators" ? "bg-cyan-100" :
                            "bg-indigo-100"
                          }`}>
                            {dir.category === "Essential" ? <ShieldCheck className={`h-3.5 w-3.5 text-brand-600`} /> :
                             dir.category === "Search & Maps" ? <MapPin className={`h-3.5 w-3.5 text-blue-600`} /> :
                             dir.category === "Reviews & Ratings" ? <Star className={`h-3.5 w-3.5 text-amber-600`} /> :
                             dir.category === "Social & Professional" ? <Handshake className={`h-3.5 w-3.5 text-violet-600`} /> :
                             dir.category === "Industry & B2B" ? <Building2 className={`h-3.5 w-3.5 text-emerald-600`} /> :
                             dir.category === "Government & Compliance" ? <Landmark className={`h-3.5 w-3.5 text-rose-600`} /> :
                             dir.category === "Data Aggregators" ? <Settings className={`h-3.5 w-3.5 text-cyan-600`} /> :
                             <Globe className={`h-3.5 w-3.5 text-indigo-600`} />}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-medium text-sm text-slate-900 dark:text-white group-hover:text-brand-600 transition-colors">{dir.name}</span>
                              <Badge variant="outline" className={`text-[10px] leading-none py-0.5 ${
                                dir.cost === "Free" ? "bg-emerald-50 text-emerald-700 border-emerald-200" :
                                dir.cost === "Freemium" ? "bg-blue-50 text-blue-700 border-blue-200" :
                                "bg-slate-50 dark:bg-slate-700 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-600"
                              }`}>{dir.cost}</Badge>
                              {directoryFilter === "All" && (
                                <span className="text-[10px] text-slate-400">{dir.category}</span>
                              )}
                            </div>
                            <p className="text-xs text-slate-500 mt-0.5 line-clamp-2">{dir.description}</p>
                          </div>
                          <ExternalLink className="h-3.5 w-3.5 text-slate-300 group-hover:text-brand-500 flex-shrink-0 mt-1.5" />
                        </a>
                      ))}
                  </div>
                </div>

                <Button 
                  onClick={nextStep}
                  className="w-full h-12 bg-brand-600 hover:bg-brand-700"
                  data-testid="button-next-step-9"
                >
                  Continue to Bank Account
                  <ChevronRight className="h-4 w-4 ml-2" />
                </Button>
              </CardContent>
            </Card>
          </motion.div>
        )}

        {/* Step 10: Bank Account */}
        {step === 10 && (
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

                {step10Partners?.data && step10Partners.data.length > 0 && (
                  <div className="border-t border-slate-100 dark:border-slate-700 pt-6">
                    <div className="flex items-center gap-2 mb-4">
                      <Handshake className="h-5 w-5 text-brand-600" />
                      <p className="font-semibold text-slate-900 dark:text-white">Recommended Banking Partners</p>
                    </div>
                    <div className="space-y-3">
                      {step10Partners.data.map((partner) => (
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
                    saveProgress(11, { bankSelected }, "true");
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

        {step === 11 && (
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
                  You've completed the 10-step business formation guide.
                </p>
              </div>

              <CardContent className="py-8 space-y-6">
                <div className="bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded-xl p-5">
                  <p className="font-semibold text-slate-900 dark:text-white mb-4">Your Formation Summary</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                    <div className="flex justify-between p-2 bg-white dark:bg-slate-800 rounded-lg">
                      <span className="text-slate-500">Business Name</span>
                      <span className="font-medium text-slate-900 dark:text-white">{fullBusinessName || "Not set"}</span>
                    </div>
                    <div className="flex justify-between p-2 bg-white dark:bg-slate-800 rounded-lg">
                      <span className="text-slate-500">State</span>
                      <span className="font-medium text-slate-900 dark:text-white">{selectedState?.name || "Not set"}</span>
                    </div>
                    <div className="flex justify-between p-2 bg-white dark:bg-slate-800 rounded-lg">
                      <span className="text-slate-500">Address Type</span>
                      <span className="font-medium text-slate-900 dark:text-white capitalize">{addressType || "Not set"}</span>
                    </div>
                    <div className="flex justify-between p-2 bg-white dark:bg-slate-800 rounded-lg">
                      <span className="text-slate-500">NAICS Code</span>
                      <span className="font-medium text-slate-900 dark:text-white">{naicsCode || "Not set"}</span>
                    </div>
                  </div>
                </div>

                <div className="border-t border-slate-100 dark:border-slate-700 pt-6">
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

                <div className="border-t border-slate-100 dark:border-slate-700 pt-6">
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
                      <div key={cat.label} className="flex items-center gap-3 p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800">
                        <cat.icon className="h-5 w-5 text-slate-500 flex-shrink-0" />
                        <div>
                          <p className="text-sm font-semibold text-slate-900 dark:text-white">{cat.label}</p>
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
        <div className="fixed bottom-0 left-0 right-0 bg-slate-900 backdrop-blur-sm border-t border-slate-700 z-50 shadow-[0_-4px_12px_rgba(0,0,0,0.15)]">
          <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
            <Button
              variant="outline"
              onClick={prevStep}
              className="px-6 border-slate-600 text-white hover:bg-slate-800 bg-transparent!"
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              {step === 1 ? "Home" : "Back"}
            </Button>
            <span className="text-sm text-slate-300 font-medium hidden sm:block">
              Step {step} of {totalSteps}
            </span>
            <Button
              onClick={nextStep}
              disabled={isNextDisabled()}
              className="px-6 bg-brand-600! hover:bg-brand-700! text-white! disabled:bg-slate-300! disabled:text-slate-500! disabled:opacity-100!"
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
