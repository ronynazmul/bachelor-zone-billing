import React from 'react';
import { redirect } from 'next/navigation';
import { AppShell } from '@/components/layout/AppShell';
import { ReportsClient, type AnnualMonthPoint } from '@/features/reports/ReportsClient';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getServerMessContext } from '@/services/auth-context';
import { getLiveMessSnapshot } from '@/services/mess-data';

export const dynamic = 'force-dynamic';

const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

export default async function ReportsPage(props: {
  searchParams: Promise<{ year?: string; month?: string }>;
}) {
  const ctx = await getServerMessContext();
  if (!ctx) redirect('/login');
  if (!ctx.membership || !ctx.isApprovedMember) redirect('/dashboard');

  const sp = await props.searchParams;
  const now = new Date();
  const year = Number(sp.year) >= 2025 ? Number(sp.year) : now.getFullYear();
  const month =
    Number(sp.month) >= 1 && Number(sp.month) <= 12 ? Number(sp.month) : now.getMonth() + 1;

  const prevYear = month === 1 ? year - 1 : year;
  const prevMonth = month === 1 ? 12 : month - 1;

  const messId = ctx.membership.mess_id;
  const messName = ctx.membership.mess_groups?.name ?? 'Bachelor Zone Mess';
  const supabase = await createSupabaseServerClient();

  const [currSnap, prevSnap, { data: annualPeriods }] = await Promise.all([
    getLiveMessSnapshot({ messId, year, month }),
    getLiveMessSnapshot({ messId, year: prevYear, month: prevMonth }),
    supabase
      .from('accounting_periods')
      .select('*')
      .eq('mess_id', messId)
      .eq('period_year', year)
      .order('period_month', { ascending: true }),
  ]);

  if (!currSnap || !prevSnap) redirect('/dashboard');

  const todayStr = now.toISOString().slice(0, 10);
  const isCurrentMonthIncomplete =
    todayStr >= currSnap.periodStart && todayStr < currSnap.periodEnd;

  const periodByMonth = new Map<number, (typeof annualPeriods extends Array<infer T> | null ? T : never)>();
  for (const p of annualPeriods ?? []) {
    periodByMonth.set(p.period_month, p);
  }

  const annualSeries: AnnualMonthPoint[] = SHORT_MONTHS.map((label, idx) => {
    const mNum = idx + 1;
    if (mNum === month) {
      return {
        monthLabel: label,
        marketAndGas:
          currSnap.financials.totalMarketExpensesExclGas + currSnap.financials.totalGasExpenses,
        sharedUtilities: currSnap.financials.totalSharedUtilityBills,
        mealRate: currSnap.financials.mealRate,
        totalMeals: currSnap.financials.totalMessConsumedMeals,
      };
    }
    const saved = periodByMonth.get(mNum);
    return {
      monthLabel: label,
      marketAndGas: saved
        ? Number(saved.total_market_expenses) + Number(saved.total_gas_expenses)
        : 0,
      sharedUtilities: saved ? Number(saved.total_utility_bills) : 0,
      mealRate: saved ? Number(saved.calculated_meal_rate) : 0,
      totalMeals: saved ? Number(saved.total_consumed_meals) : 0,
    };
  });

  return (
    <AppShell
      userFullName={ctx.profile?.full_name ?? 'Member'}
      messName={messName}
      isMessAdmin={ctx.isMessAdmin}
    >
      <ReportsClient
        year={year}
        month={month}
        isCurrentMonthIncomplete={isCurrentMonthIncomplete}
        currentPeriod={currSnap.financials}
        previousPeriod={prevSnap.financials}
        annualSeries={annualSeries}
      />
    </AppShell>
  );
}
