import React from "react";
import { motion } from "framer-motion";
import {
  MonitorSmartphone,
  Lightbulb,
  Building2,
  MapPin,
  ClipboardList,
  Star,
  Shield,
  TrendingUp,
  Globe,
  Check,
  Handshake,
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
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { useWizard } from "./wizard-context";

export function Step8Website() {
  const {
    websiteBuilder,
    setWebsiteBuilder,
    step8Partners,
    nextStep,
  } = useWizard();

  return (
    <motion.div
      key="step8"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
    >
      <Card className="border-slate-100 dark:border-slate-700 dark:bg-slate-800/50 shadow-lg">
        <CardHeader className="text-center pb-2">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-brand-50 flex items-center justify-center mb-4">
            <MonitorSmartphone className="h-7 w-7 text-brand-600" />
          </div>
          <CardTitle className="text-2xl">Build Your Business Website</CardTitle>
          <CardDescription className="text-base">
            A professional website increases visibility, builds credibility, and helps customers find you.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
            <div className="flex gap-3">
              <Lightbulb className="h-5 w-5 text-blue-600 flex-shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-blue-800 mb-1">Why You Need a Website</p>
                <p className="text-sm text-blue-700">
                  81% of consumers research a business online before making a purchase. A website makes you discoverable and legitimate.
                </p>
              </div>
            </div>
          </div>

          <div className="border border-slate-200 dark:border-slate-700 rounded-xl divide-y divide-slate-100 dark:divide-slate-700">
            <div className="px-4 py-3 bg-linear-to-r from-brand-50 to-blue-50 dark:from-brand-900/30 dark:to-blue-900/30">
              <p className="font-semibold text-slate-900 dark:text-white">Essential Pages & Content for Visibility</p>
              <p className="text-xs text-slate-500 mt-0.5">Include these to maximize search rankings and customer trust</p>
            </div>

            <div className="p-4 flex gap-3">
              <div className="w-8 h-8 rounded-lg bg-emerald-100 flex items-center justify-center flex-shrink-0">
                <Building2 className="h-4 w-4 text-emerald-700" />
              </div>
              <div>
                <p className="font-medium text-slate-900 dark:text-white text-sm">About Page</p>
                <p className="text-xs text-slate-500 mt-0.5">Your story, mission, team bios, and photos. Humanizes your brand and builds trust with potential customers.</p>
              </div>
            </div>

            <div className="p-4 flex gap-3">
              <div className="w-8 h-8 rounded-lg bg-blue-100 flex items-center justify-center flex-shrink-0">
                <MapPin className="h-4 w-4 text-blue-700" />
              </div>
              <div>
                <p className="font-medium text-slate-900 dark:text-white text-sm">Contact Page with NAP</p>
                <p className="text-xs text-slate-500 mt-0.5">Name, Address, Phone number — consistent across all listings. Add a contact form, email, and embedded Google Map.</p>
              </div>
            </div>

            <div className="p-4 flex gap-3">
              <div className="w-8 h-8 rounded-lg bg-violet-100 flex items-center justify-center flex-shrink-0">
                <ClipboardList className="h-4 w-4 text-violet-700" />
              </div>
              <div>
                <p className="font-medium text-slate-900 dark:text-white text-sm">Services / Products Page</p>
                <p className="text-xs text-slate-500 mt-0.5">Clearly describe what you offer with pricing if applicable. Use keywords your customers are searching for.</p>
              </div>
            </div>

            <div className="p-4 flex gap-3">
              <div className="w-8 h-8 rounded-lg bg-amber-100 flex items-center justify-center flex-shrink-0">
                <Star className="h-4 w-4 text-amber-700" />
              </div>
              <div>
                <p className="font-medium text-slate-900 dark:text-white text-sm">Testimonials & Reviews</p>
                <p className="text-xs text-slate-500 mt-0.5">Social proof from real customers. Link to Google Reviews and display ratings to build immediate credibility.</p>
              </div>
            </div>

            <div className="p-4 flex gap-3">
              <div className="w-8 h-8 rounded-lg bg-rose-100 flex items-center justify-center flex-shrink-0">
                <Shield className="h-4 w-4 text-rose-700" />
              </div>
              <div>
                <p className="font-medium text-slate-900 dark:text-white text-sm">Trust Signals</p>
                <p className="text-xs text-slate-500 mt-0.5">Privacy policy, terms of service, SSL certificate badge, BBB accreditation, industry certifications, and licenses.</p>
              </div>
            </div>

            <div className="p-4 flex gap-3">
              <div className="w-8 h-8 rounded-lg bg-cyan-100 flex items-center justify-center flex-shrink-0">
                <TrendingUp className="h-4 w-4 text-cyan-700" />
              </div>
              <div>
                <p className="font-medium text-slate-900 dark:text-white text-sm">SEO Essentials</p>
                <p className="text-xs text-slate-500 mt-0.5">Title tags, meta descriptions, H1 headings with keywords, alt text on images, and a Google Business Profile link.</p>
              </div>
            </div>

            <div className="p-4 flex gap-3">
              <div className="w-8 h-8 rounded-lg bg-indigo-100 flex items-center justify-center flex-shrink-0">
                <Globe className="h-4 w-4 text-indigo-700" />
              </div>
              <div>
                <p className="font-medium text-slate-900 dark:text-white text-sm">Blog / Content Section</p>
                <p className="text-xs text-slate-500 mt-0.5">Regular content boosts search rankings. Write about industry topics, how-tos, and local community involvement.</p>
              </div>
            </div>
          </div>

          <div>
            <Label className="text-sm font-medium text-slate-700 mb-3 block">Choose a Website Platform</Label>
            <RadioGroup value={websiteBuilder} onValueChange={setWebsiteBuilder} className="space-y-3">
              {[
                { id: "wordpress", name: "WordPress", desc: "wordpress.org — Most flexible, powers 40%+ of the web", best: "Best for blogs & custom sites" },
                { id: "squarespace", name: "Squarespace", desc: "squarespace.com — Beautiful templates, all-in-one", best: "Best for visual businesses" },
                { id: "wix", name: "Wix", desc: "wix.com — Drag-and-drop, easy for beginners", best: "Best for getting started fast" },
                { id: "shopify", name: "Shopify", desc: "shopify.com — Built for e-commerce businesses", best: "Best for selling products" },
                { id: "godaddy-web", name: "GoDaddy Website Builder", desc: "godaddy.com — Domain + hosting + website bundle", best: "Best for simplicity" },
              ].map((builder) => (
                <label
                  key={builder.id}
                  htmlFor={`builder-${builder.id}`}
                  className={`flex items-center space-x-3 p-4 rounded-xl border-2 cursor-pointer transition-all ${
                    websiteBuilder === builder.id ? "border-brand-500 bg-brand-50" : "border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600"
                  }`}
                >
                  <RadioGroupItem value={builder.id} id={`builder-${builder.id}`} />
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-slate-900 dark:text-white">{builder.name}</span>
                      <Badge variant="outline" className="text-[10px] bg-brand-50 text-brand-700 border-brand-200">{builder.best}</Badge>
                    </div>
                    <p className="text-sm text-slate-500">{builder.desc}</p>
                  </div>
                </label>
              ))}
            </RadioGroup>
          </div>

          <div className="bg-slate-100 rounded-xl p-4">
            <p className="text-sm font-medium text-slate-700 mb-2">Quick Launch Checklist</p>
            <div className="grid grid-cols-2 gap-2 text-xs text-slate-600">
              <div className="flex items-center gap-1.5"><Check className="h-3 w-3 text-emerald-500" /> Custom domain name</div>
              <div className="flex items-center gap-1.5"><Check className="h-3 w-3 text-emerald-500" /> SSL certificate (HTTPS)</div>
              <div className="flex items-center gap-1.5"><Check className="h-3 w-3 text-emerald-500" /> Mobile-responsive design</div>
              <div className="flex items-center gap-1.5"><Check className="h-3 w-3 text-emerald-500" /> Google Analytics installed</div>
              <div className="flex items-center gap-1.5"><Check className="h-3 w-3 text-emerald-500" /> Fast page load speed</div>
              <div className="flex items-center gap-1.5"><Check className="h-3 w-3 text-emerald-500" /> Clear call-to-action buttons</div>
            </div>
          </div>

          {step8Partners && step8Partners.length > 0 && (
            <div className="border-t border-slate-100 dark:border-slate-700 pt-6">
              <div className="flex items-center gap-2 mb-4">
                <Handshake className="h-5 w-5 text-brand-600" />
                <p className="font-semibold text-slate-900 dark:text-white">Recommended Website Builders</p>
              </div>
              <div className="space-y-3">
                {step8Partners.map((partner) => (
                  <div key={partner.id} className={`p-4 rounded-xl border-2 ${partner.recommended === "true" ? "border-brand-200 bg-brand-50/50 dark:bg-brand-900/20" : "border-slate-200 dark:border-slate-700"}`}>
                    <div className="flex items-start justify-between mb-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-slate-900 dark:text-white">{partner.name}</span>
                          {partner.recommended === "true" && (
                            <Badge className="bg-brand-100 text-brand-700 border-brand-200 text-xs gap-1">
                              <Star className="h-3 w-3 fill-brand-500" /> Recommended
                            </Badge>
                          )}
                        </div>
                        <p className="text-sm text-slate-500 mt-1">{partner.description}</p>
                      </div>
                    </div>
                    {partner.features && (
                      <ul className="flex flex-wrap gap-x-4 gap-y-1 mt-2 mb-3">
                        {partner.features.slice(0, 3).map((f, i) => (
                          <li key={i} className="flex items-center gap-1 text-xs text-slate-600 dark:text-slate-400">
                            <Check className="h-3 w-3 text-emerald-500" /> {f}
                          </li>
                        ))}
                      </ul>
                    )}
                    <a href={`/api/partners/${partner.id}/redirect?ref=wizard-step8`} target="_blank" rel="noopener noreferrer">
                      <Button variant="outline" size="sm" className="gap-1" data-testid={`button-partner-step8-${partner.id}`}>
                        Visit {partner.name} <ExternalLink className="h-3 w-3" />
                      </Button>
                    </a>
                  </div>
                ))}
              </div>
            </div>
          )}

          <Button
            onClick={nextStep}
            className="w-full h-12 bg-brand-600 hover:bg-brand-700"
            data-testid="button-next-step-8"
          >
            Continue to 411 Directory
            <ChevronRight className="h-4 w-4 ml-2" />
          </Button>
        </CardContent>
      </Card>
    </motion.div>
  );
}
