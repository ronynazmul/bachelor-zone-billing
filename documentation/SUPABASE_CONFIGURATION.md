# Bachelor Zone Billing V5.0 — Supabase Configuration & Migration Guide

## 1. Target Supabase Project Details
- **Project Name**: `rafiulshawon2-jpg's Project`
- **Project Reference**: `kwjnwscaskzsqyabwicz`
- **Supabase URL**: `https://kwjnwscaskzsqyabwicz.supabase.co`
- **JWKS URL**: `https://kwjnwscaskzsqyabwicz.supabase.co/auth/v1/.well-known/jwks.json`

## 2. Secret Protection Checklist
- `.env.local` and `.env` are gitignored in `.gitignore`.
- Client and Android bundles only read `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
- Fill `SUPABASE_SECRET_KEY`, `DATABASE_PASSWORD`, and `CRON_SECRET` directly inside your local `.env.local` file and inside **Vercel Project Settings → Environment Variables**. Never commit them to Git.

## 3. Local-First Development (Docker + Supabase CLI)
1. Start Docker Desktop on your machine.
2. From `E:\bachelor-zone-billing`, start the local Supabase stack:
   ```powershell
   npx supabase start
   ```
   This automatically runs all 4 SQL migrations in `supabase/migrations/`:
   - `20261222000100_core_schema.sql` (All 30 relational tables, constraints, indexes, triggers)
   - `20261222000200_rls_and_storage.sql` (Forced RLS on all 30 tables, Wi-Fi password masking RPC, private Storage buckets & policies)
   - `20261222000300_financial_and_retention_rpcs.sql` (Primary Admin bootstrap, member approval & meal-sheet initializer, deposit confirmation ledger, 365-day retention cleanup)
   - `20261222000400_seed_reference_categories.sql` (9 Market/Gas categories + 10 Watch & Learn YouTube categories)

## 4. Linking & Pushing to Hosted Supabase (After Owner Approval)
1. Authenticate in your own terminal using the `rafiulshawon2-jpg` Supabase account:
   ```powershell
   npx supabase login
   ```
2. Link the repository to `kwjnwscaskzsqyabwicz`:
   ```powershell
   npx supabase link --project-ref kwjnwscaskzsqyabwicz
   ```
3. Preview pending migrations before applying:
   ```powershell
   npx supabase db push --dry-run
   ```
4. After verifying the dry-run output, apply migrations:
   ```powershell
   npx supabase db push
   ```

## 5. Phone / SMS Auth Provider Configuration (Bangladesh `+8801XXXXXXXXX`)
To enable direct SMS OTP verification in addition to Email + Bangladesh Mobile login:
1. Open **Supabase Dashboard → Authentication → Providers → Phone**.
2. Enable **Phone Provider** and select your SMS gateway (Twilio, MessageBird, or Vonage) and enter your provider credentials directly in the Supabase Dashboard.
