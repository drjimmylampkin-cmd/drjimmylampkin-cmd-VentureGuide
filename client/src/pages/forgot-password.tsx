import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link } from "wouter";
import { AlertCircle, CheckCircle2, Loader2, Mail } from "lucide-react";
import { Layout } from "@/components/layout";
import { usePageMeta } from "@/hooks/use-page-meta";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { authApi } from "@/lib/api";
import {
  forgotPasswordFormSchema,
  type ForgotPasswordFormValues,
} from "@shared/auth-schemas";

export default function ForgotPassword() {
  usePageMeta({
    title: "Forgot Password",
    description:
      "Reset your VentureGuide account password to regain access to your business formation tools and documents.",
    canonical: "https://ventureguide.com/forgot-password",
  });
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [developmentResetUrl, setDevelopmentResetUrl] = useState<string | null>(
    null,
  );

  const form = useForm<ForgotPasswordFormValues>({
    resolver: zodResolver(forgotPasswordFormSchema),
    defaultValues: { email: "" },
  });

  const onSubmit = async (values: ForgotPasswordFormValues) => {
    setSubmitError(null);
    setDevelopmentResetUrl(null);
    try {
      const result = await authApi.forgotPassword(values.email);
      setDevelopmentResetUrl(result.debug?.resetUrl ?? null);
      setSubmitted(true);
    } catch (error) {
      setSubmitError(
        error instanceof Error ? error.message : "Request failed",
      );
    }
  };

  const loading = form.formState.isSubmitting;

  return (
    <Layout>
      <div className="container mx-auto max-w-md px-4 py-20">
        <Card className="border-slate-200 shadow-lg dark:border-slate-700 dark:bg-slate-800/50">
          <CardContent className="p-8">
            <div className="mb-8 text-center">
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-brand-100 dark:bg-brand-900/50">
                <Mail className="h-6 w-6 text-brand-600 dark:text-brand-400" />
              </div>
              <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
                Reset your password
              </h1>
              <p className="mt-2 text-slate-500 dark:text-slate-400">
                Enter your email and we’ll send a reset link
              </p>
            </div>

            {submitted ? (
              <div
                role="status"
                className="flex items-start gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-800 dark:bg-emerald-900/30"
              >
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <div>
                  <p className="text-sm text-emerald-700 dark:text-emerald-300">
                    If that email address is in our system, you’ll receive a
                    reset link shortly.
                  </p>
                  {developmentResetUrl && (
                    <a
                      href={developmentResetUrl}
                      className="mt-3 inline-block text-sm font-medium text-emerald-800 underline dark:text-emerald-200"
                    >
                      Open development reset link
                    </a>
                  )}
                </div>
              </div>
            ) : (
              <>
                {submitError && (
                  <div
                    role="alert"
                    className="mb-6 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3 dark:border-red-800 dark:bg-red-900/30"
                  >
                    <AlertCircle className="h-4 w-4 shrink-0 text-red-500" />
                    <p className="text-sm text-red-700 dark:text-red-300">
                      {submitError}
                    </p>
                  </div>
                )}
                <Form {...form}>
                  <form
                    onSubmit={form.handleSubmit(onSubmit)}
                    className="space-y-4"
                  >
                    <FormField
                      control={form.control}
                      name="email"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Email address</FormLabel>
                          <FormControl>
                            <Input
                              type="email"
                              autoComplete="email"
                              placeholder="you@example.com"
                              disabled={loading}
                              data-testid="input-forgot-password-email"
                              {...field}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <Button
                      type="submit"
                      className="w-full bg-slate-900 text-white hover:bg-slate-800 dark:bg-brand-600 dark:hover:bg-brand-700"
                      disabled={loading}
                      data-testid="button-forgot-password-submit"
                    >
                      {loading ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Sending...
                        </>
                      ) : (
                        "Send reset link"
                      )}
                    </Button>
                  </form>
                </Form>
              </>
            )}

            <p className="mt-6 text-center text-sm text-slate-500 dark:text-slate-400">
              <Link
                href="/login"
                className="font-medium text-brand-600 hover:text-brand-700 dark:text-brand-400"
              >
                Back to sign in
              </Link>
            </p>
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
}
