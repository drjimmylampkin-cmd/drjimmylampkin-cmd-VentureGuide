import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { motion, AnimatePresence } from "framer-motion";
import { Mail, X, Send, CheckCircle, Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormMessage,
} from "@/components/ui/form";
import {
  emailCaptureFormSchema,
  type EmailCaptureFormValues,
} from "@shared/auth-schemas";

interface EmailCaptureProps {
  source: string;
  context?: Record<string, unknown>;
  heading?: string;
  description?: string;
  onDismiss?: () => void;
  onSuccess?: () => void;
  variant?: "inline" | "banner";
}

export function EmailCapture({
  source,
  context,
  heading = "Get your free formation guide",
  description = "Enter your email and we'll send you a personalized guide.",
  onDismiss,
  onSuccess,
  variant = "banner",
}: EmailCaptureProps) {
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [successEmail, setSuccessEmail] = useState<string | null>(null);
  const [dismissed, setDismissed] = useState(false);

  const form = useForm<EmailCaptureFormValues>({
    resolver: zodResolver(emailCaptureFormSchema),
    defaultValues: { email: "" },
  });

  if (dismissed) return null;

  const onSubmit = async (values: EmailCaptureFormValues) => {
    setSubmitError(null);
    try {
      const res = await fetch("/api/email-leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: values.email, source, context }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Something went wrong");
      }

      setSuccessEmail(values.email);
      onSuccess?.();
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : "Failed to submit. Please try again.",
      );
    }
  };

  const handleDismiss = () => {
    setDismissed(true);
    onDismiss?.();
  };

  const loading = form.formState.isSubmitting;

  if (successEmail) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        role="status"
        className={`rounded-xl border border-emerald-200 bg-emerald-50 p-5 ${variant === "banner" ? "max-w-xl mx-auto" : ""}`}
      >
        <div className="flex items-center gap-3">
          <CheckCircle className="h-6 w-6 text-emerald-600 flex-shrink-0" />
          <div>
            <p className="font-semibold text-emerald-800">You're all set!</p>
            <p className="text-sm text-emerald-700">
              We'll be in touch at {successEmail}.
            </p>
          </div>
        </div>
      </motion.div>
    );
  }

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -10 }}
        className={`relative rounded-xl border border-brand-200 bg-gradient-to-br from-brand-50 to-white p-5 ${variant === "banner" ? "max-w-xl mx-auto" : ""}`}
      >
        <button
          type="button"
          onClick={handleDismiss}
          className="absolute top-3 right-3 text-slate-400 hover:text-slate-600 transition-colors"
          aria-label="Dismiss"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-start gap-3 mb-4">
          <div className="p-2 bg-brand-100 rounded-lg flex-shrink-0">
            <Mail className="h-5 w-5 text-brand-600" />
          </div>
          <div>
            <p className="font-semibold text-slate-900">{heading}</p>
            <p className="text-sm text-slate-600">{description}</p>
          </div>
        </div>

        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(onSubmit)}
            className="space-y-2"
            noValidate
          >
            <div className="flex gap-2">
              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem className="flex-1 space-y-1">
                    <FormControl>
                      <Input
                        type="email"
                        autoComplete="email"
                        placeholder="you@example.com"
                        disabled={loading}
                        className="bg-white"
                        data-testid="input-email-capture"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <Button
                type="submit"
                disabled={loading}
                className="bg-brand-600 hover:bg-brand-700 gap-1"
                data-testid="button-email-capture-submit"
                aria-label="Submit email"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <>
                    <Send className="h-4 w-4" />
                    <span className="hidden sm:inline">Send</span>
                  </>
                )}
              </Button>
            </div>
            {submitError && (
              <p role="alert" className="text-sm text-red-600">
                {submitError}
              </p>
            )}
          </form>
        </Form>
      </motion.div>
    </AnimatePresence>
  );
}
