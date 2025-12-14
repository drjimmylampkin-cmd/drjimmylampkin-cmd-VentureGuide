import React from "react";
import { Layout } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Download, FileText, ExternalLink, Search } from "lucide-react";

export default function Resources() {
  return (
    <Layout>
      <div className="bg-white py-12 border-b border-slate-100">
        <div className="container mx-auto px-4">
          <h1 className="text-4xl font-heading font-bold text-slate-900 mb-4">Resource Library</h1>
          <p className="text-slate-600 text-lg max-w-2xl mb-8">
            Download official forms, templates, and guides to help you manage your business compliance and growth.
          </p>
          
          <div className="relative max-w-lg">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400 h-5 w-5" />
            <Input className="pl-10" placeholder="Search resources..." />
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 py-12">
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[
            { title: "Operating Agreement Template", type: "Template", format: "DOCX" },
            { title: "IRS Form SS-4 (EIN Application)", type: "Form", format: "PDF" },
            { title: "Corporate Bylaws Template", type: "Template", format: "DOCX" },
            { title: "Meeting Minutes Template", type: "Template", format: "DOCX" },
            { title: "Business Plan Guide", type: "Guide", format: "PDF" },
            { title: "State Compliance Checklist", type: "Checklist", format: "PDF" },
          ].map((item, i) => (
            <Card key={i} className="hover:shadow-md transition-shadow">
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
              </CardHeader>
              <CardContent>
                <div className="flex items-center justify-between mt-4">
                  <span className="text-sm text-slate-500">{item.format}</span>
                  <Button variant="outline" size="sm" className="gap-2">
                    <Download className="h-4 w-4" /> Download
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </Layout>
  );
}
