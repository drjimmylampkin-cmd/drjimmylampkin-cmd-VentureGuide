# VentureGuide

## Overview

VentureGuide is a business formation guidance platform designed to assist entrepreneurs in launching businesses across all US states. It provides comprehensive, step-by-step formation guides, compliance tools, funding resources, and state-specific registration information. The platform aims to simplify the business creation process, making it accessible and manageable for new entrepreneurs. Key capabilities include a multi-step formation wizard, a post-formation checklist, AI-powered tools for business name generation and document creation, and integrated resources for compliance and funding.

The application is a full-stack TypeScript project with a React frontend and Express backend, using PostgreSQL for data persistence.

## Business Formation Wizard - 8 Steps

The formation wizard guides users through these steps in order:
1. **Business Name** - Choose a low-risk, generic name (recommended suffixes: Management, Consulting, Logistics, Enterprises)
2. **Name Search** - Check if name is taken or trademarked
3. **Pick a State** - Choose the state you live in (easiest starting point)
4. **Business Address** - No PO Boxes, no residential. Use virtual office or registered agent
5. **NAICS Code** - Select industry classification code
6. **Professional Email** - Get business email from GoDaddy, Google Workspace, or Microsoft
7. **411 Directory** - List business in directory assistance for legitimacy
8. **Bank Account** - Open dedicated business bank account

Each step validates inputs before allowing progression to the next step.

## Recent Changes (March 2026)

- Added Email Capture & Lead Generation:
  - `email_leads` database table stores captured emails with source and context (which page/action triggered the capture)
  - `POST /api/email-leads` public endpoint for capturing email leads with email, source, and optional context
  - `GET /api/admin/email-leads` admin-only endpoint to view captured leads with pagination and source filtering
  - Reusable `EmailCapture` component (`client/src/components/ui-custom/email-capture.tsx`) with inline and banner variants, dismissible, with loading/success/error states
  - Email capture prompt appears after selecting a state in the homepage state selector ("Get your [State] formation guide")
  - Email capture prompt appears on the wizard completion screen (step 9) to save formation results
  - Key files: `shared/schema.ts`, `server/routes.ts`, `client/src/components/ui-custom/email-capture.tsx`, `client/src/components/ui-custom/state-selector.tsx`, `client/src/components/ui-custom/formation-wizard.tsx`

- Added Partnership & Affiliate Integration:
  - `partners` database table stores partner services (name, category, description, affiliate/regular URLs, commission type, recommended badge, wizard steps, features)
  - `partner_clicks` database table logs affiliate link clicks (partner ID, referrer page, timestamp)
  - 13 seed partners across 6 categories: Registered Agent, Banking, Business Credit, Insurance, Accounting, Funding
  - `GET /api/partners` endpoint with optional `category` and `wizardStep` query filters
  - `GET /api/partners/:id/redirect` endpoint logs click analytics and redirects to affiliate URL
  - Dedicated `/partners` page with categorized partner cards, category filters, "Recommended" badges, and FTC-compliant affiliate disclosure
  - Wizard Step 4 (Business Address) shows recommended registered agent partners
  - Wizard Step 8 (Bank Account) shows recommended banking partners
  - Partner cards show features, recommendation reasons, and tracked affiliate links
  - Funding page updated with affiliate disclosure and link to partners page
  - Footer link added under Platform section
  - Key files: `shared/schema.ts`, `server/routes.ts`, `client/src/pages/partners.tsx`, `client/src/components/ui-custom/formation-wizard.tsx`

- Added Post-Formation Checklist:
  - 18 checklist items across 4 categories: Legal & Compliance, Financial Setup, Operations, Growth & Marketing
  - Each item has title, description, priority level (high/medium/low), estimated time, and resource links
  - Progress tracking via localStorage (free users get 10 items)
  - Pro gating: 8 additional items locked behind Pro subscription with AI tips
  - Category filtering and expandable item details with AI guidance tips
  - Completion screen (step 9) after wizard Step 8 with congratulations, formation summary, and "What's Next" preview
  - Dedicated `/checklist` page with interactive checklist, progress bar, and upgrade prompts
  - Footer link added under Platform section
  - Key files: `client/src/lib/checklist-data.ts`, `client/src/pages/checklist.tsx`, `client/src/components/ui-custom/formation-wizard.tsx`

- Added AI Business Name Generator:
  - `POST /api/tools/name-generator` endpoint accepts industry, keywords, state, entity type
  - OpenAI gpt-4.1 generates 8 name suggestions with risk ratings and explanations
  - Zod validation on request input and AI output schema
  - VentureGuide naming rules enforced (generic suffixes, no high-risk keywords)
  - Integrated into Step 1 of formation wizard as collapsible "Need ideas?" section
  - Clicking a suggestion auto-fills the business name and suffix fields
  - Standalone page at `/tools/name-generator` with industry, keywords, state, entity type form
  - Results show name cards with low/medium risk badges, explanations, copy and "Use Name" actions
  - Footer link added under Tools section
  - Key files: `server/routes.ts`, `client/src/pages/name-generator.tsx`, `client/src/components/ui-custom/formation-wizard.tsx`

- Added Operating Agreement & Document Generator:
  - `document_templates` database table stores document type definitions with input field schemas
  - AI document generation service (`server/documentGenerator.ts`) uses OpenAI gpt-4.1 to generate complete business documents
  - 4 document types: LLC Operating Agreement (free), Corporate Bylaws (Pro), Independent Contractor Agreement (Pro), NDA (Pro)
  - Dynamic input forms generated from template field schemas (text, textarea, select, number)
  - Zod validation for required fields before generation
  - Pro subscription gating via Stripe for premium document types
  - Legal disclaimer automatically appended to every generated document
  - Document preview panel and plain text download
  - `GET /api/documents/types` and `POST /api/documents/generate` endpoints
  - Navigation links added to desktop nav, mobile nav, and footer
  - Key files: `server/documentGenerator.ts`, `shared/schema.ts`, `client/src/pages/documents.tsx`

- Added Compliance Calendar & State Fee Calculator:
  - `state_compliance` database table stores fee/deadline data for all 50 US states
  - AI agent service (`server/complianceAgent.ts`) uses OpenAI to research and refresh state compliance data
  - Strict Zod validation with state abbreviation, fee range, and URL checks
  - 50-state seed data with accurate formation fees, annual report fees, franchise tax info, SOS URLs
  - `GET /api/compliance/states` and `GET /api/compliance/states/:abbr` endpoints
  - `POST /api/agents/compliance/refresh` endpoint (admin/developer only) triggers AI refresh
  - Frontend page with state selector, entity type picker (LLC/Corp), fee cards, deadline timeline, first-year cost calculator
  - Popular formation states (WY, DE, NV, FL, TX) and cheapest states sections
  - Deep link from wizard Step 3 (Pick a State) to compliance page with `?state=XX` query param
  - Navigation links added to desktop nav, mobile nav, and footer
  - Key files: `server/complianceAgent.ts`, `shared/schema.ts`, `client/src/pages/compliance.tsx`

- Added Resource AI Agent:
  - `resources` database table stores all resource library entries
  - AI agent service (`server/resourceAgent.ts`) uses OpenAI to research and curate resources
  - Trusted domain validation (IRS, SBA, USPTO, SCORE, etc.)
  - Strict Zod validation, duplicate filtering, type diversity checks
  - `GET /api/resources` endpoint serves resources from database
  - `POST /api/agents/resources/refresh` endpoint (admin/developer only) triggers AI refresh
  - Resources page fetches from API with search/filter preserved
  - 9 seed resources migrated from hardcoded data as baseline
  - Key files: `server/resourceAgent.ts`, `shared/schema.ts`, `client/src/pages/resources.tsx`

- Added Funding AI Agent:
  - `funding_options` database table stores all funding/banking/capital options
  - AI agent service (`server/fundingAgent.ts`) uses OpenAI to research and generate funding recommendations
  - Strict Zod validation for AI-generated data (category, icon type, URL, features)
  - Atomic database refresh via transactions (prevents partial data on failures)
  - `GET /api/funding` endpoint serves funding options from database
  - `POST /api/agents/funding/refresh` endpoint (admin/developer only) triggers AI refresh
  - Funding page now fetches from API instead of hardcoded data
  - 9 seed options migrated from hardcoded data as baseline
  - Key files: `server/fundingAgent.ts`, `shared/schema.ts`, `client/src/pages/funding.tsx`

## Changes (January 2026)

- Added user authentication with role-based access control:
  - Users table with username, email, password (hashed), and role
  - Pre-assigned roles: admin, developer, user
  - Role permission system (canManageUsers, canManageContent, etc.)
  - Login API endpoint (/api/auth/login)
  - Created initial users: jmlampkinjr (developer), Admin787 (admin), Admin187 (user)

- Created React Native mobile app (Expo SDK 51):
  - Cross-platform iOS and Android support
  - Shared business logic from web app (`mobile/src/shared/`)
  - Platform-specific implementations (`mobile/src/platform/`)
  - 8-step formation wizard adapted for mobile
  - AI chat with streaming responses
  - Push notifications for reminders
  - Comprehensive documentation (testing, store optimization)

## Previous Changes (December 2025)

- Added AI-powered chatbot with OpenAI (gpt-4.1) integration:
  - Floating chat widget in bottom-right corner
  - SSE streaming responses for real-time conversation
  - VentureGuide-specific knowledge (8-step formation, holding companies, funding)
  - Quick reply suggestions parsed from AI responses
  - Context tracking (current page, wizard step)
  - Proactive message after 30s on formation wizard
  - Human handoff functionality
- Added holding company support: 5 specialized growth recommendations, 3 holding NAICS codes, state selection guidance for WY/DE/NV
- Updated Resources page: 9 real resources with working links to IRS, SBA, SCORE, USPTO
- Updated Funding page: 9 banking/credit options (Mercury, Relay, Bluevine, Ramp, Brex, SBA, Kiva, etc.)
- Added Privacy Policy and Terms of Service pages
- Added /api/health endpoint with status, timestamp, uptime
- Added rate limiting (100 req/15min) on API routes
- Added network status detection (offline/online banner)
- Updated footer with real navigation links

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
- **Framework**: React 18 with TypeScript
- **Build Tool**: Vite
- **Routing**: Wouter
- **Styling**: Tailwind CSS v4 with custom themes and Shadcn/ui (New York style) built on Radix UI primitives
- **State Management**: TanStack React Query for server state
- **Animations**: Framer Motion

### Backend Architecture
- **Framework**: Express.js with TypeScript
- **Runtime**: Node.js with `tsx`
- **API Design**: RESTful API with `/api` prefix
- **Development**: Vite middleware for HMR
- **Production**: Static file serving

### Data Layer
- **ORM**: Drizzle ORM for type-safe operations
- **Database**: PostgreSQL
- **Schema**: `shared/schema.ts` for common type definitions
- **Validation**: Zod schemas derived from Drizzle schemas

### Project Structure
- `client/`: React frontend
- `server/`: Express backend
- `shared/`: Shared code (schema, types)
- `mobile/`: React Native mobile application (Expo SDK 51), sharing business logic with the web app
- `migrations/`: Drizzle database migrations

### Key Design Patterns
- **Storage Interface**: Abstracted data access via `IStorage` interface.
- **Shared Types**: TypeScript types ensure consistency across frontend and backend.
- **Path Aliases**: `@/` for client, `@shared/` for shared code.

### Core Features
- **Business Formation Wizard**: An 8-step guided process covering business naming, state selection, address, NAICS code, email, 411 directory listing, and bank account setup.
- **Partnership & Affiliate Integration**: Displays recommended services (e.g., Registered Agent, Banking) at relevant wizard steps and on a dedicated `/partners` page, tracking affiliate clicks.
- **Post-Formation Checklist**: Provides 18 items across Legal & Compliance, Financial Setup, Operations, and Growth & Marketing, with progress tracking and Pro-gated AI tips.
- **AI Business Name Generator**: Integrates into the wizard and as a standalone tool, generating business name suggestions with risk ratings using OpenAI gpt-4.1.
- **Operating Agreement & Document Generator**: Generates various business documents (e.g., LLC Operating Agreement) using OpenAI gpt-4.1, with dynamic input forms and Pro-gated premium documents.
- **Compliance Calendar & State Fee Calculator**: Offers state-specific compliance data, formation fees, and annual report information, maintained by an AI agent and displayed on a dedicated page.
- **Resource AI Agent**: Curates and maintains a library of business resources from trusted sources.
- **Funding AI Agent**: Researches and recommends funding options based on user needs.
- **Authentication**: Secure session-based authentication with `express-session` and PostgreSQL store, using httpOnly secure cookies.
- **AI-powered Chatbot**: A floating widget with OpenAI (gpt-4.1) integration, offering real-time streaming responses, VentureGuide-specific knowledge, context tracking, and human handoff functionality.

## External Dependencies

### Database
- **PostgreSQL**: Main data store.

### Third-Party Services
- **OpenAI**: Utilized for AI integrations (chatbot, name generation, document generation, compliance, resources, funding).
- **Google Fonts**: Used for "Inter" and "Plus Jakarta Sans" font families.
- **Stripe**: For Pro subscription gating.

### Key NPM Packages
- **UI Libraries**: Radix UI, Framer Motion, Lucide icons.
- **Data Fetching**: TanStack React Query.
- **Forms**: React Hook Form with Zod resolvers.
- **Session Management**: `express-session`, `connect-pg-simple`.

### Build & Development Tools
- **Vite Plugins**: `@replit/vite-plugin-runtime-error-modal`, `@replit/vite-plugin-cartographer`, `@replit/vite-plugin-dev-banner`, `vite-plugin-meta-images`.