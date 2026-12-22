import React from 'react';
import { redirect } from 'next/navigation';
import { AppShell } from '@/components/layout/AppShell';
import { BillingClient } from '@/features/billing/BillingClient';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getServerMessContext } from '@/services/auth-context';
import { getLiveMessSnapshot } from '@/services/mess-data';

export const dynamic = 'force-dynamic';

export default async function BillingPage() {
  const ctx = await getServerMessContext();
  if (!ctx) redirect('/login');
  if (!ctx.membership || !ctx.isApprovedMember) redirect('/dashboard');

  const messId = ctx.membership.mess_id;
  const messName = ctx.membership.mess_groups?.name ?? 'Bachelor Zone Mess';
  const supabase = await createSupabaseServerClient();

  const snapshot = await getLiveMessSnapshot({ messId });
  const now = new Date();
  const year = snapshot?.year ?? now.getFullYear();
  const month = snapshot?.month ?? now.getMonth() + 1;

  const [{ data: utilityBills }, { data: myAllocations }, { data: memberships }] =
    await Promise.all([
      supabase
        .from('utility_bills')
        .select('*')
        .eq('mess_id', messId)
        .eq('billing_year', year)
        .eq('billing_month', month)
        .order('created_at', { ascending: false }),
      supabase
        .from('utility_allocations')
        .select('utility_bill_id, allocated_amount')
        .eq('mess_id', messId)
        .eq('member_id', ctx.userId),
      supabase
        .from('mess_memberships')
        .select('user_id, profiles:user_id(full_name)')
        .eq('mess_id', messId)
        .eq('approval_status', 'approved')
        .eq('membership_status', 'active'),
    ]);

  const myShareByBill = new Map<string, number>();
  for (const a of myAllocations ?? []) {
    myShareByBill.set(a.utility_bill_id, Number(a.allocated_amount));
  }

  return (
    <AppShell
      userFullName={ctx.profile?.full_name ?? 'Member'}
      messName={messName}
      isMessAdmin={ctx.isMessAdmin}
    >
      <BillingClient
        messId={messId}
        isMessAdmin={ctx.isMessAdmin}
        currentYear={year}
        currentMonth={month}
        mealRate={snapshot?.financials.mealRate ?? 0}
        mySummary={snapshot?.financials.memberSummaries[ctx.userId] ?? null}
        allMemberSummaries={
          ctx.isMessAdmin && snapshot ? Object.values(snapshot.financials.memberSummaries) : []
        }
        utilityBills={(utilityBills ?? []).map((ub) => ({
          id: ub.id,
          category: ub.category,
          title: ub.title,
          totalAmount: Number(ub.total_amount),
          allocationMethod: ub.allocation_method,
          billingYear: ub.billing_year,
          billingMonth: ub.billing_month,
          myAllocatedShare: myShareByBill.get(ub.id) ?? 0,
        }))}
        activeMembers={(memberships ?? []).map((m) => ({
          userId: m.user_id,
          fullName: (m.profiles as { full_name?: string } | null)?.full_name ?? 'Member',
        }))}
      />
    </AppShell>
  );
}
