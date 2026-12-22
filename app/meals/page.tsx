import React from 'react';
import { redirect } from 'next/navigation';
import { AppShell } from '@/components/layout/AppShell';
import { MealSheetClient } from '@/features/meals/MealSheetClient';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getServerMessContext } from '@/services/auth-context';

export const dynamic = 'force-dynamic';

export default async function MealsPage(props: {
  searchParams: Promise<{ year?: string; month?: string }>;
}) {
  const ctx = await getServerMessContext();
  if (!ctx) redirect('/login');
  if (!ctx.membership || !ctx.isApprovedMember) redirect('/dashboard');

  const sp = await props.searchParams;
  const now = new Date();
  const parsedYear = Number(sp.year);
  const parsedMonth = Number(sp.month);
  const year =
    Number.isInteger(parsedYear) && parsedYear >= 2025 && parsedYear <= 2100
      ? parsedYear
      : now.getFullYear();
  const month =
    Number.isInteger(parsedMonth) && parsedMonth >= 1 && parsedMonth <= 12
      ? parsedMonth
      : now.getMonth() + 1;

  const mm = String(month).padStart(2, '0');
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const startDate = `${year}-${mm}-01`;
  const endDate = `${year}-${mm}-${String(daysInMonth).padStart(2, '0')}`;

  const messId = ctx.membership.mess_id;
  const messName = ctx.membership.mess_groups?.name ?? 'Bachelor Zone Mess';
  const supabase = await createSupabaseServerClient();

  const [{ data: memberships }, { data: mealRecords }, { data: myRequests }] = await Promise.all([
    supabase
      .from('mess_memberships')
      .select('user_id, joining_date, billing_start_date, initial_meal_status, profiles:user_id(full_name)')
      .eq('mess_id', messId)
      .eq('approval_status', 'approved')
      .eq('membership_status', 'active')
      .order('created_at', { ascending: true }),
    supabase
      .from('meal_records')
      .select('member_id, meal_date, meal_type, status')
      .eq('mess_id', messId)
      .gte('meal_date', startDate)
      .lte('meal_date', endDate),
    supabase
      .from('meal_requests')
      .select('id, meal_date, meal_type, requested_status, decision_status, reason')
      .eq('mess_id', messId)
      .eq('member_id', ctx.userId)
      .order('created_at', { ascending: false })
      .limit(12),
  ]);

  const members = (memberships ?? []).map((m) => ({
    userId: m.user_id,
    fullName: (m.profiles as { full_name?: string } | null)?.full_name ?? 'Member',
    billingStartDate: m.billing_start_date ?? m.joining_date ?? startDate,
    defaultStatus: (m.initial_meal_status ?? 'ON') as 'ON' | 'OFF',
  }));

  return (
    <AppShell
      userFullName={ctx.profile?.full_name ?? 'Member'}
      messName={messName}
      isMessAdmin={ctx.isMessAdmin}
    >
      <MealSheetClient
        messId={messId}
        currentUserId={ctx.userId}
        isMessAdmin={ctx.isMessAdmin}
        initialYear={year}
        initialMonth={month}
        members={members}
        mealRecords={(mealRecords ?? []).map((r) => ({
          memberId: r.member_id,
          mealDate: r.meal_date,
          mealType: r.meal_type as 'lunch' | 'dinner',
          status: r.status as 'ON' | 'OFF',
        }))}
        myRequests={(myRequests ?? []).map((r) => ({
          id: r.id,
          mealDate: r.meal_date,
          mealType: r.meal_type as 'lunch' | 'dinner' | 'both',
          requestedStatus: r.requested_status as 'ON' | 'OFF',
          decisionStatus: r.decision_status,
          reason: r.reason,
        }))}
      />
    </AppShell>
  );
}
