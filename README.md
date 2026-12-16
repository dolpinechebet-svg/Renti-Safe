# RentiSafe

RentiSafe helps tenants find rental homes and arrange independent property checks before paying a deposit.

## Problem

Rental seekers need a clearer way to find listed homes, arrange viewings, request property verification, and check whether a landlord or listing has been reported. RentiSafe brings rental listings, verification requests, scam-database searches, and staff workflows into one application.

## UN SDG alignment

- **SDG 11: Sustainable Cities and Communities** - supports safer access to rental housing information and property verification.
- **SDG 16: Peace, Justice and Strong Institutions** - provides a public scam database and a structured dispute/reporting workflow.

## Live links

- [Application](https://renti-safe.vercel.app)
- [Health endpoint](https://renti-safe.vercel.app/api/health) - implemented; currently reports a failure because the production database connection is being configured.
- [Public stats](https://renti-safe.vercel.app/api/public/stats)

## Features

- Browse rental listings and submit viewing inquiries.
- Submit an in-town or video-call property verification request.
- Track a verification request with a tracking token.
- Start assignments and submit property inspection reports as an agent.
- Search masked published scam flags and submit disputes.
- Manage agents, assignments, scam flags, and rental listings through the admin interface.
- Upload verification evidence to private Supabase Storage.
- Use staff email/password sign-in with Supabase Auth.
- Chat and inspect public verification statistics.

## Tech stack

- Next.js App Router
- TypeScript
- React
- Prisma
- PostgreSQL on Supabase
- Supabase Auth and Storage
- Vercel
- Tailwind CSS

```mermaid
flowchart LR
  User[Public user] --> Web[Next.js App Router]
  Staff[Agent or admin] --> Web
  Web --> Prisma[Prisma]
  Prisma --> DB[(Supabase PostgreSQL)]
  Web --> SupabaseAuth[Supabase Auth]
  Web --> SupabaseStorage[Supabase Storage]
  Agent[Agent] --> Uploads[Private evidence uploads]
  Uploads --> SupabaseStorage
```

## Local setup

1. Clone the repository.
   ```bash
   git clone https://github.com/dolpinechebet-svg/Renti-Safe.git
   cd Renti-Safe
   ```
2. Copy the environment example:
   ```bash
   cp .env.example .env.local
   ```
3. Fill the values in `.env.local`.
4. Generate the Prisma client:
   ```bash
   npx prisma generate
   ```
5. Apply the database schema and run the Prisma migration command:
   - On a new Supabase database, run [`supabase/schema.sql`](supabase/schema.sql) in the Supabase SQL Editor. This repository currently has no Prisma migration files.
   ```bash
   npx prisma migrate deploy
   ```
   With no Prisma migrations present, `migrate deploy` does not create the schema.
6. Start the development server:
   ```bash
   npm run dev
   ```

## Environment variables

| Name | Type | Source |
|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | Config | Public canonical site URL |
| `NEXT_PUBLIC_WHATSAPP_NUMBER` | Config | Public WhatsApp contact number used by the application |
| `NEXT_PUBLIC_SUPABASE_URL` | Config | Supabase project API URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Config | Supabase project anonymous key |
| `SUPABASE_SERVICE_ROLE_KEY` | Secret | Supabase project service-role key |
| `DATABASE_URL` | Secret | Supabase PostgreSQL pooled connection URL |
| `DIRECT_URL` | Secret | Supabase PostgreSQL direct connection URL |
| `SESSION_SECRET` | Secret | A generated long random secret for signed staff sessions |
| `ANTHROPIC_API_KEY` | Secret | Anthropic API key for the configured chat provider |
| `ANTHROPIC_MODEL` | Config | Anthropic model name |
| `WHATSAPP_VERIFY_TOKEN` | Secret | Token used to verify the WhatsApp webhook subscription |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | Config | Cloudflare Turnstile site key |
| `TURNSTILE_SECRET_KEY` | Secret | Cloudflare Turnstile secret key |

## Demo account

The repository does not include demo-account credentials. Staff sign-in uses Supabase email/password authentication; an Auth user's UUID must be linked to an `admin_users` or `agents` row. Open `/login` with an account provisioned for your own test or demo environment. Do not put real passwords in source control or documentation.

## Testing

- `npm test` runs the unit test files under `lib/services/*.test.ts`. It covers flag reuse, home-listing fallback behavior, phone masking, report ownership and duplicate-report rules, verdict rules, and RED-report flag creation. Real run: **12 tests passed, 0 failed**.
- `npm run test:e2e` runs the public-experience tests under `e2e/*.test.ts`. It is intended to cover public page rendering and public database-backed stats. Real run: **2 tests failed, 0 passed** because `DATABASE_URL` and `DIRECT_URL` were not set for a dedicated test database. Both failures are environment/setup failures, not assertions against a running application.

## Screenshots

- Home: `docs/screenshots/home.png` (file is not present in this repository)
- Scam database: `docs/screenshots/scam-database.png` (file is not present in this repository)
- Login: `docs/screenshots/login.png` (file is not present in this repository)
- Admin: `docs/screenshots/admin.png` (file is not present in this repository)
- Agent report: `docs/screenshots/agent-report.png` (file is not present in this repository)

## Known limitations

- Payment is simulated; the application does not collect or transfer money.
- WhatsApp support is mock-shaped and does not validate provider signatures or send outbound provider replies.
- RentiSafe is not an escrow service.

## Documentation

- [Deployment guide](DEPLOYMENT.md)
- [Contributions](CONTRIBUTIONS.md)
- [API reference](docs/API.md)
