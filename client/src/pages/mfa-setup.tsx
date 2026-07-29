import { useEffect, useState } from "react";
import { Link, useSearch } from "wouter";
import { AlertCircle, CheckCircle2, Copy, Loader2, ShieldCheck } from "lucide-react";
import { Layout } from "@/components/layout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { usePageMeta } from "@/hooks/use-page-meta";
import { authApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";

interface Enrollment {
  secret: string;
  otpauthUri: string;
}

export default function MfaSetup() {
  usePageMeta({
    title: "Set Up Multi-Factor Authentication",
    description: "Protect your VentureGuide account with an authenticator.",
    canonical: "https://ventureguide.com/mfa-setup",
  });
  const { user, refresh } = useAuth();
  const requested = new URLSearchParams(useSearch()).get("next");
  const destination =
    requested?.startsWith("/") && !requested.startsWith("//")
      ? requested
      : "/dashboard";
  const [enrollment, setEnrollment] = useState<Enrollment | null>(null);
  const [code, setCode] = useState("");
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
  const [alreadyEnabled, setAlreadyEnabled] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    void authApi
      .getMfaStatus()
      .then((status) => {
        if (active) setAlreadyEnabled(status.enabled);
      })
      .catch((reason) => {
        if (active) {
          setError(
            reason instanceof Error
              ? reason.message
              : "MFA status could not be loaded.",
          );
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const begin = async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await authApi.beginMfaEnrollment();
      setEnrollment({
        secret: result.secret,
        otpauthUri: result.otpauthUri,
      });
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "MFA enrollment could not start.",
      );
    } finally {
      setLoading(false);
    }
  };

  const verify = async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await authApi.verifyMfaEnrollment(code.trim());
      setRecoveryCodes(result.recoveryCodes ?? []);
      setAlreadyEnabled(true);
      await refresh();
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "The authentication code was not accepted.",
      );
    } finally {
      setLoading(false);
    }
  };

  const copySecret = async () => {
    if (!enrollment) return;
    try {
      await navigator.clipboard.writeText(enrollment.secret);
    } catch {
      setError("Copy failed. Select and copy the setup key manually.");
    }
  };

  return (
    <Layout>
      <div className="container mx-auto max-w-xl px-4 py-16">
        <Card className="border-slate-200 shadow-lg dark:border-slate-700 dark:bg-slate-800/50">
          <CardContent className="p-8">
            <div className="mb-8 text-center">
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-brand-100 dark:bg-brand-900/50">
                <ShieldCheck className="h-6 w-6 text-brand-600 dark:text-brand-400" />
              </div>
              <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
                Set up multi-factor authentication
              </h1>
              <p className="mt-2 text-slate-500 dark:text-slate-400">
                {user?.mfaEnrollmentRequired
                  ? "This security step is required before privileged access."
                  : "Add an authenticator to protect every sign in."}
              </p>
            </div>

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

            {recoveryCodes.length > 0 ? (
              <div
                role="status"
                className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-800 dark:bg-emerald-900/30"
              >
                <div className="flex gap-3">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                  <div className="min-w-0">
                    <p className="font-medium text-emerald-800 dark:text-emerald-200">
                      MFA is active
                    </p>
                    <p className="mt-1 text-sm text-emerald-700 dark:text-emerald-300">
                      Store these one-time recovery codes securely. They will
                      not be shown again.
                    </p>
                    <ul className="mt-3 grid grid-cols-1 gap-1 font-mono text-sm sm:grid-cols-2">
                      {recoveryCodes.map((recoveryCode) => (
                        <li key={recoveryCode}>{recoveryCode}</li>
                      ))}
                    </ul>
                    <Link
                      href={destination}
                      className="mt-4 inline-block text-sm font-medium text-emerald-800 underline dark:text-emerald-200"
                    >
                      Continue to dashboard
                    </Link>
                  </div>
                </div>
              </div>
            ) : alreadyEnabled ? (
              <div
                role="status"
                className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-center dark:border-emerald-800 dark:bg-emerald-900/30"
              >
                <p className="font-medium text-emerald-800 dark:text-emerald-200">
                  MFA is already active on this account.
                </p>
                <Link
                  href={destination}
                  className="mt-3 inline-block text-sm font-medium text-emerald-800 underline dark:text-emerald-200"
                >
                  Continue
                </Link>
              </div>
            ) : !enrollment ? (
              <Button className="w-full" onClick={begin} disabled={loading}>
                {loading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Preparing...
                  </>
                ) : (
                  "Begin authenticator setup"
                )}
              </Button>
            ) : (
              <div className="space-y-5">
                <div>
                  <p className="text-sm text-slate-600 dark:text-slate-300">
                    Add an account in your authenticator app using this setup
                    key:
                  </p>
                  <div className="mt-2 flex items-center gap-2">
                    <code className="min-w-0 flex-1 break-all rounded-md bg-slate-100 p-3 text-sm dark:bg-slate-900">
                      {enrollment.secret}
                    </code>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      onClick={copySecret}
                      aria-label="Copy setup key"
                    >
                      <Copy className="h-4 w-4" />
                    </Button>
                  </div>
                  <a
                    href={enrollment.otpauthUri}
                    className="mt-2 inline-block text-sm font-medium text-brand-600 underline dark:text-brand-400"
                  >
                    Open in an authenticator app
                  </a>
                </div>
                <div className="space-y-2">
                  <label
                    htmlFor="mfa-enrollment-code"
                    className="text-sm font-medium text-slate-900 dark:text-white"
                  >
                    6-digit authentication code
                  </label>
                  <Input
                    id="mfa-enrollment-code"
                    value={code}
                    onChange={(event) => setCode(event.target.value)}
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    disabled={loading}
                  />
                </div>
                <Button
                  className="w-full"
                  onClick={verify}
                  disabled={loading || !/^\d{6}$/.test(code.trim())}
                >
                  {loading ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Verifying...
                    </>
                  ) : (
                    "Verify and enable MFA"
                  )}
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
}
