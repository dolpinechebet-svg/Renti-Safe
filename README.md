# RentiSafe

RentiSafe helps people in Kenya browse current rental listings and check a property before paying a deposit.

**Live app:** [https://renti-safe.vercel.app](https://renti-safe.vercel.app)

## SDG alignment

- **SDG 11 — Sustainable Cities and Communities:** supports access to housing information and encourages renters to verify a property before committing money.
- **SDG 16 — Peace, Justice and Strong Institutions:** provides a moderated, evidence-based rental warning database with a public dispute path. Entries are reports, not legal findings.

## Features

- Browse available rental listings and request a viewing.
- Request a property verification and follow its status through a private tracking link.
- Agent inspection reports with photos/video, checks and a GREEN/RED result.
- Public search of administrator-published scam flags, with phone numbers masked.
- Public dispute submission for published flags.
- Admin tools for agent management, request assignment, flag review and rental listings.
- Optional chat assistant, WhatsApp-shaped intake webhook and rental safety articles.

Listings and operational records come from the configured database. The app does not bundle demo listing inventory.

## Tech stack

- Next.js 16 App Router, React 19 and TypeScript
- Tailwind CSS
- PostgreSQL with Prisma Client; Supabase provides the PostgreSQL project
- Supabase Auth for staff sign-in and Supabase Storage for private inspection media
- Node.js built-in test runner with `tsx`; GitHub Actions CI
- Vercel deployment

## Architecture

```mermaid
flowchart LR
  Browser[Browser and React UI] --> App[Next.js App Router]
  App --> Pages[Server-rendered pages]
  App --> Routes[API route handlers]
  Routes --> Services[lib/services]
  Services --> Prisma[Prisma Client]
  Prisma --> Postgres[(Supabase PostgreSQL)]
  Routes --> Auth[Supabase Auth]
  Routes --> Storage[Supabase Storage]
  Routes -. optional .-> Anthropic[Anthropic chat API]
  WhatsApp[WhatsApp webhook sender] --> Routes
  App --> Vercel[Vercel hosting]
```

Prisma handles application data in PostgreSQL. Supabase Auth validates staff
credentials; staff roles are resolved from `admin_users` and `agents`.
Supabase Storage holds private inspection media and provides signed upload and
download URLs.

## Local setup

Requirements: Node.js 20.9 or later, npm, and a Supabase project.

1. Copy `.env.example` to `.env` and set the variables described below. Keep
   credentials out of source control. `.env` is ignored by Git and is read by
   both Next.js and the Prisma CLI.
2. In a **new, empty Supabase project**, open the SQL Editor and run
   [`supabase/schema.sql`](./supabase/schema.sql). This SQL creates the
   application tables, RLS policies, helper functions, published-flags view and
   private Storage bucket. It is not a Prisma migration and should not be run
   repeatedly against a database where these objects already exist.
3. Install packages and generate Prisma Client:

   ```powershell
   npm install
   npx prisma db pull
   npx prisma generate
   ```

   `npm install` also runs `prisma generate` through the package's `postinstall`
   script. `prisma db pull` introspects the database; it does not create tables
   or alter application data. This repository does not currently have Prisma
   migration files. For an empty database, apply the SQL in step 2 first; do
   not use `prisma migrate reset` or `prisma db push` as a substitute.
4. Create the staff Auth accounts and link each account to exactly one role as
   described under [Demo staff accounts](#demo-staff-accounts).
5. Start the development server:

   ```powershell
   npm run dev
   ```

6. Visit [http://localhost:3000](http://localhost:3000). Add only authorized,
   current rental listings from the admin dashboard.

### Environment variables

Set these in local `.env` and Vercel Production as applicable. Never expose
server credentials in client code or commit them.

| Variable | Required | Use |
| --- | --- | --- |
| `DATABASE_URL` | Yes | Pooled PostgreSQL URL used by Prisma at runtime. |
| `DIRECT_URL` | Yes for Prisma CLI operations | Direct PostgreSQL URL used for introspection/schema operations. |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Supabase project URL. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | Supabase Auth and browser-side signed uploads. |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | Server-only Supabase Storage operations. |
| `SESSION_SECRET` | Yes | Signs the HTTP-only staff session cookie. |
| `NEXT_PUBLIC_SITE_URL` | Recommended | Canonical app URL; code has a fallback. |
| `NEXT_PUBLIC_WHATSAPP_NUMBER` | Optional | Contact number used by WhatsApp links; code has a fallback. |
| `ANTHROPIC_API_KEY` | Optional | Enables responses from the external chat service. |
| `ANTHROPIC_MODEL` | Optional | Chat model name; code has a fallback. |
| `WHATSAPP_VERIFY_TOKEN` | Optional | Validates the WhatsApp GET webhook challenge. |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | Optional | Displays the Turnstile browser widget. |
| `TURNSTILE_SECRET_KEY` | Optional | Enables server-side Turnstile token verification. |

`NODE_ENV` is set by Next.js/Vercel and does not need to be added manually.
Variables prefixed `NEXT_PUBLIC_` are intended for browser-visible configuration;
do not put secrets in them.

## Demo staff accounts

Create separate staff users in **Supabase Dashboard → Authentication → Users**.
Choose test-only email addresses and passwords yourself; do not put real
passwords in this repository or documentation. Copy each Auth user's UUID and
insert a matching role row in the Supabase SQL Editor:

```sql
-- Admin
insert into public.admin_users (auth_user_id, name)
values ('ADMIN_AUTH_USER_UUID', 'Demo Administrator');

-- Agent: use a different Supabase Auth user's UUID
insert into public.agents (auth_user_id, name, phone, town, active)
values ('AGENT_AUTH_USER_UUID', 'Demo Agent', '0700000000', 'Nairobi', true);
```

Sign in at `/login` with the email/password set for the corresponding Supabase
Auth user. The Auth UUID must match the role row. The agent record's town is
used to select the agent's job queue. Demo accounts require a database and
Supabase project configured for the running app.

## Testing

Run the local checks:

```powershell
npm run lint
npm run typecheck
npm test
npm run build
```

Run the end-to-end smoke tests separately:

```powershell
$env:DATABASE_URL = "your-test-database-url"
$env:DIRECT_URL = "your-test-direct-url"
npm run test:e2e
```

Use a dedicated test database, not production. The E2E command starts a local
Next.js development server on port `3107`, then checks that the public home and
scam-search pages render and that the public stats endpoint returns numeric
counts. It does not create or modify records.

The unit suite contains eight focused service tests covering report ownership
and duplicate submission, report verdict/risk behavior, pending-flag
deduplication and phone masking. These areas are tested because permission
mistakes, duplicate reports/flags and incorrect public phone disclosure can
expose users or publish misleading results. No code-coverage percentage is
currently generated. The E2E smoke suite does not yet test staff sign-in or
admin/agent workflows.

GitHub Actions runs lint, typecheck, unit tests and build on pull requests. A
push to `main` runs the E2E smoke tests; configure the GitHub Actions secrets
`TEST_DATABASE_URL` and `TEST_DIRECT_URL` with a dedicated test project.

## Known limitations

- Verification requests currently simulate payment; the app does not collect
  real payments.
- WhatsApp intake accepts a WhatsApp-shaped payload but does not verify provider
  signatures or send outbound WhatsApp messages.
- Chat uses Anthropic only when `ANTHROPIC_API_KEY` is configured; without it,
  the endpoint returns a built-in fallback.
- Published scam flags are reports reviewed by administrators, not legal
  findings. A missing result does not prove a phone number or listing is safe.
- Terms, privacy, refund and scam-database policy text is draft and needs
  appropriate legal review before production use.
- Actual listings, staffed agent coverage, Supabase credentials and provider
  configuration must be supplied by the operator.

## API

The contract lists the implemented API route handlers and their current
behavior: [docs/API.md](./docs/API.md).

## Team

Replace these placeholders with the actual contributors and their work. Do not
attribute work until it has been confirmed.

| Contributor | Role | Contributions / PRs |
| --- | --- | --- |
| `[Member 1]` | `[Role]` | `[Features, tests, or PR links]` |
| `[Member 2]` | `[Role]` | `[Features, tests, or PR links]` |
| `[Member 3]` | `[Role]` | `[Features, tests, or PR links]` |
