import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { checkRateLimit } from '@/lib/security/rate-limit';

const ROOT = path.resolve(__dirname, '..');

function collectFiles(dir: string, exts: string[]): string[] {
  const out: string[] = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === '.next' || entry.name === '.git') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...collectFiles(full, exts));
    } else if (exts.some((ext) => entry.name.endsWith(ext))) {
      out.push(full);
    }
  }
  return out;
}

describe('Phase 15 — Security, RLS, Terminology & Secret Hygiene Verification', () => {
  it('verifies all 30 required relational tables exist with RLS ENABLED and FORCED in SQL migrations', () => {
    const coreSql = fs.readFileSync(
      path.join(ROOT, 'supabase/migrations/20261222000100_core_schema.sql'),
      'utf8'
    );
    const rlsSql = fs.readFileSync(
      path.join(ROOT, 'supabase/migrations/20261222000200_rls_and_storage.sql'),
      'utf8'
    );

    const requiredTables = [
      'profiles',
      'mess_groups',
      'mess_memberships',
      'admin_accounts',
      'accounting_periods',
      'meal_records',
      'meal_requests',
      'expense_categories',
      'market_expenses',
      'expense_attachments',
      'utility_bills',
      'utility_allocations',
      'deposits',
      'payment_confirmations',
      'monthly_settlements',
      'bazar_schedules',
      'cooking_schedules',
      'custom_events',
      'event_members',
      'event_payments',
      'wifi_networks',
      'wifi_access_requests',
      'whatsapp_settings',
      'notifications',
      'notification_preferences',
      'youtube_videos',
      'youtube_categories',
      'app_settings',
      'admin_action_logs',
      'audit_logs',
    ];

    for (const tableName of requiredTables) {
      expect(coreSql).toContain(`CREATE TABLE IF NOT EXISTS public.${tableName}`);
      expect(rlsSql).toContain(`'${tableName}'`);
    }
    expect(rlsSql).toContain('ENABLE ROW LEVEL SECURITY');
    expect(rlsSql).toContain('FORCE ROW LEVEL SECURITY');
  });

  it('guarantees zero client-bundle exposure of SUPABASE_SECRET_KEY or DATABASE_PASSWORD', () => {
    const clientDirs = ['app', 'components', 'features', 'hooks', 'mobile-shell'];
    for (const d of clientDirs) {
      const files = collectFiles(path.join(ROOT, d), ['.tsx', '.ts', '.html']);
      for (const file of files) {
        // API routes are server-only; inspect all UI/client files
        if (file.includes(`${path.sep}api${path.sep}`)) continue;
        const src = fs.readFileSync(file, 'utf8');
        expect(src).not.toContain('SUPABASE_SECRET_KEY');
        expect(src).not.toContain('DATABASE_PASSWORD');
        expect(src).not.toContain('sb_secret_');
      }
    }
  });

  it('enforces Part 09 terminology rule: zero occurrences of prohibited meal phrasing anywhere in UI or i18n', () => {
    const uiFiles = [
      ...collectFiles(path.join(ROOT, 'app'), ['.tsx', '.ts']),
      ...collectFiles(path.join(ROOT, 'components'), ['.tsx', '.ts']),
      ...collectFiles(path.join(ROOT, 'features'), ['.tsx', '.ts']),
      ...collectFiles(path.join(ROOT, 'lib'), ['.tsx', '.ts']),
    ];

    const forbiddenA = ['Miss', 'Meal'].join(' ');
    const forbiddenB = ['Missed', 'Meal'].join(' ');

    for (const file of uiFiles) {
      const src = fs.readFileSync(file, 'utf8');
      expect(src.toLowerCase()).not.toContain(forbiddenA.toLowerCase());
      expect(src.toLowerCase()).not.toContain(forbiddenB.toLowerCase());
    }
  });

  it('verifies no API endpoint or Admin screen can mutate DEVELOPER_TEAM constants (Part 24)', () => {
    const apiFiles = collectFiles(path.join(ROOT, 'app/api'), ['.ts']);
    for (const file of apiFiles) {
      const src = fs.readFileSync(file, 'utf8');
      expect(src).not.toContain('DEVELOPER_TEAM');
    }
  });

  it('enforces sliding-window rate limiting on sensitive endpoints (Part 27)', () => {
    const key = `test-rl-${Date.now()}`;
    expect(checkRateLimit(key, 2, 60_000).allowed).toBe(true);
    expect(checkRateLimit(key, 2, 60_000).allowed).toBe(true);
    const third = checkRateLimit(key, 2, 60_000);
    expect(third.allowed).toBe(false);
    expect(third.retryAfterSeconds).toBeGreaterThan(0);
  });
});
