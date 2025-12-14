import React from "react";
import { Layout } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Check, CreditCard, DollarSign, PieChart, Landmark } from "lucide-react";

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
            Curated banking partners and credit offers designed for new businesses. 
            Get approved faster with our partner network.
          </p>
        </div>
      </div>

      <div className="container mx-auto px-4 py-16 -mt-10">
        <div className="grid md:grid-cols-3 gap-8">
          {[
            {
              title: "Business Checking",
              icon: Landmark,
              desc: "Fee-free banking with built-in invoicing and tax tools.",
              features: ["No monthly fees", "Integration with QuickBooks", "Physical & Virtual Cards"],
              cta: "Open Account"
            },
            {
              title: "Business Credit",
              icon: CreditCard,
              desc: "Build business credit without a personal guarantee.",
              features: ["0% APR for 12 months", "High limits based on revenue", "Cash back on ads"],
              cta: "Apply Now"
            },
            {
              title: "Startup Capital",
              icon: PieChart,
              desc: "Non-dilutive funding for SaaS and e-commerce.",
              features: ["No equity required", "Fast approval decision", "Flexible repayment"],
              cta: "Check Eligibility"
            }
          ].map((item, i) => {
             const Icon = item.icon || DollarSign;
             return (
              <Card key={i} className="shadow-lg border-t-4 border-t-brand-500">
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
                  <Button className="w-full">{item.cta}</Button>
                </CardContent>
              </Card>
             );
          })}
        </div>
      </div>
    </Layout>
  );
}
