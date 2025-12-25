import React from "react";
import { Layout } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Check, CreditCard, DollarSign, PieChart, Landmark, ExternalLink } from "lucide-react";

const FUNDING_OPTIONS = [
  {
    title: "Mercury Business Banking",
    icon: Landmark,
    desc: "Modern banking built for startups with no hidden fees.",
    features: ["No monthly fees", "Integrated with accounting tools", "Virtual & physical cards"],
    cta: "Open Account",
    url: "https://mercury.com/"
  },
  {
    title: "Relay Business Banking",
    icon: Landmark,
    desc: "Fee-free business checking with profit-first budgeting tools.",
    features: ["No monthly fees", "Up to 20 checking accounts", "Automatic expense categorization"],
    cta: "Open Account",
    url: "https://relayfi.com/"
  },
  {
    title: "Bluevine Business Checking",
    icon: Landmark,
    desc: "Earn interest on your business checking balance.",
    features: ["2% APY on balances", "No monthly fees", "Send & receive ACH free"],
    cta: "Open Account",
    url: "https://www.bluevine.com/"
  },
  {
    title: "Ramp Corporate Card",
    icon: CreditCard,
    desc: "Spend management platform with corporate cards.",
    features: ["1.5% cashback", "Automated expense reports", "No personal guarantee"],
    cta: "Apply Now",
    url: "https://ramp.com/"
  },
  {
    title: "Brex Business Credit",
    icon: CreditCard,
    desc: "Corporate cards designed for growing companies.",
    features: ["High limits based on cash balance", "Rewards on SaaS & ads", "Integrated expense management"],
    cta: "Apply Now",
    url: "https://www.brex.com/"
  },
  {
    title: "SBA Microloans",
    icon: PieChart,
    desc: "Government-backed loans up to $50,000 for small businesses.",
    features: ["Low interest rates", "Flexible terms", "Training & technical assistance"],
    cta: "Learn More",
    url: "https://www.sba.gov/funding-programs/loans/microloans"
  },
  {
    title: "Kiva 0% Interest Loans",
    icon: PieChart,
    desc: "Crowdfunded loans with 0% interest for entrepreneurs.",
    features: ["0% interest rate", "Up to $15,000", "No credit score minimum"],
    cta: "Apply Now",
    url: "https://www.kiva.org/borrow"
  },
  {
    title: "Grants.gov",
    icon: DollarSign,
    desc: "Search for federal grants that don't require repayment.",
    features: ["No repayment required", "Various eligibility criteria", "Federal funding opportunities"],
    cta: "Search Grants",
    url: "https://www.grants.gov/"
  },
  {
    title: "Nav Business Financing",
    icon: DollarSign,
    desc: "Compare business loan offers based on your profile.",
    features: ["Free credit score monitoring", "Personalized loan matches", "Multiple lender options"],
    cta: "Get Matched",
    url: "https://www.nav.com/"
  }
];

export default function Funding() {
  return (
    <Layout>
      <div className="bg-slate-900 text-white py-20">
        <div className="container mx-auto px-4 text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-800 text-brand-300 text-sm font-medium mb-6 border border-slate-700">
            <DollarSign className="h-4 w-4" /> Capital & Banking
          </div>
          <h1 className="text-4xl md:text-5xl font-heading font-bold mb-6">
            Fund your new venture
          </h1>
          <p className="text-slate-300 text-lg max-w-2xl mx-auto mb-8">
            Trusted banking partners, business credit, and funding resources designed for new businesses. 
            All links go directly to the provider - no middleman fees.
          </p>
        </div>
      </div>

      <div className="container mx-auto px-4 py-16 -mt-10">
        <div className="grid md:grid-cols-3 gap-8">
          {FUNDING_OPTIONS.map((item, i) => {
             const Icon = item.icon || DollarSign;
             return (
              <Card key={i} className="shadow-lg border-t-4 border-t-brand-500" data-testid={`card-funding-${i}`}>
                <CardHeader>
                  <div className="w-12 h-12 bg-brand-50 rounded-xl flex items-center justify-center text-brand-600 mb-4">
                    <Icon className="h-6 w-6" />
                  </div>
                  <CardTitle className="text-xl">{item.title}</CardTitle>
                  <CardDescription>{item.desc}</CardDescription>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-3 mb-6">
                    {item.features.map((feat, j) => (
                      <li key={j} className="flex items-start gap-2 text-sm text-slate-600">
                        <Check className="h-4 w-4 text-success-500 mt-0.5" />
                        {feat}
                      </li>
                    ))}
                  </ul>
                  <a 
                    href={item.url} 
                    target="_blank" 
                    rel="noopener noreferrer"
                    data-testid={`link-funding-${i}`}
                  >
                    <Button className="w-full gap-2">
                      {item.cta}
                      <ExternalLink className="h-4 w-4" />
                    </Button>
                  </a>
                </CardContent>
              </Card>
             );
          })}
        </div>

        <div className="mt-16 text-center">
          <p className="text-sm text-slate-500 max-w-2xl mx-auto">
            VentureGuide does not receive any compensation from these providers. We recommend these services based on their reputation and value for new businesses. Always do your own research before opening accounts or applying for credit.
          </p>
        </div>
      </div>
    </Layout>
  );
}
