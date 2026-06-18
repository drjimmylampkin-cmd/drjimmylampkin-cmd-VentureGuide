import React from "react";
import { Layout } from "@/components/layout";
import { usePageMeta } from "@/hooks/use-page-meta";

export default function Terms() {
  usePageMeta({
    title: "Terms of Service",
    description: "Review VentureGuide's Terms of Service governing your use of our business formation platform and services.",
    canonical: "https://ventureguide.com/terms",
  });
  return (
    <Layout>
      <div className="bg-white py-12 border-b border-slate-100">
        <div className="container mx-auto px-4">
          <h1 className="text-4xl font-heading font-bold text-slate-900 mb-4">Terms of Service</h1>
          <p className="text-slate-500 text-sm">Last updated: December 28, 2025</p>
        </div>
      </div>

      <div className="container mx-auto px-4 py-12">
        <div className="prose prose-slate max-w-3xl">
          <h2 className="text-2xl font-heading font-bold text-slate-900 mb-4">Agreement to Terms</h2>
          <p className="text-slate-600 mb-6">
            By accessing or using VentureGuide, you agree to be bound by these Terms of Service. If you do not agree to these terms, please do not use our services.
          </p>

          <h2 className="text-2xl font-heading font-bold text-slate-900 mb-4">Description of Service</h2>
          <p className="text-slate-600 mb-6">
            VentureGuide provides educational guidance and resources to help entrepreneurs understand the business formation process. We offer step-by-step guides, information about state requirements, and links to official resources. <strong>We do not provide legal, tax, or financial advice.</strong>
          </p>

          <h2 className="text-2xl font-heading font-bold text-slate-900 mb-4">Free Service</h2>
          <p className="text-slate-600 mb-6">
            VentureGuide is a free educational platform. We do not charge for access to our guides, resources, or formation wizard. We do not file any documents on your behalf or provide registered agent services.
          </p>

          <h2 className="text-2xl font-heading font-bold text-slate-900 mb-4">User Responsibilities</h2>
          <p className="text-slate-600 mb-4">When using VentureGuide, you agree to:</p>
          <ul className="list-disc pl-6 text-slate-600 mb-6 space-y-2">
            <li>Use the service only for lawful purposes</li>
            <li>Verify all information with official state and federal sources before making business decisions</li>
            <li>Consult with qualified professionals (attorneys, CPAs, etc.) for specific advice</li>
            <li>Not rely solely on VentureGuide for critical business decisions</li>
            <li>Not attempt to disrupt or interfere with the service</li>
          </ul>

          <h2 className="text-2xl font-heading font-bold text-slate-900 mb-4">Disclaimer of Warranties</h2>
          <p className="text-slate-600 mb-6">
            VentureGuide is provided "as is" and "as available" without warranties of any kind, either express or implied. We do not guarantee that the information is complete, accurate, or up-to-date. Laws and requirements change frequently, and information may become outdated.
          </p>

          <h2 className="text-2xl font-heading font-bold text-slate-900 mb-4">Limitation of Liability</h2>
          <p className="text-slate-600 mb-6">
            VentureGuide and its operators shall not be liable for any direct, indirect, incidental, special, consequential, or punitive damages resulting from your use of or inability to use the service. This includes, but is not limited to, damages for loss of profits, data, or other intangible losses.
          </p>

          <h2 className="text-2xl font-heading font-bold text-slate-900 mb-4">Third-Party Links</h2>
          <p className="text-slate-600 mb-6">
            Our service contains links to third-party websites and resources. We provide these links for your convenience but do not endorse or assume responsibility for the content, products, or services offered by third parties. Your use of third-party sites is at your own risk.
          </p>

          <h2 className="text-2xl font-heading font-bold text-slate-900 mb-4">Intellectual Property</h2>
          <p className="text-slate-600 mb-6">
            The content, features, and functionality of VentureGuide are owned by us and are protected by copyright, trademark, and other intellectual property laws. You may not copy, modify, distribute, or create derivative works without our prior written consent.
          </p>

          <h2 className="text-2xl font-heading font-bold text-slate-900 mb-4">Changes to Terms</h2>
          <p className="text-slate-600 mb-6">
            We reserve the right to modify these Terms of Service at any time. Changes will be effective immediately upon posting. Your continued use of the service after any changes constitutes acceptance of the new terms.
          </p>

          <h2 className="text-2xl font-heading font-bold text-slate-900 mb-4">Governing Law</h2>
          <p className="text-slate-600 mb-6">
            These Terms shall be governed by and construed in accordance with the laws of the United States, without regard to conflict of law principles.
          </p>

          <h2 className="text-2xl font-heading font-bold text-slate-900 mb-4">Contact Us</h2>
          <p className="text-slate-600 mb-6">
            If you have any questions about these Terms of Service, please contact us through our website.
          </p>
        </div>
      </div>
    </Layout>
  );
}
