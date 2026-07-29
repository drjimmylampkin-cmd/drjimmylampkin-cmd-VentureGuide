import { useEffect, useState, type FormEvent } from "react";
import { Link, useSearch } from "wouter";
import { AlertCircle, CheckCircle2, Loader2, Mail } from "lucide-react";
import { Layout } from "@/components/layout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { usePageMeta } from "@/hooks/use-page-meta";
import { authApi } from "@/lib/api";

export default function VerifyEmail() {
  usePageMeta({
    title: "Verify Email",
    description: "Verify your VentureGuide email address.",
    canonical: "https://ventureguide.com/verify-email",
  });
  const token = new URLSearchParams(useSearch()).get("token") ?? "";
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(Boolean(token));
  const [success, setSuccess] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [developmentVerificationUrl, setDevelopmentVerificationUrl] =
    useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    let active = true;
    void authApi
      .verifyEmail(token)
      .then((result) => {
        if (!active) return;
        setSuccess(true);
        setMessage(result.message);
      })
      .catch((reason) => {
        if (!active) return;
        setError(
          reason instanceof Error
            ? reason.message
            : "Email verification failed.",
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token]);

  const resend = async (event: FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setError(null);
    setMessage(null);
    setDevelopmentVerificationUrl(null);
    try {
      const result = await authApi.resendVerification(email);
      setMessage(result.message);
      setDevelopmentVerificationUrl(
        result.debug?.verificationUrl ?? null,
      );
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Verification delivery failed.",
      );
    } finally {
      setLoading(false);
    }
  };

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
                Verify your email
              </h1>
              <p className="mt-2 text-slate-500 dark:text-slate-400">
                Verification protects your account and unlocks saved work.
              </p>
            </div>

            {loading && token && (
              <div role="status" className="flex items-center justify-center gap-2 py-6">
                <Loader2 className="h-5 w-5 animate-spin" />
                <span>Verifying your email...</span>
              </div>
            )}

            {success && (
              <div
                role="status"
                className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-800 dark:bg-emerald-900/30"
              >
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                  <div>
                    <p className="font-medium text-emerald-800 dark:text-emerald-200">
                      {message ?? "Email verified successfully."}
                    </p>
                    <Link
                      href="/login"
                      className="mt-3 inline-block text-sm font-medium text-emerald-800 underline dark:text-emerald-200"
                    >
                      Continue to sign in
                    </Link>
                  </div>
                </div>
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="mb-5 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 dark:border-red-800 dark:bg-red-900/30"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-500" />
                <p className="text-sm text-red-700 dark:text-red-300">
                  {error}
                </p>
              </div>
            )}

            {!success && !token && (
              <form onSubmit={resend} className="space-y-4">
                <div className="space-y-2">
                  <label
                    htmlFor="verification-email"
                    className="text-sm font-medium text-slate-900 dark:text-white"
                  >
                    Email address
                  </label>
                  <Input
                    id="verification-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="you@example.com"
                    disabled={loading}
                    required
                  />
                </div>
                <Button
                  type="submit"
                  className="w-full"
                  disabled={loading || !email.trim()}
                >
                  {loading ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Sending...
                    </>
                  ) : (
                    "Send a new verification link"
                  )}
                </Button>
                {message && (
                  <p role="status" className="text-sm text-emerald-700 dark:text-emerald-300">
                    {message}
                  </p>
                )}
                {developmentVerificationUrl && (
                  <a
                    href={developmentVerificationUrl}
                    className="inline-block text-sm font-medium text-emerald-800 underline dark:text-emerald-200"
                  >
                    Open development verification link
                  </a>
                )}
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
}
