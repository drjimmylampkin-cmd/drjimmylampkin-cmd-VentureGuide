import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { Layout } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Check, X, Zap, Shield, Crown, ArrowRight, Sparkles } from "lucide-react";
import { motion } from "framer-motion";
import { useToast } from "@/hooks/use-toast";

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
  { name: "8-step formation wizard", included: true },
  { name: "State comparison tool", included: true },
  { name: "Resource library access", included: true },
  { name: "AI chat assistant (5 messages/day)", included: true },
  { name: "Priority support", included: false },
  { name: "Advanced AI assistance (unlimited)", included: false },
  { name: "Document templates", included: false },
  { name: "Compliance alerts", included: false },
  { name: "Exclusive resources", included: false },
];

const PRO_FEATURES = [
  { name: "8-step formation wizard", included: true },
  { name: "State comparison tool", included: true },
  { name: "Resource library access", included: true },
  { name: "AI chat assistant (unlimited)", included: true },
  { name: "Priority support", included: true },
  { name: "Advanced AI assistance", included: true },
  { name: "Document templates", included: true },
  { name: "Compliance alerts", included: true },
  { name: "Exclusive resources", included: true },
];

export default function Pricing() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const { toast } = useToast();
  const [location] = useLocation();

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
      } finally {
        setLoading(false);
      }
    }
    fetchProducts();
  }, []);

  const handleSubscribe = async (priceId: string) => {
    setCheckoutLoading(true);
    try {
      const response = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ priceId }),
      });
      
      const data = await response.json();
      
      if (data.url) {
        window.location.href = data.url;
      } else {
        toast({
          title: "Error",
          description: "Failed to start checkout. Please try again.",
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

  const proProduct = products.find(p => p.name === 'VentureGuide Pro');
  const monthlyPrice = proProduct?.prices.find(p => p.recurring?.interval === 'month');

  return (
    <Layout>
      <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white">
        <div className="container mx-auto px-4 py-16">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="text-center mb-12"
          >
            <span className="inline-flex items-center gap-2 px-4 py-1.5 bg-brand-100 text-brand-700 rounded-full text-sm font-medium mb-4">
              <Sparkles className="w-4 h-4" />
              Simple, Transparent Pricing
            </span>
            <h1 className="text-4xl md:text-5xl font-heading font-bold text-slate-900 mb-4">
              Choose Your Plan
            </h1>
            <p className="text-lg text-slate-600 max-w-2xl mx-auto">
              Start free and upgrade when you need more. No hidden fees, cancel anytime.
            </p>
          </motion.div>

          <div className="grid md:grid-cols-2 gap-8 max-w-4xl mx-auto">
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.5, delay: 0.1 }}
            >
              <Card className="h-full border-2 border-slate-200 hover:border-slate-300 transition-colors">
                <CardHeader className="pb-4">
                  <div className="flex items-center gap-2 mb-2">
                    <div className="w-10 h-10 rounded-lg bg-slate-100 flex items-center justify-center">
                      <Shield className="w-5 h-5 text-slate-600" />
                    </div>
                    <CardTitle className="text-2xl">Free</CardTitle>
                  </div>
                  <CardDescription className="text-base">
                    Everything you need to get started with business formation.
                  </CardDescription>
                </CardHeader>
                <CardContent className="pb-4">
                  <div className="mb-6">
                    <span className="text-4xl font-bold text-slate-900">$0</span>
                    <span className="text-slate-500 ml-2">forever</span>
                  </div>
                  <ul className="space-y-3">
                    {FREE_FEATURES.map((feature, index) => (
                      <li key={index} className="flex items-center gap-3">
                        {feature.included ? (
                          <Check className="w-5 h-5 text-green-500 flex-shrink-0" />
                        ) : (
                          <X className="w-5 h-5 text-slate-300 flex-shrink-0" />
                        )}
                        <span className={feature.included ? "text-slate-700" : "text-slate-400"}>
                          {feature.name}
                        </span>
                      </li>
                    ))}
                  </ul>
                </CardContent>
                <CardFooter>
                  <Button variant="outline" className="w-full" size="lg" asChild>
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
              <Card className="h-full border-2 border-brand-500 relative overflow-hidden shadow-lg">
                <div className="absolute top-0 right-0 bg-brand-500 text-white px-4 py-1 text-sm font-medium rounded-bl-lg">
                  Most Popular
                </div>
                <CardHeader className="pb-4">
                  <div className="flex items-center gap-2 mb-2">
                    <div className="w-10 h-10 rounded-lg bg-brand-100 flex items-center justify-center">
                      <Crown className="w-5 h-5 text-brand-600" />
                    </div>
                    <CardTitle className="text-2xl">Pro</CardTitle>
                  </div>
                  <CardDescription className="text-base">
                    Premium features for serious entrepreneurs building their business.
                  </CardDescription>
                </CardHeader>
                <CardContent className="pb-4">
                  <div className="mb-6">
                    <span className="text-4xl font-bold text-slate-900">
                      ${monthlyPrice ? (monthlyPrice.unit_amount / 100).toFixed(2) : '9.99'}
                    </span>
                    <span className="text-slate-500 ml-2">/month</span>
                  </div>
                  <ul className="space-y-3">
                    {PRO_FEATURES.map((feature, index) => (
                      <li key={index} className="flex items-center gap-3">
                        <Check className="w-5 h-5 text-brand-500 flex-shrink-0" />
                        <span className="text-slate-700">{feature.name}</span>
                      </li>
                    ))}
                  </ul>
                </CardContent>
                <CardFooter>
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
                        Upgrade to Pro
                      </>
                    )}
                  </Button>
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
            <h2 className="text-2xl font-heading font-bold text-slate-900 mb-4">
              Frequently Asked Questions
            </h2>
            <div className="max-w-2xl mx-auto space-y-6 text-left">
              <div className="bg-white rounded-lg p-6 border border-slate-200">
                <h3 className="font-semibold text-slate-900 mb-2">Can I cancel anytime?</h3>
                <p className="text-slate-600">
                  Yes! You can cancel your Pro subscription at any time. You'll continue to have access until the end of your billing period.
                </p>
              </div>
              <div className="bg-white rounded-lg p-6 border border-slate-200">
                <h3 className="font-semibold text-slate-900 mb-2">What payment methods do you accept?</h3>
                <p className="text-slate-600">
                  We accept all major credit cards through our secure payment processor, Stripe.
                </p>
              </div>
              <div className="bg-white rounded-lg p-6 border border-slate-200">
                <h3 className="font-semibold text-slate-900 mb-2">Is my payment information secure?</h3>
                <p className="text-slate-600">
                  Absolutely. All payments are processed securely through Stripe. We never store your card details on our servers.
                </p>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </Layout>
  );
}
