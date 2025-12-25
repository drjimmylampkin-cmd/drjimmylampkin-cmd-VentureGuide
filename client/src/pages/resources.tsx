import React, { useState, useMemo } from "react";
import { Layout } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FileText, ExternalLink, Search } from "lucide-react";

const RESOURCES = [
  { 
    title: "IRS Form SS-4 (EIN Application)", 
    type: "Form", 
    format: "PDF",
    url: "https://www.irs.gov/pub/irs-pdf/fss4.pdf",
    description: "Apply for an Employer Identification Number online"
  },
  { 
    title: "IRS Form W-9", 
    type: "Form", 
    format: "PDF",
    url: "https://www.irs.gov/pub/irs-pdf/fw9.pdf",
    description: "Request for Taxpayer Identification Number"
  },
  { 
    title: "SBA Business Plan Template", 
    type: "Template", 
    format: "PDF",
    url: "https://www.sba.gov/business-guide/plan-your-business/write-your-business-plan",
    description: "Free business plan guide from the Small Business Administration"
  },
  { 
    title: "SCORE Operating Agreement Template", 
    type: "Template", 
    format: "DOCX",
    url: "https://www.score.org/resource/operating-agreement-template",
    description: "Free LLC operating agreement template from SCORE"
  },
  { 
    title: "IRS Small Business Tax Guide", 
    type: "Guide", 
    format: "PDF",
    url: "https://www.irs.gov/pub/irs-pdf/p583.pdf",
    description: "Publication 583: Starting a Business and Keeping Records"
  },
  { 
    title: "State Business Registration Links", 
    type: "Guide", 
    format: "Web",
    url: "https://www.sba.gov/business-guide/launch-your-business/register-your-business",
    description: "Find your state's Secretary of State business registration"
  },
  { 
    title: "NAICS Code Lookup Tool", 
    type: "Tool", 
    format: "Web",
    url: "https://www.naics.com/search/",
    description: "Search and find the right industry code for your business"
  },
  { 
    title: "USPTO Trademark Search", 
    type: "Tool", 
    format: "Web",
    url: "https://www.uspto.gov/trademarks/search",
    description: "Search registered trademarks before naming your business"
  },
  { 
    title: "IRS Tax Calendar", 
    type: "Tool", 
    format: "Web",
    url: "https://www.irs.gov/businesses/small-businesses-self-employed/tax-calendars",
    description: "Never miss a tax deadline with the IRS tax calendar"
  },
];

export default function Resources() {
  const [searchQuery, setSearchQuery] = useState("");

  const filteredResources = useMemo(() => {
    if (!searchQuery.trim()) return RESOURCES;
    const query = searchQuery.toLowerCase();
    return RESOURCES.filter(
      (item) =>
        item.title.toLowerCase().includes(query) ||
        item.type.toLowerCase().includes(query) ||
        item.description.toLowerCase().includes(query)
    );
  }, [searchQuery]);

  return (
    <Layout>
      <div className="bg-white py-12 border-b border-slate-100">
        <div className="container mx-auto px-4">
          <h1 className="text-4xl font-heading font-bold text-slate-900 mb-4">Resource Library</h1>
          <p className="text-slate-600 text-lg max-w-2xl mb-8">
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
        {filteredResources.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-slate-500 text-lg">No resources found matching "{searchQuery}"</p>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredResources.map((item, i) => (
              <Card key={i} className="hover:shadow-md transition-shadow" data-testid={`card-resource-${i}`}>
                <CardHeader className="pb-3">
                  <div className="flex justify-between items-start">
                    <div className="p-2 bg-slate-100 rounded-lg">
                      <FileText className="h-6 w-6 text-slate-600" />
                    </div>
                    <span className="text-xs font-medium px-2 py-1 bg-brand-50 text-brand-700 rounded-full">
                      {item.type}
                    </span>
                  </div>
                  <CardTitle className="text-lg mt-4">{item.title}</CardTitle>
                  <p className="text-sm text-slate-500 mt-1">{item.description}</p>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center justify-between mt-4">
                    <span className="text-sm text-slate-500">{item.format}</span>
                    <a 
                      href={item.url} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      data-testid={`link-resource-${i}`}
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
