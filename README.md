# StuDex

A purpose-built, system-level study platform engineered around cognitive science rather than content delivery.

## Monorepo Structure

```
studex/
├── apps/
│   ├── api/          # Fastify API backend (Supabase + Postgres)
│   └── desktop/      # Electron desktop app (React + TypeScript)
├── packages/
│   ├── contracts/    # Zod schemas for API contracts
│   ├── domain/       # Domain types and entities
│   └── db/          # Supabase migrations + RLS + RPC
```

## Quick Start

### Backend API

```bash
# Install dependencies
npm install

# Start Supabase local
cd packages/db
supabase start

# Apply migrations
supabase db reset

# Start API server
cd ../../apps/api
npm run dev
```

See [apps/api/README.md](./apps/api/README.md) for detailed API documentation.

### Desktop App

```bash
cd apps/desktop
npm run dev
```

## Key Features

### Backend
- **Mandatory Recall Gate**: Sessions cannot be completed without recall attempts (enforced at DB layer)
- **State Machine**: Session transitions enforced via Postgres RPC functions
- **Row Level Security**: All tables protected with RLS policies
- **Type Safety**: Full TypeScript with Zod validation

### Desktop App
- **Distraction-Locked**: Fullscreen mode in production
- **Session-First**: Content exists only to serve learning objectives
- **Retrieval Practice**: Enforced recall before session completion

## Tech Stack

### Backend
- Fastify (Node.js API framework)
- Supabase (Postgres + Auth + RLS)
- TypeScript + Zod
- Vitest (testing)

### Desktop
- Electron.js
- React + TypeScript
- Tailwind CSS + shadcn/ui
- Framer Motion

## Development

```bash
# Install all dependencies
npm install

# Build all packages
npm run build

# Run tests
npm run test

# Start API in dev mode
npm run dev:api

# Start desktop app in dev mode
npm run dev:desktop
```

## License

MIT
