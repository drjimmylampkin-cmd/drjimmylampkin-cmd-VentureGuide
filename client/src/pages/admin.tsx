import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Layout } from "@/components/layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/lib/auth";
import { useLocation } from "wouter";
import { Activity, BriefcaseBusiness, Mail, Users, ShieldAlert } from "lucide-react";

interface EmailLead {
  id: number;
  email: string;
  source: string;
  context: Record<string, unknown> | null;
  createdAt: string;
}

interface AdminUser {
  id: string;
  username: string;
  email: string;
  role: string;
  createdAt: string;
}

interface AnalyticsOverview {
  users: number;
  leads: number;
  conversations: number;
  documents: number;
  launchPackages: number;
  handoffs: number;
  partnerClicks: number;
  activeWizards: number;
  proUsers: number;
  leadsLast30Days: number;
}

interface HandoffRequest {
  id: number;
  conversationId: number;
  status: string;
  reason: string | null;
  createdAt: string;
}

export default function Admin() {
  const { user } = useAuth();
  const [, navigate] = useLocation();

  if (user && user.role !== "admin" && user.role !== "developer") {
    navigate("/dashboard");
    return null;
  }

  return (
    <Layout>
      <div className="container mx-auto px-4 py-12 max-w-6xl">
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-2">
            <ShieldAlert className="h-6 w-6 text-brand-600 dark:text-brand-400" />
            <h1 className="text-3xl font-bold text-slate-900 dark:text-white">Admin Panel</h1>
          </div>
          <p className="text-slate-500 dark:text-slate-400">
            Platform management and oversight
          </p>
        </div>

        <Tabs defaultValue="email-leads">
          <TabsList className="mb-6">
            <TabsTrigger value="analytics" className="flex items-center gap-2">
              <Activity className="h-4 w-4" />
              Analytics
            </TabsTrigger>
            <TabsTrigger value="email-leads" className="flex items-center gap-2">
              <Mail className="h-4 w-4" />
              Email Leads
            </TabsTrigger>
            <TabsTrigger value="users" className="flex items-center gap-2">
              <Users className="h-4 w-4" />
              Users
            </TabsTrigger>
            <TabsTrigger value="handoffs" className="flex items-center gap-2">
              <BriefcaseBusiness className="h-4 w-4" />
              Handoffs
            </TabsTrigger>
          </TabsList>

          <TabsContent value="analytics">
            <AnalyticsTab />
          </TabsContent>

          <TabsContent value="email-leads">
            <EmailLeadsTab />
          </TabsContent>

          <TabsContent value="users">
            <UsersTab />
          </TabsContent>

          <TabsContent value="handoffs">
            <HandoffsTab />
          </TabsContent>
        </Tabs>
      </div>
    </Layout>
  );
}

function AnalyticsTab() {
  const { data, isLoading, error } = useQuery<{ data: AnalyticsOverview }>({
    queryKey: ["/api/admin/analytics/overview"],
  });

  if (isLoading) return <div className="text-slate-500 dark:text-slate-400 text-sm">Loading...</div>;
  if (error) return <div className="text-red-600 dark:text-red-400 text-sm">Failed to load analytics.</div>;

  const overview = data?.data;
  const stats = overview
    ? [
        ["Users", overview.users],
        ["Pro/admin users", overview.proUsers],
        ["Email leads", overview.leads],
        ["Leads last 30 days", overview.leadsLast30Days],
        ["Conversations", overview.conversations],
        ["Documents", overview.documents],
        ["Launch packages", overview.launchPackages],
        ["Handoffs", overview.handoffs],
        ["Partner clicks", overview.partnerClicks],
        ["Active wizards", overview.activeWizards],
      ]
    : [];

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
      {stats.map(([label, value]) => (
        <Card key={label} className="border-slate-200 dark:border-slate-700 dark:bg-slate-800/50">
          <CardContent className="p-5">
            <div className="text-sm text-slate-500 dark:text-slate-400">{label}</div>
            <div className="mt-2 text-3xl font-bold text-slate-900 dark:text-white">{value}</div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

function HandoffsTab() {
  const { data, isLoading, error } = useQuery<{ data: HandoffRequest[] }>({
    queryKey: ["/api/admin/handoffs"],
  });

  if (isLoading) return <div className="text-slate-500 dark:text-slate-400 text-sm">Loading...</div>;
  if (error) return <div className="text-red-600 dark:text-red-400 text-sm">Failed to load handoffs.</div>;
  const handoffs = data?.data ?? [];

  return (
    <Card className="border-slate-200 dark:border-slate-700 dark:bg-slate-800/50">
      <CardHeader>
        <CardTitle className="text-slate-900 dark:text-white flex items-center justify-between">
          Handoff Queue
          <Badge variant="outline">{handoffs.length} total</Badge>
        </CardTitle>
      </CardHeader>
      <CardContent>
        {handoffs.length === 0 ? (
          <p className="text-slate-500 dark:text-slate-400 text-sm">No handoff requests.</p>
        ) : (
          <div className="space-y-3">
            {handoffs.map((handoff) => (
              <div key={handoff.id} className="rounded-lg border border-slate-200 p-3 dark:border-slate-700">
                <div className="flex items-center justify-between">
                  <div className="font-medium text-slate-900 dark:text-white">Conversation #{handoff.conversationId}</div>
                  <Badge variant="outline">{handoff.status}</Badge>
                </div>
                {handoff.reason && <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{handoff.reason}</p>}
                <p className="mt-1 text-xs text-slate-400">{new Date(handoff.createdAt).toLocaleString()}</p>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function EmailLeadsTab() {
  const { data, isLoading, error } = useQuery<{ leads: EmailLead[]; total: number }>({
    queryKey: ["/api/admin/email-leads"],
  });

  if (isLoading) {
    return <div className="text-slate-500 dark:text-slate-400 text-sm">Loading...</div>;
  }

  if (error) {
    return (
      <div className="text-red-600 dark:text-red-400 text-sm">
        Failed to load email leads. You may not have permission.
      </div>
    );
  }

  const leads = data?.leads ?? [];

  return (
    <Card className="border-slate-200 dark:border-slate-700 dark:bg-slate-800/50">
      <CardHeader>
        <CardTitle className="text-slate-900 dark:text-white flex items-center justify-between">
          Email Leads
          <Badge variant="outline">{data?.total ?? leads.length} total</Badge>
        </CardTitle>
      </CardHeader>
      <CardContent>
        {leads.length === 0 ? (
          <p className="text-slate-500 dark:text-slate-400 text-sm">No email leads yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-700">
                  <th className="text-left py-2 pr-4 font-medium text-slate-600 dark:text-slate-400">Email</th>
                  <th className="text-left py-2 pr-4 font-medium text-slate-600 dark:text-slate-400">Source</th>
                  <th className="text-left py-2 font-medium text-slate-600 dark:text-slate-400">Date</th>
                </tr>
              </thead>
              <tbody>
                {leads.map((lead) => (
                  <tr key={lead.id} className="border-b border-slate-100 dark:border-slate-800">
                    <td className="py-2 pr-4 text-slate-900 dark:text-white">{lead.email}</td>
                    <td className="py-2 pr-4">
                      <Badge variant="outline" className="text-xs">{lead.source}</Badge>
                    </td>
                    <td className="py-2 text-slate-500 dark:text-slate-400">
                      {new Date(lead.createdAt).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function UsersTab() {
  const { data, isLoading, error } = useQuery<{ users: AdminUser[] }>({
    queryKey: ["/api/users"],
  });

  if (isLoading) {
    return <div className="text-slate-500 dark:text-slate-400 text-sm">Loading...</div>;
  }

  if (error) {
    return (
      <div className="text-red-600 dark:text-red-400 text-sm">
        Failed to load users. You may not have permission.
      </div>
    );
  }

  const users = data?.users ?? [];

  const roleStyle: Record<string, string> = {
    admin: "bg-red-50 text-red-700 border-red-200 dark:bg-red-900/30 dark:text-red-300",
    developer: "bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-900/30 dark:text-purple-300",
    pro: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-300",
    user: "bg-slate-50 text-slate-600 border-slate-200 dark:bg-slate-700 dark:text-slate-400",
  };

  return (
    <Card className="border-slate-200 dark:border-slate-700 dark:bg-slate-800/50">
      <CardHeader>
        <CardTitle className="text-slate-900 dark:text-white flex items-center justify-between">
          Users
          <Badge variant="outline">{users.length} total</Badge>
        </CardTitle>
      </CardHeader>
      <CardContent>
        {users.length === 0 ? (
          <p className="text-slate-500 dark:text-slate-400 text-sm">No users found.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-700">
                  <th className="text-left py-2 pr-4 font-medium text-slate-600 dark:text-slate-400">Username</th>
                  <th className="text-left py-2 pr-4 font-medium text-slate-600 dark:text-slate-400">Email</th>
                  <th className="text-left py-2 pr-4 font-medium text-slate-600 dark:text-slate-400">Role</th>
                  <th className="text-left py-2 font-medium text-slate-600 dark:text-slate-400">Joined</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id} className="border-b border-slate-100 dark:border-slate-800">
                    <td className="py-2 pr-4 font-medium text-slate-900 dark:text-white">{u.username}</td>
                    <td className="py-2 pr-4 text-slate-600 dark:text-slate-400">{u.email}</td>
                    <td className="py-2 pr-4">
                      <Badge variant="outline" className={`text-xs ${roleStyle[u.role] ?? roleStyle.user}`}>
                        {u.role}
                      </Badge>
                    </td>
                    <td className="py-2 text-slate-500 dark:text-slate-400">
                      {new Date(u.createdAt).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
