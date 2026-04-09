# VentureGuide

## Overview
VentureGuide is a free business formation guidance platform designed to simplify the process of launching businesses across all US states for entrepreneurs. It offers a comprehensive, step-by-step formation wizard, post-formation checklists, AI-powered tools for business naming and document creation, and integrated resources for compliance and funding. The platform aims to make business creation accessible and manageable, reducing complexity for new entrepreneurs. VentureGuide is a full-stack TypeScript project with a React frontend, Express backend, and PostgreSQL database, complemented by a React Native mobile application.

## User Preferences
Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
- **Framework**: React 18 with TypeScript
- **Styling**: Tailwind CSS v4 with custom themes, dark/light mode toggle, and Shadcn/ui (New York style) built on Radix UI primitives
- **Theming**: Dark/light mode with `ThemeProvider` context (`client/src/lib/theme.tsx`), persisted to localStorage, respects system preference. CSS variables in `client/src/index.css` define both light and `.dark` palettes.
- **State Management**: TanStack React Query for server state
- **Animations**: Framer Motion

### Backend Architecture
- **Framework**: Express.js with TypeScript
- **Runtime**: Node.js with `tsx`
- **API Design**: RESTful API with `/api` prefix

### Data Layer
- **ORM**: Drizzle ORM for type-safe operations
- **Database**: PostgreSQL
- **Schema**: `shared/schema.ts` for common type definitions
- **Validation**: Zod schemas derived from Drizzle schemas

### Mobile Application
- **Framework**: React Native (Expo SDK 51)
- **Features**: Cross-platform iOS/Android support, adapted 8-step formation wizard, AI chat with streaming responses, push notifications.

### Core Features
- **Business Formation Wizard**: A 10-step guided process covering business name, name search, state selection, address, NAICS code, EIN/SS-4 application, professional email, business website (visibility & credibility guidance), 411 directory listing, and bank account setup.
- **User Dashboard & Saved Progress**: Tracks user progress in the wizard and saves generated documents.
- **Partnership & Affiliate Integration**: Recommends services (e.g., registered agents, banking) relevant to wizard steps and on a dedicated partners page, with affiliate click tracking.
- **Post-Formation Checklist**: Provides 18 actionable items across legal, financial, operational, and growth categories, with progress tracking and AI tips for all users.
- **AI Business Name Generator**: Utilizes OpenAI gpt-4.1 to suggest business names with risk ratings, integrated into the wizard and as a standalone tool.
- **Operating Agreement & Document Generator**: Generates 15 business documents across 4 categories (Formation, Contracts, Operations, Finance) using OpenAI gpt-4.1, with dynamic input forms. All templates are free.
- **Compliance Calendar & State Fee Calculator**: Provides state-specific compliance data, formation fees, and annual report information, maintained by an AI agent.
- **Resource AI Agent**: Curates and maintains a library of business resources from trusted sources.
- **Funding Directory**: 103 funding options across 9 categories (Banking, Credit Cards, Loans, Grants & Mentorship, Fintech, Alternative Funding, Minority-Owned Banks, International Banks, Int'l Alternative Funding). All categories are freely accessible.
- **Authentication**: Secure session-based authentication with role-based access control (admin, developer, user).
- **AI-powered Chatbot**: OpenAI (gpt-4.1) integration for real-time conversational guidance, context tracking, and human handoff.

## External Dependencies

### Database
- **PostgreSQL**: Main data store.

### Third-Party Services
- **OpenAI**: Used for AI chatbot, name generation, document generation, and compliance/resource/funding agents.
- **Google Fonts**: For typography ("Inter" and "Plus Jakarta Sans").
- **GoDaddy, Google Workspace, Microsoft**: Recommended for professional email services.

### Key NPM Packages
- **UI Libraries**: Radix UI, Framer Motion, Lucide icons.
- **Data Fetching**: TanStack React Query.
- **Forms**: React Hook Form with Zod resolvers.
- **Session Management**: `express-session`, `connect-pg-simple`.
- **Payments**: Stripe for Pro subscription ($9/month), connected via Replit Stripe integration.
- **Stripe Sync**: `stripe-replit-sync` for webhook processing and data sync to PostgreSQL `stripe` schema.

### Stripe Integration
- **Client**: `server/stripeClient.ts` — fetches credentials from Replit connector API via `getUncachableStripeClient()`, `getStripePublishableKey()`, `getStripeSync()`. Never caches the Stripe client.
- **Webhook Handler**: `server/webhookHandlers.ts` — delegates to `StripeSync.processWebhook()` for signature verification and database sync.
- **Routes**: `server/routes/stripe.ts` — checkout session creation, publishable key endpoint, webhook processing with application-specific logic (user role upgrades).
- **Seed Script**: `scripts/seed-products.ts` — creates "VentureGuide Pro" product ($9/month) in Stripe. Idempotent. Run with `npx tsx scripts/seed-products.ts`.
- **Initialization**: On server startup, `runMigrations()` creates the `stripe` schema, `findOrCreateManagedWebhook()` registers the webhook, and `syncBackfill()` syncs existing data.
- **Environment Detection**: `process.env.REPLIT_DEPLOYMENT === '1'` distinguishes dev/prod Stripe environments (sandbox vs live keys).

### Monetization
- **Pro Subscription**: $9/month via Stripe. Checkout session at `/api/stripe/create-checkout-session`. Webhook handles subscription lifecycle.
- **Pro Role Check Pattern**: `["admin", "developer", "pro"].includes(user.role)`
- **ProUpgradeBanner Component**: `client/src/components/ui-custom/pro-upgrade-banner.tsx` — 3 variants (`inline`, `card`, `minimal`) for contextual upgrade prompts.
- **PartnerRecommendation Component**: `client/src/components/ui-custom/partner-recommendation.tsx` — shows contextual partner cards with affiliate tracking.
- **Pricing Page**: `client/src/pages/pricing.tsx` — Free vs Pro comparison with FAQ and testimonials.
- **Upgrade Prompts**: Documents page (inline banner), Checklist page (card with locked items), Dashboard (gradient CTA card), Name Generator (usage counter + Pro name style), Home page (pricing section).
- **Affiliate/Partner Revenue**: Click tracking via `/api/partners/:id/redirect?ref=<source>`. Partners shown contextually in wizard steps 4, 7, 8, 10 and on the Partners page.
- **Premium Features**: Pro-only document templates (15 total), unlimited AI name generation (free: 5/day), Pro name styles, compliance alerts, advanced checklist items, priority support.
