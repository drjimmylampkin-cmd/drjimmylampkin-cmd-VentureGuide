import React from "react";
import { motion } from "framer-motion";
import { ArrowRight, CheckCircle2, Building2, MapPin, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import heroImage from "@assets/generated_images/modern_bright_office_meeting_space.png";

export function Hero() {
  return (
    <section className="relative overflow-hidden bg-white pt-16 pb-20 lg:pt-24 lg:pb-32">
      <div className="container mx-auto px-4">
        <div className="grid lg:grid-cols-2 gap-12 items-center">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="max-w-2xl"
          >
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-50 text-brand-700 text-sm font-medium mb-6">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-brand-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-brand-500"></span>
              </span>
              Now supporting all 50 states
            </div>
            
            <h1 className="text-4xl lg:text-6xl font-heading font-extrabold text-slate-900 leading-tight mb-6">
              Launch your business <br />
              <span className="text-brand-600">the right way.</span>
            </h1>
            
            <p className="text-lg text-slate-600 mb-8 leading-relaxed">
              The comprehensive guide to forming your LLC, Corp, or Non-profit. 
              Get state-specific compliance checklists, funding recommendations, and step-by-step formation support.
            </p>

            <div className="flex flex-col sm:flex-row gap-4 mb-10">
              <Button size="lg" className="bg-brand-600 hover:bg-brand-700 text-white h-12 px-8 text-base shadow-lg shadow-brand-200">
                Start Your Business
              </Button>
              <Button size="lg" variant="outline" className="h-12 px-8 text-base border-slate-200 text-slate-700 hover:bg-slate-50">
                Explore Resources
              </Button>
            </div>

            <div className="grid grid-cols-2 gap-4">
              {[
                "State-Specific Guidance",
                "Official Forms & Links",
                "Funding Recommendations",
                "Compliance Tracking"
              ].map((item, i) => (
                <div key={i} className="flex items-center gap-2 text-sm text-slate-600">
                  <CheckCircle2 className="h-4 w-4 text-success-500 flex-shrink-0" />
                  {item}
                </div>
              ))}
            </div>
          </motion.div>

          <motion.div 
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.7, delay: 0.2 }}
            className="relative lg:h-[600px] w-full hidden lg:block"
          >
            <div className="absolute inset-0 bg-brand-100 rounded-2xl transform rotate-3 scale-95 opacity-50"></div>
            <div className="absolute inset-0 bg-slate-100 rounded-2xl transform -rotate-2 scale-95 opacity-50"></div>
            <div className="relative h-full w-full rounded-2xl overflow-hidden shadow-2xl border border-slate-100">
              <img 
                src={heroImage} 
                alt="Modern Office" 
                className="w-full h-full object-cover"
              />
              
              {/* Floating Cards */}
              <motion.div 
                initial={{ y: 20, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.8 }}
                className="absolute bottom-8 left-8 bg-white/90 backdrop-blur-md p-4 rounded-xl shadow-lg border border-white/20 max-w-xs"
              >
                <div className="flex items-center gap-3 mb-2">
                  <div className="bg-success-100 p-2 rounded-lg">
                    <Building2 className="h-5 w-5 text-success-600" />
                  </div>
                  <div>
                    <p className="text-xs text-slate-500 uppercase font-semibold">Status</p>
                    <p className="text-sm font-bold text-slate-900">Entity Formed</p>
                  </div>
                </div>
                <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                  <div className="h-full bg-success-500 w-full rounded-full"></div>
                </div>
              </motion.div>

              <motion.div 
                initial={{ y: -20, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 1 }}
                className="absolute top-8 right-8 bg-white/90 backdrop-blur-md p-4 rounded-xl shadow-lg border border-white/20"
              >
                 <div className="flex items-center gap-3">
                  <div className="bg-brand-100 p-2 rounded-lg">
                    <FileText className="h-5 w-5 text-brand-600" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-slate-900">Delaware LLC</p>
                    <p className="text-xs text-slate-500">Registration Complete</p>
                  </div>
                </div>
              </motion.div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
