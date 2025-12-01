# IT Sales Automation Dashboard

## Overview

This is a web application designed to automate sales processes for an IT outsourcing company that provides server maintenance, 1C support, and computer servicing. The application features four main modules: AI-powered call quality analysis, commercial proposal generation, sales script creation, and an interactive manager training chatbot. Built with a modern React frontend and Express backend, the system leverages OpenAI's GPT-5 API for intelligent automation of sales workflows.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture

**Framework & Build System:**
- React 18+ with TypeScript for type-safe component development
- Vite as the build tool and development server for fast HMR (Hot Module Replacement)
- Wouter for lightweight client-side routing instead of React Router

**UI Component Strategy:**
- Shadcn/ui component library (New York style variant) for consistent, accessible UI primitives
- Radix UI primitives as the foundation for complex interactive components
- Tailwind CSS for utility-first styling with custom design tokens
- Class Variance Authority (CVA) for type-safe component variant management

**Design System:**
- Fluent Design System principles with Linear-inspired minimalism
- Inter font family for professional typography
- Neutral color palette with HSL-based theming for light/dark mode support
- Custom CSS variables for colors, spacing, and shadows defined in index.css
- Responsive breakpoint at 768px for mobile/desktop layouts

**State Management:**
- TanStack Query (React Query) for server state management, caching, and API interactions
- Local component state with React hooks for UI-specific state
- No global state management library (Redux/Zustand) - keeping state localized

**Form Handling:**
- React Hook Form for performant form state management
- Zod for runtime schema validation
- @hookform/resolvers for integrating Zod with React Hook Form

### Backend Architecture

**Server Framework:**
- Express.js with TypeScript for the HTTP server
- Node.js HTTP server wrapped around Express for potential WebSocket support

**API Design:**
- RESTful JSON API endpoints under `/api` prefix
- Request validation using Zod schemas defined in shared/schema.ts
- Centralized error handling and logging middleware

**AI Integration:**
- OpenAI SDK configured to use GPT-5 model (latest version as of August 2025)
- Structured prompts stored in separate `server/prompts.ts` file for maintainability
- JSON mode responses for structured data extraction from AI

**Data Storage:**
- Currently uses in-memory storage (`MemStorage` class) for user management
- Drizzle ORM configured for PostgreSQL via @neondatabase/serverless
- Schema definitions in `shared/schema.ts` for type-safe database operations
- Migration files intended for `./migrations` directory

**Session Management:**
- Session infrastructure prepared with connect-pg-simple for PostgreSQL-backed sessions
- Express-session middleware for stateful authentication (not yet fully implemented)

### Application Modules

**1. Call Quality Control (Нейро-КК):**
- Accepts audio file uploads or text transcripts of sales calls
- Analyzes conversations against a checklist: greeting, needs identification, server needs discussion, objection handling, closing attempts
- Returns structured feedback with score (1-10), strengths, and improvement areas
- Endpoint: `POST /api/analyze-call`

**2. Proposal Generator (Генератор КП):**
- Generates commercial proposals based on client parameters (company name, computer count, server count, pain points)
- AI creates persuasive content emphasizing cost savings vs hiring in-house IT staff
- Returns structured proposal with introduction, problem analysis, solution, pricing, benefits, and conclusion
- Endpoint: `POST /api/generate-proposal`

**3. Sales Scripts (Скрипты продаж):**
- Generates step-by-step sales scripts for three scenarios: cold calls, inbound leads, lost client recovery
- Provides structured dialogue frameworks for sales managers
- Endpoint: `POST /api/generate-script`

**4. Manager Trainer (Тренажёр):**
- Interactive chatbot where AI plays different roles based on difficulty level
- Four difficulty levels: Marketing Manager (level1), CFO (level2), Procurement Director (level3), CEO (level4)
- Each level has different personality: easy/medium/hard/expert
- Supports both text chat and WebRTC voice calls powered by 11Labs Conversational AI
- User practices handling objections and stressful situations
- Maintains conversation history for contextual responses
- Endpoints: `POST /api/chat` (text), `GET /api/voice/signed-url?level=levelN` (voice)

### Build & Deployment

**Development Mode:**
- `npm run dev` runs TSX to execute TypeScript server directly
- Vite dev server with HMR for instant client updates
- Custom Vite plugins for Replit integration (cartographer, dev banner, error overlay)

**Production Build:**
- `npm run build` executes custom build script (`script/build.ts`)
- Vite builds client into `dist/public`
- esbuild bundles server code into single `dist/index.cjs` file
- Selective bundling of server dependencies (allowlist) to reduce cold start times
- External dependencies remain in node_modules for faster rebuilds

**File Structure:**
- `client/` - All frontend code (React components, pages, UI library)
- `server/` - Backend code (Express routes, AI prompts, storage layer)
- `shared/` - Shared TypeScript types and Zod schemas used by both client and server
- `dist/` - Build output directory

## External Dependencies

**AI Services:**
- OpenAI API (GPT-5 model) - Requires `OPENAI_API_KEY` environment variable
- Used for call analysis, proposal generation, script creation, and chatbot interactions
- 11Labs Conversational AI - Requires `ELEVENLABS_API_KEY` and `ELEVENLABS_AGENT_ID` environment variables
- Used for voice-based sales training in Trainer module
- Agent prompt must include `{{role}}`, `{{company}}`, `{{personality}}` template variables for level differentiation
- Backend endpoint: `GET /api/voice/signed-url?level=levelN` returns secure signed URL for WebRTC connection

**Database:**
- Neon Serverless PostgreSQL - Requires `DATABASE_URL` environment variable
- Configured via Drizzle ORM but storage layer currently uses in-memory fallback
- Connection pooling via @neondatabase/serverless driver

**UI Component Libraries:**
- Radix UI - Headless accessible component primitives (@radix-ui/* packages)
- Shadcn/ui - Pre-styled component templates built on Radix
- Lucide React - Icon library for consistent iconography
- Embla Carousel - Touch-friendly carousel component

**Development Tools:**
- Replit-specific Vite plugins for enhanced development experience
- Runtime error modal overlay for better debugging
- Cartographer for code navigation
- Development banner for environment indicators

**Styling & Design:**
- Tailwind CSS v3+ with custom configuration
- PostCSS with autoprefixer for vendor prefixes
- Google Fonts (Inter) loaded from CDN

**Build Tools:**
- esbuild - Fast JavaScript bundler for production server builds
- Vite - Frontend build tool and dev server
- TSX - TypeScript execution for development
- Drizzle Kit - Database migration management

**Type Safety:**
- TypeScript for static type checking across entire codebase
- Zod for runtime validation and type inference
- Shared schema definitions ensure client-server contract consistency