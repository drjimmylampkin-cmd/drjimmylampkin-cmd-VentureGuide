# VentureGuide

## Overview

VentureGuide is a business formation guidance platform that helps entrepreneurs launch businesses in any US state. It provides step-by-step formation guides, compliance tools, funding resources, and state-specific information for business registration.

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

- Secure session-based authentication (replacing header-based auth):
  - Server-side sessions using express-session with PostgreSQL session store (connect-pg-simple)
  - httpOnly secure cookies (cookie name: `vg.sid`, 7-day expiry, sameSite: lax)
  - All API endpoints use session-based auth instead of spoofable x-user-id/x-user-role headers
  - Registration endpoint (`POST /api/auth/register`) with validation (unique username/email, password strength)
  - Login (`POST /api/auth/login`), Logout (`POST /api/auth/logout`), Session check (`GET /api/auth/me`)
  - React AuthProvider context (`client/src/lib/auth.tsx`) manages auth state across the app
  - Registration page (`/register`) with username, email, password, confirm password fields
  - Login page updated with link to registration
  - Navbar shows username and logout button when authenticated, login/register when not
  - Session persists across page refreshes via cookie
  - Pro-only document generation and admin endpoints protected via session
  - Key files: `server/index.ts`, `server/routes.ts`, `server/auth.ts`, `client/src/lib/auth.tsx`, `client/src/pages/register.tsx`, `client/src/pages/login.tsx`, `client/src/components/layout.tsx`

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
- **Build Tool**: Vite for development and production builds
- **Routing**: Wouter for lightweight client-side routing
- **Styling**: Tailwind CSS v4 with custom theme configuration
- **UI Components**: Shadcn/ui component library (New York style) with Radix UI primitives
- **State Management**: TanStack React Query for server state management
- **Animations**: Framer Motion for UI animations

### Backend Architecture
- **Framework**: Express.js with TypeScript
- **Runtime**: Node.js with tsx for TypeScript execution
- **API Design**: RESTful API with `/api` prefix for all routes
- **Development Mode**: Vite middleware for HMR during development
- **Production Mode**: Static file serving from compiled dist directory

### Data Layer
- **ORM**: Drizzle ORM for type-safe database operations
- **Database**: PostgreSQL (configured via DATABASE_URL environment variable)
- **Schema Location**: `shared/schema.ts` for shared type definitions
- **Validation**: Zod schemas generated from Drizzle schemas via drizzle-zod

### Project Structure
```
├── client/           # React frontend application
│   ├── src/
│   │   ├── components/   # UI components (shadcn + custom)
│   │   ├── pages/        # Route page components
│   │   ├── hooks/        # Custom React hooks
│   │   └── lib/          # Utilities and data
├── server/           # Express backend
│   ├── index.ts      # Server entry point
│   ├── routes.ts     # API route definitions
│   ├── storage.ts    # Data access layer
│   └── vite.ts       # Vite dev server integration
├── shared/           # Shared code between client/server
│   └── schema.ts     # Database schema and types
├── mobile/           # React Native mobile app (Expo)
│   ├── App.tsx       # Entry point with splash screen
│   ├── src/
│   │   ├── shared/       # Code shared with web (data, types, API)
│   │   ├── platform/     # Platform-specific (storage, notifications)
│   │   ├── screens/      # Mobile screen components
│   │   └── navigation/   # React Navigation setup
│   └── docs/         # Testing and store optimization guides
└── migrations/       # Drizzle database migrations
```

### Key Design Patterns
- **Storage Interface**: Abstracted data access through `IStorage` interface, currently using in-memory storage (`MemStorage`) with easy swap to database implementation
- **Shared Types**: TypeScript types derived from Drizzle schema ensure type safety across frontend and backend
- **Path Aliases**: `@/` for client source, `@shared/` for shared code

## External Dependencies

### Database
- **PostgreSQL**: Primary database, connected via `DATABASE_URL` environment variable
- **Drizzle Kit**: Database migration management (`db:push` command)

### Third-Party Services
- **OpenAI**: gpt-4.1 model via Replit AI Integrations for chatbot
- **Google Fonts**: Inter and Plus Jakarta Sans font families loaded via CDN

### Key NPM Packages
- **UI Framework**: Radix UI primitives, Framer Motion, Lucide icons
- **Data Fetching**: TanStack React Query
- **Forms**: React Hook Form with Zod resolvers
- **Session Management**: express-session with connect-pg-simple for PostgreSQL session storage (active, httpOnly cookies)

### Build & Development
- **Vite Plugins**: 
  - `@replit/vite-plugin-runtime-error-modal` for error display
  - `@replit/vite-plugin-cartographer` and `@replit/vite-plugin-dev-banner` for Replit integration
  - Custom `vite-plugin-meta-images` for OpenGraph meta tag handling