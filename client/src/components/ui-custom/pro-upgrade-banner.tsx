import { Button } from "@/components/ui/button";
import { Crown, ArrowRight, Loader2, Sparkles, Lock } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { stripeApi } from "@/lib/api";
import { useState } from "react";
import { Link } from "wouter";

interface ProUpgradeBannerProps {
  title?: string;
  description?: string;
  features?: string[];
  variant?: "inline" | "card" | "minimal";
}

export function ProUpgradeBanner({
  title = "Unlock Pro Features",
  description = "Upgrade to Pro for advanced document templates, unlimited AI tools, and compliance alerts.",
  features,
  variant = "card",
}: ProUpgradeBannerProps) {
  const { user } = useAuth();
  const isPro = user ? ["admin", "developer", "pro"].includes(user.role) : false;
  const [upgrading, setUpgrading] = useState(false);

  if (isPro) return null;

  const handleUpgrade = async () => {
    if (!user) {
      window.location.href = "/register";
      return;
    }
    setUpgrading(true);
    try {
      const { url } = await stripeApi.createCheckoutSession();
      if (url) window.location.href = url;
    } catch {
      setUpgrading(false);
    }
  };

  if (variant === "minimal") {
    return (
      <div className="flex items-center gap-3 px-4 py-3 rounded-xl bg-brand-50 dark:bg-brand-900/20 border border-brand-200 dark:border-brand-800" data-testid="banner-pro-upgrade-minimal">
        <Lock className="h-4 w-4 text-brand-500 shrink-0" />
        <span className="text-sm text-brand-700 dark:text-brand-300 flex-1">{title}</span>
        <Link href="/pricing">
          <Button size="sm" variant="ghost" className="text-brand-600 hover:text-brand-700 hover:bg-brand-100 dark:hover:bg-brand-800 h-8 text-xs font-semibold" data-testid="button-view-pricing-minimal">
            View Plans <ArrowRight className="h-3 w-3 ml-1" />
          </Button>
        </Link>
      </div>
    );
  }

  if (variant === "inline") {
    return (
      <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 p-4 rounded-xl bg-linear-to-r from-brand-50 to-indigo-50 dark:from-brand-900/20 dark:to-indigo-900/20 border border-brand-200 dark:border-brand-800" data-testid="banner-pro-upgrade-inline">
        <div className="flex items-center gap-3 flex-1">
          <div className="w-10 h-10 rounded-xl bg-brand-100 dark:bg-brand-800 flex items-center justify-center shrink-0">
            <Crown className="h-5 w-5 text-brand-600 dark:text-brand-400" />
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-900 dark:text-white">{title}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">{description}</p>
          </div>
        </div>
        <Button
          size="sm"
          className="bg-brand-600 hover:bg-brand-700 text-white shadow-sm h-9"
          onClick={handleUpgrade}
          disabled={upgrading}
          data-testid="button-upgrade-inline"
        >
          {upgrading ? <Loader2 className="h-4 w-4 animate-spin" /> : <>Upgrade <ArrowRight className="h-3.5 w-3.5 ml-1" /></>}
        </Button>
      </div>
    );
  }

  return (
    <div className="rounded-2xl bg-linear-to-br from-brand-600 via-brand-700 to-indigo-700 p-8 text-white relative overflow-hidden" data-testid="banner-pro-upgrade-card">
      <div className="absolute top-0 right-0 w-64 h-64 bg-white/5 rounded-full -translate-y-1/2 translate-x-1/2" />
      <div className="absolute bottom-0 left-0 w-48 h-48 bg-white/5 rounded-full translate-y-1/2 -translate-x-1/2" />
      <div className="relative z-10">
        <div className="flex items-center gap-2 mb-3">
          <Sparkles className="h-5 w-5 text-brand-200" />
          <span className="text-sm font-medium text-brand-200 uppercase tracking-wider">Pro Plan</span>
        </div>
        <h3 className="text-2xl font-heading font-bold mb-2">{title}</h3>
        <p className="text-brand-100 mb-6 max-w-lg">{description}</p>
        {features && features.length > 0 && (
          <ul className="space-y-2 mb-6">
            {features.map((f, i) => (
              <li key={i} className="flex items-center gap-2 text-sm text-brand-100">
                <div className="w-5 h-5 rounded-full bg-white/20 flex items-center justify-center">
                  <Crown className="h-3 w-3" />
                </div>
                {f}
              </li>
            ))}
          </ul>
        )}
        <div className="flex flex-col sm:flex-row gap-3">
          <Button
            className="bg-white text-brand-700 hover:bg-white/90 shadow-lg h-11 px-6"
            onClick={handleUpgrade}
            disabled={upgrading}
            data-testid="button-upgrade-card"
          >
            {upgrading ? (
              <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Processing...</>
            ) : (
              <>Upgrade to Pro — $9/mo <Crown className="h-4 w-4 ml-2" /></>
            )}
          </Button>
          <Link href="/pricing">
            <Button variant="ghost" className="text-white/80 hover:text-white hover:bg-white/10 h-11" data-testid="button-view-plans-card">
              Compare Plans
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}

export function ProBadge() {
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-brand-100 dark:bg-brand-900/40 text-brand-700 dark:text-brand-300 text-xs font-semibold" data-testid="badge-pro">
      <Crown className="h-3 w-3" /> Pro
    </span>
  );
}

export function LockedOverlay({ onUpgrade }: { onUpgrade?: () => void }) {
  const { user } = useAuth();

  const handleClick = async () => {
    if (onUpgrade) {
      onUpgrade();
      return;
    }
    if (!user) {
      window.location.href = "/register";
      return;
    }
    try {
      const { url } = await stripeApi.createCheckoutSession();
      if (url) window.location.href = url;
    } catch (error) {
      console.error("pro-upgrade-banner: failed to start Stripe checkout", error);
    }
  };

  return (
    <div
      className="absolute inset-0 bg-white/80 dark:bg-slate-900/80 backdrop-blur-sm rounded-2xl flex flex-col items-center justify-center z-10 cursor-pointer group"
      onClick={handleClick}
      data-testid="overlay-locked"
    >
      <div className="w-12 h-12 rounded-full bg-brand-100 dark:bg-brand-900/50 flex items-center justify-center mb-3 group-hover:scale-110 transition-transform">
        <Lock className="h-5 w-5 text-brand-600 dark:text-brand-400" />
      </div>
      <p className="text-sm font-semibold text-slate-900 dark:text-white mb-1">Pro Feature</p>
      <p className="text-xs text-brand-600 dark:text-brand-400 font-medium">Click to upgrade</p>
    </div>
  );
}
