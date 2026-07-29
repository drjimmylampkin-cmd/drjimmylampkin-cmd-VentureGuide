import { useState, type FormEvent } from "react";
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
import { Loader2, LogIn, AlertCircle, ShieldCheck } from "lucide-react";
import { useLocation, Link, useSearch } from "wouter";
import { useAuth, type User } from "@/lib/auth";
import {
  loginFormSchema,
  type LoginFormValues,
} from "@shared/auth-schemas";

export default function Login() {
  usePageMeta({
    title: "Sign In",
    description: "Sign in to your VentureGuide account to access your business formation progress, documents, and compliance tools.",
    canonical: "https://ventureguide.com/login",
  });
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [verificationRequired, setVerificationRequired] = useState(false);
  const [challengeToken, setChallengeToken] = useState<string | null>(null);
  const [mfaCode, setMfaCode] = useState("");
  const [mfaSubmitting, setMfaSubmitting] = useState(false);
  const [, setLocation] = useLocation();
  const search = useSearch();
  const { login, verifyMfaLogin } = useAuth();

  const form = useForm<LoginFormValues>({
    resolver: zodResolver(loginFormSchema),
    defaultValues: { username: "", password: "" },
  });

  const destinationAfterLogin = (user: User) => {
    const requested = new URLSearchParams(search).get("next");
    const safeDestination =
      requested?.startsWith("/") && !requested.startsWith("//")
      ? requested
      : "/dashboard";
    return user.mfaEnrollmentRequired
      ? `/mfa-setup?next=${encodeURIComponent(safeDestination)}`
      : safeDestination;
  };

  const onSubmit = async (values: LoginFormValues) => {
    setSubmitError(null);
    setVerificationRequired(false);
    const result = await login(values.username, values.password);
    if (result.mfaRequired && result.challengeToken) {
      setChallengeToken(result.challengeToken);
      setMfaCode("");
    } else if (result.success && result.user) {
      setLocation(destinationAfterLogin(result.user));
    } else {
      setSubmitError(result.error || "Login failed");
      setVerificationRequired(result.emailVerificationRequired === true);
    }
  };

  const onMfaSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!challengeToken || !mfaCode.trim()) return;
    setSubmitError(null);
    setMfaSubmitting(true);
    const result = await verifyMfaLogin(challengeToken, mfaCode.trim());
    setMfaSubmitting(false);
    if (result.success && result.user) {
      setLocation(destinationAfterLogin(result.user));
      return;
    }
    setSubmitError(result.error || "MFA verification failed");
  };

  const loading = form.formState.isSubmitting || mfaSubmitting;

  return (
    <Layout>
      <div className="container mx-auto px-4 max-w-md py-20">
        <Card className="border-slate-200 dark:border-slate-700 shadow-lg dark:bg-slate-800/50">
          <CardContent className="p-8">
            <div className="text-center mb-8">
              <div className="w-12 h-12 bg-brand-100 dark:bg-brand-900/50 rounded-xl flex items-center justify-center mx-auto mb-4">
                {challengeToken ? (
                  <ShieldCheck className="h-6 w-6 text-brand-600 dark:text-brand-400" />
                ) : (
                  <LogIn className="h-6 w-6 text-brand-600 dark:text-brand-400" />
                )}
              </div>
              <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
                {challengeToken ? "Verify your sign in" : "Welcome back"}
              </h1>
              <p className="text-slate-500 dark:text-slate-400 mt-2">
                {challengeToken
                  ? "Enter your authenticator or recovery code"
                  : "Sign in to your VentureGuide account"}
              </p>
            </div>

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

            {verificationRequired && (
              <p className="mb-6 text-center text-sm text-slate-600 dark:text-slate-300">
                Need another link?{" "}
                <Link
                  href="/verify-email"
                  className="font-medium text-brand-600 dark:text-brand-400"
                >
                  Resend verification
                </Link>
              </p>
            )}

            {challengeToken ? (
              <form onSubmit={onMfaSubmit} className="space-y-4">
                <div className="space-y-2">
                  <label
                    htmlFor="mfa-code"
                    className="text-sm font-medium text-slate-900 dark:text-white"
                  >
                    Authentication code
                  </label>
                  <Input
                    id="mfa-code"
                    value={mfaCode}
                    onChange={(event) => setMfaCode(event.target.value)}
                    autoComplete="one-time-code"
                    inputMode="text"
                    placeholder="6-digit code or recovery code"
                    disabled={loading}
                    autoFocus
                    data-testid="input-login-mfa-code"
                  />
                </div>
                <Button
                  type="submit"
                  className="w-full bg-slate-900 hover:bg-slate-800 dark:bg-brand-600 dark:hover:bg-brand-700 text-white"
                  disabled={loading || !mfaCode.trim()}
                  data-testid="button-login-mfa-submit"
                >
                  {mfaSubmitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin mr-2" />
                      Verifying...
                    </>
                  ) : (
                    "Verify and sign in"
                  )}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  className="w-full"
                  onClick={() => {
                    setChallengeToken(null);
                    setMfaCode("");
                    setSubmitError(null);
                  }}
                  disabled={loading}
                >
                  Use a different account
                </Button>
              </form>
            ) : (
              <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <FormField
                  control={form.control}
                  name="username"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Username or email</FormLabel>
                      <FormControl>
                        <Input
                          type="text"
                          autoComplete="username"
                          placeholder="Enter your username or email"
                          disabled={loading}
                          data-testid="input-login-username"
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
                      <div className="flex items-center justify-between">
                        <FormLabel>Password</FormLabel>
                        <Link
                          href="/forgot-password"
                          className="text-xs text-brand-600 dark:text-brand-400 hover:text-brand-700"
                        >
                          Forgot password?
                        </Link>
                      </div>
                      <FormControl>
                        <Input
                          type="password"
                          autoComplete="current-password"
                          placeholder="Enter your password"
                          disabled={loading}
                          data-testid="input-login-password"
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
                  data-testid="button-login-submit"
                >
                  {loading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin mr-2" />
                      Signing in...
                    </>
                  ) : (
                    "Sign in"
                  )}
                </Button>
                </form>
              </Form>
            )}

            <p className="text-center text-sm text-slate-500 dark:text-slate-400 mt-6">
              Don't have an account?{" "}
              <Link
                href="/register"
                className="text-brand-600 dark:text-brand-400 hover:text-brand-700 font-medium"
              >
                Create one
              </Link>
            </p>
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
}
