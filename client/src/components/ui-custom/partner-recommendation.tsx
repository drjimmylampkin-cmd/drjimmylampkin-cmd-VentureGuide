import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ExternalLink, Star, Check, Loader2 } from "lucide-react";
import { useQuery } from "@tanstack/react-query";

interface PartnerData {
  id: number;
  name: string;
  category: string;
  description: string;
  recommended: string;
  recommendedReason: string | null;
  features: string[] | null;
}

interface PartnerRecommendationProps {
  wizardStep?: number;
  category?: string;
  referrer?: string;
  maxItems?: number;
}

export function PartnerRecommendation({
  wizardStep,
  category,
  referrer = "wizard",
  maxItems = 2,
}: PartnerRecommendationProps) {
  const params = new URLSearchParams();
  if (wizardStep) params.set("wizardStep", String(wizardStep));
  if (category) params.set("category", category);
  const queryString = params.toString() ? `?${params.toString()}` : "";

  const { data, isLoading } = useQuery<{ data: PartnerData[] }>({
    queryKey: ["/api/partners", wizardStep, category],
    queryFn: async () => {
      const res = await fetch(`/api/partners${queryString}`);
      if (!res.ok) throw new Error("Failed to load");
      return res.json();
    },
    enabled: !!(wizardStep || category),
  });

  const partners = (data?.data || [])
    .sort((a, b) => (b.recommended === "true" ? 1 : 0) - (a.recommended === "true" ? 1 : 0))
    .slice(0, maxItems);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-4">
        <Loader2 className="h-4 w-4 animate-spin text-slate-400" />
      </div>
    );
  }

  if (partners.length === 0) return null;

  return (
    <div className="space-y-3" data-testid="partner-recommendations">
      <div className="flex items-center gap-2">
        <Star className="h-4 w-4 text-amber-500" />
        <span className="text-sm font-semibold text-slate-700 dark:text-slate-300">Recommended Partners</span>
      </div>
      {partners.map((partner) => (
        <Card key={partner.id} className="border-slate-200 dark:border-slate-700 dark:bg-slate-800/50 hover:border-brand-300 dark:hover:border-brand-600 transition-colors" data-testid={`card-partner-rec-${partner.id}`}>
          <CardContent className="p-4">
            <div className="flex items-start justify-between gap-3 mb-2">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="font-semibold text-sm text-slate-900 dark:text-white">{partner.name}</span>
                  {partner.recommended === "true" && (
                    <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/40 dark:text-emerald-300 dark:border-emerald-800 text-[10px] px-1.5 py-0">
                      Top Pick
                    </Badge>
                  )}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">{partner.description}</p>
              </div>
            </div>
            {partner.features && partner.features.length > 0 && (
              <div className="flex flex-wrap gap-x-3 gap-y-1 mb-3 mt-2">
                {partner.features.slice(0, 3).map((f, i) => (
                  <span key={i} className="flex items-center gap-1 text-[11px] text-slate-600 dark:text-slate-400">
                    <Check className="h-3 w-3 text-emerald-500 shrink-0" /> {f}
                  </span>
                ))}
              </div>
            )}
            <a
              href={`/api/partners/${partner.id}/redirect?ref=${referrer}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              <Button size="sm" variant="outline" className="w-full h-8 text-xs" data-testid={`button-visit-partner-${partner.id}`}>
                Learn More <ExternalLink className="h-3 w-3 ml-1.5" />
              </Button>
            </a>
          </CardContent>
        </Card>
      ))}
      <p className="text-[10px] text-slate-400 dark:text-slate-500">
        Affiliate links may earn VentureGuide a commission at no cost to you.
      </p>
    </div>
  );
}
