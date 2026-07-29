import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link, useSearch } from "wouter";
import { AlertCircle, CheckCircle2, Loader2, ShieldCheck } from "lucide-react";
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
import { usePageMeta } from "@/hooks/use-page-meta";
import { authApi } from "@/lib/api";
import {
  resetPasswordFormSchema,
  type ResetPasswordFormValues,
} from "@shared/auth-schemas";

export default function AdminInvitation() {
  usePageMeta({
    title: "Accept Administrator Invitation",
    description: "Complete the secure VentureGuide administrator setup.",
    canonical: "https://ventureguide.com/admin-invitation",
  });
  const token = new URLSearchParams(useSearch()).get("token") ?? "";
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const form = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordFormSchema),
    defaultValues: { password: "", confirmPassword: "" },
  });

  const submit = async (values: ResetPasswordFormValues) => {
    setError(null);
    try {
      await authApi.acceptAdminInvitation(token, values.password);
      setSuccess(true);
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "The invitation could not be accepted.",
      );
    }
  };

  return (
    <Layout>
      <div className="container mx-auto max-w-md px-4 py-20">
        <Card className="border-slate-200 shadow-lg dark:border-slate-700 dark:bg-slate-800/50">
          <CardContent className="p-8">
            <div className="mb-8 text-center">
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-brand-100 dark:bg-brand-900/50">
                <ShieldCheck className="h-6 w-6 text-brand-600 dark:text-brand-400" />
              </div>
              <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
                Administrator setup
              </h1>
              <p className="mt-2 text-slate-500 dark:text-slate-400">
                Set a unique password, then sign in and enroll MFA.
              </p>
            </div>

            {success ? (
              <div
                role="status"
                className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-800 dark:bg-emerald-900/30"
              >
                <div className="flex gap-3">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                  <div>
                    <p className="font-medium text-emerald-800 dark:text-emerald-200">
                      Invitation accepted.
                    </p>
                    <p className="mt-1 text-sm text-emerald-700 dark:text-emerald-300">
                      Sign in now. VentureGuide will take you directly to MFA
                      enrollment before allowing administrative access.
                    </p>
                    <Link
                      href="/login?next=%2Fadmin"
                      className="mt-3 inline-block text-sm font-medium text-emerald-800 underline dark:text-emerald-200"
                    >
                      Continue to sign in
                    </Link>
                  </div>
                </div>
              </div>
            ) : (
              <>
                {!token && (
                  <div
                    role="alert"
                    className="mb-5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 dark:border-amber-800 dark:bg-amber-900/30 dark:text-amber-200"
                  >
                    The invitation token is missing. Open the complete URL
                    produced by the administrator bootstrap command.
                  </div>
                )}
                {error && (
                  <div
                    role="alert"
                    className="mb-5 flex gap-2 rounded-lg border border-red-200 bg-red-50 p-3 dark:border-red-800 dark:bg-red-900/30"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-500" />
                    <p className="text-sm text-red-700 dark:text-red-300">
                      {error}
                    </p>
                  </div>
                )}
                <Form {...form}>
                  <form
                    onSubmit={form.handleSubmit(submit)}
                    className="space-y-4"
                  >
                    <FormField
                      control={form.control}
                      name="password"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Password</FormLabel>
                          <FormControl>
                            <Input
                              type="password"
                              autoComplete="new-password"
                              disabled={form.formState.isSubmitting || !token}
                              {...field}
                            />
                          </FormControl>
                          <FormDescription>
                            At least 12 characters with uppercase, lowercase, a
                            number, and a symbol.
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
                              disabled={form.formState.isSubmitting || !token}
                              {...field}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <Button
                      type="submit"
                      className="w-full"
                      disabled={form.formState.isSubmitting || !token}
                    >
                      {form.formState.isSubmitting ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Securing account...
                        </>
                      ) : (
                        "Accept invitation"
                      )}
                    </Button>
                  </form>
                </Form>
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
}
