# Deployment

## Deploy from `main` to Vercel

1. Import the GitHub repository into Vercel.
2. Select `main` as the production branch.
3. Use the framework preset for Next.js and keep the standard build output.
4. Add every environment variable listed below.
5. Deploy `main`.

## Environment variables

| Name | Classification | Value source |
|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | Config | Set to the public production URL, for example `https://renti-safe.vercel.app` |
| `NEXT_PUBLIC_WHATSAPP_NUMBER` | Config | Public WhatsApp contact number configured for RentiSafe |
| `NEXT_PUBLIC_SUPABASE_URL` | Config | Supabase project **Settings > API > Project URL** |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Config | Supabase project **Settings > API > Publishable/anon key** |
| `SUPABASE_SERVICE_ROLE_KEY` | Secret | Supabase project **Settings > API > service_role key** |
| `DATABASE_URL` | Secret | Supabase pooled PostgreSQL connection string; includes the database password |
| `DIRECT_URL` | Secret | Supabase direct PostgreSQL connection string; includes the database password |
| `SESSION_SECRET` | Secret | Generate a long random value; do not reuse a development value |
| `ANTHROPIC_API_KEY` | Secret | Anthropic account API key |
| `ANTHROPIC_MODEL` | Config | Anthropic model identifier; the `.env.example` default is `claude-3-5-haiku-latest` |
| `WHATSAPP_VERIFY_TOKEN` | Secret | Token chosen by RentiSafe for WhatsApp webhook verification |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | Config | Cloudflare Turnstile widget/site key |
| `TURNSTILE_SECRET_KEY` | Secret | Cloudflare Turnstile secret key |

Use Vercel encrypted environment values for secret variables. Configure variables for Production, and for Preview only if Preview deployments need database access.

## Supabase setup

1. Create a Supabase project.
2. Enable email/password authentication under **Authentication > Providers**.
3. Create staff users in **Authentication > Users** or through the Supabase Auth API.
4. Apply the database schema.
5. Create the private `verification-media` Storage bucket.
6. Copy the project URL and keys into Vercel.

The repository includes [supabase/schema.sql](supabase/schema.sql), which creates the tables, enums, indexes, row-level security policies, and the published scam-flags view.

## Apply the schema

For a new Supabase database, apply [supabase/schema.sql](supabase/schema.sql) in the Supabase SQL Editor. This repository has no `prisma/migrations` directory, so `npx prisma migrate deploy` currently has no migrations to apply and will not create the schema.

Prisma is configured for the PostgreSQL datasource and defines the application schema. If reviewed Prisma migration files are added later, apply them during deployment or maintenance with:

```bash
npx prisma generate
npx prisma migrate deploy
```

## Create the first admin

1. Create a Supabase Auth user for the administrator.
2. Copy that user's UUID from Supabase **Authentication > Users**.
3. In the Supabase SQL Editor, insert the UUID and name:
   ```sql
   insert into public.admin_users (auth_user_id, name)
   values ('<auth-user-uuid>', 'RentiSafe Admin');
   ```
   Replace `<auth-user-uuid>` with the UUID of the Auth user you created.
4. Sign in at `/login` with that Supabase Auth email and password.

Do not place the administrator password in source control or documentation.

## Create the first agent

1. Create a Supabase Auth user for the agent.
2. Copy that user's UUID.
3. Insert the agent profile. Either use the admin interface after an admin signs in, or insert directly in SQL:
   ```sql
   insert into public.agents (auth_user_id, name, phone, town, active)
   values ('<auth-user-uuid>', '<agent-name>', '<agent-phone>', '<agent-town>', true);
   ```
   Replace each placeholder with the UUID and profile details for the agent.
4. Sign in at `/login` with the agent's Supabase Auth email and password.
5. Confirm the agent is active and assigned to the intended town.

Do not place the agent password in source control or documentation.

## Health check

There is no `app/api/health/route.ts` in this repository. The behavior of the requested deployed URL cannot be confirmed from the source. The implemented database-backed health-adjacent endpoint is:

```text
GET https://renti-safe.vercel.app/api/public/stats
```

It returns application counts when PostgreSQL is configured; it is not a dedicated health endpoint.

## Redeploy

- Push or merge the approved changes to `main`.
- In Vercel, open the project and confirm the latest production deployment succeeded.
- To redeploy the existing state, use **Deployments > Redeploy** for a successful production deployment.
- Redeploy after adding or changing environment variables.

## Post-deploy checklist

- Open `https://renti-safe.vercel.app`.
- Check public stats at `/api/public/stats`.
- Check `/api/public/stats` and confirm it returns numeric counts when PostgreSQL is configured. The repository does not implement a dedicated health route.
- Test `/login` with a test staff account.
- Confirm `/admin` is accessible only to an admin and `/agent` is accessible to an active agent.
- Confirm a rental listing and public scam database load with configured PostgreSQL.
- Submit a test verification request if test data and a test database are available.
- Verify private evidence uploads and signed media access.
- Verify the public and staff views do not expose service-role credentials.

## Common problems

### Authentication or staff sign-in is unavailable

Confirm `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SESSION_SECRET`, and `DATABASE_URL` are set. Confirm the Supabase Auth user exists and is linked by UUID to `admin_users` or `agents`.

### Database is unavailable

Confirm `DATABASE_URL` and `DIRECT_URL` use the correct Supabase project and database password. Verify the schema was applied and that the database allows connections from Vercel.

### Prisma migration fails

This repository currently includes no Prisma migrations. For a new database, apply `supabase/schema.sql` in the Supabase SQL Editor. Do not expect `prisma migrate deploy` to create the schema until migration files are added.

### Storage uploads fail

Confirm the private `verification-media` bucket exists and `SUPABASE_SERVICE_ROLE_KEY` is valid. The signed upload route requires an active agent session.

### Turnstile is skipped

Turnstile verification is optional when `TURNSTILE_SECRET_KEY` is absent. Set both the public and secret Turnstile variables to enable it.

### Chat returns a provider error

Confirm `ANTHROPIC_API_KEY` and, if needed, `ANTHROPIC_MODEL` are configured. If the key is absent, the chat route reports that chat is not configured.
