# VentureGuide

## Overview

VentureGuide is a free-first business formation platform with an optional Pro plan. It helps entrepreneurs launch businesses across all 50 US states through guided formation flows, AI-assisted tools, post-formation checklists, funding and resource directories, and a companion mobile app. The codebase is a full-stack TypeScript monorepo with a React frontend, Express backend, PostgreSQL database, shared contracts, and an Expo-powered React Native application.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture

- **Framework**: React with TypeScript
- **Styling**: Tailwind CSS v4, Shadcn/ui, and Radix UI primitives
- **Theming**: Dark/light mode via `ThemeProvider` in `client/src/lib/theme.tsx`
- **State Management**: TanStack React Query for server state and caching
- **Routing**: Wouter-based page routing for the web app

### Backend Architecture

- **Framework**: Express.js with TypeScript
- **Runtime**: Node.js with `tsx`
- **API Design**: RESTful endpoints under `/api`
- **Docs**: Swagger/OpenAPI UI exposed at `/docs`

### Data Layer

- **ORM**: Drizzle ORM
- **Database**: PostgreSQL
- **Schema Source of Truth**: `shared/schema.ts`
- **Validation**: Zod schemas derived from shared models and route inputs

### Mobile Application

- **Framework**: React Native with Expo SDK 51
- **Features**: Cross-platform iOS/Android support, mobile-first formation flow, chat, funding/resources access, notifications, and local persistence

### Core Features

- **Business Formation Wizard**: Full 10-step guided web flow covering naming, state selection, compliance preparation, email/web presence, directory setup, and business banking.
- **Mobile Companion Flow**: Adapted 8-step experience for on-the-go users in the Expo app.
- **User Dashboard & Saved Progress**: Stores wizard progress and generated documents for signed-in users.
- **Partnership & Affiliate Integration**: Contextual partner recommendations and tracked redirects across wizard steps and the partners page.
- **Post-Formation Checklist**: Structured legal, financial, and growth tasks, with advanced items and upgrade prompts for Pro users.
- **AI Business Name Generator**: OpenAI-backed name suggestions with a free daily limit and expanded Pro usage.
- **Document Generator**: 15 business document templates across formation, contracts, operations, and finance; basic templates are free and the full catalog is unlocked for Pro.
- **Compliance Calendar & State Fee Data**: State-specific filing fees, annual report details, and related guidance.
- **Resource & Funding Directories**: Curated business resources plus 100+ funding, banking, and partner options.
- **Authentication**: Session-based auth with role-aware access for `admin`, `developer`, `user`, and `pro` roles.
- **AI Chatbot**: Streaming conversational assistance for entrepreneur guidance and tool workflows.

## External Dependencies

### Database

- **PostgreSQL**: Main application datastore.

### Third-Party Services

- **OpenAI**: Chat, naming, document generation, and content-refresh agents
- **Stripe**: Checkout, subscription handling, and Pro plan upgrades
- **Google Fonts**: Typography (`Inter` and `Plus Jakarta Sans`)
- **Business Service Partners**: GoDaddy, Google Workspace, Microsoft, and other recommended providers

### Key NPM Packages

- **UI Libraries**: Radix UI, Framer Motion, Lucide icons
- **Data Fetching**: TanStack React Query
- **Forms**: React Hook Form with Zod resolvers
- **Sessions**: `express-session`, `connect-pg-simple`
- **Payments**: `stripe` and `stripe-replit-sync`

### Stripe Integration

- **Client**: `server/stripeClient.ts` for publishable key and Stripe sync helpers
- **Webhook Handler**: `server/webhookHandlers.ts` for signature verification and subscription sync
- **Routes**: `server/routes/stripe.ts` for checkout and billing endpoints
- **Seed Script**: `scripts/seed-products.ts` for the `VentureGuide Pro` subscription product
- **Startup Flow**: Stripe sync and webhook setup run during server initialization

### Monetization

- **Pro Subscription**: `$9/month` via Stripe checkout at `/api/stripe/create-checkout-session`
- **Upgrade Surfaces**: Pricing, documents, checklist, dashboard, and name-generator flows
- **Affiliate Revenue**: Partner click tracking via `/api/partners/:id/redirect?ref=<source>`
- **Premium Features**: Formation wizard (10-step guide), funding directory (100+ options), full document library, unlimited name generation, advanced checklist items, compliance alerts, and additional upgrade-driven experiences
- **Pro Route Enforcement**: Frontend `ProRoute` component in `App.tsx` redirects non-Pro users to `/pricing`; backend middleware checks on `/api/wizard/*` and `/api/funding` return 403 for non-Pro users

## Current Engineering Risks (April 2026)

- The repo currently has unresolved merge conflict markers in several core files, so root build and verification commands should be treated as unreliable until those are resolved.
- The Stripe checkout and subscription-management code in `server/routes/stripe.ts` needs cleanup and end-to-end verification before it should be considered stable.
- The Expo app still uses placeholder production configuration values for EAS/API defaults and requires environment-specific setup before release.
- Several mobile screens already exist in `mobile/src/screens/` but are not yet surfaced through the default app navigation.
- The mobile document flow is currently a handoff to the web app rather than full in-app generation, and the mobile dark-mode toggle remains intentionally disabled.
