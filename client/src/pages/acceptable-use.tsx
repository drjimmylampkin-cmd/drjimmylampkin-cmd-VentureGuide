import { usePageMeta } from "@/hooks/use-page-meta";

export default function AcceptableUse() {
  usePageMeta({
    title: "Acceptable Use Policy",
    description: "Read VentureGuide's Acceptable Use Policy outlining permitted and prohibited uses of our platform and services.",
    canonical: "https://ventureguide.com/acceptable-use",
  });
  return (
    <main className="min-h-screen bg-background text-foreground">
      <section className="mx-auto max-w-4xl px-6 py-16">
        <h1 className="text-4xl font-bold tracking-tight">
          Acceptable Use Policy
        </h1>

        <p className="mt-4 text-muted-foreground">
          Last updated: June 17, 2026
        </p>

        <div className="mt-10 space-y-8 leading-7">
          <section>
            <h2 className="text-2xl font-semibold">1. Purpose</h2>
            <p className="mt-3">
              VentureGuide may only be used for lawful business formation,
              planning, compliance, funding discovery, document generation,
              and related business-support activities.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold">2. Prohibited Uses</h2>
            <p className="mt-3">You may not use VentureGuide to:</p>
            <ul className="mt-3 list-disc pl-6">
              <li>Violate any law, regulation, contract, or third-party right.</li>
              <li>Generate fraudulent, misleading, or deceptive documents.</li>
              <li>Submit false information to government, funding, or compliance systems.</li>
              <li>Attempt unauthorized access to VentureGuide or related systems.</li>
              <li>Upload malware, exploit code, or harmful content.</li>
              <li>Abuse AI features to create illegal, harmful, or deceptive outputs.</li>
              <li>Interfere with platform availability, security, or integrity.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold">3. AI Use</h2>
            <p className="mt-3">
              AI-generated outputs are provided for assistance only. Users are
              responsible for reviewing all outputs before relying on them,
              submitting them, or sharing them with third parties.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold">4. Enforcement</h2>
            <p className="mt-3">
              We may suspend or terminate access, remove content, throttle usage,
              or report activity when we believe this policy has been violated.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold">5. Contact</h2>
            <p className="mt-3">
              Questions about this policy should be sent to support@ventureguide.app.
            </p>
          </section>
        </div>
      </section>
    </main>
  );
}
