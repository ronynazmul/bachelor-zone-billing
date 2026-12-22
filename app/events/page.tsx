import React from 'react';
import { redirect } from 'next/navigation';
import { AppShell } from '@/components/layout/AppShell';
import { EventsClient } from '@/features/events/EventsClient';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getServerMessContext } from '@/services/auth-context';
import type { EventBillingMethod } from '@/types/database';

export const dynamic = 'force-dynamic';

export default async function EventsPage() {
  const ctx = await getServerMessContext();
  if (!ctx) redirect('/login');
  if (!ctx.membership || !ctx.isApprovedMember) redirect('/dashboard');

  const messId = ctx.membership.mess_id;
  const messName = ctx.membership.mess_groups?.name ?? 'Bachelor Zone Mess';
  const supabase = await createSupabaseServerClient();

  const [{ data: events }, { data: myEventRows }, { data: memberships }] = await Promise.all([
    supabase
      .from('custom_events')
      .select('*')
      .eq('mess_id', messId)
      .order('event_date', { ascending: false }),
    supabase
      .from('event_members')
      .select('event_id, required_contribution, payment_status')
      .eq('mess_id', messId)
      .eq('member_id', ctx.userId),
    supabase
      .from('mess_memberships')
      .select('user_id, profiles:user_id(full_name)')
      .eq('mess_id', messId)
      .eq('approval_status', 'approved')
      .eq('membership_status', 'active'),
  ]);

  const myEventMap = new Map<string, { contrib: number; status: string }>();
  for (const r of myEventRows ?? []) {
    myEventMap.set(r.event_id, {
      contrib: Number(r.required_contribution),
      status: r.payment_status,
    });
  }

  return (
    <AppShell
      userFullName={ctx.profile?.full_name ?? 'Member'}
      messName={messName}
      isMessAdmin={ctx.isMessAdmin}
    >
      <EventsClient
        messId={messId}
        currentUserId={ctx.userId}
        isMessAdmin={ctx.isMessAdmin}
        events={(events ?? []).map((ev) => ({
          id: ev.id,
          title: ev.title,
          description: ev.description,
          eventDate: ev.event_date,
          eventTime: ev.event_time,
          totalCost: Number(ev.total_cost),
          fixedContribution: ev.fixed_contribution !== null ? Number(ev.fixed_contribution) : null,
          billingMethod: ev.billing_method as EventBillingMethod,
          paymentDeadline: ev.payment_deadline,
          myContribution: myEventMap.get(ev.id)?.contrib ?? 0,
          myPaymentStatus: myEventMap.get(ev.id)?.status ?? 'unpaid',
        }))}
        activeMembers={(memberships ?? []).map((m) => ({
          userId: m.user_id,
          fullName: (m.profiles as { full_name?: string } | null)?.full_name ?? 'Member',
        }))}
      />
    </AppShell>
  );
}
