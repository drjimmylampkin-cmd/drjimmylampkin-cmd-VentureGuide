import React, { useEffect, useState } from "react";
import { Layout } from "@/components/layout";
import { usePageMeta } from "@/hooks/use-page-meta";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import {
  Sparkles, Loader2, ShieldCheck, AlertTriangle, Copy, Check, Building2, Lightbulb, ArrowRight, Crown, Lock
} from "lucide-react";
import { US_STATES } from "@/lib/data";
import { trackAction } from "@/lib/actions";
import { Link } from "wouter";
import { useAuth } from "@/lib/auth";
import { ProUpgradeBanner } from "@/components/ui-custom/pro-upgrade-banner";

interface NameSuggestion {
  name: string;
  risk: "low" | "medium";
  explanation: string;
}

const INDUSTRIES = [
  "Consulting", "Technology", "E-Commerce", "Real Estate", "Marketing",
  "Healthcare", "Education", "Finance", "Construction", "Logistics",
  "Food & Beverage", "Retail", "Manufacturing", "Creative Services",
  "Fitness & Wellness", "Legal Services", "Cleaning Services", "Trucking",
  "Property Management", "General Business",
];

export default function NameGenerator() {
  usePageMeta({
    title: "Business Name Generator",
    description: "Generate unique, available business name ideas powered by AI. Get state-specific suggestions and availability checks for your new company.",
    canonical: "https://ventureguide.com/name-generator",
  });
  const { user } = useAuth();
  const isPro = user ? ["admin", "developer", "pro"].includes(user.role) : false;
  const [industry, setIndustry] = useState("");
  const [keywords, setKeywords] = useState("");
  const [state, setState] = useState("");
  const [entityType, setEntityType] = useState("");
  const [nameStyle, setNameStyle] = useState("");
  const [loading, setLoading] = useState(false);
  const [names, setNames] = useState<NameSuggestion[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const [generateCount, setGenerateCount] = useState(0);
  const [serverLimit, setServerLimit] = useState(5);

  useEffect(() => {
    fetch("/api/tools/usage", { credentials: "include" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.data?.tool === "name-generator") {
          setGenerateCount(data.data.count ?? 0);
          setServerLimit(data.data.limit ?? 5);
        }
      })
      .catch(() => undefined);
  }, []);

  const handleGenerate = async () => {
    if (!industry) return;
    void trackAction({
      actionType: "tool_submit",
      targetType: "tool",
      targetId: "name-generator",
      source: "name_generator",
      placement: "generator_form",
      metadata: { industry, entityType, hasState: Boolean(state) },
    });
    setLoading(true);
    setError(null);
    setNames([]);

    try {
      const res = await fetch("/api/tools/name-generator", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          industry,
          keywords: keywords || undefined,
          state: state || undefined,
          entityType: entityType || undefined,
          nameStyle: nameStyle || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to generate names");
        return;
      }
      setNames(data.data);
      setGenerateCount(data.usage?.count ?? generateCount + 1);
      setServerLimit(data.usage?.limit ?? serverLimit);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const copyName = (name: string, index: number) => {
    navigator.clipboard.writeText(name);
    setCopiedIndex(index);
    setTimeout(() => setCopiedIndex(null), 2000);
  };

  return (
    <Layout>
      <div className="bg-gradient-to-b from-brand-50 to-white py-16">
        <div className="container mx-auto px-4 max-w-4xl">
          <div className="flex items-center gap-2 text-sm text-brand-600 font-medium mb-3">
            <Sparkles className="h-4 w-4" />
            AI Name Generator
          </div>
          <h1 className="text-4xl font-heading font-bold text-slate-900 mb-3">
            Business Name Generator
          </h1>
          <p className="text-lg text-slate-500 max-w-2xl">
            Get AI-powered business name suggestions that follow formation-friendly naming rules — low-risk, generic, and optimized for banking approval.
          </p>
        </div>
      </div>

      <div className="container mx-auto px-4 max-w-4xl py-10">
        <div className="grid md:grid-cols-3 gap-8">
          <div className="md:col-span-1">
            <Card className="border-slate-200 shadow-sm sticky top-24">
              <CardContent className="p-6 space-y-5">
                <div>
                  <Label className="text-sm font-medium text-slate-700 mb-1.5 block">Industry *</Label>
                  <Select value={industry} onValueChange={setIndustry}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select industry" />
                    </SelectTrigger>
                    <SelectContent>
                      {INDUSTRIES.map((ind) => (
                        <SelectItem key={ind} value={ind}>{ind}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label className="text-sm font-medium text-slate-700 mb-1.5 block">Keywords (optional)</Label>
                  <Input
                    placeholder="e.g. peak, summit, river"
                    value={keywords}
                    onChange={(e) => setKeywords(e.target.value)}
                  />
                  <p className="text-xs text-slate-400 mt-1">Themes or words you'd like in the name</p>
                </div>

                <div>
                  <Label className="text-sm font-medium text-slate-700 mb-1.5 block">State (optional)</Label>
                  <Select value={state} onValueChange={setState}>
                    <SelectTrigger>
                      <SelectValue placeholder="Any state" />
                    </SelectTrigger>
                    <SelectContent className="max-h-64">
                      {US_STATES.map((s) => (
                        <SelectItem key={s.abbr} value={s.name}>{s.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label className="text-sm font-medium text-slate-700 mb-1.5 block">Entity Type (optional)</Label>
                  <Select value={entityType} onValueChange={setEntityType}>
                    <SelectTrigger>
                      <SelectValue placeholder="LLC or Corp" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="LLC">LLC</SelectItem>
                      <SelectItem value="Corporation">Corporation</SelectItem>
                      <SelectItem value="Both">Both</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="relative">
                  <div className="flex items-center gap-2 mb-1.5">
                    <Label className="text-sm font-medium text-slate-700">Name Style</Label>
                    {!isPro && (
                      <Badge className="bg-brand-100 text-brand-700 border-brand-200 text-[10px] px-1.5 py-0">
                        <Crown className="h-2.5 w-2.5 mr-0.5" /> Pro
                      </Badge>
                    )}
                  </div>
                  <Select value={nameStyle} onValueChange={setNameStyle} disabled={!isPro}>
                    <SelectTrigger className={!isPro ? "opacity-60" : ""}>
                      <SelectValue placeholder={isPro ? "Select style" : "Pro only"} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="modern">Modern & Minimal</SelectItem>
                      <SelectItem value="classic">Classic & Traditional</SelectItem>
                      <SelectItem value="creative">Creative & Unique</SelectItem>
                      <SelectItem value="geographic">Geographic & Regional</SelectItem>
                    </SelectContent>
                  </Select>
                  {!isPro && (
                    <p className="text-[10px] text-slate-400 mt-1 flex items-center gap-1">
                      <Lock className="h-2.5 w-2.5" /> Upgrade to unlock name styles
                    </p>
                  )}
                </div>

                <Button
                  onClick={handleGenerate}
                  disabled={!industry || loading || (!isPro && generateCount >= serverLimit)}
                  className="w-full bg-brand-600 hover:bg-brand-700"
                  data-testid="button-generate-names"
                >
                  {loading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin mr-2" />
                      Generating...
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4 mr-2" />
                      Generate Names
                    </>
                  )}
                </Button>

                {!isPro && (
                  <div className="text-center">
                    <p className="text-xs text-slate-400">
                      {generateCount}/{serverLimit} free generations used
                    </p>
                    {generateCount >= 3 && (
                      <Link href="/pricing">
                        <span className="text-xs text-brand-600 font-medium hover:underline cursor-pointer">
                          Upgrade for unlimited
                        </span>
                      </Link>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          <div className="md:col-span-2 space-y-6">
            {!names.length && !loading && !error && (
              <div className="space-y-4">
                <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
                  <div className="flex gap-3">
                    <Lightbulb className="h-5 w-5 text-blue-600 flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold text-blue-800 mb-1">How it works</p>
                      <p className="text-sm text-blue-700">
                        Our AI generates business names optimized for formation success. Each name uses generic, professional suffixes and avoids high-risk keywords that could cause issues with banks or payment processors.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4">
                  <div className="flex gap-3">
                    <ShieldCheck className="h-5 w-5 text-emerald-600 flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold text-emerald-800 mb-2">VentureGuide Naming Rules</p>
                      <ul className="text-sm text-emerald-700 space-y-1">
                        <li>Use generic, professional suffixes (Management, Consulting, Enterprises)</li>
                        <li>Avoid names suggesting high-risk industries</li>
                        <li>Keep names broad enough for future business pivots</li>
                        <li>Choose names that are easy to spell and pronounce</li>
                      </ul>
                    </div>
                  </div>
                </div>

                <div className="text-center py-8 text-slate-400">
                  <Building2 className="h-12 w-12 mx-auto mb-3 opacity-30" />
                  <p className="text-sm">Select an industry and click Generate to get started</p>
                </div>
              </div>
            )}

            {loading && (
              <div className="flex flex-col items-center justify-center py-16">
                <Loader2 className="h-10 w-10 animate-spin text-brand-600 mb-4" />
                <p className="text-slate-500 font-medium">Generating name suggestions...</p>
                <p className="text-sm text-slate-400 mt-1">This usually takes a few seconds</p>
              </div>
            )}

            {error && (
              <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-start gap-3">
                <AlertTriangle className="h-5 w-5 text-red-500 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="font-medium text-red-800">Generation failed</p>
                  <p className="text-sm text-red-600 mt-1">{error}</p>
                </div>
              </div>
            )}

            {names.length > 0 && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-xl font-bold text-slate-900">
                    {names.length} Name Suggestions
                  </h2>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleGenerate}
                    disabled={loading || (!isPro && generateCount >= serverLimit)}
                    className="text-brand-600 border-brand-200 hover:bg-brand-50"
                  >
                    <Sparkles className="h-3.5 w-3.5 mr-1.5" />
                    Regenerate
                  </Button>
                </div>

                {names.map((suggestion, i) => (
                  <Card key={i} className="border-slate-200 hover:border-brand-300 hover:shadow-md transition-all group">
                    <CardContent className="p-5">
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1">
                          <div className="flex items-center gap-3 mb-2">
                            <h3 className="text-lg font-bold text-slate-900">{suggestion.name}</h3>
                            <Badge
                              variant="outline"
                              className={suggestion.risk === "low"
                                ? "bg-emerald-50 border-emerald-300 text-emerald-700"
                                : "bg-amber-50 border-amber-300 text-amber-700"
                              }
                            >
                              {suggestion.risk === "low" ? (
                                <><ShieldCheck className="h-3 w-3 mr-1" />Low Risk</>
                              ) : (
                                <><AlertTriangle className="h-3 w-3 mr-1" />Medium Risk</>
                              )}
                            </Badge>
                          </div>
                          <p className="text-sm text-slate-500">{suggestion.explanation}</p>
                        </div>
                        <div className="flex gap-2 flex-shrink-0">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => copyName(suggestion.name, i)}
                            className="text-slate-400 hover:text-slate-600"
                          >
                            {copiedIndex === i ? (
                              <Check className="h-4 w-4 text-emerald-500" />
                            ) : (
                              <Copy className="h-4 w-4" />
                            )}
                          </Button>
                          <Link href={`/guide?name=${encodeURIComponent(suggestion.name)}`}>
                            <Button
                              variant="outline"
                              size="sm"
                              className="text-brand-600 border-brand-200 hover:bg-brand-50"
                            >
                              Use Name
                              <ArrowRight className="h-3.5 w-3.5 ml-1" />
                            </Button>
                          </Link>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}

                <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-center">
                  <p className="text-sm text-slate-500">
                    Like a name? Click "Use Name" to start the formation wizard, or{" "}
                    <button onClick={handleGenerate} className="text-brand-600 font-medium hover:underline disabled:opacity-50" disabled={loading || (!isPro && generateCount >= serverLimit)}>
                      generate more suggestions
                    </button>.
                  </p>
                </div>

                {!isPro && (
                  <ProUpgradeBanner
                    variant="inline"
                    title="Get More with Pro"
                    description="Unlimited generations, advanced name styles, and priority AI processing."
                  />
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </Layout>
  );
}
