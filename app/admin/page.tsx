import React from 'react';
import { redirect } from 'next/navigation';
import { AppShell } from '@/components/layout/AppShell';
import { AdminControlCenter } from '@/features/admin/AdminControlCenter';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getServerMessContext } from '@/services/auth-context';

export const dynamic = 'force-dynamic';

export default async function AdminPage() {
  const ctx = await getServerMessContext();
  if (!ctx) redirect('/login');
  if (!ctx.isMessAdmin || !ctx.membership) redirect('/dashboard');

  const messId = ctx.membership.mess_id;
  const messName = ctx.membership.mess_groups?.name ?? 'Bachelor Zone Mess';
  const supabase = await createSupabaseServerClient();

  const [
    { data: adminAccount },
    { data: memberships },
    { data: pendingMealReqs },
    { data: pendingDeposits },
    { data: periods },
  ] = await Promise.all([
    supabase
      .from('admin_accounts')
      .select('admin_login_code')
      .eq('mess_id', messId)
      .eq('user_id', ctx.userId)
      .maybeSingle(),
    supabase
      .from('mess_memberships')
      .select('*, profiles:user_id(id, full_name, email, phone)')
      .eq('mess_id', messId)
      .order('created_at', { ascending: false }),
    supabase
      .from('meal_requests')
      .select('*, profiles:member_id(full_name)')
      .eq('mess_id', messId)
      .eq('decision_status', 'pending')
      .order('created_at', { ascending: false }),
    supabase
      .from('deposits')
      .select('*, profiles:member_id(full_name)')
      .eq('mess_id', messId)
      .eq('confirmation_status', 'pending')
      .order('created_at', { ascending: false }),
    supabase
      .from('accounting_periods')
      .select('*')
      .eq('mess_id', messId)
      .order('period_year', { ascending: false })
      .order('period_month', { ascending: false })
      .limit(6),
  ]);

  const pendingMembers = (memberships ?? [])
    .filter((m) => m.approval_status === 'pending')
    .map((m) => ({
      membershipId: m.id,
      userId: m.user_id,
      fullName: (m.profiles as { full_name?: string } | null)?.full_name ?? 'Applicant',
      email: (m.profiles as { email?: string | null } | null)?.email ?? null,
      phone: (m.profiles as { phone?: string | null } | null)?.phone ?? null,
      requestedAt: m.created_at,
    }));

  const activeMembers = (memberships ?? [])
    .filter((m) => m.approval_status === 'approved' && m.membership_status === 'active')
    .map((m) => ({
      membershipId: m.id,
      userId: m.user_id,
      fullName: (m.profiles as { full_name?: string } | null)?.full_name ?? 'Member',
      email: (m.profiles as { email?: string | null } | null)?.email ?? null,
      phone: (m.profiles as { phone?: string | null } | null)?.phone ?? null,
      role: m.role,
      joiningDate: m.joining_date,
      billingStartDate: m.billing_start_date,
      initialMealStatus: m.initial_meal_status as 'ON' | 'OFF',
      roomOrSeat: m.room_or_seat,
    }));

  return (
    <AppShell
      userFullName={ctx.profile?.full_name ?? 'Administrator'}
      messName={messName}
      isMessAdmin
    >
      <AdminControlCenter
        messId={messId}
        messName={messName}
        adminLoginCode={adminAccount?.admin_login_code ?? 'ADMIN-PRIMARY'}
        mealBillingMethod={ctx.membership.mess_groups?.meal_billing_method ?? 'equal_split'}
        fixedMealRate={ctx.membership.mess_groups?.fixed_meal_rate ?? null}
        pendingMembers={pendingMembers}
        activeMembers={activeMembers}
        pendingMealRequests={(pendingMealReqs ?? []).map((r) => ({
          id: r.id,
          memberId: r.member_id,
          memberName: (r.profiles as { full_name?: string } | null)?.full_name ?? 'Member',
          mealDate: r.meal_date,
          mealType: r.meal_type,
          requestedStatus: r.requested_status,
          reason: r.reason,
          createdAt: r.created_at,
        }))}
        pendingDeposits={(pendingDeposits ?? []).map((d) => ({
          id: d.id,
          memberId: d.member_id,
          memberName: (d.profiles as { full_name?: string } | null)?.full_name ?? 'Member',
          amount: Number(d.amount),
          depositDate: d.deposit_date,
          paymentMethod: d.payment_method,
          transactionReference: d.transaction_reference,
        }))}
        accountingPeriods={(periods ?? []).map((p) => ({
          id: p.id,
          periodYear: p.period_year,
          periodMonth: p.period_month,
          periodLabel: p.period_label,
          status: p.status,
          calculatedMealRate: Number(p.calculated_meal_rate),
          totalConsumedMeals: Number(p.total_consumed_meals),
        }))}
      />
    </AppShell>
  );
}
