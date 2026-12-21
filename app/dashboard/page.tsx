import React from 'react';
import { redirect } from 'next/navigation';
import { AppShell } from '@/components/layout/AppShell';
import { DashboardClient } from '@/features/dashboard/DashboardClient';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getServerMessContext } from '@/services/auth-context';
import { getLiveMessSnapshot } from '@/services/mess-data';

export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  const ctx = await getServerMessContext();
  if (!ctx) {
    redirect('/login');
  }

  const supabase = await createSupabaseServerClient();
  const fullName = ctx.profile?.full_name ?? ctx.email ?? 'Mess Member';

  const { count: unreadCount } = await supabase
    .from('notifications')
    .select('id', { count: 'exact', head: true })
    .eq('recipient_id', ctx.userId)
    .eq('is_read', false);

  // Case 1: Signed-in user has not joined or created a mess yet
  if (!ctx.membership) {
    const { data: activeMesses } = await supabase
      .from('mess_groups')
      .select('id, name, slug')
      .eq('is_active', true)
      .order('created_at', { ascending: true });

    return (
      <AppShell
        userFullName={fullName}
        messName="Setup Required"
        isMessAdmin={false}
        unreadNotifications={unreadCount ?? 0}
      >
        <DashboardClient
          mode="onboarding"
          userId={ctx.userId}
          userEmail={ctx.email}
          userFullName={fullName}
          userPhone={ctx.profile?.phone ?? null}
          availableMesses={activeMesses ?? []}
        />
      </AppShell>
    );
  }

  const messName = ctx.membership.mess_groups?.name ?? 'Bachelor Zone Mess';

  // Case 2: Membership is still Pending Approval
  if (!ctx.isApprovedMember) {
    return (
      <AppShell
        userFullName={fullName}
        messName={messName}
        isMessAdmin={false}
        unreadNotifications={unreadCount ?? 0}
      >
        <DashboardClient
          mode="pending_approval"
          userId={ctx.userId}
          userEmail={ctx.email}
          userFullName={fullName}
          userPhone={ctx.profile?.phone ?? null}
          messName={messName}
        />
      </AppShell>
    );
  }

  // Case 3: Approved active member or Mess Admin -> Calculate live to-date dashboard
  const snapshot = await getLiveMessSnapshot({ messId: ctx.membership.mess_id });
  const personalSummary = snapshot?.financials.memberSummaries[ctx.userId] ?? null;

  return (
    <AppShell
      userFullName={fullName}
      messName={messName}
      isMessAdmin={ctx.isMessAdmin}
      unreadNotifications={unreadCount ?? 0}
    >
      <DashboardClient
        mode="active"
        userId={ctx.userId}
        userEmail={ctx.email}
        userFullName={fullName}
        userPhone={ctx.profile?.phone ?? null}
        messName={messName}
        asOfDate={snapshot?.asOfDate}
        isMessAdmin={ctx.isMessAdmin}
        personalSummary={personalSummary}
        messMetrics={
          snapshot
            ? {
                mealRate: snapshot.financials.mealRate,
                activeMembersCount: snapshot.activeMembersCount,
                totalMessConsumedMeals: snapshot.financials.totalMessConsumedMeals,
                totalMarketAndGasExpenses:
                  snapshot.financials.totalMarketExpensesExclGas +
                  snapshot.financials.totalGasExpenses,
                upcomingShoppingDuty: snapshot.upcomingShoppingDuty,
                pendingRequestsCount: ctx.isMessAdmin
                  ? snapshot.pendingMembershipCount + snapshot.pendingMealRequestCount
                  : snapshot.pendingMealRequestCount,
                upcomingEventsCount: snapshot.upcomingEventsCount,
              }
            : undefined
        }
      />
    </AppShell>
  );
}
