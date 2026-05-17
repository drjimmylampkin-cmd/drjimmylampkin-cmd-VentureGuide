import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Layout } from "@/components/layout";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { CheckCircle2, Loader2, Sparkles, Shield } from "lucide-react";
import { formationServiceApi, stripeApi } from "@/lib/api";
import { US_STATES } from "@/lib/data";
import { useAuth } from "@/lib/auth";
import { Link, useSearch } from "wouter";
import { Breadcrumbs } from "@/components/ui-custom/breadcrumbs";

const intakeSchema = z.object({
  businessName: z
    .string()
    .trim()
    .min(2, "Business name must be at least 2 characters")
    .max(200, "Business name must be 200 characters or fewer"),
  stateAbbr: z.string().length(2, "Choose a state"),
  entityType: z.enum(["LLC", "C-Corp", "S-Corp"]),
  addressType: z.string().optional(),
  naicsCode: z
    .string()
    .regex(/^\d{6}$/, "NAICS is 6 digits")
    .optional()
    .or(z.literal("")),
  contactPhone: z.string().optional(),
  notes: z.string().max(2000).optional(),
});

type IntakeValues = z.infer<typeof intakeSchema>;

export default function FileForMe() {
  const { user } = useAuth();
  const search = useSearch();
  const params = new URLSearchParams(search);
  const status = params.get("status");
  const paidRequestId = params.get("id");
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [paying, setPaying] = useState(false);

  const form = useForm<IntakeValues>({
    resolver: zodResolver(intakeSchema),
    defaultValues: {
      businessName: "",
      stateAbbr: "",
      entityType: "LLC",
      addressType: "",
      naicsCode: "",
      contactPhone: "",
      notes: "",
    },
  });

  const onSubmit = async (values: IntakeValues) => {
    setSubmitError(null);
    if (!user) {
      window.location.href = `/register?next=${encodeURIComponent("/file-for-me")}`;
      return;
    }
    try {
      const state = US_STATES.find((s) => s.abbr === values.stateAbbr);
      if (!state) {
        setSubmitError("Pick a valid state");
        return;
      }
      const { data } = await formationServiceApi.submit({
        businessName: values.businessName,
        state: { name: state.name, abbr: state.abbr },
        entityType: values.entityType,
        addressType: values.addressType || undefined,
        naicsCode: values.naicsCode || undefined,
        contactPhone: values.contactPhone || undefined,
        notes: values.notes || undefined,
      });
      setPaying(true);
      const { url } = await stripeApi.createFileForMeCheckout(data.id);
      if (url) {
        window.location.href = url;
        return;
      }
      setSubmitError("Could not start payment. Try again in a moment.");
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : "Failed to submit intake.",
      );
    } finally {
      setPaying(false);
    }
  };

  const loading = form.formState.isSubmitting || paying;

  if (status === "success" && paidRequestId) {
    return (
      <Layout>
        <div className="container mx-auto px-4 max-w-2xl py-20">
          <Card className="border-success/30 bg-success-subtle">
            <CardContent className="p-8 text-center">
              <CheckCircle2 className="h-12 w-12 mx-auto text-success mb-4" />
              <h1 className="text-2xl font-heading font-bold text-slate-900 mb-3">
                Payment received — we're on it.
              </h1>
              <p className="text-slate-700 mb-6">
                Reference: <code className="font-mono">#{paidRequestId}</code>. A
                formation specialist will reach out within one business day at
                the email on your account. You can track progress from your
                dashboard.
              </p>
              <Link href="/dashboard">
                <Button>Go to dashboard</Button>
              </Link>
            </CardContent>
          </Card>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="bg-linear-to-b from-amber-50 to-white dark:from-amber-900/10 dark:to-slate-950 py-12 border-b border-amber-100 dark:border-slate-800">
        <div className="container mx-auto px-4 max-w-3xl">
          <Breadcrumbs items={[{ label: "File for Me" }]} className="mb-4" />
          <PageHeader
            align="left"
            size="default"
            badge={
              <Badge className="bg-amber-500 text-white border-0">
                <Sparkles className="h-3 w-3 mr-1" />
                Concierge Service · $99 one-time
              </Badge>
            }
            title="We file. You launch."
            subtitle="Hand off the paperwork to a partnered registered-agent service. State fees billed separately at cost — no markups, no recurring charges."
          />
        </div>
      </div>

      <div className="container mx-auto px-4 max-w-3xl py-10 grid md:grid-cols-3 gap-6">
        <div className="md:col-span-2">
          <Card>
            <CardContent className="p-6 md:p-8">
              <Form {...form}>
                <form
                  onSubmit={form.handleSubmit(onSubmit)}
                  className="space-y-5"
                >
                  <FormField
                    control={form.control}
                    name="businessName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Business name</FormLabel>
                        <FormControl>
                          <Input
                            placeholder="Acme Holdings"
                            disabled={loading}
                            data-testid="input-ffm-business-name"
                            {...field}
                          />
                        </FormControl>
                        <FormDescription>
                          The legal name we'll register with the state.
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <div className="grid sm:grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="stateAbbr"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>State of formation</FormLabel>
                          <Select
                            onValueChange={field.onChange}
                            value={field.value}
                            disabled={loading}
                          >
                            <FormControl>
                              <SelectTrigger data-testid="select-ffm-state">
                                <SelectValue placeholder="Pick a state" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {US_STATES.map((s) => (
                                <SelectItem key={s.abbr} value={s.abbr}>
                                  {s.name}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="entityType"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Entity type</FormLabel>
                          <Select
                            onValueChange={field.onChange}
                            value={field.value}
                            disabled={loading}
                          >
                            <FormControl>
                              <SelectTrigger data-testid="select-ffm-entity">
                                <SelectValue placeholder="Pick an entity" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="LLC">LLC</SelectItem>
                              <SelectItem value="C-Corp">C-Corp</SelectItem>
                              <SelectItem value="S-Corp">S-Corp</SelectItem>
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <div className="grid sm:grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="naicsCode"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>NAICS code (optional)</FormLabel>
                          <FormControl>
                            <Input
                              placeholder="541611"
                              disabled={loading}
                              data-testid="input-ffm-naics"
                              {...field}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="contactPhone"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Phone (optional)</FormLabel>
                          <FormControl>
                            <Input
                              placeholder="(555) 555-0100"
                              disabled={loading}
                              data-testid="input-ffm-phone"
                              {...field}
                            />
                          </FormControl>
                          <FormDescription>
                            For time-sensitive filing questions.
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <FormField
                    control={form.control}
                    name="notes"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Anything else we should know?</FormLabel>
                        <FormControl>
                          <Textarea
                            rows={4}
                            placeholder="Co-founders, special timing, custom address requirements…"
                            disabled={loading}
                            data-testid="input-ffm-notes"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  {submitError && (
                    <p role="alert" className="text-sm text-red-600">
                      {submitError}
                    </p>
                  )}

                  {status === "cancelled" && (
                    <p role="alert" className="text-sm text-amber-700">
                      Payment was cancelled. Submit the form again when you're
                      ready.
                    </p>
                  )}

                  <Button
                    type="submit"
                    size="lg"
                    className="w-full bg-amber-500 hover:bg-amber-600 text-white"
                    disabled={loading}
                    data-testid="button-ffm-submit"
                  >
                    {loading ? (
                      <>
                        <Loader2 className="h-5 w-5 mr-2 animate-spin" />
                        Preparing checkout…
                      </>
                    ) : (
                      <>Continue to payment — $99</>
                    )}
                  </Button>
                </form>
              </Form>
            </CardContent>
          </Card>
        </div>

        <aside className="space-y-4">
          <Card>
            <CardContent className="p-6 space-y-3">
              <h3 className="font-heading font-bold flex items-center gap-2">
                <Shield className="h-4 w-4 text-brand-600" />
                What we do
              </h3>
              <ul className="text-sm text-slate-700 dark:text-slate-300 space-y-2">
                <li>• Prepare and file Articles of Organization / Incorporation</li>
                <li>• File the EIN application with the IRS</li>
                <li>• Engage a registered agent in your state for year one</li>
                <li>• Send the full filing packet to your inbox</li>
              </ul>
            </CardContent>
          </Card>

          <Card className="border-slate-200 dark:border-slate-700">
            <CardContent className="p-6">
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                <strong className="text-slate-700 dark:text-slate-300">
                  Not legal advice.
                </strong>{" "}
                VentureGuide and its filing partners are not law firms. State
                filing fees, expedite fees, and franchise taxes are billed at
                cost. Refunds available before the filing is submitted.
              </p>
            </CardContent>
          </Card>
        </aside>
      </div>
    </Layout>
  );
}
