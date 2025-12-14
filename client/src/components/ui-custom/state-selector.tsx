import React, { useState } from "react";
import { US_STATES } from "@/lib/data";
import { motion } from "framer-motion";
import { Search, MapPin } from "lucide-react";
import { Input } from "@/components/ui/input";
import { useLocation } from "wouter";

export function StateSelector() {
  const [search, setSearch] = useState("");
  const [, setLocation] = useLocation();

  const filteredStates = US_STATES.filter(state => 
    state.name.toLowerCase().includes(search.toLowerCase()) || 
    state.abbr.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <section className="py-20 bg-slate-50" id="select-state">
      <div className="container mx-auto px-4">
        <div className="text-center max-w-3xl mx-auto mb-12">
          <h2 className="text-3xl md:text-4xl font-heading font-bold text-slate-900 mb-4">
            Where are you launching?
          </h2>
          <p className="text-slate-600 text-lg">
            Select your state to get tailored formation guides, local compliance requirements, and state-specific resources.
          </p>
        </div>

        <div className="max-w-md mx-auto mb-10 relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400 h-5 w-5" />
          <Input 
            className="pl-10 h-12 text-lg bg-white shadow-sm border-slate-200 focus:border-brand-500 focus:ring-brand-500" 
            placeholder="Search for your state..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 max-w-6xl mx-auto">
          {filteredStates.map((state) => (
            <motion.button
              key={state.abbr}
              whileHover={{ scale: 1.02, y: -2 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => setLocation(`/guide?state=${state.abbr}`)}
              className="flex items-center gap-3 p-4 bg-white rounded-xl border border-slate-200 shadow-sm hover:shadow-md hover:border-brand-300 hover:bg-brand-50/30 transition-all text-left group"
            >
              <div className="bg-slate-100 text-slate-500 font-bold text-xs p-2 rounded-md w-10 h-10 flex items-center justify-center group-hover:bg-brand-100 group-hover:text-brand-600 transition-colors">
                {state.abbr}
              </div>
              <span className="font-medium text-slate-700 group-hover:text-brand-700">
                {state.name}
              </span>
            </motion.button>
          ))}
        </div>
        
        {filteredStates.length === 0 && (
          <div className="text-center py-12 text-slate-500">
            No states found matching "{search}"
          </div>
        )}
      </div>
    </section>
  );
}
