import React, { useState, useEffect } from "react";
import { useLocation, useSearch } from "wouter";
import { US_STATES, BUSINESS_TYPES } from "@/lib/data";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Check, ChevronRight, ArrowLeft, Building, Briefcase, 
  FileText, Shield, Globe, CreditCard, Download, ExternalLink,
  Search as SearchIcon, MapPin, Hash, Building2, Bot, Sparkles
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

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
    // Mock simulation
    setTimeout(() => setNameAvailable(Math.random() > 0.3), 800);
  };

  const generateAiPlan = () => {
    setIsGeneratingPlan(true);
    setTimeout(() => {
      setAiPlan(`Based on your selection of a ${selectedEntity?.name} in ${selectedState?.name}, here is a strategic roadmap:\n\n1. Market Positioning: Leverage local tax incentives for small businesses.\n2. Branding: Focus on trust and community presence.\n3. Compliance: Prioritize the initial filing to secure your name.`);
      setIsGeneratingPlan(false);
    }, 1500);
  };

  const totalSteps = 4;
  const progress = (step / totalSteps) * 100;

  return (
    <div className="max-w-5xl mx-auto px-4 py-12">
      <div className="mb-8">
        <div className="flex items-center justify-between mb-4">
          <Button 
            variant="ghost" 
            onClick={() => step > 1 ? setStep(step - 1) : setLocation('/')}
            className="text-slate-500 hover:text-slate-900 -ml-4"
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            {step === 1 ? "Back to Home" : "Back"}
          </Button>
          <div className="text-sm font-medium text-slate-500">
            Step {step} of {totalSteps}
          </div>
        </div>
        <Progress value={progress} className="h-2" />
      </div>

      <AnimatePresence mode="wait">
        {step === 1 && (
          <motion.div
            key="step1"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
          >
            <h1 className="text-3xl font-heading font-bold mb-2">Let's start with your location</h1>
            <p className="text-slate-600 mb-8 text-lg">Every state has unique requirements. Where will your business be based?</p>
            
            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
              {US_STATES.map((state) => (
                <button
                  key={state.abbr}
                  onClick={() => handleStateSelect(state)}
                  className={`p-3 rounded-xl border text-left transition-all ${
                    selectedState?.abbr === state.abbr 
                      ? "border-brand-600 bg-brand-50 ring-1 ring-brand-600" 
                      : "border-slate-200 hover:border-brand-300 hover:bg-slate-50"
                  }`}
                >
                  <div className="font-bold text-slate-900">{state.name}</div>
                  <div className="text-xs text-slate-500">{state.abbr}</div>
                </button>
              ))}
            </div>
          </motion.div>
        )}

        {step === 2 && (
          <motion.div
            key="step2"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
          >
            <div className="flex items-center gap-2 mb-2">
              <Badge variant="outline" className="bg-brand-50 text-brand-700 border-brand-200">
                {selectedState?.name}
              </Badge>
            </div>
            <h1 className="text-3xl font-heading font-bold mb-2">Choose your business structure</h1>
            <p className="text-slate-600 mb-8 text-lg">Select the entity type that best fits your goals. We'll guide you through the specifics for {selectedState?.name}.</p>

            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {BUSINESS_TYPES.map((type) => (
                <Card 
                  key={type.id}
                  className={`cursor-pointer transition-all hover:shadow-md border-2 ${
                    selectedEntity?.id === type.id ? "border-brand-600 bg-brand-50/30" : "border-transparent hover:border-brand-200"
                  }`}
                  onClick={() => handleEntitySelect(type)}
                >
                  <CardHeader>
                    <div className="w-10 h-10 rounded-lg bg-blue-100 flex items-center justify-center text-brand-600 mb-3">
                      {type.id === 'llc' && <Shield className="h-5 w-5" />}
                      {type.id === 'sole-prop' && <Briefcase className="h-5 w-5" />}
                      {type.id.includes('corp') && <Building className="h-5 w-5" />}
                      {type.id === 'non-profit' && <Globe className="h-5 w-5" />}
                      {type.id === 'holding' && <CreditCard className="h-5 w-5" />}
                    </div>
                    <CardTitle className="text-xl">{type.name}</CardTitle>
                    <CardDescription>{type.fullName}</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm text-slate-600 mb-4">{type.description}</p>
                    <div className="flex flex-wrap gap-2">
                      {type.recommendedFor.map(rec => (
                        <span key={rec} className="text-xs bg-slate-100 text-slate-600 px-2 py-1 rounded-full">
                          {rec}
                        </span>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </motion.div>
        )}

        {step === 3 && (
          <motion.div
            key="step3"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
          >
             <div className="flex items-center gap-2 mb-6">
              <Badge variant="outline" className="bg-brand-50 text-brand-700 border-brand-200">
                {selectedState?.name}
              </Badge>
              <ChevronRight className="h-4 w-4 text-slate-400" />
              <Badge variant="outline" className="bg-brand-50 text-brand-700 border-brand-200">
                {selectedEntity?.name}
              </Badge>
            </div>

            <div className="grid lg:grid-cols-3 gap-8">
              <div className="lg:col-span-2 space-y-8">
                
                <Tabs defaultValue="guide" className="w-full">
                  <TabsList className="grid w-full grid-cols-2">
                    <TabsTrigger value="guide">Formation Guide</TabsTrigger>
                    <TabsTrigger value="tools">Smart Tools</TabsTrigger>
                  </TabsList>
                  
                  <TabsContent value="guide" className="space-y-6 mt-6">
                    <h1 className="text-3xl font-heading font-bold">Formation Checklist</h1>
                    <div className="space-y-4">
                      {[
                        { title: "Name Search", desc: `Verify your business name availability in ${selectedState?.name}.`, icon: SearchIcon, action: "Search Name" },
                        { title: "Registered Agent", desc: "Appoint a registered agent to handle legal correspondence.", icon: MapPin, action: "Find Agent" },
                        { title: "File Articles of Organization", desc: "Submit your official formation documents to the state.", icon: FileText, action: "Draft Filing" },
                        { title: "Get EIN", desc: "Apply for your Employer Identification Number from the IRS.", icon: Shield, action: "Apply Now" },
                        { title: "Operating Agreement", desc: "Draft your internal operating rules (Crucial for LLCs).", icon: FileText, action: "Create" },
                        { title: "DUNS Number", desc: "Register for a Data Universal Numbering System ID to build credit.", icon: Hash, action: "Register" },
                      ].map((item, i) => (
                        <div key={i} className="flex gap-4 p-4 rounded-xl border border-slate-200 bg-white hover:border-brand-200 transition-colors">
                          <div className="flex-shrink-0 w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-500 font-bold text-sm">
                            {i + 1}
                          </div>
                          <div className="flex-1">
                            <h3 className="font-bold text-slate-900 flex items-center gap-2">
                              {item.title}
                              {i === 0 && <Badge className="bg-success-500 hover:bg-success-600">Free Search Tool</Badge>}
                            </h3>
                            <p className="text-slate-600 text-sm mt-1">{item.desc}</p>
                          </div>
                          <Button variant="outline" size="sm" className="self-center">
                            {item.action} <ChevronRight className="h-3 w-3 ml-1" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  </TabsContent>

                  <TabsContent value="tools" className="space-y-6 mt-6">
                     <h1 className="text-3xl font-heading font-bold">Formation Tools</h1>
                     <div className="grid gap-6">
                        
                        {/* Name Search Tool */}
                        <Card>
                          <CardHeader>
                            <CardTitle className="flex items-center gap-2">
                              <SearchIcon className="h-5 w-5 text-brand-600" />
                              Entity Name Availability
                            </CardTitle>
                            <CardDescription>Check if your name is available in {selectedState?.name} and federal trademark databases.</CardDescription>
                          </CardHeader>
                          <CardContent>
                            <div className="flex gap-2">
                              <Input 
                                placeholder="Enter desired business name" 
                                value={nameSearchQuery}
                                onChange={(e) => {
                                  setNameSearchQuery(e.target.value);
                                  setNameAvailable(null);
                                }}
                              />
                              <Button onClick={checkNameAvailability} disabled={!nameSearchQuery}>Search</Button>
                            </div>
                            {nameAvailable !== null && (
                              <motion.div 
                                initial={{ opacity: 0, y: 5 }}
                                animate={{ opacity: 1, y: 0 }}
                                className={`mt-4 p-3 rounded-md flex items-center gap-2 ${nameAvailable ? 'bg-success-50 text-success-700' : 'bg-red-50 text-red-700'}`}
                              >
                                {nameAvailable ? <Check className="h-4 w-4" /> : <Shield className="h-4 w-4" />}
                                {nameAvailable ? 
                                  `"${nameSearchQuery}" appears to be available in ${selectedState?.name}!` : 
                                  `"${nameSearchQuery}" might be taken. Try a variation.`
                                }
                              </motion.div>
                            )}
                          </CardContent>
                        </Card>

                        {/* AI Planner */}
                        <Card className="border-brand-200 bg-brand-50/50">
                          <CardHeader>
                            <CardTitle className="flex items-center gap-2">
                              <Sparkles className="h-5 w-5 text-brand-600" />
                              AI Business Planner
                            </CardTitle>
                            <CardDescription>Generate a quick strategic roadmap for your {selectedEntity?.name}.</CardDescription>
                          </CardHeader>
                          <CardContent>
                             {!aiPlan ? (
                               <Button onClick={generateAiPlan} disabled={isGeneratingPlan} className="bg-brand-600 text-white">
                                 {isGeneratingPlan ? "Generating Strategy..." : "Generate Business Plan"}
                               </Button>
                             ) : (
                               <div className="space-y-4">
                                 <div className="p-4 bg-white rounded-md border text-sm text-slate-700 whitespace-pre-line">
                                   {aiPlan}
                                 </div>
                                 <Button variant="outline" size="sm" onClick={() => setAiPlan("")}>Reset</Button>
                               </div>
                             )}
                          </CardContent>
                        </Card>

                        {/* Virtual Address Tool */}
                        <Card>
                          <CardHeader>
                            <CardTitle className="flex items-center gap-2">
                              <Building2 className="h-5 w-5 text-brand-600" />
                              Virtual Business Address
                            </CardTitle>
                            <CardDescription>Get a prestigious address in a major city to protect your privacy.</CardDescription>
                          </CardHeader>
                          <CardContent>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                              <div className="p-4 border rounded-lg bg-slate-50 hover:bg-white hover:border-brand-300 cursor-pointer transition-all">
                                <div className="font-bold text-slate-900">Premium City Center</div>
                                <div className="text-sm text-slate-500 mb-2">Downtown {selectedState?.name === "New York" ? "Manhattan" : "Business District"}</div>
                                <div className="text-xs font-mono bg-white p-1 rounded border inline-block text-slate-400">
                                  100 Main St, Suite 400
                                </div>
                                <div className="mt-3 text-brand-600 font-bold">$29/mo</div>
                              </div>
                              <div className="p-4 border rounded-lg bg-slate-50 hover:bg-white hover:border-brand-300 cursor-pointer transition-all">
                                <div className="font-bold text-slate-900">Tech Park</div>
                                <div className="text-sm text-slate-500 mb-2">Innovation District</div>
                                <div className="text-xs font-mono bg-white p-1 rounded border inline-block text-slate-400">
                                  450 Innovation Way
                                </div>
                                <div className="mt-3 text-brand-600 font-bold">$19/mo</div>
                              </div>
                            </div>
                          </CardContent>
                        </Card>

                        {/* NAIC Selection Tool */}
                         <Card>
                          <CardHeader>
                            <CardTitle className="flex items-center gap-2">
                              <Hash className="h-5 w-5 text-brand-600" />
                              NAIC Code Selector
                            </CardTitle>
                            <CardDescription>Classify your business correctly for insurance and tax purposes.</CardDescription>
                          </CardHeader>
                          <CardContent>
                             <Select onValueChange={setNaicCode}>
                              <SelectTrigger>
                                <SelectValue placeholder="Select your primary industry" />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="541511">Custom Computer Programming Services (541511)</SelectItem>
                                <SelectItem value="541611">Administrative Management Consulting (541611)</SelectItem>
                                <SelectItem value="531110">Lessors of Residential Buildings (531110)</SelectItem>
                                <SelectItem value="454110">Electronic Shopping (454110)</SelectItem>
                              </SelectContent>
                            </Select>
                            {naicCode && (
                               <div className="mt-4 text-sm text-slate-600 p-3 bg-slate-50 rounded-md">
                                 Selected Code: <span className="font-mono font-bold">{naicCode}</span>. This code will be used for your federal tax filings and insurance classification.
                               </div>
                            )}
                          </CardContent>
                        </Card>

                     </div>
                  </TabsContent>
                </Tabs>
              </div>

              <div className="space-y-6">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">Resources</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    <Button variant="outline" className="w-full justify-start h-auto py-3">
                      <Download className="h-4 w-4 mr-2" />
                      <div className="text-left">
                        <div className="font-medium">Formation Guide</div>
                        <div className="text-xs text-slate-500">PDF • 2.4 MB</div>
                      </div>
                    </Button>
                     <Button variant="outline" className="w-full justify-start h-auto py-3">
                      <Download className="h-4 w-4 mr-2" />
                      <div className="text-left">
                        <div className="font-medium">Operating Agreement</div>
                        <div className="text-xs text-slate-500">Template • DOCX</div>
                      </div>
                    </Button>
                  </CardContent>
                </Card>

                <Card className="bg-slate-900 text-white border-slate-800">
                  <CardHeader>
                    <CardTitle className="text-lg text-white">Recommended Banking</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-sm text-slate-300 mb-4">
                      Based on your {selectedEntity?.id} structure in {selectedState?.abbr}, we recommend banking partners that support online formation.
                    </div>
                    <Button className="w-full bg-success-500 hover:bg-success-600 text-white border-none">
                      View Offers
                    </Button>
                  </CardContent>
                </Card>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
