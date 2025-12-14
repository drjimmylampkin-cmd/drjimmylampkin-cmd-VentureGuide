import React, { useState } from "react";
import { US_STATES } from "@/lib/data";
import { motion } from "framer-motion";
import { Search, ArrowRight } from "lucide-react";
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
    <section className="py-24 bg-white relative" id="select-state">
      <div className="container mx-auto px-4">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-8 mb-12 max-w-6xl mx-auto">
          <div className="max-w-xl">
            <h2 className="text-3xl font-heading font-bold text-slate-900 mb-4">
              Select your jurisdiction
            </h2>
            <p className="text-slate-600">
              We've digitized the formation process for all 50 states. 
              Find yours to get started with tailored compliance.
            </p>
          </div>
          
          <div className="relative w-full md:w-80">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400 h-4 w-4" />
            <Input 
              className="pl-9 bg-slate-50 border-slate-200 focus:bg-white transition-all rounded-xl" 
              placeholder="Search states..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 max-w-6xl mx-auto">
          {filteredStates.map((state) => (
            <motion.button
              key={state.abbr}
              whileHover={{ scale: 1.02, y: -2 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => setLocation(`/guide?state=${state.abbr}`)}
              className="group flex items-center justify-between p-4 bg-white rounded-xl border border-slate-100 shadow-sm hover:shadow-md hover:border-brand-200 transition-all text-left"
            >
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-slate-50 text-slate-600 font-bold text-xs flex items-center justify-center group-hover:bg-brand-50 group-hover:text-brand-600 transition-colors">
                  {state.abbr}
                </div>
                <span className="font-medium text-slate-700 group-hover:text-slate-900 truncate">
                  {state.name}
                </span>
              </div>
              <ArrowRight className="h-3 w-3 text-slate-300 group-hover:text-brand-400 opacity-0 group-hover:opacity-100 transition-all transform -translate-x-2 group-hover:translate-x-0" />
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
