import React from 'react';
import { redirect } from 'next/navigation';
import { AppShell } from '@/components/layout/AppShell';
import { PaymentsClient } from '@/features/payments/PaymentsClient';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getServerMessContext } from '@/services/auth-context';
import type { PaymentMethod } from '@/types/database';

export const dynamic = 'force-dynamic';

export default async function PaymentsPage() {
  const ctx = await getServerMessContext();
  if (!ctx) redirect('/login');
  if (!ctx.membership || !ctx.isApprovedMember) redirect('/dashboard');

  const messId = ctx.membership.mess_id;
  const messName = ctx.membership.mess_groups?.name ?? 'Bachelor Zone Mess';
  const supabase = await createSupabaseServerClient();

  const [{ data: deposits }, { data: memberships }] = await Promise.all([
    supabase
      .from('deposits')
      .select('*, profiles:member_id(full_name)')
      .eq('mess_id', messId)
      .order('deposit_date', { ascending: false })
      .limit(100),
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
      <PaymentsClient
        messId={messId}
        currentUserId={ctx.userId}
        isMessAdmin={ctx.isMessAdmin}
        deposits={(deposits ?? []).map((d) => ({
          id: d.id,
          memberId: d.member_id,
          memberName: (d.profiles as { full_name?: string } | null)?.full_name ?? 'Member',
          amount: Number(d.amount),
          depositDate: d.deposit_date,
          paymentMethod: d.payment_method as PaymentMethod,
          transactionReference: d.transaction_reference,
          confirmationStatus: d.confirmation_status,
          confirmedAt: d.confirmed_at,
          notes: d.notes,
        }))}
        activeMembers={(memberships ?? []).map((m) => ({
          userId: m.user_id,
          fullName: (m.profiles as { full_name?: string } | null)?.full_name ?? 'Member',
        }))}
      />
    </AppShell>
  );
}
