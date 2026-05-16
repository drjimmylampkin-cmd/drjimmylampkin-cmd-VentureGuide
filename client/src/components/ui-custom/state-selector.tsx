import React, { useState } from "react";
import { US_STATES } from "@/lib/data";
import { motion, useReducedMotion } from "framer-motion";
import { Search, MapPin, ArrowRight } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useLocation } from "wouter";
import { EmailCapture } from "./email-capture";

interface StateSelectorProps {
  onStateSelect?: (state: any) => void;
}

export function StateSelector({ onStateSelect }: StateSelectorProps) {
  const [search, setSearch] = useState("");
  const [, setLocation] = useLocation();
  const [selectedState, setSelectedState] = useState<{ name: string; abbr: string } | null>(null);
  const prefersReducedMotion = useReducedMotion();

  const filteredStates = US_STATES.filter(state => 
    state.name.toLowerCase().includes(search.toLowerCase()) || 
    state.abbr.toLowerCase().includes(search.toLowerCase())
  );

  const handleStateClick = (state: any) => {
    if (onStateSelect) {
      onStateSelect(state);
    } else {
      setSelectedState(state);
    }
  };

  return (
    <section className="py-24 bg-white dark:bg-slate-900 relative" id="select-state">
      <div className="container mx-auto px-4">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-8 mb-12 max-w-6xl mx-auto">
          <div className="max-w-xl">
            <div className="flex items-center gap-3 mb-4">
              <div className="p-2 bg-brand-100 dark:bg-brand-900/50 rounded-lg">
                <MapPin className="h-6 w-6 text-brand-600 dark:text-brand-400" />
              </div>
              <h2 className="text-3xl font-heading font-bold text-slate-900 dark:text-white">
                Select your Jurisdiction
              </h2>
            </div>
            <p className="text-slate-600 dark:text-slate-400">
              Choose from all 50 states. Each has unique filing fees, tax structures, and compliance requirements.
            </p>
          </div>
          
          <div className="relative w-full md:w-80">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400 h-4 w-4" />
            <Input 
              data-testid="input-state-search"
              className="pl-9 bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 focus:bg-white dark:focus:bg-slate-700 transition-all rounded-xl" 
              placeholder="Search states..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3 max-w-6xl mx-auto">
          {filteredStates.map((state) => (
            <motion.button
              key={state.abbr}
              data-testid={`button-state-${state.abbr}`}
              whileHover={prefersReducedMotion ? undefined : { scale: 1.02, y: -1 }}
              whileTap={prefersReducedMotion ? undefined : { scale: 0.98 }}
              onClick={() => handleStateClick(state)}
              className="group flex items-center justify-between p-3 bg-white dark:bg-slate-800 rounded-lg border border-slate-100 dark:border-slate-700 hover:border-brand-200 dark:hover:border-brand-600 hover:shadow-sm transition-all text-left"
            >
              <div className="flex items-center gap-2 overflow-hidden">
                <div className="w-6 h-6 rounded bg-slate-50 dark:bg-slate-700 text-slate-500 dark:text-slate-400 font-bold text-[10px] flex items-center justify-center group-hover:bg-brand-50 dark:group-hover:bg-brand-900/30 group-hover:text-brand-600 dark:group-hover:text-brand-400 transition-colors flex-shrink-0">
                  {state.abbr}
                </div>
                <span className="font-medium text-slate-600 dark:text-slate-400 group-hover:text-slate-900 dark:group-hover:text-white text-sm truncate">
                  {state.name}
                </span>
              </div>
            </motion.button>
          ))}
        </div>
        
        {filteredStates.length === 0 && (
          <div className="text-center py-12 text-slate-500 dark:text-slate-400" data-testid="text-no-results">
            No states found matching "{search}"
          </div>
        )}

        {selectedState && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-10 max-w-xl mx-auto space-y-4"
          >
            <EmailCapture
              source="state-selector"
              context={{ stateName: selectedState.name, stateAbbr: selectedState.abbr }}
              heading={`Get your ${selectedState.name} formation guide`}
              description="Enter your email and we'll send you a personalized formation guide for your state."
              variant="banner"
            />
            <div className="text-center">
              <Button
                onClick={() => setLocation(`/guide?state=${selectedState.abbr}`)}
                className="bg-brand-600 hover:bg-brand-700"
              >
                Continue to {selectedState.name} Guide
                <ArrowRight className="h-4 w-4 ml-2" />
              </Button>
            </div>
          </motion.div>
        )}
      </div>
    </section>
  );
}
