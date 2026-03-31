# VentureGuide

## Overview
VentureGuide is a business formation guidance platform that assists entrepreneurs in launching businesses across all US states. It provides comprehensive, step-by-step formation guides, compliance tools, funding resources, and state-specific registration information. The platform aims to simplify the business creation process, making it accessible and manageable for new entrepreneurs. Key capabilities include a multi-step formation wizard, a post-formation checklist, AI-powered tools for business name generation and document creation, and integrated resources for compliance and funding. VentureGuide is a full-stack TypeScript project with a React frontend and Express backend, using PostgreSQL for data persistence. The platform also includes a React Native mobile application.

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
```
├── client/           # React frontend application
│   ├── src/
│   │   ├── components/   # UI components (shadcn + custom)
│   │   ├── pages/        # Route page components
│   │   ├── hooks/        # Custom React hooks
│   │   └── lib/          # Utilities and data
├── server/           # Express backend
│   ├── index.ts      # Server entry point
│   ├── routes.ts     # Main route registry (imports and registers all route modules)
│   ├── routes/       # Route modules organized by domain
│   │   ├── auth.ts         # Auth routes (login, me, users, pro-status)
│   │   ├── conversations.ts # Chat/conversation routes (CRUD, messages, handoff)
│   │   ├── stripe.ts       # Stripe/billing routes (config, products, checkout, portal, subscription)
│   │   ├── funding.ts      # Funding routes (list, agent refresh)
│   │   ├── resources.ts    # Resource routes (list, agent refresh)
│   │   ├── compliance.ts   # Compliance routes (states list, state detail, agent refresh)
│   │   ├── documents.ts    # Document routes (types, generate)
│   │   ├── tools.ts        # Tool routes (name generator)
│   │   └── partners.ts     # Partner routes (list, redirect with click tracking)
│   ├── storage.ts    # Data access layer
│   └── vite.ts       # Vite dev server integration
├── shared/           # Shared code (schema, types)
│   └── schema.ts     # Database schema and types
├── mobile/           # React Native mobile application (Expo SDK 51)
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
- **Storage Interface**: Abstracted data access via `IStorage` interface.
- **Shared Types**: TypeScript types ensure consistency across frontend and backend.
- **Path Aliases**: `@/` for client, `@shared/` for shared code.

### Core Features
- **Business Formation Wizard**: An 8-step guided process for business setup (naming, state selection, address, NAICS code, email, 411 directory, bank account).
- **Partnership & Affiliate Integration**: Displays recommended services at relevant wizard steps and on a dedicated `/partners` page, tracking affiliate clicks.
- **Post-Formation Checklist**: Provides 18 items across Legal & Compliance, Financial Setup, Operations, and Growth & Marketing, with progress tracking and Pro-gated AI tips.
- **AI Business Name Generator**: Generates business name suggestions with risk ratings using OpenAI gpt-4.1, integrated into the wizard and as a standalone tool.
- **Operating Agreement & Document Generator**: Generates various business documents (e.g., LLC Operating Agreement) using OpenAI gpt-4.1, with dynamic input forms and Pro-gated premium documents.
- **Compliance Calendar & State Fee Calculator**: Offers state-specific compliance data, formation fees, and annual report information, maintained by an AI agent.
- **Resource AI Agent**: Curates and maintains a library of business resources from trusted sources.
- **Funding AI Agent**: Researches and recommends funding options.
- **Authentication**: Secure session-based authentication with `express-session` and PostgreSQL store, using httpOnly secure cookies.
- **AI-powered Chatbot**: A floating widget with OpenAI (gpt-4.1) integration, offering real-time streaming responses, VentureGuide-specific knowledge, context tracking, and human handoff functionality.
- **Email Capture & Lead Generation**: Captures user emails on key interaction points with specific source and context for lead generation.
- **User Authentication**: Implements role-based access control with predefined roles (admin, developer, user) and permissions.

## External Dependencies

### Database
- **PostgreSQL**: Main data store.

### Third-Party Services
- **OpenAI**: Utilized for AI integrations (chatbot, name generation, document generation, compliance, resources, funding).
- **Google Fonts**: Used for "Inter" and "Plus Jakarta Sans" font families.
- **Stripe**: For Pro subscription gating.
- **GoDaddy, Google Workspace, Microsoft**: Recommended for professional email.

### Key NPM Packages
- **UI Libraries**: Radix UI, Framer Motion, Lucide icons.
- **Data Fetching**: TanStack React Query.
- **Forms**: React Hook Form with Zod resolvers.
- **Session Management**: `express-session`, `connect-pg-simple`.

### Build & Development Tools
- **Vite Plugins**: `@replit/vite-plugin-runtime-error-modal`, `@replit/vite-plugin-cartographer`, `@replit/vite-plugin-dev-banner`, `vite-plugin-meta-images`.