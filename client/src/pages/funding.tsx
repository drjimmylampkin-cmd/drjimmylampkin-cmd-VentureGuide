import React, { useState } from "react";
import { Layout } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Check, CreditCard, DollarSign, PieChart, Landmark, ExternalLink, Loader2, Sparkles, TrendingUp, Gift, Zap, Users, Globe, Lock, Crown } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { useSubscription } from "@/lib/useSubscription";

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  landmark: Landmark,
  "credit-card": CreditCard,
  "pie-chart": PieChart,
  dollar: DollarSign,
};

const CATEGORY_CONFIG: Record<string, { label: string; icon: React.ComponentType<{ className?: string }> }> = {
  banking: { label: "Banking", icon: Landmark },
  credit: { label: "Credit Cards", icon: CreditCard },
  loans: { label: "Loans", icon: PieChart },
  grants: { label: "Grants & Mentorship", icon: Gift },
  fintech: { label: "Fintech", icon: Zap },
  alternative: { label: "Alternative Funding", icon: TrendingUp },
  minority: { label: "Minority-Owned Banks", icon: Users },
  international: { label: "International Banks", icon: Globe },
  "intl-alternative": { label: "Int'l Alternative Funding", icon: Sparkles },
};

const CATEGORY_ORDER = ["banking", "credit", "loans", "grants", "fintech", "alternative", "minority", "international", "intl-alternative"];

interface FundingOptionAPI {
  id: number;
  name: string;
  category: string;
  iconType: string;
  description: string;
  features: string[];
  ctaText: string;
  url: string;
  sourceAuthority: string | null;
  active: string;
}

interface PartnerAPI {
  id: number;
  name: string;
  category: string;
  affiliateUrl: string;
}

const FUNDING_TO_PARTNER_ALIASES: Record<string, string> = {
  "mercury business banking": "mercury",
  "relay business banking": "relay",
  "bluevine business checking": "bluevine",
  "lili business banking": "lili",
  "ramp corporate card": "ramp",
  "brex business credit": "brex",
  "sba microloans": "sba microloans",
  "kiva 0% interest loans": "kiva",
  "nav business financing": "nav",
};

function findMatchingPartnerId(fundingName: string, partners: PartnerAPI[]): number | null {
  const lower = fundingName.toLowerCase();
  for (const p of partners) {
    const pLower = p.name.toLowerCase();
    if (lower === pLower) return p.id;
    if (lower.startsWith(pLower) || pLower.startsWith(lower)) return p.id;
  }
  const alias = FUNDING_TO_PARTNER_ALIASES[lower];
  if (alias) {
    for (const p of partners) {
      if (p.name.toLowerCase() === alias) return p.id;
    }
  }
  return null;
}

function getAffiliateHref(item: FundingOptionAPI, partners: PartnerAPI[]): string {
  const partnerId = findMatchingPartnerId(item.name, partners);
  if (partnerId) {
    return `/api/partners/${partnerId}/redirect?ref=funding`;
  }
  return item.url;
}

const PRO_ONLY_CATEGORIES = ["minority", "international", "intl-alternative"];

export default function Funding() {
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const { isPro } = useSubscription();

  const { data, isLoading, error } = useQuery<{ data: FundingOptionAPI[] }>({
    queryKey: ["/api/funding"],
    queryFn: async () => {
      const res = await fetch("/api/funding");
      if (!res.ok) throw new Error("Failed to load funding options");
      return res.json();
    },
  });

  const { data: partnerData } = useQuery<{ data: PartnerAPI[] }>({
    queryKey: ["/api/partners"],
    queryFn: async () => {
      const res = await fetch("/api/partners");
      if (!res.ok) throw new Error("Failed to load partners");
      return res.json();
    },
  });

  const apiOptions = data?.data || [];
  const allPartners = partnerData?.data || [];

  const PRO_PLACEHOLDER_COUNTS: Record<string, number> = {
    minority: 20,
    international: 20,
    "intl-alternative": 20,
  };

  const proPlaceholders: FundingOptionAPI[] = !isPro
    ? PRO_ONLY_CATEGORIES.flatMap(cat => {
        const existing = apiOptions.filter(o => o.category === cat);
        if (existing.length > 0) return [];
        const count = PRO_PLACEHOLDER_COUNTS[cat] || 10;
        return Array.from({ length: count }, (_, i) => ({
          id: -(Object.keys(PRO_PLACEHOLDER_COUNTS).indexOf(cat) * 100 + i + 1),
          name: `${CATEGORY_CONFIG[cat]?.label || cat} Option ${i + 1}`,
          category: cat,
          iconType: "dollar",
          description: "Upgrade to Pro to unlock this funding option.",
          features: ["Premium funding option", "Pro subscribers only", "Exclusive access"],
          ctaText: "Unlock",
          url: "",
          sourceAuthority: "",
          active: "true",
        }));
      })
    : [];

  const options = [...apiOptions, ...proPlaceholders];

  const filtered = activeCategory
    ? options.filter(o => o.category === activeCategory)
    : options;

  const grouped = CATEGORY_ORDER
    .map(cat => ({
      category: cat,
      items: filtered.filter(o => o.category === cat),
    }))
    .filter(g => g.items.length > 0);

  return (
    <Layout>
      <div className="bg-slate-900 text-white py-20">
        <div className="container mx-auto px-4 text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-800 text-brand-300 text-sm font-medium mb-6 border border-slate-700">
            <DollarSign className="h-4 w-4" /> Capital & Banking
          </div>
          <h1 className="text-4xl md:text-5xl font-heading font-bold mb-6">
            Fund your new venture
          </h1>
          <p className="text-slate-300 text-lg max-w-2xl mx-auto mb-8">
            Trusted banking partners, business credit, and funding resources designed for new businesses.
          </p>
        </div>
      </div>

      <div className="container mx-auto px-4 py-16 -mt-10">
        {isLoading && (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="h-8 w-8 animate-spin text-brand-500" />
            <span className="ml-3 text-slate-500 dark:text-slate-400">Loading funding options...</span>
          </div>
        )}

        {error && (
          <div className="text-center py-20">
            <p className="text-red-500">Failed to load funding options. Please try again later.</p>
          </div>
        )}

        {!isLoading && !error && (
          <>
            <div className="flex flex-wrap gap-2 justify-center mb-12">
              <Button
                variant={activeCategory === null ? "default" : "outline"}
                size="sm"
                className="rounded-full"
                onClick={() => setActiveCategory(null)}
              >
                All ({options.length})
              </Button>
              {CATEGORY_ORDER.map(cat => {
                const config = CATEGORY_CONFIG[cat];
                const count = options.filter(o => o.category === cat).length;
                if (count === 0) return null;
                const CatIcon = config.icon;
                const isProCat = PRO_ONLY_CATEGORIES.includes(cat);
                return (
                  <Button
                    key={cat}
                    variant={activeCategory === cat ? "default" : "outline"}
                    size="sm"
                    className="rounded-full gap-1.5"
                    onClick={() => setActiveCategory(activeCategory === cat ? null : cat)}
                  >
                    <CatIcon className="h-3.5 w-3.5" />
                    {config.label} ({count})
                    {isProCat && (
                      <Badge className="ml-1 bg-gradient-to-r from-amber-500 to-orange-500 text-white border-0 text-[10px] px-1.5 py-0">
                        <Crown className="h-2.5 w-2.5 mr-0.5" />
                        Pro
                      </Badge>
                    )}
                  </Button>
                );
              })}
            </div>

            {grouped.map(({ category, items }) => {
              const config = CATEGORY_CONFIG[category];
              const SectionIcon = config?.icon || DollarSign;
              const isProCat = PRO_ONLY_CATEGORIES.includes(category);
              const isLocked = isProCat && !isPro;

              return (
                <div key={category} className="mb-14">
                  <div className="flex items-center gap-3 mb-6">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${isProCat ? "bg-gradient-to-br from-amber-50 to-orange-50 dark:from-amber-900/30 dark:to-orange-900/30 text-amber-600 dark:text-amber-400" : "bg-brand-50 dark:bg-brand-900/30 text-brand-600 dark:text-brand-400"}`}>
                      <SectionIcon className="h-5 w-5" />
                    </div>
                    <h2 className="text-2xl font-heading font-bold text-slate-900 dark:text-white">
                      {config?.label || category}
                    </h2>
                    {isProCat && (
                      <Badge className="bg-gradient-to-r from-amber-500 to-orange-500 text-white border-0">
                        <Crown className="h-3 w-3 mr-1" />
                        Pro
                      </Badge>
                    )}
                  </div>

                  {isLocked ? (
                    <div className="relative">
                      <div className="grid md:grid-cols-3 gap-6 opacity-40 blur-[2px] pointer-events-none select-none">
                        {items.slice(0, 3).map((item) => {
                          const Icon = ICON_MAP[item.iconType] || DollarSign;
                          return (
                            <Card key={item.id} className="shadow-lg border-t-4 border-t-slate-300">
                              <CardHeader>
                                <div className="w-12 h-12 bg-slate-100 rounded-xl flex items-center justify-center text-slate-400 mb-4">
                                  <Icon className="h-6 w-6" />
                                </div>
                                <CardTitle className="text-xl">{item.name}</CardTitle>
                                <CardDescription>{item.description}</CardDescription>
                              </CardHeader>
                              <CardContent>
                                <ul className="space-y-3 mb-6">
                                  {item.features.map((feat, j) => (
                                    <li key={j} className="flex items-start gap-2 text-sm text-slate-600 dark:text-slate-400">
                                      <Check className="h-4 w-4 text-slate-400 dark:text-slate-500 mt-0.5" />
                                      {feat}
                                    </li>
                                  ))}
                                </ul>
                                <Button className="w-full gap-2" disabled>
                                  {item.ctaText}
                                </Button>
                              </CardContent>
                            </Card>
                          );
                        })}
                      </div>
                      <div className="absolute inset-0 flex items-center justify-center">
                        <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-700 p-8 text-center max-w-md mx-4">
                          <div className="w-14 h-14 bg-gradient-to-br from-amber-100 to-orange-100 dark:from-amber-900/30 dark:to-orange-900/30 rounded-2xl flex items-center justify-center mx-auto mb-4">
                            <Lock className="h-7 w-7 text-amber-600 dark:text-amber-400" />
                          </div>
                          <h3 className="text-xl font-heading font-bold text-slate-900 dark:text-white mb-2">
                            Unlock {items.length} {config?.label || category}
                          </h3>
                          <p className="text-slate-500 text-sm mb-6">
                            {category === "minority"
                              ? "Access curated minority-owned banks including Black-owned, Asian American, Hispanic, and Native American financial institutions with community-focused lending."
                              : category === "international"
                              ? "Access 20 international banks and global payment platforms for cross-border business, multi-currency accounts, and worldwide trade finance."
                              : "Access global crowdfunding, international venture capital, revenue-based financing, and alternative funding sources from around the world."}
                          </p>
                          <Link href="/pricing">
                            <Button className="bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white gap-2 px-8">
                              <Crown className="h-4 w-4" />
                              Upgrade to Pro — $9.99/mo
                            </Button>
                          </Link>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="grid md:grid-cols-3 gap-6">
                      {items.map((item) => {
                        const Icon = ICON_MAP[item.iconType] || DollarSign;
                        const href = getAffiliateHref(item, allPartners);
                        return (
                          <Card key={item.id} className={`shadow-lg border-t-4 ${isProCat ? "border-t-amber-500" : "border-t-brand-500"}`}>
                            <CardHeader>
                              <div className={`w-12 h-12 rounded-xl flex items-center justify-center mb-4 ${isProCat ? "bg-amber-50 text-amber-600" : "bg-brand-50 text-brand-600"}`}>
                                <Icon className="h-6 w-6" />
                              </div>
                              <CardTitle className="text-xl">{item.name}</CardTitle>
                              <CardDescription>{item.description}</CardDescription>
                            </CardHeader>
                            <CardContent>
                              <ul className="space-y-3 mb-6">
                                {item.features.map((feat, j) => (
                                  <li key={j} className="flex items-start gap-2 text-sm text-slate-600 dark:text-slate-400">
                                    <Check className="h-4 w-4 text-success-500 mt-0.5" />
                                    {feat}
                                  </li>
                                ))}
                              </ul>
                              <a
                                href={href}
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                <Button className="w-full gap-2">
                                  {item.ctaText}
                                  <ExternalLink className="h-4 w-4" />
                                </Button>
                              </a>
                            </CardContent>
                          </Card>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </>
        )}

        <div className="mt-16 text-center space-y-4">
          <p className="text-sm text-slate-500 max-w-2xl mx-auto">
            <strong>Affiliate Disclosure:</strong> Some links on this page may be affiliate links.
            VentureGuide may earn a small commission if you sign up through our links, at no additional
            cost to you. We only recommend services we have vetted and believe provide genuine value
            for new business owners.
          </p>
          <p className="text-sm text-slate-400">
            Looking for more services?{" "}
            <a href="/partners" className="text-brand-600 hover:text-brand-700 font-medium">
              View all recommended partners
            </a>
          </p>
        </div>
      </div>
    </Layout>
  );
}
