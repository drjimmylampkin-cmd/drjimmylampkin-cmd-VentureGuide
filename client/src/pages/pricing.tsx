import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { Layout } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Check, X, Zap, Shield, Crown, ArrowRight, Sparkles, Settings } from "lucide-react";
import { motion } from "framer-motion";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/lib/auth";
import { useSubscription } from "@/lib/useSubscription";

interface Price {
  id: string;
  unit_amount: number;
  currency: string;
  recurring: { interval: string } | null;
}

interface Product {
  id: string;
  name: string;
  description: string;
  prices: Price[];
  metadata: Record<string, string>;
}

const FREE_FEATURES = [
  { name: "10-step formation wizard", included: true },
  { name: "State comparison tool", included: true },
  { name: "Resource library access", included: true },
  { name: "Basic funding directory (6 categories)", included: true },
  { name: "6 free document templates", included: true },
  { name: "Post-formation checklist (10 items)", included: true },
  { name: "AI chat assistant (5 messages/day)", included: true },
  { name: "Unlimited AI chat", included: false },
  { name: "Full funding directory (9 categories)", included: false },
  { name: "Premium document templates (15 total)", included: false },
  { name: "Full checklist with AI tips (18 items)", included: false },
];

const PRO_FEATURES = [
  { name: "10-step formation wizard", included: true },
  { name: "State comparison tool", included: true },
  { name: "Resource library access", included: true },
  { name: "Full funding directory (9 categories)", included: true },
  { name: "All 15 document templates", included: true },
  { name: "Full checklist with AI tips (18 items)", included: true },
  { name: "Unlimited AI chat assistant", included: true },
  { name: "Minority-owned bank directory", included: true },
  { name: "International funding options", included: true },
  { name: "Priority support", included: true },
];

export default function Pricing() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [portalLoading, setPortalLoading] = useState(false);
  const { toast } = useToast();
  const [location] = useLocation();
  const { user } = useAuth();
  const { isPro } = useSubscription();

  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get('success') === 'true') {
      toast({
        title: "Subscription Activated!",
        description: "Welcome to VentureGuide Pro. Your premium features are now available.",
      });
      window.history.replaceState({}, '', '/pricing');
    } else if (urlParams.get('canceled') === 'true') {
      toast({
        title: "Checkout Canceled",
        description: "You can subscribe anytime when you're ready.",
        variant: "destructive",
      });
      window.history.replaceState({}, '', '/pricing');
    }
  }, [toast]);

  useEffect(() => {
    async function fetchProducts() {
      try {
        const response = await fetch('/api/products');
        const data = await response.json();
        setProducts(data.data || []);
      } catch (error) {
        console.error('Error fetching products:', error);
        toast({
          title: "Connection Issue",
          description: "Couldn't load pricing info. The page will use default pricing.",
          variant: "destructive",
        });
      } finally {
        setLoading(false);
      }
    }
    fetchProducts();
  }, []);

  const handleSubscribe = async (priceId: string) => {
    if (!user) {
      toast({
        title: "Login Required",
        description: "Please log in or create an account to subscribe.",
        variant: "destructive",
      });
      return;
    }

    setCheckoutLoading(true);
    try {
      const response = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ priceId }),
      });
      
      const data = await response.json();
      
      if (data.url) {
        window.location.href = data.url;
      } else {
        toast({
          title: "Error",
          description: data.error || "Failed to start checkout. Please try again.",
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error('Checkout error:', error);
      toast({
        title: "Error",
        description: "Something went wrong. Please try again.",
        variant: "destructive",
      });
    } finally {
      setCheckoutLoading(false);
    }
  };

  const handleManageSubscription = async () => {
    setPortalLoading(true);
    try {
      const response = await fetch('/api/customer-portal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({}),
      });

      const data = await response.json();

      if (data.url) {
        window.location.href = data.url;
      } else {
        toast({
          title: "Error",
          description: data.error || "Failed to open subscription portal.",
          variant: "destructive",
        });
      }
    } catch {
      toast({
        title: "Error",
        description: "Something went wrong. Please try again.",
        variant: "destructive",
      });
    } finally {
      setPortalLoading(false);
    }
  };

  const proProduct = products.find(p => p.name === 'VentureGuide Pro');
  const monthlyPrice = proProduct?.prices.find(p => p.recurring?.interval === 'month');

  return (
    <Layout>
      <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white dark:from-slate-900 dark:to-slate-950">
        <div className="container mx-auto px-4 py-16">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="text-center mb-12"
          >
            <span className="inline-flex items-center gap-2 px-4 py-1.5 bg-brand-100 dark:bg-brand-900/30 text-brand-700 dark:text-brand-300 rounded-full text-sm font-medium mb-4">
              <Sparkles className="w-4 h-4" />
              Simple, Transparent Pricing
            </span>
            <h1 className="text-4xl md:text-5xl font-heading font-bold text-slate-900 dark:text-white mb-4">
              Choose Your Plan
            </h1>
            <p className="text-lg text-slate-600 dark:text-slate-400 max-w-2xl mx-auto">
              Start free and upgrade when you need more. No hidden fees, cancel anytime.
            </p>
          </motion.div>

          <div className="grid md:grid-cols-2 gap-8 max-w-4xl mx-auto">
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.5, delay: 0.1 }}
            >
              <Card className="h-full border-2 border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 transition-colors bg-white dark:bg-slate-800/50">
                <CardHeader className="pb-4">
                  <div className="flex items-center gap-2 mb-2">
                    <div className="w-10 h-10 rounded-lg bg-slate-100 dark:bg-slate-700 flex items-center justify-center">
                      <Shield className="w-5 h-5 text-slate-600 dark:text-slate-300" />
                    </div>
                    <CardTitle className="text-2xl dark:text-white">Free</CardTitle>
                  </div>
                  <CardDescription className="text-base dark:text-slate-400">
                    Everything you need to get started with business formation.
                  </CardDescription>
                </CardHeader>
                <CardContent className="pb-4">
                  <div className="mb-6">
                    <span className="text-4xl font-bold text-slate-900 dark:text-white">$0</span>
                    <span className="text-slate-500 dark:text-slate-400 ml-2">forever</span>
                  </div>
                  <ul className="space-y-3">
                    {FREE_FEATURES.map((feature, index) => (
                      <li key={index} className="flex items-center gap-3">
                        {feature.included ? (
                          <Check className="w-5 h-5 text-green-500 flex-shrink-0" />
                        ) : (
                          <X className="w-5 h-5 text-slate-300 dark:text-slate-600 flex-shrink-0" />
                        )}
                        <span className={feature.included ? "text-slate-700 dark:text-slate-300" : "text-slate-400 dark:text-slate-600"}>
                          {feature.name}
                        </span>
                      </li>
                    ))}
                  </ul>
                </CardContent>
                <CardFooter>
                  <Button variant="outline" className="w-full dark:border-slate-600 dark:text-slate-300" size="lg" asChild>
                    <a href="/guide">
                      Get Started Free
                      <ArrowRight className="w-4 h-4 ml-2" />
                    </a>
                  </Button>
                </CardFooter>
              </Card>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.5, delay: 0.2 }}
            >
              <Card className="h-full border-2 border-brand-500 relative overflow-hidden shadow-lg bg-white dark:bg-slate-800/50">
                <div className="absolute top-0 right-0 bg-brand-500 text-white px-4 py-1 text-sm font-medium rounded-bl-lg">
                  {isPro ? "Your Plan" : "Most Popular"}
                </div>
                <CardHeader className="pb-4">
                  <div className="flex items-center gap-2 mb-2">
                    <div className="w-10 h-10 rounded-lg bg-brand-100 dark:bg-brand-900/30 flex items-center justify-center">
                      <Crown className="w-5 h-5 text-brand-600 dark:text-brand-400" />
                    </div>
                    <CardTitle className="text-2xl dark:text-white">Pro</CardTitle>
                  </div>
                  <CardDescription className="text-base dark:text-slate-400">
                    Premium features for serious entrepreneurs building their business.
                  </CardDescription>
                </CardHeader>
                <CardContent className="pb-4">
                  <div className="mb-6">
                    <span className="text-4xl font-bold text-slate-900 dark:text-white">
                      ${monthlyPrice ? (monthlyPrice.unit_amount / 100).toFixed(2) : '9.99'}
                    </span>
                    <span className="text-slate-500 dark:text-slate-400 ml-2">/month</span>
                  </div>
                  <ul className="space-y-3">
                    {PRO_FEATURES.map((feature, index) => (
                      <li key={index} className="flex items-center gap-3">
                        <Check className="w-5 h-5 text-brand-500 flex-shrink-0" />
                        <span className="text-slate-700 dark:text-slate-300">{feature.name}</span>
                      </li>
                    ))}
                  </ul>
                </CardContent>
                <CardFooter className="flex-col gap-2">
                  {isPro ? (
                    <Button
                      variant="outline"
                      className="w-full border-brand-300 text-brand-600 dark:border-brand-700 dark:text-brand-400 hover:bg-brand-50 dark:hover:bg-brand-900/20"
                      size="lg"
                      onClick={handleManageSubscription}
                      disabled={portalLoading}
                    >
                      {portalLoading ? "Loading..." : (
                        <>
                          <Settings className="w-4 h-4 mr-2" />
                          Manage Subscription
                        </>
                      )}
                    </Button>
                  ) : (
                    <Button 
                      className="w-full bg-brand-600 hover:bg-brand-700" 
                      size="lg"
                      onClick={() => monthlyPrice && handleSubscribe(monthlyPrice.id)}
                      disabled={checkoutLoading || !monthlyPrice}
                    >
                      {checkoutLoading ? (
                        "Processing..."
                      ) : (
                        <>
                          <Zap className="w-4 h-4 mr-2" />
                          {user ? "Upgrade to Pro" : "Log in to Subscribe"}
                        </>
                      )}
                    </Button>
                  )}
                </CardFooter>
              </Card>
            </motion.div>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.3 }}
            className="mt-16 text-center"
          >
            <h2 className="text-2xl font-heading font-bold text-slate-900 dark:text-white mb-4">
              Frequently Asked Questions
            </h2>
            <div className="max-w-2xl mx-auto space-y-6 text-left">
              <div className="bg-white dark:bg-slate-800/50 rounded-lg p-6 border border-slate-200 dark:border-slate-700">
                <h3 className="font-semibold text-slate-900 dark:text-white mb-2">Can I cancel anytime?</h3>
                <p className="text-slate-600 dark:text-slate-400">
                  Yes! You can cancel your Pro subscription at any time. You'll continue to have access until the end of your billing period.
                </p>
              </div>
              <div className="bg-white dark:bg-slate-800/50 rounded-lg p-6 border border-slate-200 dark:border-slate-700">
                <h3 className="font-semibold text-slate-900 dark:text-white mb-2">What payment methods do you accept?</h3>
                <p className="text-slate-600 dark:text-slate-400">
                  We accept all major credit cards through our secure payment processor, Stripe.
                </p>
              </div>
              <div className="bg-white dark:bg-slate-800/50 rounded-lg p-6 border border-slate-200 dark:border-slate-700">
                <h3 className="font-semibold text-slate-900 dark:text-white mb-2">Is my payment information secure?</h3>
                <p className="text-slate-600 dark:text-slate-400">
                  Absolutely. All payments are processed securely through Stripe. We never store your card details on our servers.
                </p>
              </div>
              <div className="bg-white dark:bg-slate-800/50 rounded-lg p-6 border border-slate-200 dark:border-slate-700">
                <h3 className="font-semibold text-slate-900 dark:text-white mb-2">What's included in the free plan?</h3>
                <p className="text-slate-600 dark:text-slate-400">
                  The free plan includes the full 10-step formation wizard, state comparison tool, 6 free document templates, basic funding directory, and 5 AI chat messages per day.
                </p>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </Layout>
  );
}
