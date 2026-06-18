import React, { useState, useMemo } from "react";
import { Layout } from "@/components/layout";
import { usePageMeta } from "@/hooks/use-page-meta";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FileText, ExternalLink, Search, Loader2 } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { trackAction } from "@/lib/actions";

interface ResourceAPI {
  id: number;
  title: string;
  type: string;
  format: string;
  description: string;
  url: string;
  sourceAuthority: string | null;
  active: string;
}

export default function Resources() {
  usePageMeta({
    title: "Business Resources",
    description: "Browse curated business guides, templates, and tools to help you start, grow, and manage your business in any US state.",
    canonical: "https://ventureguide.com/resources",
  });
  const [searchQuery, setSearchQuery] = useState("");

  const { data, isLoading, error } = useQuery<{ data: ResourceAPI[] }>({
    queryKey: ["/api/resources"],
    queryFn: async () => {
      const res = await fetch("/api/resources");
      if (!res.ok) throw new Error("Failed to load resources");
      return res.json();
    },
  });

  const allResources = data?.data || [];

  const filteredResources = useMemo(() => {
    if (!searchQuery.trim()) return allResources;
    const query = searchQuery.toLowerCase();
    return allResources.filter(
      (item) =>
        item.title.toLowerCase().includes(query) ||
        item.type.toLowerCase().includes(query) ||
        item.description.toLowerCase().includes(query)
    );
  }, [searchQuery, allResources]);

  return (
    <Layout>
      <div className="bg-white dark:bg-slate-900 py-12 border-b border-slate-100 dark:border-slate-800">
        <div className="container mx-auto px-4">
          <h1 className="text-4xl font-heading font-bold text-slate-900 dark:text-white mb-4">Resource Library</h1>
          <p className="text-slate-600 dark:text-slate-400 text-lg max-w-2xl mb-8">
            Official forms, templates, and guides from trusted sources like the IRS, SBA, and SCORE to help you start and manage your business.
          </p>
          
          <div className="relative max-w-lg">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400 h-5 w-5" />
            <Input 
              className="pl-10" 
              placeholder="Search resources..." 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              data-testid="input-search-resources"
            />
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 py-12">
        {isLoading && (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="h-8 w-8 animate-spin text-brand-500" />
            <span className="ml-3 text-slate-500 dark:text-slate-400">Loading resources...</span>
          </div>
        )}

        {error && (
          <div className="text-center py-20">
            <p className="text-red-500">Failed to load resources. Please try again later.</p>
          </div>
        )}

        {!isLoading && !error && filteredResources.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-slate-500 dark:text-slate-400 text-lg">No resources found matching "{searchQuery}"</p>
          </div>
        ) : !isLoading && !error && (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredResources.map((item, i) => (
              <Card key={item.id} className="hover:shadow-md transition-shadow dark:bg-slate-800/50 dark:border-slate-700" data-testid={`card-resource-${i}`}>
                <CardHeader className="pb-3">
                  <div className="flex justify-between items-start">
                    <div className="p-2 bg-slate-100 dark:bg-slate-700 rounded-lg">
                      <FileText className="h-6 w-6 text-slate-600 dark:text-slate-400" />
                    </div>
                    <span className="text-xs font-medium px-2 py-1 bg-brand-50 dark:bg-brand-900/50 text-brand-700 dark:text-brand-300 rounded-full">
                      {item.type}
                    </span>
                  </div>
                  <CardTitle className="text-lg mt-4">{item.title}</CardTitle>
                  <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">{item.description}</p>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center justify-between mt-4">
                    <span className="text-sm text-slate-500 dark:text-slate-400">{item.format}</span>
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      data-testid={`link-resource-${i}`}
                      onClick={() => {
                        void trackAction({
                          actionType: "resource_click",
                          targetType: "resource",
                          targetId: String(item.id),
                          source: "resources",
                          placement: "resource_card",
                          campaign: item.type,
                          metadata: { href: item.url, format: item.format },
                        });
                      }}
                    >
                      <Button variant="outline" size="sm" className="gap-2">
                        <ExternalLink className="h-4 w-4" /> Open
                      </Button>
                    </a>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </Layout>
  );
}
