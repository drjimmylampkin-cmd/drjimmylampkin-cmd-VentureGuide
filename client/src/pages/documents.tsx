import React, { useState, useMemo } from "react";
import { Layout } from "@/components/layout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import {
  FileText, Lock, ArrowLeft, Download, Loader2, AlertTriangle,
  Crown, ChevronRight, ScrollText, FileCheck, ShieldCheck
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";

interface InputField {
  name: string;
  label: string;
  type: "text" | "textarea" | "select" | "number";
  placeholder?: string;
  required: boolean;
  options?: string[];
}

interface DocumentTemplate {
  id: number;
  slug: string;
  name: string;
  description: string;
  category: string;
  proOnly: string;
  inputFields: InputField[];
}

const CATEGORY_ICONS: Record<string, React.ElementType> = {
  Formation: ScrollText,
  Contracts: FileCheck,
};

export default function Documents() {
  const [selectedTemplate, setSelectedTemplate] = useState<DocumentTemplate | null>(null);
  const [formValues, setFormValues] = useState<Record<string, string>>({});
  const [generatedDoc, setGeneratedDoc] = useState<{ content: string; title: string } | null>(null);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [proError, setProError] = useState(false);

  const { data, isLoading, isError } = useQuery<{ data: DocumentTemplate[] }>({
    queryKey: ["/api/documents/types"],
    queryFn: async () => {
      const res = await fetch("/api/documents/types");
      if (!res.ok) throw new Error("Failed to load document types");
      return res.json();
    },
  });

  const templates = data?.data || [];
  const groupedTemplates = useMemo(() => {
    const groups: Record<string, DocumentTemplate[]> = {};
    templates.forEach(t => {
      if (!groups[t.category]) groups[t.category] = [];
      groups[t.category].push(t);
    });
    return groups;
  }, [templates]);

  const handleSelectTemplate = (template: DocumentTemplate) => {
    setSelectedTemplate(template);
    setFormValues({});
    setGeneratedDoc(null);
    setError(null);
    setProError(false);
  };

  const handleBack = () => {
    setSelectedTemplate(null);
    setFormValues({});
    setGeneratedDoc(null);
    setError(null);
    setProError(false);
  };

  const handleInputChange = (fieldName: string, value: string) => {
    setFormValues(prev => ({ ...prev, [fieldName]: value }));
  };

  const handleGenerate = async () => {
    if (!selectedTemplate) return;

    const missingRequired = selectedTemplate.inputFields
      .filter(f => f.required && (!formValues[f.name] || formValues[f.name].trim() === ""));
    if (missingRequired.length > 0) {
      setError(`Please fill in: ${missingRequired.map(f => f.label).join(", ")}`);
      return;
    }

    setGenerating(true);
    setError(null);
    setProError(false);

    try {
      const storedUser = localStorage.getItem("ventureguide_user");
      const userId = storedUser ? JSON.parse(storedUser)?.id : undefined;
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (userId) headers["x-user-id"] = userId;

      const res = await fetch("/api/documents/generate", {
        method: "POST",
        headers,
        body: JSON.stringify({
          templateSlug: selectedTemplate.slug,
          inputs: formValues,
        }),
      });

      const result = await res.json();

      if (!res.ok) {
        if (result.proRequired) {
          setProError(true);
          setError(result.message);
        } else {
          setError(result.error || "Failed to generate document");
        }
        return;
      }

      setGeneratedDoc(result.data);
    } catch {
      setError("Failed to generate document. Please try again.");
    } finally {
      setGenerating(false);
    }
  };

  const handleDownload = () => {
    if (!generatedDoc) return;
    const blob = new Blob([generatedDoc.content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${generatedDoc.title.replace(/[^a-zA-Z0-9\s-]/g, "").replace(/\s+/g, "_")}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <Layout>
      <div className="bg-gradient-to-b from-brand-50/50 to-white py-12 border-b border-slate-100">
        <div className="container mx-auto px-4 max-w-6xl">
          <div className="flex items-center gap-3 mb-2">
            <Badge variant="secondary" className="bg-brand-100 text-brand-700 border-0">
              <FileText className="h-3 w-3 mr-1" />
              Document Generator
            </Badge>
          </div>
          <h1 className="text-4xl font-heading font-bold text-slate-900 mb-4">
            Business Document Generator
          </h1>
          <p className="text-slate-600 text-lg max-w-2xl">
            Generate professional business documents powered by AI. Operating agreements, bylaws,
            contracts, and more — customized for your business.
          </p>
        </div>
      </div>

      <div className="container mx-auto px-4 max-w-6xl py-10">
        {isLoading && (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="h-8 w-8 animate-spin text-brand-600" />
            <span className="ml-3 text-slate-500">Loading document types...</span>
          </div>
        )}

        {isError && (
          <div className="bg-red-50 border border-red-200 rounded-xl p-6 text-center">
            <AlertTriangle className="h-8 w-8 text-red-500 mx-auto mb-3" />
            <p className="text-red-800 font-medium">Failed to load document templates</p>
            <p className="text-red-600 text-sm mt-1">Please try refreshing the page.</p>
          </div>
        )}

        {!isLoading && !isError && !selectedTemplate && !generatedDoc && (
          <>
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 mb-8">
              <div className="flex items-start gap-3">
                <ShieldCheck className="h-5 w-5 text-amber-600 mt-0.5 flex-shrink-0" />
                <div>
                  <p className="text-sm font-semibold text-amber-800">Important Notice</p>
                  <p className="text-sm text-amber-700 mt-1">
                    These documents are AI-generated templates for informational purposes only. They do not
                    constitute legal advice. Always consult a qualified attorney before using any document
                    for legal or business purposes.
                  </p>
                </div>
              </div>
            </div>

            {Object.entries(groupedTemplates).map(([category, categoryTemplates]) => {
              const CategoryIcon = CATEGORY_ICONS[category] || FileText;
              return (
                <div key={category} className="mb-10">
                  <h2 className="text-xl font-heading font-bold text-slate-900 mb-4 flex items-center gap-2">
                    <CategoryIcon className="h-5 w-5 text-brand-600" />
                    {category} Documents
                  </h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {categoryTemplates.map((template) => (
                      <Card
                        key={template.slug}
                        className={`border-slate-200 hover:border-brand-300 hover:shadow-md transition-all cursor-pointer ${
                          template.proOnly === "true" ? "relative" : ""
                        }`}
                        onClick={() => handleSelectTemplate(template)}
                      >
                        <CardContent className="p-6">
                          <div className="flex items-start justify-between mb-3">
                            <div className="flex items-center gap-2">
                              <FileText className="h-5 w-5 text-brand-600" />
                              <h3 className="font-semibold text-slate-900">{template.name}</h3>
                            </div>
                            <div className="flex items-center gap-2">
                              {template.proOnly === "true" ? (
                                <Badge className="bg-gradient-to-r from-amber-500 to-orange-500 text-white border-0">
                                  <Crown className="h-3 w-3 mr-1" />
                                  Pro
                                </Badge>
                              ) : (
                                <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200">
                                  Free
                                </Badge>
                              )}
                              <ChevronRight className="h-4 w-4 text-slate-400" />
                            </div>
                          </div>
                          <p className="text-sm text-slate-600">{template.description}</p>
                          <p className="text-xs text-slate-400 mt-3">
                            {template.inputFields.filter(f => f.required).length} required fields
                          </p>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </div>
              );
            })}
          </>
        )}

        {selectedTemplate && !generatedDoc && (
          <div>
            <Button
              variant="ghost"
              onClick={handleBack}
              className="mb-6 text-slate-600 hover:text-slate-900"
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to document types
            </Button>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              <div className="lg:col-span-2">
                <Card className="border-slate-200">
                  <CardContent className="p-6">
                    <div className="flex items-center gap-3 mb-6">
                      <FileText className="h-6 w-6 text-brand-600" />
                      <div>
                        <h2 className="text-xl font-heading font-bold text-slate-900">
                          {selectedTemplate.name}
                        </h2>
                        <p className="text-sm text-slate-500">{selectedTemplate.description}</p>
                      </div>
                      {selectedTemplate.proOnly === "true" && (
                        <Badge className="bg-gradient-to-r from-amber-500 to-orange-500 text-white border-0 ml-auto">
                          <Crown className="h-3 w-3 mr-1" />
                          Pro
                        </Badge>
                      )}
                    </div>

                    <div className="space-y-5">
                      {selectedTemplate.inputFields.map((field) => (
                        <div key={field.name}>
                          <label className="text-sm font-medium text-slate-700 mb-1.5 block">
                            {field.label}
                            {field.required && <span className="text-rose-500 ml-1">*</span>}
                          </label>

                          {field.type === "text" && (
                            <Input
                              placeholder={field.placeholder}
                              value={formValues[field.name] || ""}
                              onChange={(e) => handleInputChange(field.name, e.target.value)}
                            />
                          )}

                          {field.type === "number" && (
                            <Input
                              type="number"
                              placeholder={field.placeholder}
                              value={formValues[field.name] || ""}
                              onChange={(e) => handleInputChange(field.name, e.target.value)}
                            />
                          )}

                          {field.type === "textarea" && (
                            <Textarea
                              placeholder={field.placeholder}
                              value={formValues[field.name] || ""}
                              onChange={(e) => handleInputChange(field.name, e.target.value)}
                              rows={3}
                            />
                          )}

                          {field.type === "select" && field.options && (
                            <Select
                              value={formValues[field.name] || ""}
                              onValueChange={(value) => handleInputChange(field.name, value)}
                            >
                              <SelectTrigger>
                                <SelectValue placeholder={`Select ${field.label.toLowerCase()}...`} />
                              </SelectTrigger>
                              <SelectContent>
                                {field.options.map((opt) => (
                                  <SelectItem key={opt} value={opt}>{opt}</SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          )}
                        </div>
                      ))}
                    </div>

                    {error && (
                      <div className={`mt-6 p-4 rounded-xl border ${proError ? "bg-amber-50 border-amber-200" : "bg-rose-50 border-rose-200"}`}>
                        <div className="flex items-start gap-3">
                          {proError ? (
                            <Lock className="h-5 w-5 text-amber-600 mt-0.5 flex-shrink-0" />
                          ) : (
                            <AlertTriangle className="h-5 w-5 text-rose-500 mt-0.5 flex-shrink-0" />
                          )}
                          <div>
                            <p className={`text-sm font-medium ${proError ? "text-amber-800" : "text-rose-800"}`}>
                              {error}
                            </p>
                            {proError && (
                              <Link href="/pricing">
                                <Button size="sm" className="mt-3 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white">
                                  <Crown className="h-3 w-3 mr-1" />
                                  Upgrade to Pro
                                </Button>
                              </Link>
                            )}
                          </div>
                        </div>
                      </div>
                    )}

                    <Button
                      onClick={handleGenerate}
                      disabled={generating}
                      className="w-full mt-6 bg-brand-600 hover:bg-brand-700"
                      size="lg"
                    >
                      {generating ? (
                        <>
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                          Generating document...
                        </>
                      ) : (
                        <>
                          <FileText className="h-4 w-4 mr-2" />
                          Generate Document
                        </>
                      )}
                    </Button>
                  </CardContent>
                </Card>
              </div>

              <div className="lg:col-span-1">
                <Card className="border-slate-200 sticky top-24">
                  <CardContent className="p-6">
                    <h3 className="font-semibold text-slate-900 mb-3">What you'll get</h3>
                    <ul className="space-y-2 text-sm text-slate-600">
                      <li className="flex items-start gap-2">
                        <FileCheck className="h-4 w-4 text-brand-600 mt-0.5 flex-shrink-0" />
                        Complete, formatted document
                      </li>
                      <li className="flex items-start gap-2">
                        <FileCheck className="h-4 w-4 text-brand-600 mt-0.5 flex-shrink-0" />
                        Customized with your details
                      </li>
                      <li className="flex items-start gap-2">
                        <FileCheck className="h-4 w-4 text-brand-600 mt-0.5 flex-shrink-0" />
                        State-appropriate language
                      </li>
                      <li className="flex items-start gap-2">
                        <FileCheck className="h-4 w-4 text-brand-600 mt-0.5 flex-shrink-0" />
                        Downloadable text file
                      </li>
                      <li className="flex items-start gap-2">
                        <FileCheck className="h-4 w-4 text-brand-600 mt-0.5 flex-shrink-0" />
                        Signature blocks included
                      </li>
                    </ul>

                    <div className="mt-6 p-3 bg-slate-50 rounded-lg">
                      <p className="text-xs text-slate-500">
                        Documents are generated using AI and are provided as templates.
                        Always have important documents reviewed by a licensed attorney.
                      </p>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          </div>
        )}

        {generatedDoc && (
          <div>
            <Button
              variant="ghost"
              onClick={handleBack}
              className="mb-6 text-slate-600 hover:text-slate-900"
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              Generate another document
            </Button>

            <Card className="border-slate-200 mb-6">
              <CardContent className="p-6">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <FileText className="h-6 w-6 text-brand-600" />
                    <h2 className="text-xl font-heading font-bold text-slate-900">
                      {generatedDoc.title}
                    </h2>
                  </div>
                  <Button onClick={handleDownload} className="bg-brand-600 hover:bg-brand-700">
                    <Download className="h-4 w-4 mr-2" />
                    Download
                  </Button>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-8 font-mono text-sm leading-relaxed whitespace-pre-wrap max-h-[600px] overflow-y-auto">
                  {generatedDoc.content}
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </Layout>
  );
}
