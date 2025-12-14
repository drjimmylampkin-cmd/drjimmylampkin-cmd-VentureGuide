import React from "react";
import { Layout } from "@/components/layout";
import { Hero } from "@/components/ui-custom/hero";
import { StateSelector } from "@/components/ui-custom/state-selector";
import { motion } from "framer-motion";
import { Shield, Lock, FileCheck, Zap, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";

export default function Home() {
  return (
    <Layout>
      <Hero />
      <StateSelector />
      
      <section className="py-24 bg-white">
        <div className="container mx-auto px-4">
          <div className="text-center max-w-3xl mx-auto mb-16">
            <h2 className="text-3xl font-heading font-bold text-slate-900 mb-4">
              Everything you need to launch
            </h2>
            <p className="text-slate-600 text-lg">
              We simplify the complex legal requirements so you can focus on building your business.
            </p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-8">
            {[
              { 
                icon: Shield, 
                title: "Liability Protection", 
                desc: "Separate your personal assets from your business risks." 
              },
              { 
                icon: FileCheck, 
                title: "Compliance Automated", 
                desc: "Never miss a filing deadline with our automated alerts." 
              },
              { 
                icon: Lock, 
                title: "Privacy First", 
                desc: "Options to keep your personal address off public records." 
              },
              { 
                icon: Zap, 
                title: "Fast Filing", 
                desc: "Direct integration with state databases for speed." 
              }
            ].map((feature, i) => (
              <motion.div 
                key={i}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.1 }}
                viewport={{ once: true }}
                className="p-6 rounded-2xl bg-slate-50 border border-slate-100 hover:shadow-lg hover:border-brand-200 transition-all group"
              >
                <div className="w-12 h-12 bg-white rounded-xl shadow-sm flex items-center justify-center text-brand-600 mb-4 group-hover:scale-110 transition-transform">
                  <feature.icon className="h-6 w-6" />
                </div>
                <h3 className="font-bold text-slate-900 text-lg mb-2">{feature.title}</h3>
                <p className="text-slate-600 leading-relaxed">{feature.desc}</p>
              </motion.div>
            ))}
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
            Join thousands of entrepreneurs who started their journey with VentureGuide.
          </p>
          <Link href="/guide">
            <Button size="lg" className="bg-brand-500 hover:bg-brand-400 text-white px-8 h-14 text-lg">
              Start Your Business Now <ArrowRight className="ml-2 h-5 w-5" />
            </Button>
          </Link>
        </div>
      </section>
    </Layout>
  );
}
