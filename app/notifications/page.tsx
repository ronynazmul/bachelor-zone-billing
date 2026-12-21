import React from 'react';
import { redirect } from 'next/navigation';
import { AppShell } from '@/components/layout/AppShell';
import { NotificationsClient } from '@/features/notifications/NotificationsClient';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getServerMessContext } from '@/services/auth-context';
import type { NotificationRow } from '@/types/database';

export const dynamic = 'force-dynamic';

export default async function NotificationsPage() {
  const ctx = await getServerMessContext();
  if (!ctx) redirect('/login');

  const supabase = await createSupabaseServerClient();
  const { data: notifs } = await supabase
    .from('notifications')
    .select('*')
    .eq('recipient_id', ctx.userId)
    .order('created_at', { ascending: false })
    .limit(80);

  return (
    <AppShell
      userFullName={ctx.profile?.full_name ?? 'Member'}
      messName={ctx.membership?.mess_groups?.name ?? 'Bachelor Zone Mess'}
      isMessAdmin={ctx.isMessAdmin}
    >
      <NotificationsClient
        userId={ctx.userId}
        initialNotifications={(notifs ?? []) as NotificationRow[]}
      />
    </AppShell>
  );
}
