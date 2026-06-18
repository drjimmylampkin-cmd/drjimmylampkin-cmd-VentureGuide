import React from "react";
import { Layout } from "@/components/layout";
import { usePageMeta } from "@/hooks/use-page-meta";

export default function Privacy() {
  usePageMeta({
    title: "Privacy Policy",
    description: "Read VentureGuide's Privacy Policy to understand how we collect, use, and protect your personal information.",
    canonical: "https://ventureguide.com/privacy",
  });
  return (
    <Layout>
      <div className="bg-white py-12 border-b border-slate-100">
        <div className="container mx-auto px-4">
          <h1 className="text-4xl font-heading font-bold text-slate-900 mb-4">Privacy Policy</h1>
          <p className="text-slate-500 text-sm">Last updated: December 28, 2025</p>
        </div>
      </div>

      <div className="container mx-auto px-4 py-12">
        <div className="prose prose-slate max-w-3xl">
          <h2 className="text-2xl font-heading font-bold text-slate-900 mb-4">Overview</h2>
          <p className="text-slate-600 mb-6">
            VentureGuide ("we", "us", or "our") is committed to protecting your privacy. This Privacy Policy explains how we collect, use, and safeguard information when you use our website and services.
          </p>

          <h2 className="text-2xl font-heading font-bold text-slate-900 mb-4">Information We Collect</h2>
          <p className="text-slate-600 mb-4">
            VentureGuide is designed as a guidance platform. We minimize data collection to respect your privacy:
          </p>
          <ul className="list-disc pl-6 text-slate-600 mb-6 space-y-2">
            <li><strong>Usage Data:</strong> We may collect anonymous usage statistics to improve our services, such as which pages are visited and how users navigate our site.</li>
            <li><strong>Form Data:</strong> Information you enter in our formation wizard (business name, state selection, etc.) is processed locally in your browser and is not stored on our servers unless you explicitly save your progress.</li>
            <li><strong>Cookies:</strong> We use essential cookies to ensure the website functions properly. We do not use tracking cookies for advertising purposes.</li>
          </ul>

          <h2 className="text-2xl font-heading font-bold text-slate-900 mb-4">How We Use Your Information</h2>
          <p className="text-slate-600 mb-4">We use the information we collect to:</p>
          <ul className="list-disc pl-6 text-slate-600 mb-6 space-y-2">
            <li>Provide and maintain our services</li>
            <li>Improve and personalize your experience</li>
            <li>Respond to your inquiries and support requests</li>
            <li>Send important updates about our services (only if you opt in)</li>
          </ul>

          <h2 className="text-2xl font-heading font-bold text-slate-900 mb-4">Data Security</h2>
          <p className="text-slate-600 mb-6">
            We implement appropriate security measures to protect your information. All data transmitted between your browser and our servers is encrypted using HTTPS. We do not sell, trade, or rent your personal information to third parties.
          </p>

          <h2 className="text-2xl font-heading font-bold text-slate-900 mb-4">Third-Party Links</h2>
          <p className="text-slate-600 mb-6">
            Our website contains links to external resources (IRS, SBA, banking partners, etc.). These third-party sites have their own privacy policies, and we are not responsible for their practices. We encourage you to review their policies before providing any personal information.
          </p>

          <h2 className="text-2xl font-heading font-bold text-slate-900 mb-4">Your Rights</h2>
          <p className="text-slate-600 mb-4">You have the right to:</p>
          <ul className="list-disc pl-6 text-slate-600 mb-6 space-y-2">
            <li>Access the personal information we hold about you</li>
            <li>Request correction of inaccurate information</li>
            <li>Request deletion of your data</li>
            <li>Opt out of marketing communications</li>
          </ul>

          <h2 className="text-2xl font-heading font-bold text-slate-900 mb-4">Children's Privacy</h2>
          <p className="text-slate-600 mb-6">
            Our services are not intended for individuals under 18 years of age. We do not knowingly collect personal information from children.
          </p>

          <h2 className="text-2xl font-heading font-bold text-slate-900 mb-4">Changes to This Policy</h2>
          <p className="text-slate-600 mb-6">
            We may update this Privacy Policy from time to time. We will notify you of any changes by posting the new policy on this page and updating the "Last updated" date.
          </p>

          <h2 className="text-2xl font-heading font-bold text-slate-900 mb-4">Contact Us</h2>
          <p className="text-slate-600 mb-6">
            If you have any questions about this Privacy Policy, please contact us through our website.
          </p>
        </div>
      </div>
    </Layout>
  );
}
