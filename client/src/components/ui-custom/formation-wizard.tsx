import React, { useState, useEffect } from "react";
import { useLocation, useSearch } from "wouter";
import { US_STATES, BUSINESS_TYPES } from "@/lib/data";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Check, ChevronRight, ArrowLeft, Building, Briefcase, 
  FileText, Shield, Globe, CreditCard, Download, 
  Search as SearchIcon, MapPin, Hash, Sparkles, LayoutDashboard
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface State {
  name: string;
  abbr: string;
}

interface BusinessType {
  id: string;
  name: string;
  fullName: string;
  description: string;
  recommendedFor: string[];
}

export function FormationWizard() {
  const [location, setLocation] = useLocation();
  const search = useSearch();
  const params = new URLSearchParams(search);
  const stateParam = params.get("state");
  
  const [step, setStep] = useState(1);
  const [selectedState, setSelectedState] = useState<State | null>(US_STATES.find(s => s.abbr === stateParam) || null);
  const [selectedEntity, setSelectedEntity] = useState<BusinessType | null>(null);

  // Tool States
  const [nameSearchQuery, setNameSearchQuery] = useState("");
  const [nameAvailable, setNameAvailable] = useState<boolean | null>(null);
  const [naicCode, setNaicCode] = useState("");
  const [aiPlan, setAiPlan] = useState("");
  const [isGeneratingPlan, setIsGeneratingPlan] = useState(false);

  useEffect(() => {
    if (stateParam && !selectedState) {
      const found = US_STATES.find(s => s.abbr === stateParam);
      if (found) setSelectedState(found);
    }
  }, [stateParam, selectedState]);

  const handleStateSelect = (s: State) => {
    setSelectedState(s);
    setStep(2);
  };

  const handleEntitySelect = (e: BusinessType) => {
    setSelectedEntity(e);
    setStep(3);
  };

  const checkNameAvailability = () => {
    setTimeout(() => setNameAvailable(Math.random() > 0.3), 800);
  };

  const generateAiPlan = () => {
    setIsGeneratingPlan(true);
    setTimeout(() => {
      setAiPlan(`Strategic roadmap for ${selectedEntity?.name} in ${selectedState?.name}:\n\n1. Market Positioning: Leverage local tax incentives.\n2. Branding: Focus on trust and community presence.\n3. Compliance: Prioritize initial filing.`);
      setIsGeneratingPlan(false);
    }, 1500);
  };

  const totalSteps = 4;
  const progress = (step / totalSteps) * 100;

  return (
    <div className="max-w-6xl mx-auto px-4 py-12">
      <div className="mb-10 max-w-3xl mx-auto">
        <div className="flex items-center justify-between mb-6">
          <Button 
            variant="ghost" 
            size="sm"
            onClick={() => step > 1 ? setStep(step - 1) : setLocation('/')}
            className="text-slate-500 hover:text-slate-900 -ml-2"
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            {step === 1 ? "Home" : "Back"}
          </Button>
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Step {step} of {totalSteps}
          </div>
        </div>
        <div className="h-1 w-full bg-slate-100 rounded-full overflow-hidden">
          <motion.div 
            initial={{ width: 0 }} 
            animate={{ width: `${progress}%` }} 
            className="h-full bg-brand-600 rounded-full"
            transition={{ type: "spring", stiffness: 100, damping: 20 }}
          />
        </div>
      </div>

      <AnimatePresence mode="wait">
        {step === 1 && (
          <motion.div
            key="step1"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="max-w-4xl mx-auto text-center"
          >
            <h1 className="text-3xl md:text-4xl font-heading font-bold mb-4 text-slate-900">Select Formation State</h1>
            <p className="text-slate-500 mb-10 text-lg">Where will your business be physically located?</p>
            
            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3 text-left">
              {US_STATES.map((state) => (
                <button
                  key={state.abbr}
                  onClick={() => handleStateSelect(state)}
                  className={`group p-3 rounded-xl border transition-all duration-200 ${
                    selectedState?.abbr === state.abbr 
                      ? "border-brand-500 bg-brand-50 shadow-inner" 
                      : "border-slate-100 bg-white hover:border-brand-300 hover:shadow-md hover:-translate-y-0.5"
                  }`}
                >
                  <div className="font-bold text-slate-700 group-hover:text-slate-900">{state.name}</div>
                  <div className="text-xs text-slate-400 font-mono mt-1">{state.abbr}</div>
                </button>
              ))}
            </div>
          </motion.div>
        )}

        {step === 2 && (
          <motion.div
            key="step2"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="max-w-5xl mx-auto"
          >
            <div className="text-center mb-10">
              <Badge variant="secondary" className="mb-4 px-3 py-1 bg-slate-100 text-slate-600">
                Launching in {selectedState?.name}
              </Badge>
              <h1 className="text-3xl md:text-4xl font-heading font-bold mb-4 text-slate-900">Select Entity Type</h1>
              <p className="text-slate-500 text-lg max-w-2xl mx-auto">
                Each structure has different implications for liability and taxation.
              </p>
            </div>

            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {BUSINESS_TYPES.map((type) => (
                <div 
                  key={type.id}
                  onClick={() => handleEntitySelect(type)}
                  className={`cursor-pointer group relative p-6 rounded-2xl border transition-all duration-300 bg-white hover:shadow-xl ${
                    selectedEntity?.id === type.id 
                      ? "border-brand-500 ring-2 ring-brand-100" 
                      : "border-slate-100 hover:border-brand-200"
                  }`}
                >
                  <div className="w-12 h-12 rounded-xl bg-slate-50 flex items-center justify-center text-slate-600 mb-6 group-hover:bg-brand-50 group-hover:text-brand-600 transition-colors">
                    {type.id === 'llc' && <Shield className="h-6 w-6" />}
                    {type.id === 'sole-prop' && <Briefcase className="h-6 w-6" />}
                    {type.id.includes('corp') && <Building className="h-6 w-6" />}
                    {type.id === 'non-profit' && <Globe className="h-6 w-6" />}
                    {type.id === 'holding' && <LayoutDashboard className="h-6 w-6" />}
                  </div>
                  
                  <h3 className="text-xl font-bold text-slate-900 mb-1">{type.name}</h3>
                  <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-4">{type.fullName}</p>
                  
                  <p className="text-slate-600 text-sm mb-6 leading-relaxed">
                    {type.description}
                  </p>
                  
                  <div className="flex flex-wrap gap-2 mt-auto">
                    {type.recommendedFor.map(rec => (
                      <span key={rec} className="text-[10px] font-medium bg-slate-50 text-slate-500 px-2 py-1 rounded-md border border-slate-100">
                        {rec}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </motion.div>
        )}

        {step === 3 && (
          <motion.div
            key="step3"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
          >
            <div className="flex justify-center mb-8">
               <div className="inline-flex items-center gap-2 px-4 py-2 bg-white rounded-full border border-slate-200 shadow-sm text-sm font-medium text-slate-600">
                <span>{selectedState?.name}</span>
                <ChevronRight className="h-3 w-3 text-slate-300" />
                <span className="text-brand-600">{selectedEntity?.name}</span>
              </div>
            </div>

            <div className="grid lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-8">
                <Tabs defaultValue="guide" className="w-full">
                  <TabsList className="w-full bg-slate-100/50 p-1 rounded-xl mb-8">
                    <TabsTrigger value="guide" className="w-1/2 rounded-lg data-[state=active]:bg-white data-[state=active]:shadow-sm">Formation Guide</TabsTrigger>
                    <TabsTrigger value="tools" className="w-1/2 rounded-lg data-[state=active]:bg-white data-[state=active]:shadow-sm">Smart Tools</TabsTrigger>
                  </TabsList>
                  
                  <TabsContent value="guide" className="space-y-4">
                    {[
                      { title: "Name Search", desc: `Verify availability in ${selectedState?.name}.`, icon: SearchIcon, action: "Search" },
                      { title: "Registered Agent", desc: "Required for legal correspondence.", icon: MapPin, action: "Find Agent" },
                      { title: "File Articles", desc: "Submit official documents.", icon: FileText, action: "Draft Filing" },
                      { title: "Get EIN", desc: "Federal Tax ID from IRS.", icon: Shield, action: "Apply" },
                      { title: "Operating Agreement", desc: "Internal governance rules.", icon: FileText, action: "Draft" },
                    ].map((item, i) => (
                      <div key={i} className="group flex items-center gap-6 p-5 rounded-2xl bg-white border border-slate-100 hover:border-brand-200 hover:shadow-lg transition-all duration-300">
                        <div className="flex-shrink-0 w-10 h-10 rounded-xl bg-slate-50 flex items-center justify-center text-slate-400 font-bold group-hover:bg-brand-50 group-hover:text-brand-600 transition-colors">
                          <item.icon className="h-5 w-5" />
                        </div>
                        <div className="flex-1">
                          <h3 className="font-bold text-slate-900 text-lg">{item.title}</h3>
                          <p className="text-slate-500 text-sm">{item.desc}</p>
                        </div>
                        <Button variant="outline" className="rounded-xl border-slate-200 group-hover:border-brand-200 group-hover:text-brand-700">
                          {item.action}
                        </Button>
                      </div>
                    ))}
                  </TabsContent>

                  <TabsContent value="tools" className="space-y-6">
                     <div className="grid md:grid-cols-2 gap-6">
                        <Card className="md:col-span-2 border-slate-100 shadow-sm">
                          <CardHeader>
                            <CardTitle className="flex items-center gap-2 text-lg">
                              <SearchIcon className="h-5 w-5 text-brand-600" />
                              Name Availability
                            </CardTitle>
                          </CardHeader>
                          <CardContent>
                            <div className="flex gap-2 mb-4">
                              <Input 
                                placeholder="Business Name" 
                                className="bg-slate-50 border-slate-200"
                                value={nameSearchQuery}
                                onChange={(e) => {
                                  setNameSearchQuery(e.target.value);
                                  setNameAvailable(null);
                                }}
                              />
                              <Button onClick={checkNameAvailability} disabled={!nameSearchQuery} className="bg-brand-600 hover:bg-brand-700 text-white">Check</Button>
                            </div>
                            {nameAvailable !== null && (
                              <div className={`p-3 rounded-lg flex items-center gap-2 text-sm font-medium ${nameAvailable ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
                                {nameAvailable ? <Check className="h-4 w-4" /> : <Shield className="h-4 w-4" />}
                                {nameAvailable ? "Available for registration" : "Name unavailable"}
                              </div>
                            )}
                          </CardContent>
                        </Card>

                        <Card className="border-slate-100 shadow-sm">
                          <CardHeader>
                            <CardTitle className="flex items-center gap-2 text-lg">
                              <Sparkles className="h-5 w-5 text-brand-600" />
                              AI Planner
                            </CardTitle>
                          </CardHeader>
                          <CardContent>
                             {!aiPlan ? (
                               <Button onClick={generateAiPlan} disabled={isGeneratingPlan} variant="outline" className="w-full border-dashed">
                                 {isGeneratingPlan ? "Generating..." : "Generate Roadmap"}
                               </Button>
                             ) : (
                               <div className="text-sm text-slate-600 whitespace-pre-line bg-slate-50 p-3 rounded-lg border border-slate-100">
                                 {aiPlan}
                               </div>
                             )}
                          </CardContent>
                        </Card>

                        <Card className="border-slate-100 shadow-sm">
                          <CardHeader>
                            <CardTitle className="flex items-center gap-2 text-lg">
                              <Hash className="h-5 w-5 text-brand-600" />
                              NAIC Code
                            </CardTitle>
                          </CardHeader>
                          <CardContent>
                             <Select onValueChange={setNaicCode}>
                              <SelectTrigger className="bg-slate-50 border-slate-200">
                                <SelectValue placeholder="Select Industry" />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="541511">Software Dev</SelectItem>
                                <SelectItem value="541611">Consulting</SelectItem>
                                <SelectItem value="531110">Real Estate</SelectItem>
                                <SelectItem value="454110">E-Commerce</SelectItem>
                              </SelectContent>
                            </Select>
                          </CardContent>
                        </Card>
                     </div>
                  </TabsContent>
                </Tabs>
              </div>

              <div className="lg:col-span-4 space-y-6">
                <div className="bg-slate-900 rounded-2xl p-6 text-white shadow-xl shadow-slate-900/10">
                  <h3 className="font-bold text-lg mb-2">Banking Partner</h3>
                  <p className="text-slate-400 text-sm mb-6">
                    Pre-approved for {selectedState?.name} {selectedEntity?.id}s.
                  </p>
                  <Button className="w-full bg-brand-500 hover:bg-brand-400 text-white border-none h-11 rounded-xl font-medium">
                    Claim Offer
                  </Button>
                </div>

                <div className="bg-white rounded-2xl border border-slate-100 p-6 shadow-sm">
                  <h3 className="font-bold text-slate-900 mb-4">Downloads</h3>
                  <div className="space-y-3">
                    <button className="w-full flex items-center justify-between p-3 rounded-lg bg-slate-50 hover:bg-slate-100 transition-colors text-sm text-slate-600">
                      <span className="flex items-center gap-2"><FileText className="h-4 w-4" /> Guide.pdf</span>
                      <Download className="h-3 w-3" />
                    </button>
                    <button className="w-full flex items-center justify-between p-3 rounded-lg bg-slate-50 hover:bg-slate-100 transition-colors text-sm text-slate-600">
                      <span className="flex items-center gap-2"><FileText className="h-4 w-4" /> Template.docx</span>
                      <Download className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
