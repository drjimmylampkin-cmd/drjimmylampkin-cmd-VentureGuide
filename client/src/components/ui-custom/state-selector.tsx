import React, { useState } from "react";
import { US_STATES } from "@/lib/data";
import { motion } from "framer-motion";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { useLocation } from "wouter";
import { ComposableMap, Geographies, Geography } from "react-simple-maps";
import { Tooltip } from "react-tooltip";

const geoUrl = "https://cdn.jsdelivr.net/npm/us-atlas@3/states-10m.json";

interface StateSelectorProps {
  onStateSelect?: (state: any) => void;
}

export function StateSelector({ onStateSelect }: StateSelectorProps) {
  const [search, setSearch] = useState("");
  const [, setLocation] = useLocation();
  const [tooltipContent, setTooltipContent] = useState("");

  const filteredStates = US_STATES.filter(state => 
    state.name.toLowerCase().includes(search.toLowerCase()) || 
    state.abbr.toLowerCase().includes(search.toLowerCase())
  );

  const handleStateClick = (state: any) => {
    if (onStateSelect) {
      onStateSelect(state);
    } else {
      setLocation(`/guide?state=${state.abbr}`);
    }
  };

  return (
    <section className="py-24 bg-white relative" id="select-state">
      <div className="container mx-auto px-4">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-8 mb-12 max-w-6xl mx-auto">
          <div className="max-w-xl">
            <h2 className="text-3xl font-heading font-bold text-slate-900 mb-4">
              Select your Jurisdiction
            </h2>
            <p className="text-slate-600">
              Interactive map of all 50 states. Select where you want to form your business to see specific requirements.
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

        {/* Interactive Map */}
        <div className="max-w-5xl mx-auto mb-16 bg-slate-50/50 rounded-3xl border border-slate-100 p-8 shadow-inner relative overflow-hidden">
          <ComposableMap projection="geoAlbersUsa">
            <Geographies geography={geoUrl}>
              {({ geographies }) =>
                geographies.map((geo) => {
                  const stateName = geo.properties.name;
                  const isMatch = filteredStates.some(s => s.name === stateName);
                  const stateData = US_STATES.find(s => s.name === stateName);

                  return (
                    <Geography
                      key={geo.rsmKey}
                      geography={geo}
                      onMouseEnter={() => {
                        setTooltipContent(stateName);
                      }}
                      onMouseLeave={() => {
                        setTooltipContent("");
                      }}
                      onClick={() => {
                        if (stateData) handleStateClick(stateData);
                      }}
                      style={{
                        default: {
                          fill: isMatch ? "#D1D5DB" : "#E5E7EB",
                          stroke: "#FFF",
                          strokeWidth: 0.75,
                          outline: "none",
                        },
                        hover: {
                          fill: "#2563EB",
                          stroke: "#FFF",
                          strokeWidth: 0.75,
                          outline: "none",
                          cursor: "pointer"
                        },
                        pressed: {
                          fill: "#1E40AF",
                          stroke: "#FFF",
                          strokeWidth: 0.75,
                          outline: "none",
                        },
                      }}
                    />
                  );
                })
              }
            </Geographies>
          </ComposableMap>
          <Tooltip id="my-tooltip">{tooltipContent}</Tooltip>
          
          <div className="absolute bottom-6 right-6 bg-white/90 backdrop-blur p-4 rounded-xl border border-slate-100 shadow-lg max-w-xs text-sm text-slate-500 hidden md:block">
            <div className="flex items-center gap-2 mb-2">
              <div className="w-3 h-3 bg-brand-600 rounded-sm"></div>
              <span>Click to select state</span>
            </div>
            <p className="text-xs">
              Each jurisdiction has unique filing fees, tax structures, and compliance deadlines.
            </p>
          </div>
        </div>

        {/* Fallback Grid List */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3 max-w-6xl mx-auto">
          {filteredStates.map((state) => (
            <motion.button
              key={state.abbr}
              whileHover={{ scale: 1.02, y: -1 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => handleStateClick(state)}
              className="group flex items-center justify-between p-3 bg-white rounded-lg border border-slate-100 hover:border-brand-200 hover:shadow-sm transition-all text-left"
            >
              <div className="flex items-center gap-2 overflow-hidden">
                <div className="w-6 h-6 rounded bg-slate-50 text-slate-500 font-bold text-[10px] flex items-center justify-center group-hover:bg-brand-50 group-hover:text-brand-600 transition-colors flex-shrink-0">
                  {state.abbr}
                </div>
                <span className="font-medium text-slate-600 group-hover:text-slate-900 text-sm truncate">
                  {state.name}
                </span>
              </div>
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
