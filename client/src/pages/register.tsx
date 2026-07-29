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
import {
  Loader2,
  UserPlus,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";
import { Link } from "wouter";
import { useAuth } from "@/lib/auth";
import {
  registerFormSchema,
  type RegisterFormValues,
} from "@shared/auth-schemas";

export default function Register() {
  usePageMeta({
    title: "Create Account",
    description: "Create a free VentureGuide account to save your business formation progress, generate documents, and track compliance.",
    canonical: "https://ventureguide.com/register",
  });
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [registeredEmail, setRegisteredEmail] = useState<string | null>(null);
  const [developmentVerificationUrl, setDevelopmentVerificationUrl] =
    useState<string | null>(null);
  const { register } = useAuth();

  const form = useForm<RegisterFormValues>({
    resolver: zodResolver(registerFormSchema),
    defaultValues: {
      username: "",
      email: "",
      password: "",
      confirmPassword: "",
    },
  });

  const onSubmit = async (values: RegisterFormValues) => {
    setSubmitError(null);
    const result = await register(values.username, values.email, values.password);
    if (result.success) {
      setRegisteredEmail(result.user?.email ?? values.email);
      setDevelopmentVerificationUrl(result.debug?.verificationUrl ?? null);
    } else {
      setSubmitError(result.error || "Registration failed");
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
                <UserPlus className="h-6 w-6 text-brand-600 dark:text-brand-400" />
              </div>
              <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
                Create an account
              </h1>
              <p className="text-slate-500 dark:text-slate-400 mt-2">
                Get started with VentureGuide
              </p>
            </div>

            {registeredEmail ? (
              <div
                role="status"
                className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-800 dark:bg-emerald-900/30"
              >
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <div>
                    <p className="font-medium text-emerald-800 dark:text-emerald-200">
                      Account created
                    </p>
                    <p className="mt-1 text-sm text-emerald-700 dark:text-emerald-300">
                      Verify {registeredEmail} using the link we sent, then
                      sign in. Registration does not sign you in until your
                      email is verified.
                    </p>
                  </div>
                </div>
                <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                  <Link
                    href="/login"
                    className="rounded-md bg-emerald-700 px-4 py-2 text-center text-sm font-medium text-white hover:bg-emerald-800"
                  >
                    Go to sign in
                  </Link>
                  <Link
                    href="/verify-email"
                    className="rounded-md border border-emerald-300 px-4 py-2 text-center text-sm font-medium text-emerald-800 hover:bg-emerald-100 dark:border-emerald-700 dark:text-emerald-200 dark:hover:bg-emerald-900/50"
                  >
                    Resend verification
                  </Link>
                </div>
                {developmentVerificationUrl && (
                  <a
                    href={developmentVerificationUrl}
                    className="mt-3 inline-block text-sm font-medium text-emerald-800 underline dark:text-emerald-200"
                  >
                    Open development verification link
                  </a>
                )}
              </div>
            ) : submitError ? (
              <div
                role="alert"
                className="bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 rounded-lg p-3 mb-6 flex items-center gap-2"
              >
                <AlertCircle className="h-4 w-4 text-red-500 shrink-0" />
                <p className="text-sm text-red-700 dark:text-red-300">
                  {submitError}
                </p>
              </div>
            ) : null}

            {!registeredEmail && (
              <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <FormField
                  control={form.control}
                  name="username"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Username</FormLabel>
                      <FormControl>
                        <Input
                          type="text"
                          autoComplete="username"
                          placeholder="Choose a username"
                          disabled={loading}
                          data-testid="input-register-username"
                          {...field}
                        />
                      </FormControl>
                      <FormDescription>
                        Letters, numbers, and underscores only
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email</FormLabel>
                      <FormControl>
                        <Input
                          type="email"
                          autoComplete="email"
                          placeholder="Enter your email"
                          disabled={loading}
                          data-testid="input-register-email"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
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
                          placeholder="Create a password"
                          disabled={loading}
                          data-testid="input-register-password"
                          {...field}
                        />
                      </FormControl>
                      <FormDescription>
                        At least 12 characters with uppercase, lowercase, a number,
                        and a symbol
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
                      <FormLabel>Confirm Password</FormLabel>
                      <FormControl>
                        <Input
                          type="password"
                          autoComplete="new-password"
                          placeholder="Confirm your password"
                          disabled={loading}
                          data-testid="input-register-confirm-password"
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
                  data-testid="button-register-submit"
                >
                  {loading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin mr-2" />
                      Creating account...
                    </>
                  ) : (
                    "Create account"
                  )}
                </Button>
                </form>
              </Form>
            )}

            <p className="text-center text-sm text-slate-500 dark:text-slate-400 mt-6">
              Already have an account?{" "}
              <Link
                href="/login"
                className="text-brand-600 dark:text-brand-400 hover:text-brand-700 font-medium"
              >
                Sign in
              </Link>
            </p>
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
}
