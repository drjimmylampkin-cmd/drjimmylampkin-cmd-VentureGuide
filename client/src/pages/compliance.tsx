import React, { useState, useMemo } from "react";
import { Layout } from "@/components/layout";
import { usePageMeta } from "@/hooks/use-page-meta";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import {
  Calendar, DollarSign, ExternalLink, Shield, FileText,
  Clock, MapPin, Loader2, AlertTriangle, Calculator, ChevronRight
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";

interface StateComplianceAPI {
  id: number;
  stateAbbr: string;
  stateName: string;
  entityTypes: string[];
  formationFeeLlc: number | null;
  formationFeeCorp: number | null;
  annualReportFee: number | null;
  annualReportDueDate: string | null;
  franchiseTaxInfo: string | null;
  sosUrl: string;
  registeredAgentCostMin: number | null;
  registeredAgentCostMax: number | null;
  filingSpeedDays: string | null;
  notes: string | null;
}

function formatFee(fee: number | null | undefined): string {
  if (fee === null || fee === undefined) return "N/A";
  if (fee === 0) return "Free";
  return `$${fee.toLocaleString()}`;
}

function parseNextDueDate(dueDateStr: string | null): string | null {
  if (!dueDateStr) return null;

  const monthDayMatch = dueDateStr.match(/(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{1,2})/i);
  if (monthDayMatch) {
    const months = ["january","february","march","april","may","june","july","august","september","october","november","december"];
    const monthIndex = months.indexOf(monthDayMatch[1].toLowerCase());
    const day = parseInt(monthDayMatch[2]);
    const now = new Date();
    let nextDate = new Date(now.getFullYear(), monthIndex, day);
    if (nextDate < now) nextDate = new Date(now.getFullYear() + 1, monthIndex, day);
    const diffMs = nextDate.getTime() - now.getTime();
    const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
    if (diffDays <= 30) return `Due in ${diffDays} days`;
    if (diffDays <= 60) return `Due in about ${Math.round(diffDays / 7)} weeks`;
    return `Due in about ${Math.round(diffDays / 30)} months`;
  }

  if (/anniversary/i.test(dueDateStr)) return "Due on your formation anniversary";
  if (/biennial/i.test(dueDateStr)) return "Due every 2 years";
  return null;
}

function getDeadlines(state: StateComplianceAPI, entityType: string) {
  const deadlines = [];

  const formationFee = entityType === "LLC" ? state.formationFeeLlc : state.formationFeeCorp;
  deadlines.push({
    title: `${entityType} Formation Filing`,
    feeLabel: formatFee(formationFee),
    dueDate: "One-time at formation",
    timeUntil: "Complete before operating",
    filingUrl: state.sosUrl,
    icon: FileText,
    type: "formation" as const,
  });

  if (state.annualReportFee !== null && state.annualReportFee !== undefined) {
    deadlines.push({
      title: "Annual Report",
      feeLabel: formatFee(state.annualReportFee),
      dueDate: state.annualReportDueDate || "Varies",
      timeUntil: parseNextDueDate(state.annualReportDueDate) || "Check your state's schedule",
      filingUrl: state.sosUrl,
      icon: Calendar,
      type: "recurring" as const,
    });
  }

  if (state.franchiseTaxInfo && state.franchiseTaxInfo !== "None") {
    deadlines.push({
      title: "Franchise / Business Tax",
      feeLabel: "Varies by entity",
      dueDate: state.franchiseTaxInfo,
      timeUntil: parseNextDueDate(state.franchiseTaxInfo) || "Check with your state",
      filingUrl: state.sosUrl,
      icon: DollarSign,
      type: "tax" as const,
    });
  }

  deadlines.push({
    title: "Registered Agent Renewal",
    feeLabel: state.registeredAgentCostMin
      ? `$${state.registeredAgentCostMin}–$${state.registeredAgentCostMax}/yr`
      : "Varies",
    dueDate: "Annual renewal required",
    timeUntil: "Renews annually",
    filingUrl: state.sosUrl,
    icon: Shield,
    type: "recurring" as const,
  });

  return deadlines;
}

export default function Compliance() {
  usePageMeta({
    title: "State Compliance",
    description: "Generalized state-level filing-fee, annual-report, and compliance guidance for LLCs and corporations across all 50 US states. Verify current requirements with official state and local authorities.",
    canonical: "https://ventureguide.com/compliance",
  });
  const urlParams = new URLSearchParams(window.location.search);
  const stateFromUrl = urlParams.get("state")?.toUpperCase() || "";
  const [selectedState, setSelectedState] = useState<string>(stateFromUrl);
  const [entityType, setEntityType] = useState<string>("LLC");

  const { data, isLoading, error } = useQuery<{ data: StateComplianceAPI[] }>({
    queryKey: ["/api/compliance/states"],
    queryFn: async () => {
      const res = await fetch("/api/compliance/states");
      if (!res.ok) throw new Error("Failed to load compliance data");
      return res.json();
    },
  });

  const allStates = data?.data || [];

  const validatedState = useMemo(() => {
    if (!selectedState) return "";
    return allStates.some(s => s.stateAbbr === selectedState) ? selectedState : "";
  }, [allStates, selectedState]);

  const currentState = useMemo(() =>
    allStates.find(s => s.stateAbbr === validatedState),
    [allStates, validatedState]
  );

  const deadlines = useMemo(() =>
    currentState ? getDeadlines(currentState, entityType) : [],
    [currentState, entityType]
  );

  const totalFirstYearCost = useMemo(() => {
    if (!currentState) return null;
    const formationFee = entityType === "LLC"
      ? (currentState.formationFeeLlc || 0)
      : (currentState.formationFeeCorp || 0);
    const annualReport = currentState.annualReportFee || 0;
    const agentCost = currentState.registeredAgentCostMin || 100;
    return formationFee + annualReport + agentCost;
  }, [currentState, entityType]);

  const cheapestStates = useMemo(() => {
    return [...allStates]
      .map(s => ({
        ...s,
        totalCost: (s.formationFeeLlc || 0) + (s.annualReportFee || 0) + (s.registeredAgentCostMin || 100),
      }))
      .sort((a, b) => a.totalCost - b.totalCost)
      .slice(0, 5);
  }, [allStates]);

  const popularStates = useMemo(() => {
    const popular = ["WY", "DE", "NV", "FL", "TX"];
    return allStates.filter(s => popular.includes(s.stateAbbr));
  }, [allStates]);

  return (
    <Layout>
      <div className="bg-gradient-to-b from-brand-50/50 to-white dark:from-slate-900 dark:to-slate-950 py-12 border-b border-slate-100 dark:border-slate-800">
        <div className="container mx-auto px-4 max-w-6xl">
          <div className="flex items-center gap-3 mb-2">
            <Badge variant="secondary" className="bg-brand-100 text-brand-700 dark:bg-brand-900/50 dark:text-brand-300 border-0">
              <Shield className="h-3 w-3 mr-1" />
              Compliance & Fees
            </Badge>
          </div>
          <h1 className="text-4xl font-heading font-bold text-slate-900 dark:text-white mb-4">
            State Compliance Calendar & Fee Calculator
          </h1>
          <p className="text-slate-600 dark:text-slate-400 text-lg max-w-2xl">
            Know exactly what it costs to form and maintain your business in any US state.
            Plan around possible deadlines and fees, then verify and file through official agency links.
          </p>
        </div>
      </div>

      <div className="container mx-auto px-4 max-w-6xl py-10">
        {isLoading && (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="h-8 w-8 animate-spin text-brand-600" />
            <span className="ml-3 text-slate-500 dark:text-slate-400">Loading state data...</span>
          </div>
        )}

        {error && (
          <div className="bg-rose-50 dark:bg-rose-900/30 border border-rose-200 dark:border-rose-800 rounded-xl p-6 text-center">
            <AlertTriangle className="h-8 w-8 text-rose-500 mx-auto mb-3" />
            <p className="text-rose-800 dark:text-rose-300 font-medium">Failed to load compliance data</p>
            <p className="text-rose-600 dark:text-rose-400 text-sm mt-1">Please try again later.</p>
          </div>
        )}

        {!isLoading && !error && (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-10">
              <div>
                <label className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-2 block">Select State</label>
                <Select value={selectedState} onValueChange={setSelectedState}>
                  <SelectTrigger className="w-full h-12">
                    <SelectValue placeholder="Choose a state..." />
                  </SelectTrigger>
                  <SelectContent className="max-h-64">
                    {allStates.map((state) => (
                      <SelectItem key={state.stateAbbr} value={state.stateAbbr}>
                        {state.stateName} ({state.stateAbbr})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-2 block">Entity Type</label>
                <Select value={entityType} onValueChange={setEntityType}>
                  <SelectTrigger className="w-full h-12">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="LLC">LLC (Limited Liability Company)</SelectItem>
                    <SelectItem value="Corporation">Corporation</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {currentState && validatedState && (
              <>
                <div className="mb-8">
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="text-2xl font-heading font-bold text-slate-900 dark:text-white">
                      {currentState.stateName} — {entityType} Overview
                    </h2>
                    <a
                      href={currentState.sosUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-2 text-sm text-brand-600 dark:text-brand-400 hover:text-brand-700 font-medium"
                    >
                      <ExternalLink className="h-4 w-4" />
                      Secretary of State Website
                    </a>
                  </div>

                  {currentState.notes && (
                    <div className="bg-blue-50 dark:bg-blue-900/30 border border-blue-200 dark:border-blue-800 rounded-xl p-4 mb-6">
                      <p className="text-sm text-blue-700 dark:text-blue-300">
                        <span className="font-semibold">Note:</span> {currentState.notes}
                      </p>
                    </div>
                  )}

                  <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-8">
                    <Card className="border-slate-200 dark:border-slate-700 dark:bg-slate-800/50">
                      <CardContent className="p-4 text-center">
                        <DollarSign className="h-5 w-5 text-emerald-600 mx-auto mb-2" />
                        <p className="text-2xl font-bold text-slate-900 dark:text-white">
                          {formatFee(entityType === "LLC" ? currentState.formationFeeLlc : currentState.formationFeeCorp)}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Formation Fee</p>
                      </CardContent>
                    </Card>
                    <Card className="border-slate-200 dark:border-slate-700 dark:bg-slate-800/50">
                      <CardContent className="p-4 text-center">
                        <Calendar className="h-5 w-5 text-blue-600 mx-auto mb-2" />
                        <p className="text-2xl font-bold text-slate-900 dark:text-white">
                          {formatFee(currentState.annualReportFee)}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Annual Report Fee</p>
                      </CardContent>
                    </Card>
                    <Card className="border-slate-200 dark:border-slate-700 dark:bg-slate-800/50">
                      <CardContent className="p-4 text-center">
                        <FileText className="h-5 w-5 text-rose-600 mx-auto mb-2" />
                        <p className={`font-bold text-slate-900 dark:text-white ${currentState.franchiseTaxInfo && currentState.franchiseTaxInfo !== "None" ? "text-base" : "text-2xl"}`}>
                          {currentState.franchiseTaxInfo && currentState.franchiseTaxInfo !== "None"
                            ? "Yes"
                            : "None"}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Franchise Tax</p>
                        {currentState.franchiseTaxInfo && currentState.franchiseTaxInfo !== "None" && (
                          <p className="text-xs text-rose-600 dark:text-rose-400 mt-1 line-clamp-2">{currentState.franchiseTaxInfo}</p>
                        )}
                      </CardContent>
                    </Card>
                    <Card className="border-slate-200 dark:border-slate-700 dark:bg-slate-800/50">
                      <CardContent className="p-4 text-center">
                        <Shield className="h-5 w-5 text-purple-600 mx-auto mb-2" />
                        <p className="text-2xl font-bold text-slate-900 dark:text-white">
                          {currentState.registeredAgentCostMin && currentState.registeredAgentCostMax
                            ? `$${currentState.registeredAgentCostMin}–$${currentState.registeredAgentCostMax}`
                            : "N/A"}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Registered Agent/yr</p>
                      </CardContent>
                    </Card>
                    <Card className="border-slate-200 dark:border-slate-700 dark:bg-slate-800/50">
                      <CardContent className="p-4 text-center">
                        <Clock className="h-5 w-5 text-amber-600 mx-auto mb-2" />
                        <p className="text-2xl font-bold text-slate-900 dark:text-white text-lg">
                          {currentState.filingSpeedDays || "N/A"}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Filing Speed</p>
                      </CardContent>
                    </Card>
                  </div>

                  {totalFirstYearCost !== null && (
                    <Card className="bg-gradient-to-r from-brand-50 to-blue-50 dark:from-brand-900/30 dark:to-blue-900/30 border-brand-200 dark:border-brand-800 mb-8">
                      <CardContent className="p-6">
                        <div className="flex items-center justify-between">
                          <div>
                            <div className="flex items-center gap-2 mb-1">
                              <Calculator className="h-5 w-5 text-brand-600 dark:text-brand-400" />
                              <h3 className="font-semibold text-brand-900 dark:text-brand-200">Estimated First-Year Cost</h3>
                            </div>
                            <p className="text-sm text-brand-700 dark:text-brand-300">
                              Formation fee + annual report + registered agent (minimum)
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="text-3xl font-bold text-brand-900 dark:text-brand-200">${totalFirstYearCost.toLocaleString()}</p>
                            <p className="text-xs text-brand-600 dark:text-brand-400">+ state fees if applicable</p>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  )}
                </div>

                <div className="mb-10">
                  <h3 className="text-xl font-heading font-bold text-slate-900 dark:text-white mb-4">
                    Compliance Deadlines & Requirements
                  </h3>
                  <div className="space-y-3">
                    {deadlines.map((deadline, index) => {
                      const Icon = deadline.icon;
                      const typeColors = {
                        formation: "bg-emerald-50 border-emerald-200 text-emerald-700 dark:bg-emerald-900/30 dark:border-emerald-800 dark:text-emerald-300",
                        recurring: "bg-blue-50 border-blue-200 text-blue-700 dark:bg-blue-900/30 dark:border-blue-800 dark:text-blue-300",
                        tax: "bg-amber-50 border-amber-200 text-amber-700 dark:bg-amber-900/30 dark:border-amber-800 dark:text-amber-300",
                      };
                      const badgeColors = {
                        formation: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300",
                        recurring: "bg-blue-100 text-blue-700 dark:bg-blue-900/50 dark:text-blue-300",
                        tax: "bg-amber-100 text-amber-700 dark:bg-amber-900/50 dark:text-amber-300",
                      };
                      return (
                        <Card key={index} className={`border ${typeColors[deadline.type]}`}>
                          <CardContent className="p-4">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-3">
                                <Icon className="h-5 w-5 flex-shrink-0" />
                                <div>
                                  <p className="font-semibold">{deadline.title}</p>
                                  <p className="text-sm opacity-80">{deadline.dueDate}</p>
                                  {deadline.timeUntil && (
                                    <p className="text-xs font-medium mt-0.5 opacity-90">{deadline.timeUntil}</p>
                                  )}
                                </div>
                              </div>
                              <div className="flex items-center gap-3">
                                <Badge variant="outline" className={badgeColors[deadline.type]}>
                                  {deadline.feeLabel}
                                </Badge>
                                <Badge variant="outline" className={badgeColors[deadline.type]}>
                                  {deadline.type === "formation" ? "One-time" : "Recurring"}
                                </Badge>
                                <a
                                  href={deadline.filingUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 text-xs font-medium hover:underline"
                                >
                                  File <ExternalLink className="h-3 w-3" />
                                </a>
                              </div>
                            </div>
                          </CardContent>
                        </Card>
                      );
                    })}
                  </div>
                </div>
              </>
            )}

            {!validatedState && (
              <>
                <div className="mb-10">
                  <h3 className="text-xl font-heading font-bold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
                    <MapPin className="h-5 w-5 text-brand-600 dark:text-brand-400" />
                    Popular Formation States
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
                    {popularStates.map((state) => (
                      <Card
                        key={state.stateAbbr}
                        className="border-slate-200 dark:border-slate-700 dark:bg-slate-800/50 hover:border-brand-300 dark:hover:border-brand-600 hover:shadow-md transition-all cursor-pointer"
                        onClick={() => setSelectedState(state.stateAbbr)}
                      >
                        <CardContent className="p-4">
                          <div className="flex items-center justify-between mb-2">
                            <Badge variant="outline" className="bg-brand-50 text-brand-700 border-brand-200 dark:bg-brand-900/50 dark:text-brand-300 dark:border-brand-700 font-bold">
                              {state.stateAbbr}
                            </Badge>
                            <ChevronRight className="h-4 w-4 text-slate-400" />
                          </div>
                          <p className="font-semibold text-slate-900 dark:text-white text-sm">{state.stateName}</p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">LLC: {formatFee(state.formationFeeLlc)}</p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">Annual: {formatFee(state.annualReportFee)}</p>
                          {state.notes && (
                            <p className="text-xs text-brand-600 dark:text-brand-400 mt-2 line-clamp-2">{state.notes}</p>
                          )}
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </div>

                <div className="mb-10">
                  <h3 className="text-xl font-heading font-bold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
                    <DollarSign className="h-5 w-5 text-emerald-600" />
                    Most Affordable States (First-Year LLC Cost)
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
                    {cheapestStates.map((state, index) => (
                      <Card
                        key={state.stateAbbr}
                        className="border-slate-200 dark:border-slate-700 dark:bg-slate-800/50 hover:border-emerald-300 dark:hover:border-emerald-600 hover:shadow-md transition-all cursor-pointer"
                        onClick={() => setSelectedState(state.stateAbbr)}
                      >
                        <CardContent className="p-4">
                          <div className="flex items-center justify-between mb-2">
                            <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/50 dark:text-emerald-300 dark:border-emerald-700 font-bold">
                              #{index + 1}
                            </Badge>
                            <span className="text-lg font-bold text-emerald-700 dark:text-emerald-400">${state.totalCost}</span>
                          </div>
                          <p className="font-semibold text-slate-900 dark:text-white text-sm">{state.stateName}</p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                            Formation: {formatFee(state.formationFeeLlc)} | Annual: {formatFee(state.annualReportFee)}
                          </p>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </div>

                <Card className="bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700">
                  <CardContent className="p-6">
                    <h3 className="text-lg font-heading font-bold text-slate-900 dark:text-white mb-3">
                      How to Choose Your State
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                      <div className="space-y-2">
                        <p className="font-semibold text-slate-800 dark:text-slate-200">Start With Your Home State</p>
                        <p className="text-slate-600 dark:text-slate-400">
                          For most new businesses, forming in the state you live in is the simplest option.
                          It avoids foreign qualification fees and extra compliance.
                        </p>
                      </div>
                      <div className="space-y-2">
                        <p className="font-semibold text-slate-800 dark:text-slate-200">Consider Wyoming or Delaware</p>
                        <p className="text-slate-600 dark:text-slate-400">
                          Wyoming offers the strongest asset protection with no state income tax.
                          Delaware is the gold standard for corporations with its business-friendly courts.
                        </p>
                      </div>
                      <div className="space-y-2">
                        <p className="font-semibold text-slate-800 dark:text-slate-200">Watch for Hidden Costs</p>
                        <p className="text-slate-600 dark:text-slate-400">
                          Low formation fees can be misleading. Check annual report fees, franchise taxes,
                          and registered agent costs for the true ongoing expense.
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </>
            )}
          </>
        )}
      </div>
    </Layout>
  );
}
