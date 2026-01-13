# StuDex API

Production-grade backend for StuDex using Supabase (Postgres + Auth + RLS + RPC) and Fastify.

## Features

- **Mandatory Recall Gate**: Sessions cannot be completed without recall attempts (enforced at DB layer)
- **State Machine**: Session transitions (draft → active → recall_pending → completed) enforced via RPC
- **Row Level Security**: All tables protected with RLS policies
- **Type Safety**: Full TypeScript with Zod validation
- **OpenAPI Docs**: Auto-generated at `/docs`

## Prerequisites

- Node.js 18+
- Supabase project (local or cloud)
- Supabase CLI (for local development)

## Environment Variables

Create a `.env` file in `apps/api/`:

```env
NODE_ENV=development
PORT=3000
SUPABASE_URL=http://localhost:54321
SUPABASE_ANON_KEY=your_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key
LOG_LEVEL=info
```

**Getting Supabase credentials:**

If using Supabase local:
```bash
cd packages/db
supabase start
# Copy the anon key and service_role_key from the output
```

If using Supabase cloud:
- Get credentials from your project settings at https://supabase.com/dashboard

## Local Development

### 1. Start Supabase Local

```bash
cd packages/db
supabase start
```

This will output your local Supabase credentials. Update your `.env` file.

### 2. Apply Migrations

```bash
cd packages/db
supabase db reset  # Applies all migrations
```

Or apply migrations individually:

```bash
supabase migration up
```

### 3. Install Dependencies

```bash
npm install
```

### 4. Build Packages

```bash
npm run build --workspace=packages/contracts
npm run build --workspace=packages/domain
```

### 4. Set Environment Variables

Copy `.env.example` to `.env` and fill in your Supabase credentials:

```bash
cd apps/api
cp .env.example .env
# Edit .env with your Supabase credentials from supabase start
```

### 5. Start API Server

```bash
npm run dev --workspace=apps/api
```

The server will:
- Test database connection on startup
- Start at `http://localhost:3000`
- Show connection status in logs

**Health Endpoints:**
- `/health` - Basic health check
- `/health/db` - Database connection check

## API Documentation

- Swagger UI: `http://localhost:3000/docs`
- OpenAPI JSON: `http://localhost:3000/docs/json`

## Authentication

All endpoints (except `/health`) require a Supabase JWT token:

```bash
Authorization: Bearer <supabase_jwt_token>
```

Get a token by signing in via Supabase Auth:

```bash
curl -X POST http://localhost:54321/auth/v1/token?grant_type=password \
  -H "Content-Type: application/json" \
  -d '{
    "email": "user@example.com",
    "password": "password123"
  }'
```

## API Examples

### Complete Session Flow

```bash
# 1. Create a session
SESSION_ID=$(curl -X POST http://localhost:3000/v1/sessions \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "topic_id": "uuid-here",
    "planned_minutes": 25
  }' | jq -r '.id')

# 2. Start the session
curl -X POST http://localhost:3000/v1/sessions/$SESSION_ID/start \
  -H "Authorization: Bearer $TOKEN"

# 3. End the session (transitions to recall_pending)
curl -X POST http://localhost:3000/v1/sessions/$SESSION_ID/end \
  -H "Authorization: Bearer $TOKEN"

# 4. Generate recall set (idempotent)
RECALL_SET_ID=$(curl -X POST http://localhost:3000/v1/sessions/$SESSION_ID/recall/generate \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "item_count": 7
  }' | jq -r '.id')

# 5. Get recall items
curl http://localhost:3000/v1/recall/$RECALL_SET_ID/items \
  -H "Authorization: Bearer $TOKEN"

# 6. Submit recall attempt
curl -X POST http://localhost:3000/v1/recall/$RECALL_SET_ID/attempt \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "answers": {
      "item-id-1": "My answer here",
      "item-id-2": "Another answer"
    }
  }'

# 7. Complete the session (now allowed because recall attempt exists)
curl -X POST http://localhost:3000/v1/sessions/$SESSION_ID/complete \
  -H "Authorization: Bearer $TOKEN"
```

### Error Cases

**Try to complete without recall:**
```bash
# This will fail with 409 RECALL_REQUIRED
curl -X POST http://localhost:3000/v1/sessions/$SESSION_ID/complete \
  -H "Authorization: Bearer $TOKEN"
```

**Try to skip state transitions:**
```bash
# This will fail with 409 SESSION_INVALID_STATE
curl -X POST http://localhost:3000/v1/sessions/$SESSION_ID/complete \
  -H "Authorization: Bearer $TOKEN"
# (if session is still in 'draft' state)
```

## Testing

### Unit Tests

```bash
npm run test --workspace=apps/api
```

### Integration Tests

Integration tests require a running Supabase instance:

```bash
# Start Supabase
cd packages/db && supabase start

# Run integration tests
npm run test:integration --workspace=apps/api
```

Integration tests verify:
- ✅ Cannot complete session without recall_set
- ✅ Cannot complete session without recall_attempt
- ✅ Cannot skip state transitions
- ✅ Ownership isolation (user A cannot access user B data)
- ✅ Recall generation idempotency

## Architecture

```
apps/api/
├── src/
│   ├── bootstrap/        # Server setup
│   ├── config/          # Environment config
│   ├── http/
│   │   ├── controllers/ # Thin controllers
│   │   ├── middleware/ # Auth, etc.
│   │   └── routes/      # Route definitions
│   ├── infra/
│   │   ├── repositories/ # DB access layer
│   │   └── supabase/    # Supabase client
│   ├── usecases/        # Business logic
│   └── tests/           # Integration tests

packages/
├── contracts/           # Zod schemas (request/response)
├── domain/             # Domain types
└── db/                 # Supabase migrations + RPC
```

## Key Invariants

1. **Mandatory Recall**: Sessions cannot be completed without recall attempts (enforced in `complete_session` RPC)
2. **State Machine**: Status transitions only via RPC functions (`start_session`, `end_session`, `complete_session`)
3. **Ownership**: All data access controlled by RLS policies
4. **Idempotency**: Recall generation is idempotent (returns existing set if present)

## Database Review

See `packages/db/REVIEW_REQUIRED.md` for a complete checklist of RLS policies and RPC functions.

## Production Deployment

1. Set up Supabase project (cloud)
2. Apply migrations: `supabase db push`
3. Set environment variables
4. Build: `npm run build --workspace=apps/api`
5. Start: `npm run start --workspace=apps/api`

## License

MIT
