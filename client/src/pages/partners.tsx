import React, { useEffect, useRef, useState } from "react";
import { Layout } from "@/components/layout";
import { usePageMeta } from "@/hooks/use-page-meta";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Check, ExternalLink, Loader2, Handshake, Shield, Landmark, CreditCard, FileText, PiggyBank, Star, Building2 } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { trackAction } from "@/lib/actions";

const CATEGORY_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  "Registered Agent": Shield,
  "Virtual Offices": Building2,
  "Banking": Landmark,
  "Business Credit": CreditCard,
  "Insurance": FileText,
  "Accounting": FileText,
  "Funding": PiggyBank,
};

const CATEGORIES = [
  "Registered Agent",
  "Virtual Offices",
  "Banking",
  "Business Credit",
  "Insurance",
  "Accounting",
  "Funding",
];

interface PartnerAPI {
  id: number;
  name: string;
  category: string;
  description: string;
  logoUrl: string | null;
  affiliateUrl: string;
  regularUrl: string;
  commissionType: string | null;
  recommended: string;
  recommendedReason: string | null;
  wizardSteps: number[] | null;
  features: string[] | null;
  active: string;
}

export default function Partners() {
  usePageMeta({
    title: "Business Partners & Services",
    description: "Discover trusted partners for registered agents, banking, insurance, accounting, and funding to support your business growth.",
    canonical: "https://ventureguide.com/partners",
  });
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const impressionsSentRef = useRef(false);

  const { data, isLoading, error } = useQuery<{ data: PartnerAPI[] }>({
    queryKey: ["/api/partners"],
    queryFn: async () => {
      const res = await fetch("/api/partners");
      if (!res.ok) throw new Error("Failed to load partners");
      return res.json();
    },
  });

  const allPartners = data?.data || [];

  useEffect(() => {
    if (impressionsSentRef.current || allPartners.length === 0) return;
    impressionsSentRef.current = true;

    allPartners.slice(0, 12).forEach((partner) => {
      fetch(`/api/partners/${partner.id}/impression`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ placement: "partners", referrerPage: "/partners" }),
      }).catch(() => undefined);
    });
  }, [allPartners]);
  const filtered = activeCategory
    ? allPartners.filter(p => p.category === activeCategory)
    : allPartners;

  const grouped = CATEGORIES
    .map(cat => ({
      category: cat,
      partners: filtered.filter(p => p.category === cat),
    }))
    .filter(g => g.partners.length > 0);

  return (
    <Layout>
      <div className="bg-slate-900 text-white py-20">
        <div className="container mx-auto px-4 text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-800 text-brand-300 text-sm font-medium mb-6 border border-slate-700">
            <Handshake className="h-4 w-4" /> Trusted Partners
          </div>
          <h1 className="text-4xl md:text-5xl font-heading font-bold mb-6">
            Recommended Partners
          </h1>
          <p className="text-slate-300 text-lg max-w-2xl mx-auto mb-8">
            Vetted services to help you launch, protect, and grow your business.
            Every partner is selected for quality, value, and reliability.
          </p>
        </div>
      </div>

      <div className="container mx-auto px-4 py-16 -mt-10">
        <div className="flex flex-wrap gap-2 mb-10 justify-center">
          <Button
            variant={activeCategory === null ? "default" : "outline"}
            size="sm"
            onClick={() => setActiveCategory(null)}
            className="rounded-full"
          >
            All ({allPartners.length})
          </Button>
          {CATEGORIES.map(cat => {
            const count = allPartners.filter(p => p.category === cat).length;
            if (count === 0) return null;
            return (
              <Button
                key={cat}
                variant={activeCategory === cat ? "default" : "outline"}
                size="sm"
                onClick={() => setActiveCategory(cat)}
                className="rounded-full"
              >
                {cat} ({count})
              </Button>
            );
          })}
        </div>

        {isLoading && (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="h-8 w-8 animate-spin text-brand-500" />
            <span className="ml-3 text-slate-500 dark:text-slate-400">Loading partners...</span>
          </div>
        )}

        {error && (
          <div className="text-center py-20">
            <p className="text-red-500">Failed to load partners. Please try again later.</p>
          </div>
        )}

        {!isLoading && !error && grouped.map(({ category, partners: catPartners }) => {
          const Icon = CATEGORY_ICONS[category] || Handshake;
          return (
            <div key={category} className="mb-12">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-10 h-10 bg-brand-50 dark:bg-brand-900/30 rounded-xl flex items-center justify-center text-brand-600 dark:text-brand-400">
                  <Icon className="h-5 w-5" />
                </div>
                <h2 className="text-2xl font-heading font-bold text-slate-900 dark:text-white">{category}</h2>
              </div>

              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                {catPartners.map((partner) => (
                  <Card key={partner.id} className={`shadow-lg relative dark:bg-slate-800/50 dark:border-slate-700 ${partner.recommended === "true" ? "border-t-4 border-t-brand-500" : ""}`}>
                    {partner.recommended === "true" && (
                      <div className="absolute top-3 right-3">
                        <Badge className="bg-brand-100 text-brand-700 border-brand-200 dark:bg-brand-900/50 dark:text-brand-300 dark:border-brand-700 gap-1">
                          <Star className="h-3 w-3 fill-brand-500" /> Recommended
                        </Badge>
                      </div>
                    )}
                    <CardHeader className="pb-2">
                      <CardTitle className="text-lg pr-24">{partner.name}</CardTitle>
                      <CardDescription className="text-sm">{partner.description}</CardDescription>
                    </CardHeader>
                    <CardContent>
                      {partner.recommendedReason && partner.recommended === "true" && (
                        <div className="bg-brand-50 dark:bg-brand-900/30 border border-brand-100 dark:border-brand-800 rounded-lg p-3 mb-4">
                          <p className="text-xs font-medium text-brand-700 dark:text-brand-300">
                            Why we recommend: {partner.recommendedReason}
                          </p>
                        </div>
                      )}

                      {partner.features && partner.features.length > 0 && (
                        <ul className="space-y-2 mb-6">
                          {partner.features.map((feat, j) => (
                            <li key={j} className="flex items-start gap-2 text-sm text-slate-600 dark:text-slate-400">
                              <Check className="h-4 w-4 text-emerald-500 mt-0.5 flex-shrink-0" />
                              {feat}
                            </li>
                          ))}
                        </ul>
                      )}

                      <a
                        href={`/api/partners/${partner.id}/redirect?ref=partners&placement=partner_card&campaign=${encodeURIComponent(partner.category)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => {
                          void trackAction({
                            actionType: "partner_click",
                            targetType: "partner",
                            targetId: String(partner.id),
                            source: "partners",
                            placement: "partner_card",
                            campaign: partner.category,
                            metadata: { partnerName: partner.name },
                          });
                        }}
                      >
                        <Button className="w-full gap-2">
                          Visit {partner.name}
                          <ExternalLink className="h-4 w-4" />
                        </Button>
                      </a>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          );
        })}

        <div className="mt-16 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-xl p-6 text-center">
          <p className="text-sm text-slate-500 dark:text-slate-400 max-w-3xl mx-auto">
            <strong>Affiliate Disclosure:</strong> Some links on this page may be affiliate links. 
            This means VentureGuide may earn a small commission if you sign up through our links, 
            at no additional cost to you. We only recommend services we have vetted and believe 
            provide genuine value for new business owners. Our recommendations are based on quality, 
            reliability, and value — not commission rates.
          </p>
        </div>
      </div>
    </Layout>
  );
}
