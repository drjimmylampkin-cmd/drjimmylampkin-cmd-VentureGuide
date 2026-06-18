import { useState } from "react";
import { useForm } from "react-hook-form";
import { usePageMeta } from "@/hooks/use-page-meta";
import { zodResolver } from "@hookform/resolvers/zod";
import { Layout } from "@/components/layout";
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
import { Loader2, Mail, AlertCircle, CheckCircle2 } from "lucide-react";
import { Link } from "wouter";
import { authApi } from "@/lib/api";
import {
  forgotPasswordFormSchema,
  type ForgotPasswordFormValues,
} from "@shared/auth-schemas";

export default function ForgotPassword() {
  usePageMeta({
    title: "Forgot Password",
    description: "Reset your VentureGuide account password to regain access to your business formation tools and documents.",
    canonical: "https://ventureguide.com/forgot-password",
  });
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const form = useForm<ForgotPasswordFormValues>({
    resolver: zodResolver(forgotPasswordFormSchema),
    defaultValues: { email: "" },
  });

  const onSubmit = async (values: ForgotPasswordFormValues) => {
    setSubmitError(null);
    try {
      await authApi.forgotPassword(values.email);
      setSubmitted(true);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Request failed");
    }
  };

  const loading = form.formState.isSubmitting;

  return (
    <Layout>
      <div className="container mx-auto px-4 max-w-md py-20">
        <Card className="border-slate-200 dark:border-slate-700 shadow-lg dark:bg-slate-800/50">
          <CardContent className="p-8">
            <div className="text-center mb-8">
              <div className="w-12 h-12 bg-brand-100 dark:bg-brand-900/50 rounded-xl flex items-center justify-center mx-auto mb-4">
                <Mail className="h-6 w-6 text-brand-600 dark:text-brand-400" />
              </div>
              <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
                Reset your password
              </h1>
              <p className="text-slate-500 dark:text-slate-400 mt-2">
                Enter your email and we'll send a reset link
              </p>
            </div>

            {submitted ? (
              <div
                role="status"
                className="bg-emerald-50 dark:bg-emerald-900/30 border border-emerald-200 dark:border-emerald-800 rounded-lg p-4 flex items-start gap-3"
              >
                <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <p className="text-sm text-emerald-700 dark:text-emerald-300">
                  If that email address is in our system, you'll receive a reset
                  link shortly.
                </p>
              </div>
            ) : (
              <>
                {submitError && (
                  <div
                    role="alert"
                    className="bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 rounded-lg p-3 mb-6 flex items-center gap-2"
                  >
                    <AlertCircle className="h-4 w-4 text-red-500 flex-shrink-0" />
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
                      className="w-full bg-slate-900 hover:bg-slate-800 dark:bg-brand-600 dark:hover:bg-brand-700 text-white"
                      disabled={loading}
                      data-testid="button-forgot-password-submit"
                    >
                      {loading ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin mr-2" />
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

            <p className="text-center text-sm text-slate-500 dark:text-slate-400 mt-6">
              <Link
                href="/login"
                className="text-brand-600 dark:text-brand-400 hover:text-brand-700 font-medium"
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
