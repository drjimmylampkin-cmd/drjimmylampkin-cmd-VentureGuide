import { Layout } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  Check,
  Crown,
  Sparkles,
  ArrowRight,
  Star,
  Loader2,
  AlertCircle,
} from "lucide-react";
import { motion } from "framer-motion";
import { Link } from "wouter";
import { useAuth } from "@/lib/auth";
import { stripeApi } from "@/lib/api";
import { trackAction } from "@/lib/actions";
import { useEffect, useState } from "react";
import { usePageMeta } from "@/hooks/use-page-meta";

const FREE_FEATURES = [
  "Generalized 50-state compliance guidance",
  "AI Business Name Generator (5/day)",
  "Basic post-formation checklist",
  "Resource library",
  "Basic document templates",
  "Dashboard and saved progress",
  "AI chat assistant",
];

const PRO_FEATURES = [
  "Everything in Free",
  "10-step Formation Wizard",
  "Funding directory (100+ options)",
  "All 15 document templates",
  "Unlimited AI name generation",
  "Advanced checklist items",
  "Compliance alerts",
  "Saved document downloads",
  "Priority support",
  "Subscription management from your dashboard",
];

const COMPARISON_TABLE = [
  { feature: "Formation wizard", free: "—", pro: "Full 10-step guide" },
  { feature: "Funding directory", free: "—", pro: "100+ options" },
  { feature: "AI name generations", free: "5 per day", pro: "Unlimited" },
  {
    feature: "Document templates",
    free: "Starter set",
    pro: "All 15 templates",
  },
  { feature: "Checklist guidance", free: "Core items", pro: "Advanced items" },
  {
    feature: "Compliance reminders",
    free: "View deadlines",
    pro: "Priority alerts",
  },
  {
    feature: "Saved document downloads",
    free: "Basic access",
    pro: "Included",
  },
];

const TESTIMONIALS = [
  {
    name: "Sarah M.",
    role: "LLC Owner, Texas",
    text: "VentureGuide Pro saved me hundreds compared to LegalZoom. The document templates alone are worth it.",
    rating: 5,
  },
  {
    name: "Marcus J.",
    role: "Startup Founder, Delaware",
    text: "The compliance reminders help me track dates and verify requirements with the relevant agency.",
    rating: 5,
  },
  {
    name: "Lisa C.",
    role: "Freelancer, California",
    text: "Started with the free plan and upgraded for the contract templates. Best investment for my business.",
    rating: 5,
  },
];

export default function Pricing() {
  usePageMeta({
    title: "Pricing",
    description: "Start for free. Upgrade to VentureGuide Pro for $9/month and unlock unlimited name generation, the full document library, advanced compliance tools, and more.",
    canonical: "https://ventureguide.com/pricing",
  });
  const { user } = useAuth();
  const isPro = user
    ? ["admin", "developer", "pro"].includes(user.role)
    : false;
  const [upgrading, setUpgrading] = useState(false);
  const [upgradeNotice, setUpgradeNotice] = useState<{
    kind: "cancelled" | "error";
    message: string;
  } | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("upgrade") === "cancelled") {
      setUpgradeNotice({
        kind: "cancelled",
        message:
          "Checkout was cancelled. No charge was made, and you can upgrade whenever you are ready.",
      });
      window.history.replaceState({}, "", "/pricing");
    }
  }, []);

  const handleUpgrade = async () => {
    void trackAction({
      actionType: "stripe_checkout_click",
      targetType: "stripe",
      targetId: "checkout",
      source: "pricing",
      placement: "pricing_cta",
    });

    if (!user) {
      window.location.href = "/register";
      return;
    }

    setUpgradeNotice(null);
    setUpgrading(true);
    try {
      const { url } = await stripeApi.createCheckoutSession();
      if (url) {
        window.location.href = url;
        return;
      }
    } catch (error) {
      console.error("pricing: failed to start Stripe checkout", error);
      const message =
        error instanceof Error
          ? error.message.replace(/^\d+:\s*/, "")
          : "Secure checkout is temporarily unavailable.";
      setUpgradeNotice({ kind: "error", message });
    }

    setUpgrading(false);
  };

  return (
    <Layout>
      <section className="py-24 bg-linear-to-b from-slate-50 to-white dark:from-slate-900 dark:to-slate-800">
        <div className="container mx-auto px-4">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-center max-w-3xl mx-auto mb-16"
          >
            <Badge
              variant="outline"
              className="mb-4 px-3 py-1 border-brand-200 text-brand-600 dark:text-brand-400 dark:border-brand-700"
              data-testid="badge-pricing"
            >
              Simple Pricing
            </Badge>
            <h1
              className="text-4xl md:text-5xl font-heading font-bold text-slate-900 dark:text-white mb-6"
              data-testid="text-pricing-title"
            >
              Start free. Upgrade when you need more firepower.
            </h1>
            <p className="text-lg text-slate-600 dark:text-slate-400">
              The free plan gives you compliance data, AI tools, and starter
              templates. Pro unlocks the formation wizard, funding directory,
              and everything you need to launch.
            </p>
          </motion.div>

          {upgradeNotice && (
            <div
              role="status"
              className={`max-w-4xl mx-auto mb-8 rounded-xl border p-4 flex items-start gap-3 ${
                upgradeNotice.kind === "error"
                  ? "border-red-200 bg-red-50 text-red-800 dark:border-red-800 dark:bg-red-950/40 dark:text-red-200"
                  : "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
              }`}
              data-testid="stripe-upgrade-notice"
            >
              <AlertCircle className="h-5 w-5 mt-0.5 shrink-0" />
              <p className="text-sm">{upgradeNotice.message}</p>
            </div>
          )}

          <div className="grid md:grid-cols-2 gap-8 max-w-4xl mx-auto">
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.1 }}
            >
              <Card
                className="h-full border-slate-200 dark:border-slate-700"
                data-testid="card-free-plan"
              >
                <CardContent className="p-8">
                  <div className="mb-6">
                    <h3 className="text-xl font-heading font-bold text-slate-900 dark:text-white mb-1">
                      Free
                    </h3>
                    <p className="text-sm text-slate-500 dark:text-slate-400">
                      Everything needed to get started
                    </p>
                  </div>
                  <div className="mb-8">
                    <span className="text-5xl font-bold text-slate-900 dark:text-white">
                      $0
                    </span>
                    <span className="text-slate-500 dark:text-slate-400 ml-2">
                      forever
                    </span>
                  </div>
                  <Link href="/register">
                    <Button
                      variant="outline"
                      className="w-full mb-8 h-12 text-base"
                      data-testid="button-get-started-free"
                    >
                      Get Started Free
                    </Button>
                  </Link>
                  <ul className="space-y-3">
                    {FREE_FEATURES.map((feature) => (
                      <li key={feature} className="flex items-start gap-3">
                        <Check className="h-5 w-5 text-emerald-500 mt-0.5 shrink-0" />
                        <span className="text-sm text-slate-700 dark:text-slate-300">
                          {feature}
                        </span>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.2 }}
            >
              <Card
                className="h-full border-2 border-brand-500 dark:border-brand-400 relative overflow-hidden shadow-xl shadow-brand-500/10"
                data-testid="card-pro-plan"
              >
                <div className="absolute top-0 left-0 right-0 bg-linear-to-r from-brand-500 to-brand-600 text-white text-center text-sm font-semibold py-2">
                  <Crown className="h-4 w-4 inline mr-1.5" />
                  Most Popular
                </div>
                <CardContent className="p-8 pt-14">
                  <div className="mb-6">
                    <h3 className="text-xl font-heading font-bold text-slate-900 dark:text-white mb-1 flex items-center gap-2">
                      Pro
                      <Sparkles className="h-5 w-5 text-brand-500" />
                    </h3>
                    <p className="text-sm text-slate-500 dark:text-slate-400">
                      For serious entrepreneurs
                    </p>
                  </div>
                  <div className="mb-8">
                    <span className="text-5xl font-bold text-slate-900 dark:text-white">
                      $9
                    </span>
                    <span className="text-slate-500 dark:text-slate-400 ml-2">
                      /month
                    </span>
                  </div>
                  {isPro ? (
                    <Button
                      className="w-full mb-8 h-12 text-base bg-emerald-600 hover:bg-emerald-700"
                      disabled
                      data-testid="button-current-plan"
                    >
                      <Check className="h-5 w-5 mr-2" /> Current Plan
                    </Button>
                  ) : (
                    <Button
                      className="w-full mb-8 h-12 text-base bg-brand-600 hover:bg-brand-700 text-white shadow-lg shadow-brand-500/25"
                      onClick={handleUpgrade}
                      disabled={upgrading}
                      data-testid="button-upgrade-pro"
                    >
                      {upgrading ? (
                        <>
                          <Loader2 className="h-5 w-5 mr-2 animate-spin" />
                          Processing...
                        </>
                      ) : (
                        <>
                          Upgrade to Pro <ArrowRight className="h-5 w-5 ml-2" />
                        </>
                      )}
                    </Button>
                  )}
                  <ul className="space-y-3">
                    {PRO_FEATURES.map((feature) => (
                      <li key={feature} className="flex items-start gap-3">
                        <Check className="h-5 w-5 mt-0.5 shrink-0 text-brand-500" />
                        <span className="text-sm text-slate-900 dark:text-white font-medium">
                          {feature}
                        </span>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            </motion.div>
          </div>
        </div>
      </section>

      <section className="py-20 bg-white dark:bg-slate-900">
        <div className="container mx-auto px-4">
          <h2 className="text-2xl font-heading font-bold text-center text-slate-900 dark:text-white mb-12">
            Detailed Comparison
          </h2>
          <div className="max-w-3xl mx-auto">
            <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden shadow-sm">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-700 border-b border-slate-200 dark:border-slate-600">
                    <th scope="col" className="p-4 font-semibold text-slate-700 dark:text-slate-300 text-left">
                      Feature
                    </th>
                    <th scope="col" className="p-4 font-semibold text-slate-600 dark:text-slate-400 text-center">
                      Free
                    </th>
                    <th scope="col" className="p-4 font-semibold text-brand-600 dark:text-brand-400 text-center bg-brand-50 dark:bg-brand-900/30">
                      Pro
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {COMPARISON_TABLE.map((row, i) => (
                    <tr
                      key={i}
                      className="border-b border-slate-100 dark:border-slate-700 last:border-0"
                      data-testid={`row-comparison-${i}`}
                    >
                      <th scope="row" className="p-4 text-sm text-slate-700 dark:text-slate-300 font-normal text-left">
                        {row.feature}
                      </th>
                      <td className="p-4 text-sm text-center text-slate-500 dark:text-slate-400">
                        {row.free}
                      </td>
                      <td className="p-4 text-sm text-center text-brand-600 dark:text-brand-400 bg-brand-50/50 dark:bg-brand-900/10 font-medium">
                        {row.pro}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      <section className="py-20 bg-slate-50 dark:bg-slate-800/50">
        <div className="container mx-auto px-4">
          <h2 className="text-2xl font-heading font-bold text-center text-slate-900 dark:text-white mb-4">
            Trusted by Entrepreneurs
          </h2>
          <p className="text-center text-slate-500 dark:text-slate-400 mb-12">
            See what our users are saying
          </p>
          <div className="grid md:grid-cols-3 gap-6 max-w-5xl mx-auto">
            {TESTIMONIALS.map((t, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.1 }}
                viewport={{ once: true }}
              >
                <Card
                  className="h-full border-slate-200 dark:border-slate-700"
                  data-testid={`card-testimonial-${i}`}
                >
                  <CardContent className="p-6">
                    <div className="flex gap-0.5 mb-4">
                      {Array.from({ length: t.rating }).map((_, j) => (
                        <Star
                          key={j}
                          className="h-4 w-4 fill-amber-400 text-amber-400"
                        />
                      ))}
                    </div>
                    <p className="text-slate-700 dark:text-slate-300 text-sm mb-4 leading-relaxed">
                      "{t.text}"
                    </p>
                    <div>
                      <div className="font-semibold text-sm text-slate-900 dark:text-white">
                        {t.name}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {t.role}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      <section className="py-20 bg-white dark:bg-slate-900">
        <div className="container mx-auto px-4">
          <h2 className="text-2xl font-heading font-bold text-center text-slate-900 dark:text-white mb-12">
            Frequently Asked Questions
          </h2>
          <div className="max-w-2xl mx-auto space-y-6">
            {[
              {
                q: "Is the free plan really free?",
                a: "Yes. The free plan includes compliance data, the AI name generator, starter document templates, and the AI chat assistant. No credit card required.",
              },
              {
                q: "Can I cancel Pro anytime?",
                a: "Absolutely. Cancel from your dashboard and keep Pro access until the end of the current billing period.",
              },
              {
                q: "What payment methods do you accept?",
                a: "We accept major credit and debit cards through Stripe.",
              },
              {
                q: "Do I need Pro to form my business?",
                a: "Pro includes the full 10-step formation wizard and funding directory. The free plan gives you compliance data, document templates, and AI tools to explore before you upgrade.",
              },
            ].map((faq, i) => (
              <div
                key={i}
                className="border border-slate-200 dark:border-slate-700 rounded-xl p-6"
                data-testid={`faq-item-${i}`}
              >
                <h4 className="font-semibold text-slate-900 dark:text-white mb-2">
                  {faq.q}
                </h4>
                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  {faq.a}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="py-20 bg-linear-to-br from-brand-600 to-brand-700 text-white">
        <div className="container mx-auto px-4 text-center">
          <h2 className="text-3xl font-heading font-bold mb-4">
            Ready to level up?
          </h2>
          <p className="text-brand-100 max-w-xl mx-auto mb-8">
            Join thousands of entrepreneurs using VentureGuide to launch and
            grow their businesses.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link href="/register">
              <Button
                size="lg"
                variant="outline"
                className="bg-white/10 border-white/30 text-white hover:bg-white/20 h-12 px-8"
                data-testid="button-start-free-cta"
              >
                Start Free
              </Button>
            </Link>
            <Button
              size="lg"
              className="bg-white text-brand-700 hover:bg-white/90 h-12 px-8 shadow-lg"
              onClick={handleUpgrade}
              disabled={upgrading || isPro}
              data-testid="button-upgrade-cta"
            >
              {isPro
                ? "You're on Pro"
                : upgrading
                  ? "Processing..."
                  : "Upgrade to Pro"}
              {!isPro && !upgrading && <Crown className="h-5 w-5 ml-2" />}
            </Button>
          </div>
        </div>
      </section>
    </Layout>
  );
}
