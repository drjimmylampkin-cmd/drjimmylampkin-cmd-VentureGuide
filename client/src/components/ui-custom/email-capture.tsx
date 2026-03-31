import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Mail, X, Send, CheckCircle, Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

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
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState("");
  const [dismissed, setDismissed] = useState(false);

  if (dismissed) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      setErrorMsg("Please enter a valid email address.");
      setStatus("error");
      return;
    }

    setStatus("loading");
    setErrorMsg("");

    try {
      const res = await fetch("/api/email-leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), source, context }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Something went wrong");
      }

      setStatus("success");
      onSuccess?.();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to submit. Please try again.";
      setErrorMsg(message);
      setStatus("error");
    }
  };

  const handleDismiss = () => {
    setDismissed(true);
    onDismiss?.();
  };

  if (status === "success") {
    return (
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className={`rounded-xl border border-emerald-200 bg-emerald-50 p-5 ${variant === "banner" ? "max-w-xl mx-auto" : ""}`}
      >
        <div className="flex items-center gap-3">
          <CheckCircle className="h-6 w-6 text-emerald-600 flex-shrink-0" />
          <div>
            <p className="font-semibold text-emerald-800">You're all set!</p>
            <p className="text-sm text-emerald-700">We'll be in touch at {email}.</p>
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

        <form onSubmit={handleSubmit} className="flex gap-2">
          <Input
            type="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (status === "error") {
                setStatus("idle");
                setErrorMsg("");
              }
            }}
            className="flex-1 bg-white"
            disabled={status === "loading"}
          />
          <Button
            type="submit"
            disabled={!email.trim() || status === "loading"}
            className="bg-brand-600 hover:bg-brand-700 gap-1"
          >
            {status === "loading" ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <>
                <Send className="h-4 w-4" />
                <span className="hidden sm:inline">Send</span>
              </>
            )}
          </Button>
        </form>

        {status === "error" && errorMsg && (
          <p className="text-sm text-red-600 mt-2">{errorMsg}</p>
        )}
      </motion.div>
    </AnimatePresence>
  );
}
