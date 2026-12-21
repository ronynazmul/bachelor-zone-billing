import React from 'react';
import { redirect } from 'next/navigation';
import { AppShell } from '@/components/layout/AppShell';
import { SettingsClient } from '@/features/settings/SettingsClient';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getServerMessContext } from '@/services/auth-context';

export const dynamic = 'force-dynamic';

export default async function SettingsPage() {
  const ctx = await getServerMessContext();
  if (!ctx) redirect('/login');

  const supabase = await createSupabaseServerClient();
  const { data: prefs } = await supabase
    .from('notification_preferences')
    .select('*')
    .eq('user_id', ctx.userId)
    .maybeSingle();

  return (
    <AppShell
      userFullName={ctx.profile?.full_name ?? 'Member'}
      messName={ctx.membership?.mess_groups?.name ?? 'Bachelor Zone Mess'}
      isMessAdmin={ctx.isMessAdmin}
    >
      <SettingsClient
        userId={ctx.userId}
        initialFullName={ctx.profile?.full_name ?? ''}
        initialPhone={ctx.profile?.phone ?? ''}
        initialNotifPrefs={{
          push_enabled: prefs?.push_enabled ?? true,
          meal_updates: prefs?.meal_updates ?? true,
          expense_updates: prefs?.expense_updates ?? true,
          billing_reminders: prefs?.billing_reminders ?? true,
          schedule_reminders: prefs?.schedule_reminders ?? true,
          event_alerts: prefs?.event_alerts ?? true,
        }}
      />
    </AppShell>
  );
}
