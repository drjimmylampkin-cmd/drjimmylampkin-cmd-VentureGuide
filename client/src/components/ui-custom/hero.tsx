import React from "react";
import { motion } from "framer-motion";
import { ArrowRight, CheckCircle2, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import heroImage from "@assets/generated_images/abstract_blue_geometric_shapes.png";

export function Hero() {
  return (
    <section className="relative overflow-hidden pt-12 pb-24 lg:pt-20 lg:pb-32">
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full h-[800px] z-0 pointer-events-none opacity-40 dark:opacity-20">
        <div className="absolute inset-0 bg-gradient-to-b from-brand-100/50 via-white to-white dark:from-brand-900/50 dark:via-slate-950 dark:to-slate-950 blur-3xl"></div>
        <div className="absolute top-20 left-1/4 w-96 h-96 bg-brand-200/40 dark:bg-brand-800/30 rounded-full blur-[100px] mix-blend-multiply dark:mix-blend-screen animate-pulse"></div>
        <div className="absolute top-40 right-1/4 w-96 h-96 bg-purple-200/40 dark:bg-purple-800/30 rounded-full blur-[100px] mix-blend-multiply dark:mix-blend-screen animate-pulse" style={{ animationDelay: "1s" }}></div>
      </div>

      <div className="container mx-auto px-4 relative z-10 max-w-5xl text-center">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
        >
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-sm text-slate-600 dark:text-slate-300 text-sm font-medium mb-8 hover:scale-105 transition-transform cursor-default">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-success-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-success-500"></span>
            </span>
            Updated for 2025 Compliance
          </div>
          
          <h1 className="text-5xl md:text-7xl font-heading font-bold text-slate-900 dark:text-white leading-[1.1] mb-8 tracking-tight">
            Launch your <span className="gradient-text">Business</span><br />
            in minutes, not weeks.
          </h1>
          
          <p className="text-xl text-slate-600 dark:text-slate-400 mb-10 max-w-2xl mx-auto leading-relaxed">
            The all-in-one platform for business formation, compliance, and banking. 
            Choose your state, pick your structure, and VentureGuide walks you through the rest.
          </p>

          <div className="max-w-lg mx-auto relative mb-12 group">
            <div className="absolute inset-0 bg-brand-500/20 blur-xl rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>
            <div className="relative flex items-center bg-white dark:bg-slate-800 rounded-2xl shadow-xl shadow-slate-200/50 dark:shadow-slate-900/50 border border-slate-200 dark:border-slate-700 p-2 pl-6 transition-transform group-hover:-translate-y-1">
              <Search className="h-5 w-5 text-slate-400 flex-shrink-0" />
              <input 
                type="text" 
                placeholder="Where are you located? (e.g. Delaware, California)"
                className="flex-1 bg-transparent border-none focus:ring-0 text-lg placeholder:text-slate-400 text-slate-900 dark:text-white px-4 py-2"
              />
              <Button size="lg" className="rounded-xl px-6 bg-brand-600 hover:bg-brand-500 text-white shadow-lg shadow-brand-500/20">
                Start <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </div>
          </div>

          <div className="flex flex-wrap justify-center gap-x-8 gap-y-4 text-sm font-medium text-slate-500 dark:text-slate-400">
            {["50 State Support", "Bank Account Included", "Registered Agent Service", "Post-Formation Compliance"].map((item, i) => (
              <div key={i} className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-brand-500" />
                {item}
              </div>
            ))}
          </div>
        </motion.div>
      </div>

      <motion.div 
        initial={{ opacity: 0, y: 40 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, delay: 0.2 }}
        className="mt-20 max-w-6xl mx-auto px-4"
      >
        <div className="relative rounded-2xl overflow-hidden shadow-2xl shadow-slate-900/10 border border-white/50 dark:border-slate-700 bg-white/50 dark:bg-slate-800/50 backdrop-blur-sm aspect-[21/9] group">
          <div className="absolute inset-0 bg-gradient-to-tr from-slate-50 to-white/0 dark:from-slate-900 dark:to-slate-800/0 z-0"></div>
          <img 
            src={heroImage} 
            alt="Dashboard Preview" 
            className="absolute inset-0 w-full h-full object-cover opacity-90 mix-blend-overlay"
          />
          
          <div className="absolute inset-0 p-8 md:p-12 flex items-center justify-center z-10">
            <div className="w-full max-w-4xl bg-white dark:bg-slate-800 rounded-xl shadow-2xl border border-slate-200/60 dark:border-slate-700 overflow-hidden transform group-hover:scale-[1.01] transition-transform duration-700">
              <div className="h-10 bg-slate-50 dark:bg-slate-700 border-b border-slate-100 dark:border-slate-600 flex items-center px-4 gap-2">
                <div className="flex gap-1.5">
                  <div className="w-3 h-3 rounded-full bg-red-400/80"></div>
                  <div className="w-3 h-3 rounded-full bg-amber-400/80"></div>
                  <div className="w-3 h-3 rounded-full bg-emerald-400/80"></div>
                </div>
                <div className="ml-4 w-64 h-5 bg-slate-200/50 dark:bg-slate-600 rounded-md"></div>
              </div>
              <div className="p-8 grid grid-cols-3 gap-6 bg-white dark:bg-slate-800">
                <div className="col-span-2 space-y-4">
                  <div className="h-8 w-3/4 bg-slate-100 dark:bg-slate-700 rounded-lg animate-pulse"></div>
                  <div className="h-32 w-full bg-slate-50 dark:bg-slate-700/50 rounded-xl border border-slate-100 dark:border-slate-600 p-4">
                    <div className="h-4 w-1/3 bg-slate-200 dark:bg-slate-600 rounded mb-3"></div>
                    <div className="h-2 w-full bg-slate-100 dark:bg-slate-600/50 rounded mb-2"></div>
                    <div className="h-2 w-5/6 bg-slate-100 dark:bg-slate-600/50 rounded"></div>
                  </div>
                </div>
                <div className="space-y-4">
                  <div className="h-20 w-full bg-brand-50 dark:bg-brand-900/30 rounded-xl border border-brand-100 dark:border-brand-800"></div>
                  <div className="h-20 w-full bg-emerald-50 dark:bg-emerald-900/30 rounded-xl border border-emerald-100 dark:border-emerald-800"></div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </motion.div>
    </section>
  );
}
