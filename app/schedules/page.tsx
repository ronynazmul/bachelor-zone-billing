import React from 'react';
import { redirect } from 'next/navigation';
import { AppShell } from '@/components/layout/AppShell';
import { SchedulesClient } from '@/features/schedules/SchedulesClient';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getServerMessContext } from '@/services/auth-context';
import type { CookingScheduleRow } from '@/types/database';

export const dynamic = 'force-dynamic';

export default async function SchedulesPage() {
  const ctx = await getServerMessContext();
  if (!ctx) redirect('/login');
  if (!ctx.membership || !ctx.isApprovedMember) redirect('/dashboard');

  const messId = ctx.membership.mess_id;
  const messName = ctx.membership.mess_groups?.name ?? 'Bachelor Zone Mess';
  const supabase = await createSupabaseServerClient();

  const [{ data: bazar }, { data: cooking }, { data: memberships }] = await Promise.all([
    supabase
      .from('bazar_schedules')
      .select('*, profiles:assigned_member_id(full_name)')
      .eq('mess_id', messId)
      .order('shopping_date', { ascending: false })
      .limit(24),
    supabase.from('cooking_schedules').select('*').eq('mess_id', messId),
    supabase
      .from('mess_memberships')
      .select('user_id, profiles:user_id(full_name)')
      .eq('mess_id', messId)
      .eq('approval_status', 'approved')
      .eq('membership_status', 'active'),
  ]);

  return (
    <AppShell
      userFullName={ctx.profile?.full_name ?? 'Member'}
      messName={messName}
      isMessAdmin={ctx.isMessAdmin}
    >
      <SchedulesClient
        messId={messId}
        currentUserId={ctx.userId}
        isMessAdmin={ctx.isMessAdmin}
        bazarDuties={(bazar ?? []).map((b) => ({
          id: b.id,
          memberId: b.assigned_member_id,
          memberName: (b.profiles as { full_name?: string } | null)?.full_name ?? 'Member',
          shoppingDate: b.shopping_date,
          responsibilityTitle: b.responsibility_title,
          description: b.description,
          completionStatus: b.completion_status,
        }))}
        cookingSchedules={(cooking ?? []) as CookingScheduleRow[]}
        activeMembers={(memberships ?? []).map((m) => ({
          userId: m.user_id,
          fullName: (m.profiles as { full_name?: string } | null)?.full_name ?? 'Member',
        }))}
      />
    </AppShell>
  );
}
