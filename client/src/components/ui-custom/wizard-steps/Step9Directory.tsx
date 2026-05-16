import React, { useMemo } from "react";
import { motion } from "framer-motion";
import {
  Phone,
  Lightbulb,
  Globe,
  ShieldCheck,
  MapPin,
  Star,
  Handshake,
  Building2,
  Landmark,
  Settings,
  ExternalLink,
  ChevronRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { BUSINESS_DIRECTORIES, DIRECTORY_CATEGORIES } from "@/lib/directories-data";
import { useWizard } from "./wizard-context";

export function Step9Directory() {
  const {
    fullBusinessName,
    selectedState,
    directoryListed,
    setDirectoryListed,
    directoryFilter,
    setDirectoryFilter,
    nextStep,
  } = useWizard();

  const filteredDirectories = useMemo(
    () => BUSINESS_DIRECTORIES.filter(d => directoryFilter === "All" || d.category === directoryFilter),
    [directoryFilter],
  );

  return (
    <motion.div
      key="step9"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
    >
      <Card className="border-slate-100 dark:border-slate-700 dark:bg-slate-800/50 shadow-lg">
        <CardHeader className="text-center pb-2">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-brand-50 flex items-center justify-center mb-4">
            <Phone className="h-7 w-7 text-brand-600" />
          </div>
          <CardTitle className="text-2xl">List Your Business in the 411 Directory</CardTitle>
          <CardDescription className="text-base">
            Getting listed in directory assistance builds business legitimacy.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
            <div className="flex gap-3">
              <Lightbulb className="h-5 w-5 text-blue-600 flex-shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-blue-800 mb-1">Why List in 411?</p>
                <p className="text-sm text-blue-700">
                  Being listed in the 411 directory helps establish your business as legitimate. Banks and vendors often check this when verifying your business.
                </p>
              </div>
            </div>
          </div>

          <div className="p-4 bg-slate-50 dark:bg-slate-700/50 rounded-xl border border-slate-200 dark:border-slate-600">
            <p className="font-semibold text-slate-900 dark:text-white mb-3">Your Business Details</p>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500">Business Name:</span>
                <span className="font-medium text-slate-900 dark:text-white">{fullBusinessName || "Not set"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">State:</span>
                <span className="font-medium text-slate-900 dark:text-white">{selectedState?.name || "Not set"}</span>
              </div>
            </div>
          </div>

          <div className={`flex items-start space-x-3 p-4 rounded-xl border-2 transition-all ${
            directoryListed ? "border-emerald-500 bg-emerald-50" : "border-slate-200"
          }`}>
            <Checkbox
              id="directory-listed"
              checked={directoryListed}
              onCheckedChange={(checked) => setDirectoryListed(checked === true)}
              data-testid="checkbox-directory"
              className="mt-1"
            />
            <Label htmlFor="directory-listed" className="flex-1 cursor-pointer">
              <span className="font-semibold text-slate-900 dark:text-white">I will list my business in the 411 directory</span>
              <p className="text-sm text-slate-500">You can do this through your phone carrier or online services</p>
            </Label>
          </div>

          <div className="bg-slate-100 rounded-xl p-4">
            <p className="text-sm font-medium text-slate-700 mb-2">How to get listed in 411:</p>
            <ol className="text-sm text-slate-600 space-y-1 list-decimal list-inside">
              <li>Contact your business phone provider</li>
              <li>Request a 411 directory listing</li>
              <li>Provide your business name and address</li>
              <li>Verification typically takes 1-2 weeks</li>
            </ol>
          </div>

          <div className="border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden">
            <div className="bg-linear-to-r from-brand-50 to-blue-50 dark:from-brand-900/30 dark:to-blue-900/30 px-4 py-3 border-b border-slate-200 dark:border-slate-700">
              <p className="font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                <Globe className="h-4 w-4 text-brand-600" />
                {BUSINESS_DIRECTORIES.length} Directories to Build Business Legitimacy
              </p>
              <p className="text-xs text-slate-500 mt-0.5">Listing in multiple directories strengthens your credibility with banks, vendors, and customers worldwide.</p>
            </div>

            <div className="px-3 py-2 border-b border-slate-100 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-700/30 flex flex-wrap gap-1.5">
              {DIRECTORY_CATEGORIES.map((cat) => {
                const count = cat === "All" ? BUSINESS_DIRECTORIES.length : BUSINESS_DIRECTORIES.filter(d => d.category === cat).length;
                return (
                  <button
                    key={cat}
                    onClick={() => setDirectoryFilter(cat)}
                    className={`text-[11px] px-2.5 py-1 rounded-full font-medium transition-all ${
                      directoryFilter === cat
                        ? "bg-brand-600 text-white shadow-sm"
                        : "bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700 hover:border-brand-300 hover:text-brand-600"
                    }`}
                  >
                    {cat} ({count})
                  </button>
                );
              })}
            </div>

            <div className="max-h-[400px] overflow-y-auto divide-y divide-slate-100">
              {filteredDirectories.map((dir, idx) => (
                <a
                  key={idx}
                  href={dir.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-start gap-3 px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors group"
                >
                  <div className={`w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5 ${
                    dir.category === "Essential" ? "bg-brand-100" :
                    dir.category === "Search & Maps" ? "bg-blue-100" :
                    dir.category === "Reviews & Ratings" ? "bg-amber-100" :
                    dir.category === "Social & Professional" ? "bg-violet-100" :
                    dir.category === "Industry & B2B" ? "bg-emerald-100" :
                    dir.category === "Government & Compliance" ? "bg-rose-100" :
                    dir.category === "Data Aggregators" ? "bg-cyan-100" :
                    "bg-indigo-100"
                  }`}>
                    {dir.category === "Essential" ? <ShieldCheck className={`h-3.5 w-3.5 text-brand-600`} /> :
                     dir.category === "Search & Maps" ? <MapPin className={`h-3.5 w-3.5 text-blue-600`} /> :
                     dir.category === "Reviews & Ratings" ? <Star className={`h-3.5 w-3.5 text-amber-600`} /> :
                     dir.category === "Social & Professional" ? <Handshake className={`h-3.5 w-3.5 text-violet-600`} /> :
                     dir.category === "Industry & B2B" ? <Building2 className={`h-3.5 w-3.5 text-emerald-600`} /> :
                     dir.category === "Government & Compliance" ? <Landmark className={`h-3.5 w-3.5 text-rose-600`} /> :
                     dir.category === "Data Aggregators" ? <Settings className={`h-3.5 w-3.5 text-cyan-600`} /> :
                     <Globe className={`h-3.5 w-3.5 text-indigo-600`} />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-medium text-sm text-slate-900 dark:text-white group-hover:text-brand-600 transition-colors">{dir.name}</span>
                      <Badge variant="outline" className={`text-[10px] leading-none py-0.5 ${
                        dir.cost === "Free" ? "bg-emerald-50 text-emerald-700 border-emerald-200" :
                        dir.cost === "Freemium" ? "bg-blue-50 text-blue-700 border-blue-200" :
                        "bg-slate-50 dark:bg-slate-700 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-600"
                      }`}>{dir.cost}</Badge>
                      {directoryFilter === "All" && (
                        <span className="text-[10px] text-slate-400">{dir.category}</span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5 line-clamp-2">{dir.description}</p>
                  </div>
                  <ExternalLink className="h-3.5 w-3.5 text-slate-300 group-hover:text-brand-500 flex-shrink-0 mt-1.5" />
                </a>
              ))}
            </div>
          </div>

          <Button
            onClick={nextStep}
            className="w-full h-12 bg-brand-600 hover:bg-brand-700"
            data-testid="button-next-step-9"
          >
            Continue to Bank Account
            <ChevronRight className="h-4 w-4 ml-2" />
          </Button>
        </CardContent>
      </Card>
    </motion.div>
  );
}
