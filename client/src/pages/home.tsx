import React from "react";
import { Layout } from "@/components/layout";
import { Hero } from "@/components/ui-custom/hero";
import { StateSelector } from "@/components/ui-custom/state-selector";
import { GrowthRecommendations } from "@/components/ui-custom/growth-recommendations";
import { motion } from "framer-motion";
import {
  Shield,
  Lock,
  FileCheck,
  Zap,
  ArrowRight,
  Check,
  X,
  Star,
  Clock,
  DollarSign,
  Users,
  Crown,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Link } from "wouter";
import { COMPETITORS, VENTUREGUIDE_FEATURES } from "@/lib/data";
import { Badge } from "@/components/ui/badge";
import { usePageMeta } from "@/hooks/use-page-meta";

export default function Home() {
  usePageMeta({
    title: "Launch Your Business with Confidence",
    description: "A comprehensive guide to starting your business in any US state. Step-by-step formation, compliance, and funding resources.",
    canonical: "https://ventureguide.com/",
  });
  return (
    <Layout>
      <Hero />
      <StateSelector />

      <section className="py-24 bg-white dark:bg-slate-900">
        <div className="container mx-auto px-4">
          <div className="text-center max-w-3xl mx-auto mb-16">
            <h2 className="text-3xl font-heading font-bold text-slate-900 dark:text-white mb-4">
              Everything you need to launch
            </h2>
            <p className="text-slate-600 dark:text-slate-400 text-lg">
              We simplify the complex legal requirements so you can focus on
              building your business.
            </p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-8">
            {[
              {
                icon: Shield,
                title: "Liability Protection",
                desc: "Separate your personal assets from your business risks.",
              },
              {
                icon: FileCheck,
                title: "Compliance Automated",
                desc: "Never miss a filing deadline with our automated alerts.",
              },
              {
                icon: Lock,
                title: "Privacy First",
                desc: "Options to keep your personal address off public records.",
              },
              {
                icon: Zap,
                title: "Fast Filing",
                desc: "Direct integration with state databases for speed.",
              },
            ].map((feature, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.1 }}
                viewport={{ once: true }}
                className="p-6 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-100 dark:border-slate-700 hover:shadow-lg hover:border-brand-200 dark:hover:border-brand-600 transition-all group"
              >
                <div className="w-12 h-12 bg-white dark:bg-slate-700 rounded-xl shadow-sm flex items-center justify-center text-brand-600 dark:text-brand-400 mb-4 group-hover:scale-110 transition-transform">
                  <feature.icon className="h-6 w-6" />
                </div>
                <h3 className="font-bold text-slate-900 dark:text-white text-lg mb-2">
                  {feature.title}
                </h3>
                <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                  {feature.desc}
                </p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      <GrowthRecommendations />

      <section className="py-24 bg-slate-50 dark:bg-slate-800/50" id="compare">
        <div className="container mx-auto px-4">
          <div className="text-center max-w-3xl mx-auto mb-16">
            <Badge
              variant="outline"
              className="mb-4 px-3 py-1 border-brand-200 text-brand-600 dark:text-brand-400 dark:border-brand-700"
            >
              Compare Services
            </Badge>
            <h2 className="text-3xl font-heading font-bold text-slate-900 dark:text-white mb-4">
              How We Compare to the Competition
            </h2>
            <p className="text-slate-600 dark:text-slate-400 text-lg">
              See how VentureGuide stacks up against the major business
              formation services.
            </p>
          </div>

          <div className="max-w-4xl mx-auto mb-16">
            <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden shadow-sm">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="bg-slate-100 dark:bg-slate-700 border-b border-slate-200 dark:border-slate-600">
                    <th scope="col" className="p-4 font-semibold text-slate-700 dark:text-slate-300 text-left">
                      Feature
                    </th>
                    <th scope="col" className="p-4 font-semibold text-brand-600 dark:text-brand-400 text-center bg-brand-50 dark:bg-brand-900/30">
                      VentureGuide
                    </th>
                    <th scope="col" className="p-4 font-semibold text-slate-500 dark:text-slate-400 text-center">
                      Others
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {VENTUREGUIDE_FEATURES.map((item, i) => (
                    <tr
                      key={i}
                      className="border-b border-slate-100 dark:border-slate-700 last:border-0"
                    >
                      <th scope="row" className="p-4 text-slate-700 dark:text-slate-300 font-normal text-left">
                        {item.feature}
                      </th>
                      <td className="p-4 text-center bg-brand-50/50 dark:bg-brand-900/10">
                        {item.ventureguide ? (
                          <Check className="h-5 w-5 text-emerald-600 mx-auto" />
                        ) : (
                          <X className="h-5 w-5 text-slate-300 dark:text-slate-600 mx-auto" />
                        )}
                      </td>
                      <td className="p-4 text-center text-slate-500 dark:text-slate-400 text-sm">
                        {item.competitors}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="text-center mb-8">
            <h3 className="text-xl font-heading font-bold text-slate-900 dark:text-white">
              Top Business Formation Services Compared
            </h3>
            <p className="text-slate-500 dark:text-slate-400 mt-2">
              Compare pricing, features, and processing times across{" "}
              {COMPETITORS.length} leading services
            </p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6 max-w-7xl mx-auto">
            {COMPETITORS.map((competitor) => (
              <motion.div
                key={competitor.id}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-6 hover:shadow-lg transition-shadow"
                data-testid={`card-competitor-${competitor.id}`}
              >
                <div className="flex items-center justify-between mb-4">
                  <div className="w-12 h-12 rounded-xl bg-slate-100 dark:bg-slate-700 flex items-center justify-center font-bold text-slate-600 dark:text-slate-300">
                    {competitor.logo}
                  </div>
                  <div className="flex items-center gap-1 text-amber-500">
                    <Star className="h-4 w-4 fill-current" />
                    <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                      {competitor.rating}
                    </span>
                  </div>
                </div>

                <h4 className="font-bold text-lg text-slate-900 dark:text-white mb-1">
                  {competitor.name}
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
                  Founded {competitor.founded} • {competitor.companiesFormed}{" "}
                  formed
                </p>

                <div className="space-y-2 mb-4">
                  <div className="flex items-center gap-2 text-sm">
                    <DollarSign className="h-4 w-4 text-slate-400" />
                    <span className="text-slate-600 dark:text-slate-400">
                      Basic: {competitor.basicPrice} + state fees
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-sm">
                    <Clock className="h-4 w-4 text-slate-400" />
                    <span className="text-slate-600 dark:text-slate-400">
                      Processing: {competitor.processingTime}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-sm">
                    <Users className="h-4 w-4 text-slate-400" />
                    <span className="text-slate-600 dark:text-slate-400">
                      Registered Agent: {competitor.registeredAgent}
                    </span>
                  </div>
                </div>

                <div className="border-t border-slate-100 dark:border-slate-700 pt-4">
                  <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 mb-2">
                    Best for:
                  </p>
                  <p className="text-sm text-slate-600 dark:text-slate-400">
                    {competitor.bestFor}
                  </p>
                </div>
              </motion.div>
            ))}
          </div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="mt-12 max-w-4xl mx-auto bg-gradient-to-br from-brand-600 to-brand-700 rounded-2xl p-8 text-white text-center"
          >
            <h3 className="text-2xl font-heading font-bold mb-4">
              The VentureGuide Difference
            </h3>
            <p className="text-brand-100 mb-6 max-w-2xl mx-auto">
              While other services charge for filing, we focus on guidance. Our
              Pro plan includes a 10-step wizard that teaches you exactly what to
              do, helping you avoid costly mistakes like high-risk business names
              or using your home address.
            </p>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
              <div>
                <div className="text-3xl font-bold">Free</div>
                <div className="text-brand-200 text-sm">No Hidden Fees</div>
              </div>
              <div>
                <div className="text-3xl font-bold">10</div>
                <div className="text-brand-200 text-sm">Guided Steps</div>
              </div>
              <div>
                <div className="text-3xl font-bold">50</div>
                <div className="text-brand-200 text-sm">States Covered</div>
              </div>
              <div>
                <div className="text-3xl font-bold">100%</div>
                <div className="text-brand-200 text-sm">DIY Friendly</div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      <section className="py-24 bg-white dark:bg-slate-900">
        <div className="container mx-auto px-4">
          <div className="text-center max-w-3xl mx-auto mb-16">
            <Badge
              variant="outline"
              className="mb-4 px-3 py-1 border-brand-200 text-brand-600 dark:text-brand-400 dark:border-brand-700"
            >
              Simple Pricing
            </Badge>
            <h2 className="text-3xl font-heading font-bold text-slate-900 dark:text-white mb-4">
              Free to start. Pro when you're ready.
            </h2>
            <p className="text-slate-600 dark:text-slate-400 text-lg">
              Get started with free compliance data and AI tools. Upgrade to
              Pro for the full formation experience.
            </p>
          </div>

          <div className="grid md:grid-cols-2 gap-6 max-w-3xl mx-auto">
            <Card
              className="border-slate-200 dark:border-slate-700"
              data-testid="card-pricing-free-home"
            >
              <CardContent className="p-8">
                <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-1">
                  Free
                </h3>
                <p className="text-4xl font-bold text-slate-900 dark:text-white mb-4">
                  $0
                </p>
                <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-400 mb-6">
                  {[
                    "AI Name Generator",
                    "State Compliance Data",
                    "Basic Document Templates",
                    "Resource Library",
                    "AI Chat Assistant",
                  ].map((f) => (
                    <li key={f} className="flex items-center gap-2">
                      <Check className="h-4 w-4 text-emerald-500 shrink-0" />{" "}
                      {f}
                    </li>
                  ))}
                </ul>
                <Link href="/pricing">
                  <Button
                    variant="outline"
                    className="w-full"
                    data-testid="button-home-start-free"
                  >
                    View Plans
                  </Button>
                </Link>
              </CardContent>
            </Card>
            <Card
              className="border-2 border-brand-500 dark:border-brand-400 shadow-lg shadow-brand-500/10 relative overflow-hidden"
              data-testid="card-pricing-pro-home"
            >
              <div className="absolute top-0 left-0 right-0 bg-brand-600 text-white text-center text-xs font-semibold py-1.5">
                <Crown className="h-3 w-3 inline mr-1" /> Popular
              </div>
              <CardContent className="p-8 pt-12">
                <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-1 flex items-center gap-2">
                  Pro <Sparkles className="h-4 w-4 text-brand-500" />
                </h3>
                <p className="text-4xl font-bold text-slate-900 dark:text-white mb-4">
                  $9<span className="text-lg text-slate-400">/mo</span>
                </p>
                <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-400 mb-6">
                  {[
                    "10-Step Formation Wizard",
                    "Funding Directory (100+)",
                    "All 15 Document Templates",
                    "Unlimited AI Tools",
                    "Compliance Alerts",
                  ].map((f) => (
                    <li key={f} className="flex items-center gap-2">
                      <Check className="h-4 w-4 text-brand-500 shrink-0" /> {f}
                    </li>
                  ))}
                </ul>
                <Link href="/pricing">
                  <Button
                    className="w-full bg-brand-600 hover:bg-brand-700 text-white"
                    data-testid="button-home-view-pro"
                  >
                    View Pro Plans <ArrowRight className="h-4 w-4 ml-2" />
                  </Button>
                </Link>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      <section className="py-24 bg-slate-900 text-white relative overflow-hidden">
        <div className="absolute inset-0 bg-brand-900/20"></div>
        <div className="container mx-auto px-4 relative z-10 text-center">
          <h2 className="text-3xl md:text-5xl font-heading font-bold mb-6">
            Ready to make it official?
          </h2>
          <p className="text-slate-300 text-lg max-w-2xl mx-auto mb-10">
            Join thousands of entrepreneurs who started their journey with
            VentureGuide.
          </p>
          <Link href="/pricing">
            <Button
              size="lg"
              className="bg-brand-500 hover:bg-brand-400 text-white px-8 h-14 text-lg"
            >
              Start Your Business Now <ArrowRight className="ml-2 h-5 w-5" />
            </Button>
          </Link>
        </div>
      </section>
    </Layout>
  );
}
