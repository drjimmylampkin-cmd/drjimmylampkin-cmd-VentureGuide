import React from "react";
import { Layout } from "@/components/layout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  LayoutDashboard, FileText, ClipboardList, AlertCircle, Calendar,
  ChevronRight, Loader2, Download, Trash2, Play, CheckCircle2,
  MapPin, Building2, Clock, Zap, Crown, ShieldCheck
} from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Link, useLocation } from "wouter";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { stripeApi } from "@/lib/api";
import { trackAction } from "@/lib/actions";

interface WizardProgressData {
  id: number;
  currentStep: number;
  data: Record<string, unknown>;
  completed: string;
  updatedAt: string;
}

interface WizardSelectionState {
  name?: string;
  abbr?: string;
}

interface WizardProgressFields {
  businessName?: string;
  nameSuffix?: string;
  selectedState?: WizardSelectionState;
}

interface SavedDocumentData {
  id: number;
  templateSlug: string;
  templateName: string;
  category: string;
  title: string;
  content: string;
  inputs: Record<string, string>;
  createdAt: string;
}

interface ComplianceDeadline {
  stateName: string;
  stateAbbr: string;
  annualReportDueDate: string | null;
  annualReportFee: number | null;
  franchiseTaxInfo: string | null;
}

const STEP_LABELS = [
  "Business Name",
  "Name Search",
  "Pick a State",
  "Business Address",
  "NAICS Code",
  "EIN / SS-4",
  "Professional Email",
  "Business Website",
  "411 Directory",
  "Bank Account",
];

export default function Dashboard() {
  const [, setLocation] = useLocation();
  const { user, loading, refresh } = useAuth();
  const queryClient = useQueryClient();
  const [upgrading, setUpgrading] = useState(false);
  const [upgradeMessage, setUpgradeMessage] = useState<string | null>(null);
  const [billingError, setBillingError] = useState<string | null>(null);

  const isPro = user ? ["admin", "developer", "pro"].includes(user.role) : false;

  // Confirm Stripe state on return so a delayed or missed webhook cannot leave
  // the browser showing stale access.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("upgrade") !== "success") return;

    let cancelled = false;
    setBillingError(null);
    setUpgradeMessage("Payment received. Confirming your Pro access...");
    window.history.replaceState({}, "", "/dashboard");

    void stripeApi
      .reconcileSubscription()
      .then(async ({ data }) => {
        await refresh();
        if (!cancelled) {
          setUpgradeMessage(
            data.entitled
              ? "VentureGuide Pro is active for your account and organization."
              : "Your payment is still processing. Refresh shortly; access will update automatically.",
          );
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setUpgradeMessage(null);
          setBillingError(
            error instanceof Error
              ? error.message.replace(/^\d+:\s*/, "")
              : "We could not confirm your subscription yet. Please refresh in a moment.",
          );
        }
      });

    return () => {
      cancelled = true;
    };
  }, [refresh]);

  const handleUpgrade = async () => {
    void trackAction({
      actionType: "stripe_checkout_click",
      targetType: "stripe",
      targetId: "checkout",
      source: "dashboard",
      placement: "dashboard_upgrade_cta",
    });
    setBillingError(null);
    setUpgrading(true);
    try {
      const { url } = await stripeApi.createCheckoutSession();
      if (url) window.location.href = url;
    } catch (error) {
      setBillingError(
        error instanceof Error
          ? error.message.replace(/^\d+:\s*/, "")
          : "Secure checkout is temporarily unavailable.",
      );
      setUpgrading(false);
    }
  };

  const [managingSubscription, setManagingSubscription] = useState(false);
  const handleManageSubscription = async () => {
    void trackAction({
      actionType: "stripe_portal_click",
      targetType: "stripe",
      targetId: "billing_portal",
      source: "dashboard",
      placement: "dashboard_billing_cta",
    });
    setBillingError(null);
    setManagingSubscription(true);
    try {
      const { url } = await stripeApi.createPortalSession();
      if (url) window.location.href = url;
    } catch (error) {
      setBillingError(
        error instanceof Error
          ? error.message.replace(/^\d+:\s*/, "")
          : "Subscription management is temporarily unavailable.",
      );
      setManagingSubscription(false);
    }
  };

  useEffect(() => {
    if (!loading && !user) {
      setLocation("/login");
    }
  }, [user, loading, setLocation]);

  const { data: progressData, isLoading: progressLoading } = useQuery<{ data: WizardProgressData | null }>({
    queryKey: ["/api/wizard/progress"],
    queryFn: async () => {
      const res = await fetch("/api/wizard/progress", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to load progress");
      return res.json();
    },
    enabled: !!user,
  });

  const { data: docsData, isLoading: docsLoading } = useQuery<{ data: SavedDocumentData[] }>({
    queryKey: ["/api/user/documents"],
    queryFn: async () => {
      const res = await fetch("/api/user/documents", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to load documents");
      return res.json();
    },
    enabled: !!user,
  });

  const { data: complianceData } = useQuery<{ data: ComplianceDeadline | null }>({
    queryKey: ["/api/user/compliance-deadlines", progressData?.data?.data?.selectedState],
    queryFn: async () => {
      const stateData = progressData?.data?.data?.selectedState as { abbr: string } | undefined;
      if (!stateData?.abbr) return { data: null };
      const res = await fetch(`/api/compliance/states/${stateData.abbr}`);
      if (!res.ok) return { data: null };
      return res.json();
    },
    enabled: !!user && !!progressData?.data?.data?.selectedState,
  });

  const deleteDocMutation = useMutation({
    mutationFn: async (docId: number) => {
      const res = await fetch(`/api/user/documents/${docId}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to delete document");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/user/documents"] });
    },
  });

  const handleDownload = (doc: SavedDocumentData) => {
    void trackAction({
      actionType: "document_download",
      targetType: "document",
      targetId: String(doc.id),
      source: "dashboard",
      placement: "dashboard_documents_list",
      metadata: { format: "txt" },
    });
    window.location.href = `/api/user/documents/${doc.id}/download?format=txt`;
  };

  if (loading || !user) return null;

  const progress = progressData?.data;
  const progressFields = (progress?.data ?? {}) as WizardProgressFields;
  const documents = docsData?.data || [];
  const compliance = complianceData?.data;

  return (
    <Layout>
      <div className="bg-linear-to-b from-brand-50/50 to-white dark:from-slate-900 dark:to-slate-950 py-12 border-b border-slate-100 dark:border-slate-800">
        <div className="container mx-auto px-4 max-w-6xl">
          <div className="flex items-center gap-3 mb-2">
            <Badge variant="secondary" className="bg-brand-100 text-brand-700 dark:bg-brand-900/50 dark:text-brand-300 border-0">
              <LayoutDashboard className="h-3 w-3 mr-1" />
              Dashboard
            </Badge>
          </div>
          <h1 className="text-4xl font-heading font-bold text-slate-900 dark:text-white mb-2">
            Welcome back, {user.username}
          </h1>
          <p className="text-slate-600 dark:text-slate-400 text-lg">
            Track your business formation progress and access your documents.
          </p>
        </div>
      </div>

      <div className="container mx-auto px-4 max-w-6xl py-10 space-y-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-8">
            <Card className="border-slate-200 dark:border-slate-700 shadow-sm dark:bg-slate-800/50">
              <CardContent className="p-6">
                <div className="flex items-center justify-between mb-6">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-brand-100 dark:bg-brand-900/50 flex items-center justify-center">
                      <ClipboardList className="h-5 w-5 text-brand-600 dark:text-brand-400" />
                    </div>
                    <div>
                      <h2 className="text-lg font-heading font-bold text-slate-900 dark:text-white">Formation Wizard</h2>
                      <p className="text-sm text-slate-500 dark:text-slate-400">10-step business formation guide</p>
                    </div>
                  </div>
                  {progress?.completed ? (
                    <Badge className="bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-900/50 dark:text-emerald-300 dark:border-emerald-800">
                      <CheckCircle2 className="h-3 w-3 mr-1" /> Completed
                    </Badge>
                  ) : progress ? (
                    <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-800">
                      <Clock className="h-3 w-3 mr-1" /> In Progress
                    </Badge>
                  ) : null}
                </div>

                {progressLoading ? (
                  <div className="flex items-center justify-center py-8">
                    <Loader2 className="h-6 w-6 animate-spin text-brand-600" />
                  </div>
                ) : progress ? (
                  <div className="space-y-4">
                    <div className="flex items-center gap-3 mb-2">
                      <div className="flex-1 h-2 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-brand-600 rounded-full transition-all"
                          style={{ width: `${(progress.currentStep / 10) * 100}%` }}
                        />
                      </div>
                      <span className="text-sm font-medium text-slate-600 dark:text-slate-400">
                        {progress.completed ? "10" : progress.currentStep}/10
                      </span>
                    </div>

                    <div className="grid grid-cols-5 gap-2">
                      {STEP_LABELS.map((label, i) => {
                        const stepNum = i + 1;
                        const isDone = progress.completed || stepNum < progress.currentStep;
                        const isCurrent = !progress.completed && stepNum === progress.currentStep;
                        return (
                          <div
                            key={label}
                            className={`text-center p-2 rounded-lg text-xs font-medium ${
                              isDone
                                ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300"
                                : isCurrent
                                  ? "bg-brand-50 text-brand-700 ring-1 ring-brand-200 dark:bg-brand-900/30 dark:text-brand-300 dark:ring-brand-700"
                                  : "bg-slate-50 text-slate-400 dark:bg-slate-700 dark:text-slate-500"
                            }`}
                          >
                            {isDone ? <CheckCircle2 className="h-3.5 w-3.5 mx-auto mb-1" /> : null}
                            {label}
                          </div>
                        );
                      })}
                    </div>

                    {progressFields.businessName && (
                      <div className="flex flex-wrap gap-3 mt-2">
                        <div className="flex items-center gap-1.5 text-sm text-slate-600 dark:text-slate-400 bg-slate-50 dark:bg-slate-700 rounded-lg px-3 py-1.5">
                          <Building2 className="h-3.5 w-3.5" />
                          {progressFields.businessName}
                          {progressFields.nameSuffix ? ` ${progressFields.nameSuffix}` : ""}
                        </div>
                        {progressFields.selectedState?.name && (
                          <div className="flex items-center gap-1.5 text-sm text-slate-600 dark:text-slate-400 bg-slate-50 dark:bg-slate-700 rounded-lg px-3 py-1.5">
                            <MapPin className="h-3.5 w-3.5" />
                            {progressFields.selectedState.name}
                          </div>
                        )}
                      </div>
                    )}

                    <Link href="/guide">
                      <Button className="w-full bg-brand-600 hover:bg-brand-700 mt-2">
                        <Play className="h-4 w-4 mr-2" />
                        {progress.completed ? "Review Wizard" : "Continue Where You Left Off"}
                      </Button>
                    </Link>
                  </div>
                ) : (
                  <div className="text-center py-6">
                    <p className="text-slate-500 dark:text-slate-400 mb-4">You haven't started the formation wizard yet.</p>
                    <Link href="/guide">
                      <Button className="bg-brand-600 hover:bg-brand-700">
                        <Play className="h-4 w-4 mr-2" />
                        Start Formation Wizard
                      </Button>
                    </Link>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="border-slate-200 dark:border-slate-700 shadow-sm dark:bg-slate-800/50">
              <CardContent className="p-6">
                <div className="flex items-center justify-between mb-6">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-blue-100 dark:bg-blue-900/50 flex items-center justify-center">
                      <FileText className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                    </div>
                    <div>
                      <h2 className="text-lg font-heading font-bold text-slate-900 dark:text-white">Saved Documents</h2>
                      <p className="text-sm text-slate-500 dark:text-slate-400">Previously generated documents</p>
                    </div>
                  </div>
                  <Link href="/documents">
                    <Button variant="outline" size="sm">
                      Generate New <ChevronRight className="h-3.5 w-3.5 ml-1" />
                    </Button>
                  </Link>
                </div>

                {docsLoading ? (
                  <div className="flex items-center justify-center py-8">
                    <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
                  </div>
                ) : documents.length > 0 ? (
                  <div className="space-y-3">
                    {documents.map((doc) => (
                      <div
                        key={doc.id}
                        className="flex items-center justify-between p-4 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 transition-colors"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <FileText className="h-5 w-5 text-blue-500 shrink-0" />
                          <div className="min-w-0">
                            <p className="font-medium text-slate-900 dark:text-white truncate">{doc.title}</p>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              {doc.category} &middot; {new Date(doc.createdAt).toLocaleDateString()}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDownload(doc)}
                            aria-label={`Download ${doc.title}`}
                            className="text-slate-500 hover:text-brand-600"
                          >
                            <Download className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => deleteDocMutation.mutate(doc.id)}
                            aria-label={`Delete ${doc.title}`}
                            className="text-slate-400 hover:text-red-500"
                            disabled={deleteDocMutation.isPending}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-6">
                    <p className="text-slate-500 dark:text-slate-400 mb-4">No documents generated yet.</p>
                    <Link href="/documents">
                      <Button variant="outline">
                        <FileText className="h-4 w-4 mr-2" />
                        Generate Your First Document
                      </Button>
                    </Link>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          <div className="space-y-8">
            <Card className="border-slate-200 dark:border-slate-700 shadow-sm dark:bg-slate-800/50">
              <CardContent className="p-6">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-900/50 flex items-center justify-center">
                    <Calendar className="h-5 w-5 text-amber-600 dark:text-amber-400" />
                  </div>
                  <h2 className="text-lg font-heading font-bold text-slate-900 dark:text-white">Compliance Deadlines</h2>
                </div>

                {compliance ? (
                  <div className="space-y-4">
                    <div className="flex items-center gap-2 mb-3">
                      <MapPin className="h-4 w-4 text-slate-500 dark:text-slate-400" />
                      <span className="text-sm font-medium text-slate-700 dark:text-slate-300">{compliance.stateName}</span>
                    </div>

                    {compliance.annualReportDueDate && (
                      <div className="p-3 bg-amber-50 dark:bg-amber-900/30 border border-amber-200 dark:border-amber-800 rounded-lg">
                        <p className="text-xs font-medium text-amber-700 dark:text-amber-300 mb-1">Annual Report Due</p>
                        <p className="text-sm font-semibold text-amber-900 dark:text-amber-200">{compliance.annualReportDueDate}</p>
                        {compliance.annualReportFee && (
                          <p className="text-xs text-amber-600 dark:text-amber-400 mt-1">Fee: ${compliance.annualReportFee}</p>
                        )}
                      </div>
                    )}

                    {compliance.franchiseTaxInfo && (
                      <div className="p-3 bg-slate-50 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-lg">
                        <p className="text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Franchise Tax</p>
                        <p className="text-sm text-slate-700 dark:text-slate-300">{compliance.franchiseTaxInfo}</p>
                      </div>
                    )}

                    <Link href={`/compliance?state=${compliance.stateAbbr}`}>
                      <Button variant="outline" size="sm" className="w-full mt-2">
                        View Full Compliance Details
                        <ChevronRight className="h-3.5 w-3.5 ml-1" />
                      </Button>
                    </Link>
                  </div>
                ) : progress?.data?.selectedState ? (
                  <div className="text-center py-4">
                    <Loader2 className="h-5 w-5 animate-spin text-amber-500 mx-auto mb-2" />
                    <p className="text-sm text-slate-500 dark:text-slate-400">Loading compliance data...</p>
                  </div>
                ) : (
                  <div className="text-center py-4">
                    <AlertCircle className="h-8 w-8 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
                    <p className="text-sm text-slate-500 dark:text-slate-400">
                      Select a state in the formation wizard to see compliance deadlines.
                    </p>
                    <Link href="/guide">
                      <Button variant="outline" size="sm" className="mt-3">
                        Start Wizard
                      </Button>
                    </Link>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="border-slate-200 dark:border-slate-700 shadow-sm dark:bg-slate-800/50">
              <CardContent className="p-6">
                <h3 className="font-semibold text-slate-900 dark:text-white mb-3">Quick Links</h3>
                <div className="space-y-2">
                  {[
                    { name: "Formation Wizard", href: "/guide", icon: ClipboardList },
                    { name: "Document Generator", href: "/documents", icon: FileText },
                    { name: "State Compliance", href: "/compliance", icon: MapPin },
                  ].map((link) => (
                    <Link key={link.name} href={link.href}>
                      <div className="flex items-center justify-between p-3 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer">
                        <div className="flex items-center gap-2.5">
                          <link.icon className="h-4 w-4 text-brand-600 dark:text-brand-400" />
                          <span className="text-sm font-medium text-slate-700 dark:text-slate-300">{link.name}</span>
                        </div>
                        <ChevronRight className="h-4 w-4 text-slate-400" />
                      </div>
                    </Link>
                  ))}
                </div>
              </CardContent>
            </Card>

            {upgradeMessage && (
              <div className="p-3 bg-emerald-50 dark:bg-emerald-900/30 border border-emerald-200 dark:border-emerald-800 rounded-lg">
                <p className="text-sm text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  {upgradeMessage}
                </p>
              </div>
            )}

            {billingError && (
              <div
                role="alert"
                className="p-3 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 rounded-lg"
                data-testid="stripe-billing-error"
              >
                <p className="text-sm text-red-800 dark:text-red-300 flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  {billingError}
                </p>
              </div>
            )}

            {isPro ? (
              <Card className="shadow-sm border-brand-300 dark:border-brand-700 bg-linear-to-br from-brand-50 to-indigo-50 dark:from-brand-900/20 dark:to-indigo-900/20" data-testid="card-pro-active">
                <CardContent className="p-6">
                  <div className="flex items-center gap-3 mb-4">
                    <div className="w-10 h-10 rounded-xl bg-brand-100 dark:bg-brand-900/50 flex items-center justify-center">
                      <Crown className="h-5 w-5 text-brand-600 dark:text-brand-400" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-slate-900 dark:text-white">Pro Plan</h3>
                      <Badge className="bg-brand-100 text-brand-700 border-brand-200 dark:bg-brand-900/50 dark:text-brand-300 dark:border-brand-700 mt-0.5">
                        <CheckCircle2 className="h-3 w-3 mr-1" /> Active
                      </Badge>
                    </div>
                  </div>
                  <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-400 mb-4">
                    {[
                      "All 15 document templates",
                      "Unlimited AI name generation",
                      "Priority AI chat support",
                      "Compliance deadline alerts",
                      "Advanced checklist items",
                    ].map((feat) => (
                      <li key={feat} className="flex items-center gap-2">
                        <ShieldCheck className="h-4 w-4 text-brand-600 dark:text-brand-400 shrink-0" />
                        {feat}
                      </li>
                    ))}
                  </ul>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => void handleManageSubscription()}
                    disabled={managingSubscription}
                    className="w-full border-brand-300 text-brand-700 hover:bg-brand-50 dark:border-brand-700 dark:text-brand-300 dark:hover:bg-brand-900/30"
                    data-testid="button-manage-subscription"
                  >
                    {managingSubscription ? (
                      <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Loading...</>
                    ) : (
                      "Manage Subscription"
                    )}
                  </Button>
                </CardContent>
              </Card>
            ) : (
              <Card className="shadow-lg border-0 overflow-hidden" data-testid="card-pro-upgrade">
                <div className="bg-linear-to-br from-brand-600 via-brand-700 to-indigo-700 p-6 text-white relative">
                  <div className="absolute top-0 right-0 w-32 h-32 bg-white/5 rounded-full -translate-y-1/2 translate-x-1/2" />
                  <div className="relative z-10">
                    <div className="flex items-center gap-2 mb-3">
                      <Crown className="h-5 w-5 text-brand-200" />
                      <span className="text-sm font-semibold text-brand-200">Upgrade to Pro</span>
                    </div>
                    <p className="text-2xl font-bold mb-1">$9<span className="text-sm font-normal text-brand-200">/month</span></p>
                    <p className="text-sm text-brand-100 mb-4">Unlock the full power of VentureGuide</p>
                    <ul className="space-y-2 text-sm text-brand-100 mb-5">
                      {[
                        "All 15 document templates",
                        "Unlimited AI tools",
                        "Compliance alerts",
                        "Priority support",
                      ].map((feat) => (
                        <li key={feat} className="flex items-center gap-2">
                          <Zap className="h-3.5 w-3.5 text-brand-300 shrink-0" />
                          {feat}
                        </li>
                      ))}
                    </ul>
                    <Button
                      onClick={() => void handleUpgrade()}
                      disabled={upgrading}
                      className="w-full bg-white text-brand-700 hover:bg-white/90 shadow-lg"
                      data-testid="button-dashboard-upgrade"
                    >
                      {upgrading ? (
                        <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Processing...</>
                      ) : (
                        <><Crown className="h-4 w-4 mr-2" /> Upgrade Now</>
                      )}
                    </Button>
                  </div>
                </div>
              </Card>
            )}
          </div>
        </div>
      </div>
    </Layout>
  );
}
