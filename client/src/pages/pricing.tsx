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
} from "lucide-react";
import { motion } from "framer-motion";
import { Link } from "wouter";
import { useAuth } from "@/lib/auth";
import { stripeApi } from "@/lib/api";
import { useState } from "react";

const FREE_FEATURES = [
  "50-state compliance data",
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
    text: "The compliance alerts keep me on track. I never miss a filing deadline anymore.",
    rating: 5,
  },
  {
    name: "Lisa C.",
    role: "Freelancer, California",
    text: "Started with the free plan and upgraded for the contract templates. Best investment for my business.",
    rating: 5,
  },
];

type BillingInterval = "monthly" | "annual";

const MONTHLY_PRICE = 9;
const ANNUAL_PRICE = 79;
const ANNUAL_SAVINGS_PCT = Math.round(
  ((MONTHLY_PRICE * 12 - ANNUAL_PRICE) / (MONTHLY_PRICE * 12)) * 100,
);

export default function Pricing() {
  const { user } = useAuth();
  const isPro = user
    ? ["admin", "developer", "pro"].includes(user.role)
    : false;
  const [upgrading, setUpgrading] = useState<BillingInterval | null>(null);
  const [billing, setBilling] = useState<BillingInterval>("annual");

  const handleUpgrade = async (plan: BillingInterval) => {
    if (!user) {
      window.location.href = "/register";
      return;
    }

    setUpgrading(plan);
    try {
      const { url } = await stripeApi.createCheckoutSession(plan);
      if (url) {
        window.location.href = url;
        return;
      }
    } catch (error) {
      console.error("pricing: failed to start Stripe checkout", error);
    }

    setUpgrading(null);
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

            <div
              role="radiogroup"
              aria-label="Billing interval"
              className="inline-flex mt-8 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-1"
              data-testid="billing-toggle"
            >
              <button
                role="radio"
                aria-checked={billing === "monthly"}
                onClick={() => setBilling("monthly")}
                className={`px-5 py-2 rounded-full text-sm font-medium transition-colors ${
                  billing === "monthly"
                    ? "bg-slate-900 text-white dark:bg-brand-600"
                    : "text-slate-600 dark:text-slate-300 hover:text-slate-900"
                }`}
                data-testid="billing-monthly"
              >
                Monthly
              </button>
              <button
                role="radio"
                aria-checked={billing === "annual"}
                onClick={() => setBilling("annual")}
                className={`px-5 py-2 rounded-full text-sm font-medium transition-colors inline-flex items-center gap-2 ${
                  billing === "annual"
                    ? "bg-slate-900 text-white dark:bg-brand-600"
                    : "text-slate-600 dark:text-slate-300 hover:text-slate-900"
                }`}
                data-testid="billing-annual"
              >
                Annual
                <span className="bg-emerald-100 text-emerald-700 text-[10px] font-bold px-2 py-0.5 rounded-full">
                  Save {ANNUAL_SAVINGS_PCT}%
                </span>
              </button>
            </div>
          </motion.div>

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
                  <div className="mb-2">
                    <span className="text-5xl font-bold text-slate-900 dark:text-white">
                      ${billing === "annual" ? ANNUAL_PRICE : MONTHLY_PRICE}
                    </span>
                    <span className="text-slate-500 dark:text-slate-400 ml-2">
                      {billing === "annual" ? "/year" : "/month"}
                    </span>
                  </div>
                  <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">
                    {billing === "annual"
                      ? `That's only $${(ANNUAL_PRICE / 12).toFixed(2)}/mo — billed yearly.`
                      : `Or $${ANNUAL_PRICE}/yr to save ${ANNUAL_SAVINGS_PCT}%.`}
                  </p>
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
                      onClick={() => handleUpgrade(billing)}
                      disabled={upgrading !== null}
                      data-testid="button-upgrade-pro"
                    >
                      {upgrading === billing ? (
                        <>
                          <Loader2 className="h-5 w-5 mr-2 animate-spin" />
                          Processing...
                        </>
                      ) : (
                        <>
                          Upgrade to Pro ({billing === "annual" ? "Annual" : "Monthly"})
                          <ArrowRight className="h-5 w-5 ml-2" />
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

      <section className="py-12 bg-white dark:bg-slate-900">
        <div className="container mx-auto px-4 max-w-4xl">
          <Card className="border-amber-200 dark:border-amber-700 bg-linear-to-br from-amber-50 to-white dark:from-amber-900/20 dark:to-slate-900">
            <CardContent className="p-8 md:p-10 flex flex-col md:flex-row md:items-center gap-6">
              <div className="flex-1">
                <Badge className="bg-amber-500 text-white mb-3 inline-flex">
                  Add-on
                </Badge>
                <h3 className="text-2xl font-heading font-bold text-slate-900 dark:text-white mb-2">
                  Want us to file for you?
                </h3>
                <p className="text-slate-600 dark:text-slate-400 mb-2">
                  Hand-off your formation to a partnered registered-agent service.
                  Flat $99 one-time fee on top of state filing fees — no monthly
                  charges, no surprise upsells.
                </p>
                <ul className="text-sm text-slate-700 dark:text-slate-300 space-y-1 mt-3">
                  <li className="flex items-start gap-2">
                    <Check className="h-4 w-4 text-emerald-500 mt-0.5 shrink-0" />
                    Filed in any of the 50 states + DC
                  </li>
                  <li className="flex items-start gap-2">
                    <Check className="h-4 w-4 text-emerald-500 mt-0.5 shrink-0" />
                    EIN application included
                  </li>
                  <li className="flex items-start gap-2">
                    <Check className="h-4 w-4 text-emerald-500 mt-0.5 shrink-0" />
                    Registered agent first year included
                  </li>
                </ul>
              </div>
              <div className="text-center md:text-right">
                <div className="mb-3">
                  <span className="text-4xl font-bold text-slate-900 dark:text-white">$99</span>
                  <span className="text-slate-500 dark:text-slate-400 ml-1">one-time</span>
                </div>
                <Link href="/file-for-me">
                  <Button
                    size="lg"
                    className="bg-amber-500 hover:bg-amber-600 text-white shadow-lg shadow-amber-500/25"
                    data-testid="button-file-for-me"
                  >
                    Get Started
                    <ArrowRight className="h-5 w-5 ml-2" />
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>
        </div>
      </section>

      <section className="py-20 bg-white dark:bg-slate-900">
        <div className="container mx-auto px-4">
          <h2 className="text-2xl font-heading font-bold text-center text-slate-900 dark:text-white mb-12">
            Detailed Comparison
          </h2>
          <div className="max-w-3xl mx-auto">
            <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden shadow-sm">
              <div className="grid grid-cols-3 bg-slate-50 dark:bg-slate-700 border-b border-slate-200 dark:border-slate-600">
                <div className="p-4 font-semibold text-slate-700 dark:text-slate-300">
                  Feature
                </div>
                <div className="p-4 font-semibold text-slate-600 dark:text-slate-400 text-center">
                  Free
                </div>
                <div className="p-4 font-semibold text-brand-600 dark:text-brand-400 text-center bg-brand-50 dark:bg-brand-900/30">
                  Pro
                </div>
              </div>
              {COMPARISON_TABLE.map((row, i) => (
                <div
                  key={i}
                  className="grid grid-cols-3 border-b border-slate-100 dark:border-slate-700 last:border-0"
                  data-testid={`row-comparison-${i}`}
                >
                  <div className="p-4 text-sm text-slate-700 dark:text-slate-300">
                    {row.feature}
                  </div>
                  <div className="p-4 text-sm text-center text-slate-500 dark:text-slate-400">
                    {row.free}
                  </div>
                  <div className="p-4 text-sm text-center text-brand-600 dark:text-brand-400 bg-brand-50/50 dark:bg-brand-900/10 font-medium">
                    {row.pro}
                  </div>
                </div>
              ))}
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
              onClick={() => handleUpgrade(billing)}
              disabled={upgrading !== null || isPro}
              data-testid="button-upgrade-cta"
            >
              {isPro
                ? "You're on Pro"
                : upgrading
                  ? "Processing..."
                  : `Upgrade to Pro (${billing === "annual" ? "Annual" : "Monthly"})`}
              {!isPro && !upgrading && <Crown className="h-5 w-5 ml-2" />}
            </Button>
          </div>
        </div>
      </section>
    </Layout>
  );
}
