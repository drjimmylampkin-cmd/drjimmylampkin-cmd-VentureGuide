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
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Loader2, Lock, AlertCircle, CheckCircle2 } from "lucide-react";
import { Link, useSearch } from "wouter";
import { authApi } from "@/lib/api";
import {
  resetPasswordFormSchema,
  type ResetPasswordFormValues,
} from "@shared/auth-schemas";

export default function ResetPassword() {
  usePageMeta({
    title: "Reset Password",
    description: "Set a new password for your VentureGuide account.",
    canonical: "https://ventureguide.com/reset-password",
  });
  const search = useSearch();
  const token = new URLSearchParams(search).get("token") ?? "";
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const form = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordFormSchema),
    defaultValues: { password: "", confirmPassword: "" },
  });

  const onSubmit = async (values: ResetPasswordFormValues) => {
    setSubmitError(null);
    try {
      await authApi.resetPassword(token, values.password);
      setSuccess(true);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Reset failed");
    }
  };

  const loading = form.formState.isSubmitting;
  const disabled = loading || !token;

  return (
    <Layout>
      <div className="container mx-auto px-4 max-w-md py-20">
        <Card className="border-slate-200 dark:border-slate-700 shadow-lg dark:bg-slate-800/50">
          <CardContent className="p-8">
            <div className="text-center mb-8">
              <div className="w-12 h-12 bg-brand-100 dark:bg-brand-900/50 rounded-xl flex items-center justify-center mx-auto mb-4">
                <Lock className="h-6 w-6 text-brand-600 dark:text-brand-400" />
              </div>
              <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
                Set new password
              </h1>
              <p className="text-slate-500 dark:text-slate-400 mt-2">
                Choose a strong password for your account
              </p>
            </div>

            {success ? (
              <div
                role="status"
                className="bg-emerald-50 dark:bg-emerald-900/30 border border-emerald-200 dark:border-emerald-800 rounded-lg p-4 flex items-start gap-3"
              >
                <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm text-emerald-700 dark:text-emerald-300 mb-2">
                    Password updated successfully!
                  </p>
                  <Link
                    href="/login"
                    className="text-sm font-medium text-emerald-700 dark:text-emerald-300 underline"
                  >
                    Sign in with your new password
                  </Link>
                </div>
              </div>
            ) : (
              <>
                {!token && (
                  <div
                    role="alert"
                    className="bg-amber-50 dark:bg-amber-900/30 border border-amber-200 dark:border-amber-800 rounded-lg p-3 mb-6"
                  >
                    <p className="text-sm text-amber-700 dark:text-amber-300">
                      Missing reset token. Please use the link from your email.
                    </p>
                  </div>
                )}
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
                      name="password"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>New password</FormLabel>
                          <FormControl>
                            <Input
                              type="password"
                              autoComplete="new-password"
                              placeholder="At least 12 characters"
                              disabled={disabled}
                              data-testid="input-reset-password"
                              {...field}
                            />
                          </FormControl>
                          <FormDescription>
                            Include uppercase, lowercase, a number, and a symbol.
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="confirmPassword"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Confirm password</FormLabel>
                          <FormControl>
                            <Input
                              type="password"
                              autoComplete="new-password"
                              placeholder="Repeat your new password"
                              disabled={disabled}
                              data-testid="input-reset-confirm-password"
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
                      disabled={disabled}
                      data-testid="button-reset-password-submit"
                    >
                      {loading ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin mr-2" />
                          Updating...
                        </>
                      ) : (
                        "Update password"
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
