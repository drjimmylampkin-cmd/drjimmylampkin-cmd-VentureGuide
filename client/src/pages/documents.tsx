import React, { useState, useMemo } from "react";
import { Layout } from "@/components/layout";
import { usePageMeta } from "@/hooks/use-page-meta";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import {
  FileText, ArrowLeft, Download, Loader2, AlertTriangle,
  ChevronRight, ScrollText, FileCheck, ShieldCheck,
  Settings, DollarSign, Lock, Zap
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { trackAction } from "@/lib/actions";
import { useAuth } from "@/lib/auth";
import { stripeApi } from "@/lib/api";
import { ProUpgradeBanner } from "@/components/ui-custom/pro-upgrade-banner";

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
  Operations: Settings,
  Finance: DollarSign,
};

export default function Documents() {
  usePageMeta({
    title: "Business Documents",
    description: "Generate professional business documents including operating agreements, contracts, and financial templates — free and Pro plans available.",
    canonical: "https://ventureguide.com/documents",
  });
  const [selectedTemplate, setSelectedTemplate] = useState<DocumentTemplate | null>(null);
  const [formValues, setFormValues] = useState<Record<string, string>>({});
  const [generatedDoc, setGeneratedDoc] = useState<{ content: string; title: string } | null>(null);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [upgrading, setUpgrading] = useState(false);

  const { user } = useAuth();
  const isPro = user ? ["admin", "developer", "pro"].includes(user.role) : false;

  const handleUpgrade = async () => {
    setUpgrading(true);
    try {
      const { url } = await stripeApi.createCheckoutSession();
      if (url) window.location.href = url;
    } catch {
      setUpgrading(false);
    }
  };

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
    if (template.proOnly === "true" && !isPro) return;
    setSelectedTemplate(template);
    setFormValues({});
    setGeneratedDoc(null);
    setError(null);
  };

  const handleBack = () => {
    setSelectedTemplate(null);
    setFormValues({});
    setGeneratedDoc(null);
    setError(null);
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

    void trackAction({
      actionType: "document_generate",
      targetType: "template",
      targetId: selectedTemplate.slug,
      source: "documents",
      placement: "document_generator",
    });

    setGenerating(true);
    setError(null);

    try {
      const res = await fetch("/api/documents/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          templateSlug: selectedTemplate.slug,
          inputs: formValues,
        }),
      });

      const result = await res.json();

      if (!res.ok) {
        setError(result.error || "Failed to generate document");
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
    void trackAction({
      actionType: "document_download",
      targetType: "document",
      targetId:
        "id" in generatedDoc && generatedDoc.id
          ? String(generatedDoc.id)
          : undefined,
      source: "documents",
      placement: "document_detail",
      metadata: { format: "txt" },
    });
    if ("id" in generatedDoc && generatedDoc.id) {
      window.location.href = `/api/user/documents/${generatedDoc.id}/download?format=txt`;
      return;
    }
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
      <div className="bg-linear-to-b from-brand-50/50 to-white dark:from-slate-900 dark:to-slate-950 py-12 border-b border-slate-100 dark:border-slate-800">
        <div className="container mx-auto px-4 max-w-6xl">
          <div className="flex items-center gap-3 mb-2">
            <Badge variant="secondary" className="bg-brand-100 text-brand-700 dark:bg-brand-900/50 dark:text-brand-300 border-0">
              <FileText className="h-3 w-3 mr-1" />
              Document Generator
            </Badge>
          </div>
          <h1 className="text-4xl font-heading font-bold text-slate-900 dark:text-white mb-4">
            Business Document Generator
          </h1>
          <p className="text-slate-600 dark:text-slate-400 text-lg max-w-2xl">
            Generate professional business documents powered by AI. Operating agreements, bylaws,
            contracts, and more — customized for your business.
          </p>
        </div>
      </div>

      <div className="container mx-auto px-4 max-w-6xl py-10">
        {isLoading && (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="h-8 w-8 animate-spin text-brand-600" />
            <span className="ml-3 text-slate-500 dark:text-slate-400">Loading document types...</span>
          </div>
        )}

        {isError && (
          <div className="bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 rounded-xl p-6 text-center">
            <AlertTriangle className="h-8 w-8 text-red-500 mx-auto mb-3" />
            <p className="text-red-800 dark:text-red-300 font-medium">Failed to load document templates</p>
            <p className="text-red-600 dark:text-red-400 text-sm mt-1">Please try refreshing the page.</p>
          </div>
        )}

        {!isLoading && !isError && !selectedTemplate && !generatedDoc && (
          <>
            <div className="bg-amber-50 dark:bg-amber-900/30 border border-amber-200 dark:border-amber-800 rounded-xl p-4 mb-8">
              <div className="flex items-start gap-3">
                <ShieldCheck className="h-5 w-5 text-amber-600 dark:text-amber-400 mt-0.5 flex-shrink-0" />
                <div>
                  <p className="text-sm font-semibold text-amber-800 dark:text-amber-300">Important Notice</p>
                  <p className="text-sm text-amber-700 dark:text-amber-400 mt-1">
                    These documents are AI-generated templates for informational purposes only. They do not
                    constitute legal advice. Always consult a qualified attorney before using any document
                    for legal or business purposes.
                  </p>
                </div>
              </div>
            </div>

            {!isPro && (
              <div className="mb-8">
                <ProUpgradeBanner
                  variant="inline"
                  title="Unlock All 15 Document Templates"
                  description="Upgrade to Pro for partnership agreements, employee contracts, NDAs, and more."
                />
              </div>
            )}

            {Object.entries(groupedTemplates).map(([category, categoryTemplates]) => {
              const CategoryIcon = CATEGORY_ICONS[category] || FileText;
              return (
                <div key={category} className="mb-10">
                  <h2 className="text-xl font-heading font-bold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
                    <CategoryIcon className="h-5 w-5 text-brand-600 dark:text-brand-400" />
                    {category} Documents
                  </h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {categoryTemplates.map((template) => {
                      const locked = template.proOnly === "true" && !isPro;
                      return (
                        <Card
                          key={template.slug}
                          className={`border-slate-200 dark:border-slate-700 dark:bg-slate-800/50 transition-all ${
                            locked
                              ? "opacity-75 cursor-default"
                              : "hover:border-brand-300 dark:hover:border-brand-600 hover:shadow-md cursor-pointer"
                          }`}
                          onClick={() => handleSelectTemplate(template)}
                        >
                          <CardContent className="p-6">
                            <div className="flex items-start justify-between mb-3">
                              <div className="flex items-center gap-2">
                                <FileText className="h-5 w-5 text-brand-600 dark:text-brand-400" />
                                <h3 className="font-semibold text-slate-900 dark:text-white">{template.name}</h3>
                              </div>
                              {locked ? (
                                <Badge className="bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-900/40 dark:text-amber-300 dark:border-amber-800 shrink-0">
                                  <Lock className="h-2.5 w-2.5 mr-1" />
                                  Pro
                                </Badge>
                              ) : (
                                <ChevronRight className="h-4 w-4 text-slate-400" />
                              )}
                            </div>
                            <p className="text-sm text-slate-600 dark:text-slate-400">{template.description}</p>
                            {locked ? (
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={upgrading}
                                onClick={(e) => { e.stopPropagation(); void handleUpgrade(); }}
                                className="mt-3 w-full border-amber-300 text-amber-700 hover:bg-amber-50 dark:border-amber-700 dark:text-amber-300 dark:hover:bg-amber-900/30"
                              >
                                {upgrading ? (
                                  <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                                ) : (
                                  <Zap className="h-3.5 w-3.5 mr-1.5" />
                                )}
                                Upgrade to Pro
                              </Button>
                            ) : (
                              <p className="text-xs text-slate-400 dark:text-slate-500 mt-3">
                                {template.inputFields.filter(f => f.required).length} required fields
                              </p>
                            )}
                          </CardContent>
                        </Card>
                      );
                    })}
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
              className="mb-6 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to document types
            </Button>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              <div className="lg:col-span-2">
                <Card className="border-slate-200 dark:border-slate-700 dark:bg-slate-800/50">
                  <CardContent className="p-6">
                    <div className="flex items-center gap-3 mb-6">
                      <FileText className="h-6 w-6 text-brand-600 dark:text-brand-400" />
                      <div>
                        <h2 className="text-xl font-heading font-bold text-slate-900 dark:text-white">
                          {selectedTemplate.name}
                        </h2>
                        <p className="text-sm text-slate-500 dark:text-slate-400">{selectedTemplate.description}</p>
                      </div>
                    </div>

                    <div className="space-y-5">
                      {selectedTemplate.inputFields.map((field) => (
                        <div key={field.name}>
                          <label className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5 block">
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
                      <div className="mt-6 p-4 rounded-xl border bg-rose-50 dark:bg-rose-900/30 border-rose-200 dark:border-rose-800">
                        <div className="flex items-start gap-3">
                          <AlertTriangle className="h-5 w-5 text-rose-500 mt-0.5 flex-shrink-0" />
                          <p className="text-sm font-medium text-rose-800 dark:text-rose-300">
                            {error}
                          </p>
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
                <Card className="border-slate-200 dark:border-slate-700 dark:bg-slate-800/50 sticky top-24">
                  <CardContent className="p-6">
                    <h3 className="font-semibold text-slate-900 dark:text-white mb-3">What you'll get</h3>
                    <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-400">
                      <li className="flex items-start gap-2">
                        <FileCheck className="h-4 w-4 text-brand-600 dark:text-brand-400 mt-0.5 flex-shrink-0" />
                        Complete, formatted document
                      </li>
                      <li className="flex items-start gap-2">
                        <FileCheck className="h-4 w-4 text-brand-600 dark:text-brand-400 mt-0.5 flex-shrink-0" />
                        Customized with your details
                      </li>
                      <li className="flex items-start gap-2">
                        <FileCheck className="h-4 w-4 text-brand-600 dark:text-brand-400 mt-0.5 flex-shrink-0" />
                        State-appropriate language
                      </li>
                      <li className="flex items-start gap-2">
                        <FileCheck className="h-4 w-4 text-brand-600 dark:text-brand-400 mt-0.5 flex-shrink-0" />
                        Downloadable text file
                      </li>
                      <li className="flex items-start gap-2">
                        <FileCheck className="h-4 w-4 text-brand-600 dark:text-brand-400 mt-0.5 flex-shrink-0" />
                        Signature blocks included
                      </li>
                    </ul>

                    <div className="mt-6 p-3 bg-slate-50 dark:bg-slate-700 rounded-lg">
                      <p className="text-xs text-slate-500 dark:text-slate-400">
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
              className="mb-6 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              Generate another document
            </Button>

            <Card className="border-slate-200 dark:border-slate-700 dark:bg-slate-800/50 mb-6">
              <CardContent className="p-6">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <FileText className="h-6 w-6 text-brand-600 dark:text-brand-400" />
                    <h2 className="text-xl font-heading font-bold text-slate-900 dark:text-white">
                      {generatedDoc.title}
                    </h2>
                  </div>
                  <Button onClick={handleDownload} className="bg-brand-600 hover:bg-brand-700">
                    <Download className="h-4 w-4 mr-2" />
                    Download
                  </Button>
                </div>

                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-8 font-mono text-sm leading-relaxed whitespace-pre-wrap max-h-[600px] overflow-y-auto text-slate-900 dark:text-slate-200">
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
