import React from "react";
import { Link } from "wouter";
import {
  ArrowRight,
  BadgeDollarSign,
  Check,
  ClipboardCheck,
  Crown,
  FileStack,
  Handshake,
  Landmark,
  LayoutDashboard,
  Library,
  Lightbulb,
  MessageCircle,
  Rocket,
  ShieldCheck,
  Smartphone,
  Sparkles,
} from "lucide-react";
import { Layout } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { usePageMeta } from "@/hooks/use-page-meta";

type IllustrationKind =
  | "wizard"
  | "names"
  | "documents"
  | "compliance"
  | "funding"
  | "assistant";

interface Feature {
  eyebrow: string;
  title: string;
  description: string;
  benefits: string[];
  href: string;
  cta: string;
  badge?: string;
  illustration: IllustrationKind;
}

const features: Feature[] = [
  {
    eyebrow: "Plan with clarity",
    title: "10-Step Business Formation Wizard",
    description:
      "Turn a complex launch into a guided plan. VentureGuide helps you prepare formation steps from entity selection and state requirements through EIN, banking, licenses, and post-formation setup. You review and submit filings through official channels.",
    benefits: [
      "Personalized steps based on your state and business structure",
      "Save progress and return whenever you are ready",
      "Plain-language guidance with milestones and next actions",
    ],
    href: "/guide",
    cta: "Start the formation wizard",
    badge: "Pro",
    illustration: "wizard",
  },
  {
    eyebrow: "Find the right identity",
    title: "AI Business Name Generator",
    description:
      "Create distinctive, market-ready name ideas from your industry, audience, and brand style—then refine your favorites in seconds.",
    benefits: [
      "Five free generations every day",
      "Industry- and audience-aware suggestions",
      "Fast shortlisting for your strongest ideas",
    ],
    href: "/tools/name-generator",
    cta: "Generate business names",
    badge: "Free · 5/day",
    illustration: "names",
  },
  {
    eyebrow: "Create with confidence",
    title: "Business Document Generator",
    description:
      "Build essential operating documents from guided templates instead of starting from a blank page. Answer focused questions and produce a consistent first draft.",
    benefits: [
      "15 practical business templates",
      "Guided inputs reduce missing information",
      "Downloadable documents ready for review",
    ],
    href: "/documents",
    cta: "Browse document templates",
    badge: "15 templates",
    illustration: "documents",
  },
  {
    eyebrow: "Stay in good standing",
    title: "50-State Compliance Guidance & Alerts",
    description:
      "Review generalized filing, fee, licensing, and recurring-obligation guidance, with reminders that keep potential dates visible. Verify requirements with official state and local authorities before acting.",
    benefits: [
      "Generalized guidance covering all 50 states",
      "Planning visibility for deadlines and renewals",
      "Official-source verification required before filing",
    ],
    href: "/compliance",
    cta: "Explore compliance requirements",
    badge: "50-state guidance",
    illustration: "compliance",
  },
  {
    eyebrow: "Fund the next step",
    title: "Funding & Banking Directory",
    description:
      "Compare business banking, credit, grants, lending, and funding resources in one curated directory built for new and growing businesses.",
    benefits: [
      "More than 100 banking and funding options",
      "Filters that help narrow the right fit",
      "Direct paths to trusted provider resources",
    ],
    href: "/funding",
    cta: "Find funding options",
    badge: "100+ options · Pro",
    illustration: "funding",
  },
  {
    eyebrow: "Get help in the moment",
    title: "AI Business Assistant",
    description:
      "Ask practical questions while you work. The assistant uses your current VentureGuide context to explain business formation concepts and suggest useful next steps.",
    benefits: [
      "Available throughout the VentureGuide experience",
      "Context-aware formation and planning help",
      "Quick replies that keep work moving",
    ],
    href: "/?assistant=open",
    cta: "Open the AI assistant",
    illustration: "assistant",
  },
];

const moreFeatures = [
  {
    icon: ClipboardCheck,
    title: "Launch Checklist",
    description: "Keep every post-formation task organized and visible.",
    href: "/checklist",
  },
  {
    icon: LayoutDashboard,
    title: "Business Dashboard",
    description: "See progress, priorities, and business activity in one place.",
    href: "/dashboard",
  },
  {
    icon: Handshake,
    title: "Trusted Partners",
    description: "Connect with curated providers for the services you need next.",
    href: "/partners",
  },
  {
    icon: Library,
    title: "Resource Library",
    description: "Use practical guides, forms, and templates as you grow.",
    href: "/resources",
  },
  {
    icon: Smartphone,
    title: "Mobile Companion",
    description: "Take your launch plan and key actions with you.",
    href: "/register",
  },
  {
    icon: BadgeDollarSign,
    title: "Free-First Pricing",
    description: "Start with useful free tools and upgrade when you need more.",
    href: "/pricing",
  },
];

const illustrationLabels: Record<IllustrationKind, string> = {
  wizard: "A ten-step formation plan with completed milestones",
  names: "AI-generated business name ideas",
  documents: "A stack of customizable business documents",
  compliance: "A compliance shield with state alerts",
  funding: "Business banking and funding options",
  assistant: "A conversation with the VentureGuide AI assistant",
};

function FeatureIllustration({ kind }: { kind: IllustrationKind }) {
  return (
    <div className="relative overflow-hidden rounded-3xl border border-brand-200/70 bg-brand-50 p-5 shadow-2xl shadow-brand-900/10 dark:border-brand-800/70 dark:bg-brand-900/30">
      <div className="absolute -right-16 -top-16 h-48 w-48 rounded-full bg-brand-300/40 blur-3xl dark:bg-brand-700/30" />
      <div className="absolute -bottom-20 -left-12 h-48 w-48 rounded-full bg-brand-500/20 blur-3xl" />
      <svg
        viewBox="0 0 640 430"
        role="img"
        aria-label={illustrationLabels[kind]}
        className="relative h-auto w-full"
      >
        <defs>
          <linearGradient id={`${kind}-panel`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="rgb(255 255 255)" />
            <stop offset="100%" stopColor="rgb(224 242 254)" />
          </linearGradient>
          <linearGradient id={`${kind}-blue`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="rgb(14 165 233)" />
            <stop offset="100%" stopColor="rgb(3 105 161)" />
          </linearGradient>
          <filter id={`${kind}-shadow`} x="-20%" y="-20%" width="140%" height="150%">
            <feDropShadow dx="0" dy="14" stdDeviation="14" floodColor="rgb(12 74 110)" floodOpacity=".16" />
          </filter>
        </defs>

        <rect x="42" y="36" width="556" height="354" rx="28" fill={`url(#${kind}-panel)`} filter={`url(#${kind}-shadow)`} />
        <rect x="42" y="36" width="556" height="58" rx="28" fill="rgb(255 255 255)" />
        <path d="M42 78h556" stroke="rgb(186 230 253)" strokeWidth="2" />
        <circle cx="78" cy="65" r="7" fill="rgb(14 165 233)" />
        <circle cx="102" cy="65" r="7" fill="rgb(125 211 252)" />
        <circle cx="126" cy="65" r="7" fill="rgb(224 242 254)" />
        <rect x="460" y="56" width="100" height="18" rx="9" fill="rgb(224 242 254)" />

        {kind === "wizard" && (
          <>
            <rect x="78" y="122" width="188" height="224" rx="18" fill="rgb(240 249 255)" stroke="rgb(186 230 253)" strokeWidth="2" />
            {[0, 1, 2, 3, 4].map((step) => (
              <g key={step} transform={`translate(100 ${148 + step * 40})`}>
                <circle r="13" fill={step < 3 ? "rgb(14 165 233)" : "rgb(224 242 254)"} />
                {step < 3 ? (
                  <path d="m-5 0 3.5 4L6-5" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                ) : (
                  <text y="5" textAnchor="middle" fontSize="12" fontWeight="700" fill="rgb(3 105 161)">{step + 1}</text>
                )}
                <rect x="26" y="-7" width={step === 4 ? 92 : 112} height="12" rx="6" fill={step < 3 ? "rgb(125 211 252)" : "rgb(186 230 253)"} />
              </g>
            ))}
            <rect x="294" y="122" width="264" height="224" rx="18" fill="white" stroke="rgb(186 230 253)" strokeWidth="2" />
            <rect x="322" y="152" width="120" height="14" rx="7" fill="rgb(14 165 233)" />
            <rect x="322" y="184" width="202" height="10" rx="5" fill="rgb(186 230 253)" />
            <rect x="322" y="208" width="168" height="10" rx="5" fill="rgb(224 242 254)" />
            <rect x="322" y="248" width="202" height="52" rx="12" fill="rgb(240 249 255)" stroke="rgb(186 230 253)" />
            <circle cx="346" cy="274" r="11" fill="rgb(14 165 233)" />
            <path d="m341 274 4 4 7-9" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
            <rect x="368" y="268" width="126" height="11" rx="5.5" fill="rgb(125 211 252)" />
          </>
        )}

        {kind === "names" && (
          <>
            <circle cx="320" cy="172" r="56" fill={`url(#${kind}-blue)`} />
            <path d="M320 128c-23 0-41 18-41 40 0 15 8 27 20 35v14h42v-14c12-8 20-20 20-35 0-22-18-40-41-40Z" fill="white" opacity=".96" />
            <path d="M303 231h34M308 243h24" stroke="rgb(14 165 233)" strokeWidth="8" strokeLinecap="round" />
            <path d="M320 105V86M374 124l14-14M266 124l-14-14M390 172h20M230 172h20" stroke="rgb(14 165 233)" strokeWidth="7" strokeLinecap="round" />
            {[
              [88, 286, 136, "Northstar"],
              [252, 286, 136, "BrightPath"],
              [416, 286, 136, "BluePeak"],
            ].map(([x, y, width, label]) => (
              <g key={String(label)}>
                <rect x={Number(x)} y={Number(y)} width={Number(width)} height="46" rx="14" fill="white" stroke="rgb(125 211 252)" strokeWidth="2" />
                <circle cx={Number(x) + 20} cy={Number(y) + 23} r="7" fill="rgb(14 165 233)" />
                <text x={Number(x) + 35} y={Number(y) + 28} fontSize="14" fontWeight="700" fill="rgb(12 74 110)">{label}</text>
              </g>
            ))}
          </>
        )}

        {kind === "documents" && (
          <>
            <rect x="170" y="144" width="220" height="188" rx="16" fill="rgb(186 230 253)" transform="rotate(-8 280 238)" />
            <rect x="250" y="128" width="220" height="204" rx="16" fill="rgb(125 211 252)" transform="rotate(7 360 230)" />
            <rect x="208" y="112" width="224" height="226" rx="18" fill="white" stroke="rgb(14 165 233)" strokeWidth="3" filter={`url(#${kind}-shadow)`} />
            <rect x="238" y="146" width="90" height="15" rx="7.5" fill="rgb(14 165 233)" />
            <rect x="238" y="184" width="164" height="9" rx="4.5" fill="rgb(186 230 253)" />
            <rect x="238" y="208" width="146" height="9" rx="4.5" fill="rgb(224 242 254)" />
            <rect x="238" y="232" width="158" height="9" rx="4.5" fill="rgb(224 242 254)" />
            <path d="M252 290c36-26 57 21 96-12" fill="none" stroke="rgb(3 105 161)" strokeWidth="4" strokeLinecap="round" />
            <circle cx="388" cy="290" r="24" fill={`url(#${kind}-blue)`} />
            <path d="m377 290 8 8 15-19" fill="none" stroke="white" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          </>
        )}

        {kind === "compliance" && (
          <>
            <path d="M320 115 434 156v70c0 71-46 108-114 137-68-29-114-66-114-137v-70l114-41Z" fill={`url(#${kind}-blue)`} filter={`url(#${kind}-shadow)`} />
            <path d="M320 141 406 171v54c0 52-33 82-86 108-53-26-86-56-86-108v-54l86-30Z" fill="white" opacity=".96" />
            <path d="m278 230 27 28 58-68" fill="none" stroke="rgb(14 165 233)" strokeWidth="16" strokeLinecap="round" strokeLinejoin="round" />
            <g transform="translate(92 136)">
              <rect width="94" height="72" rx="16" fill="white" stroke="rgb(186 230 253)" strokeWidth="2" />
              <text x="18" y="30" fontSize="12" fontWeight="700" fill="rgb(3 105 161)">ANNUAL</text>
              <rect x="18" y="43" width="58" height="8" rx="4" fill="rgb(125 211 252)" />
            </g>
            <g transform="translate(454 250)">
              <rect width="94" height="72" rx="16" fill="white" stroke="rgb(186 230 253)" strokeWidth="2" />
              <circle cx="25" cy="27" r="10" fill="rgb(14 165 233)" />
              <path d="m21 27 3 3 6-7" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" />
              <rect x="18" y="47" width="58" height="8" rx="4" fill="rgb(186 230 253)" />
            </g>
          </>
        )}

        {kind === "funding" && (
          <>
            <path d="M320 116 184 178h272L320 116Z" fill={`url(#${kind}-blue)`} />
            <rect x="176" y="178" width="288" height="22" rx="6" fill="rgb(3 105 161)" />
            {[212, 282, 352, 422].map((x) => (
              <g key={x}>
                <rect x={x} y="212" width="28" height="86" rx="7" fill="rgb(125 211 252)" />
                <rect x={x - 6} y="202" width="40" height="14" rx="5" fill="rgb(14 165 233)" />
              </g>
            ))}
            <rect x="164" y="298" width="312" height="22" rx="6" fill="rgb(3 105 161)" />
            <rect x="136" y="336" width="184" height="42" rx="14" fill="white" stroke="rgb(125 211 252)" strokeWidth="2" />
            <circle cx="160" cy="357" r="10" fill="rgb(14 165 233)" />
            <rect x="180" y="350" width="112" height="13" rx="6.5" fill="rgb(186 230 253)" />
            <rect x="344" y="336" width="160" height="42" rx="14" fill="white" stroke="rgb(125 211 252)" strokeWidth="2" />
            <text x="367" y="363" fontSize="18" fontWeight="800" fill="rgb(3 105 161)">100+ options</text>
          </>
        )}

        {kind === "assistant" && (
          <>
            <rect x="94" y="126" width="286" height="82" rx="24" fill="white" stroke="rgb(125 211 252)" strokeWidth="2" />
            <circle cx="134" cy="167" r="22" fill={`url(#${kind}-blue)`} />
            <path d="M125 169c5-13 14-13 19 0M128 158h1M140 158h1" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" />
            <rect x="174" y="151" width="166" height="11" rx="5.5" fill="rgb(125 211 252)" />
            <rect x="174" y="176" width="126" height="9" rx="4.5" fill="rgb(224 242 254)" />
            <path d="M130 208v22l28-22" fill="white" stroke="rgb(125 211 252)" strokeWidth="2" strokeLinejoin="round" />
            <rect x="254" y="252" width="292" height="92" rx="24" fill={`url(#${kind}-blue)`} filter={`url(#${kind}-shadow)`} />
            <rect x="286" y="276" width="220" height="11" rx="5.5" fill="white" opacity=".9" />
            <rect x="326" y="303" width="180" height="9" rx="4.5" fill="white" opacity=".55" />
            <path d="M508 344v22l-28-22" fill="rgb(3 105 161)" />
            <circle cx="514" cy="142" r="38" fill="rgb(224 242 254)" />
            <path d="m514 116 7 18 19 7-19 7-7 19-7-19-19-7 19-7 7-18Z" fill="rgb(14 165 233)" />
          </>
        )}
      </svg>
    </div>
  );
}

function FeatureShowcase({ feature, index }: { feature: Feature; index: number }) {
  return (
    <article
      className={`grid items-center gap-10 lg:grid-cols-2 lg:gap-16 ${
        index % 2 === 1 ? "lg:[&>*:first-child]:order-2" : ""
      }`}
    >
      <FeatureIllustration kind={feature.illustration} />
      <div>
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <span className="text-sm font-bold uppercase tracking-[0.18em] text-brand-700 dark:text-brand-300">
            {feature.eyebrow}
          </span>
          {feature.badge && (
            <span className="inline-flex items-center gap-1 rounded-full border border-brand-200 bg-brand-50 px-3 py-1 text-xs font-bold text-brand-800 dark:border-brand-800 dark:bg-brand-900/50 dark:text-brand-200">
              {feature.badge.includes("Pro") && <Crown className="h-3.5 w-3.5" />}
              {feature.badge}
            </span>
          )}
        </div>
        <h2 className="text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl dark:text-white">
          {feature.title}
        </h2>
        <p className="mt-5 text-lg leading-8 text-slate-600 dark:text-slate-300">
          {feature.description}
        </p>
        <ul className="mt-7 space-y-4">
          {feature.benefits.map((benefit) => (
            <li key={benefit} className="flex items-start gap-3 text-slate-700 dark:text-slate-200">
              <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-100 text-brand-700 dark:bg-brand-900/70 dark:text-brand-200">
                <Check className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="leading-6">{benefit}</span>
            </li>
          ))}
        </ul>
        <Link href={feature.href} className="mt-8 inline-flex">
          <Button className="rounded-xl bg-brand-600 px-5 text-white shadow-lg shadow-brand-600/20 hover:bg-brand-700">
            {feature.cta}
            <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
          </Button>
        </Link>
      </div>
    </article>
  );
}

export default function Features() {
  usePageMeta({
    title: "Business Formation Tools & Features",
    description:
      "Explore VentureGuide's formation wizard, AI business tools, documents, 50-state compliance guidance, funding directory, and business assistant.",
    ogTitle: "Everything you need to launch — in one place",
    ogDescription:
      "Plan, form, fund, and grow your business with VentureGuide's guided tools and AI-powered support.",
    canonical: "https://ventureguide.com/features",
  });

  const softwareJsonLd = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "VentureGuide",
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web",
    url: "https://ventureguide.com/features",
    description:
      "A business formation and operating platform with guided formation, document, compliance, funding, and AI assistance tools.",
    featureList: features.map((feature) => feature.title),
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "USD",
      description: "Free tools with optional paid plans",
    },
  };

  return (
    <Layout>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(softwareJsonLd).replace(/</g, "\\u003c"),
        }}
      />

      <section className="relative isolate overflow-hidden border-b border-brand-100 bg-white pb-24 pt-20 sm:pb-28 sm:pt-24 dark:border-brand-900 dark:bg-slate-950">
        <div className="absolute inset-0 -z-10">
          <div className="absolute left-1/2 top-0 h-[34rem] w-[70rem] -translate-x-1/2 rounded-full bg-brand-100/70 blur-3xl dark:bg-brand-900/70" />
          <div className="absolute -right-32 top-32 h-80 w-80 rounded-full bg-brand-300/30 blur-3xl dark:bg-brand-800/20" />
        </div>
        <div className="container mx-auto max-w-6xl px-4 text-center">
          <div className="mx-auto inline-flex items-center gap-2 rounded-full border border-brand-200 bg-white/80 px-4 py-2 text-sm font-semibold text-brand-800 shadow-sm backdrop-blur dark:border-brand-800 dark:bg-slate-900/80 dark:text-brand-200">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            One platform from first idea to next milestone
          </div>
          <h1 className="mx-auto mt-7 max-w-5xl text-5xl font-bold leading-[1.05] tracking-tight text-slate-950 sm:text-6xl lg:text-7xl dark:text-white">
            Everything you need to launch{" "}
            <span className="gradient-text">— in one place</span>
          </h1>
          <p className="mx-auto mt-7 max-w-3xl text-lg leading-8 text-slate-600 sm:text-xl dark:text-slate-300">
            VentureGuide brings formation, planning, compliance, documents, funding,
            and practical AI guidance together so you always know the next best step.
          </p>
          <div className="mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row">
            <Link href="/register">
              <Button
                size="lg"
                className="w-full rounded-xl bg-brand-600 px-7 text-white shadow-xl shadow-brand-600/25 hover:bg-brand-700 sm:w-auto"
              >
                Get Started
                <Rocket className="ml-2 h-5 w-5" aria-hidden="true" />
              </Button>
            </Link>
            <Link href="/pricing">
              <Button
                size="lg"
                variant="outline"
                className="w-full rounded-xl border-slate-300 bg-white/80 px-7 text-slate-900 hover:border-brand-300 hover:bg-brand-50 sm:w-auto dark:border-slate-700 dark:bg-slate-900/80 dark:text-white dark:hover:bg-brand-900"
              >
                View Pricing
                <ArrowRight className="ml-2 h-5 w-5" aria-hidden="true" />
              </Button>
            </Link>
          </div>

          <div className="mx-auto mt-14 grid max-w-4xl grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {[
              [Rocket, "Formation"],
              [Lightbulb, "Naming"],
              [FileStack, "Documents"],
              [ShieldCheck, "Compliance"],
              [Landmark, "Funding"],
              [MessageCircle, "AI help"],
            ].map(([Icon, label]) => {
              const FeatureIcon = Icon as typeof Rocket;
              return (
                <div
                  key={String(label)}
                  className="rounded-2xl border border-white/80 bg-white/75 px-3 py-4 text-sm font-semibold text-slate-700 shadow-sm backdrop-blur dark:border-slate-800 dark:bg-slate-900/75 dark:text-slate-200"
                >
                  <FeatureIcon className="mx-auto mb-2 h-5 w-5 text-brand-600 dark:text-brand-300" aria-hidden="true" />
                  {String(label)}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section className="bg-white py-24 sm:py-32 dark:bg-slate-950">
        <div className="container mx-auto max-w-6xl space-y-28 px-4 sm:space-y-36">
          {features.map((feature, index) => (
            <FeatureShowcase key={feature.title} feature={feature} index={index} />
          ))}
        </div>
      </section>

      <section className="border-y border-slate-200 bg-slate-50 py-24 dark:border-slate-800 dark:bg-slate-900/60">
        <div className="container mx-auto max-w-6xl px-4">
          <div className="mx-auto max-w-3xl text-center">
            <p className="text-sm font-bold uppercase tracking-[0.2em] text-brand-700 dark:text-brand-300">
              And that&apos;s not all
            </p>
            <h2 className="mt-4 text-4xl font-bold tracking-tight text-slate-950 sm:text-5xl dark:text-white">
              Built for the whole business journey
            </h2>
            <p className="mt-5 text-lg leading-8 text-slate-600 dark:text-slate-300">
              Organize the work, find trusted help, and keep your next milestone close.
            </p>
          </div>

          <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {moreFeatures.map((feature) => (
              <Link
                key={feature.title}
                href={feature.href}
                className="group rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition-all hover:-translate-y-1 hover:border-brand-300 hover:shadow-xl hover:shadow-brand-900/5 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-brand-700"
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-100 text-brand-700 transition-colors group-hover:bg-brand-600 group-hover:text-white dark:bg-brand-900 dark:text-brand-300">
                  <feature.icon className="h-6 w-6" aria-hidden="true" />
                </div>
                <h3 className="mt-5 text-xl font-bold text-slate-950 dark:text-white">
                  {feature.title}
                </h3>
                <p className="mt-2 leading-7 text-slate-600 dark:text-slate-300">
                  {feature.description}
                </p>
                <span className="mt-5 inline-flex items-center text-sm font-bold text-brand-700 dark:text-brand-300">
                  Explore
                  <ArrowRight className="ml-2 h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden="true" />
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-white px-4 py-24 dark:bg-slate-950">
        <div className="container mx-auto max-w-6xl overflow-hidden rounded-3xl bg-linear-to-br from-brand-600 via-brand-700 to-brand-900 px-6 py-16 text-center shadow-2xl shadow-brand-900/20 sm:px-12 sm:py-20">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-white/15 text-white ring-1 ring-white/25">
            <Rocket className="h-7 w-7" aria-hidden="true" />
          </div>
          <h2 className="mx-auto mt-6 max-w-3xl text-4xl font-bold tracking-tight text-white sm:text-5xl">
            Your business deserves a confident start
          </h2>
          <p className="mx-auto mt-5 max-w-2xl text-lg leading-8 text-brand-100">
            Create your free account, build your launch plan, and turn the next
            complicated step into a clear action.
          </p>
          <div className="mt-9 flex flex-col items-center justify-center gap-4 sm:flex-row">
            <Link href="/register">
              <Button size="lg" className="w-full rounded-xl bg-white px-7 text-brand-800 hover:bg-brand-50 sm:w-auto">
                Create a free account
                <ArrowRight className="ml-2 h-5 w-5" aria-hidden="true" />
              </Button>
            </Link>
            <Link href="/pricing">
              <Button
                size="lg"
                variant="outline"
                className="w-full rounded-xl border-white/40 bg-white/10 px-7 text-white hover:bg-white/20 hover:text-white sm:w-auto"
              >
                Compare plans
              </Button>
            </Link>
          </div>
        </div>
      </section>
    </Layout>
  );
}
