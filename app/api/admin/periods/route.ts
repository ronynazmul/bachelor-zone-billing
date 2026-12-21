import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getServerMessContext } from '@/services/auth-context';
import { getLiveMessSnapshot } from '@/services/mess-data';

const PeriodActionSchema = z.object({
  messId: z.string().uuid(),
  year: z.number().int().min(2025).max(2100),
  month: z.number().int().min(1).max(12),
  operation: z.enum(['close_month', 'reopen_month', 'reset_working_sheet']),
});

export async function POST(request: Request) {
  const ctx = await getServerMessContext();
  if (!ctx || !ctx.isMessAdmin || !ctx.membership) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = PeriodActionSchema.safeParse(body);
  if (!parsed.success || parsed.data.messId !== ctx.membership.mess_id) {
    return NextResponse.json({ error: 'Invalid period request' }, { status: 400 });
  }

  const { messId, year, month, operation } = parsed.data;
  const supabase = await createSupabaseServerClient();

  const mm = String(month).padStart(2, '0');
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const startDate = `${year}-${mm}-01`;
  const endDate = `${year}-${mm}-${String(daysInMonth).padStart(2, '0')}`;
  const periodLabel = `${year}-${mm}`;

  const snapshot = await getLiveMessSnapshot({
    messId,
    year,
    month,
    asOfDate: endDate,
  });

  if (!snapshot) {
    return NextResponse.json({ error: 'Mess not found' }, { status: 404 });
  }

  const fin = snapshot.financials;

  if (operation === 'close_month' || operation === 'reopen_month') {
    const targetStatus = operation === 'close_month' ? 'closed' : 'reopened';

    const { data: periodRow, error: periodError } = await supabase
      .from('accounting_periods')
      .upsert(
        {
          mess_id: messId,
          period_year: year,
          period_month: month,
          period_label: periodLabel,
          start_date: startDate,
          end_date: endDate,
          status: targetStatus,
          meal_billing_method: snapshot.mess.meal_billing_method,
          calculated_meal_rate: fin.mealRate,
          total_market_expenses: fin.totalMarketExpensesExclGas,
          total_gas_expenses: fin.totalGasExpenses,
          total_event_in_meal_pool: fin.totalMethodBEventPool,
          total_consumed_meals: fin.totalMessConsumedMeals,
          total_utility_bills: fin.totalSharedUtilityBills,
          total_deposits_confirmed: fin.totalConfirmedDeposits,
          snapshot_json: fin as unknown as Record<string, unknown>,
          ...(operation === 'close_month'
            ? { closed_by: ctx.userId, closed_at: new Date().toISOString() }
            : { reopened_by: ctx.userId, reopened_at: new Date().toISOString() }),
        },
        { onConflict: 'mess_id,period_year,period_month' }
      )
      .select('id')
      .single();

    if (periodError || !periodRow) {
      return NextResponse.json(
        { error: periodError?.message ?? 'Failed to save period snapshot' },
        { status: 400 }
      );
    }

    // Persist per-member monthly_settlements snapshot (never erases historical records — Part 16)
    const settlementRows = Object.values(fin.memberSummaries).map((ms) => ({
      mess_id: messId,
      period_id: periodRow.id,
      member_id: ms.memberId,
      lunch_meals: ms.lunchMeals,
      dinner_meals: ms.dinnerMeals,
      total_meals: ms.totalConsumedMeals,
      meal_off_count: ms.mealOffCount,
      applied_meal_rate: fin.mealRate,
      meal_cost: ms.mealCost,
      shared_utility_cost: ms.sharedUtilityCost,
      custom_event_cost: ms.separateEventCost,
      other_approved_charges: ms.otherApprovedCharges,
      total_payable: ms.totalPayable,
      total_deposited: ms.confirmedDeposited,
      net_balance: ms.netBalance,
      settlement_state:
        targetStatus === 'closed' ? ms.settlementStatus : ('open' as const),
      is_finalized: targetStatus === 'closed',
      calculation_breakdown: ms as unknown as Record<string, unknown>,
      finalized_at: targetStatus === 'closed' ? new Date().toISOString() : null,
    }));

    if (settlementRows.length > 0) {
      await supabase
        .from('monthly_settlements')
        .upsert(settlementRows, { onConflict: 'period_id,member_id' });
    }

    await supabase.from('admin_action_logs').insert({
      mess_id: messId,
      admin_user_id: ctx.userId,
      action_type: operation.toUpperCase(),
      target_table: 'accounting_periods',
      target_record_id: periodRow.id,
      summary: `${operation} executed for ${periodLabel} with snapshot preserved`,
    });

    return NextResponse.json({
      ok: true,
      message:
        operation === 'close_month'
          ? `Month ${periodLabel} closed and immutable settlement snapshot saved.`
          : `Month ${periodLabel} reopened and recalculated.`,
    });
  }

  // Safe working sheet reset: archives snapshot first in accounting_periods, then resets working meal status to default ON for the selected open month without deleting historical monthly_settlements
  await supabase.from('accounting_periods').upsert(
    {
      mess_id: messId,
      period_year: year,
      period_month: month,
      period_label: periodLabel,
      start_date: startDate,
      end_date: endDate,
      status: 'open',
      snapshot_json: { pre_reset_backup: fin } as unknown as Record<string, unknown>,
    },
    { onConflict: 'mess_id,period_year,period_month' }
  );

  await supabase
    .from('meal_records')
    .update({ status: 'ON', meal_count: 1, source: 'default_sheet', updated_by: ctx.userId })
    .eq('mess_id', messId)
    .gte('meal_date', startDate)
    .lte('meal_date', endDate);

  await supabase.from('admin_action_logs').insert({
    mess_id: messId,
    admin_user_id: ctx.userId,
    action_type: 'RESET_WORKING_SHEET',
    target_table: 'meal_records',
    summary: `Working meal sheet reset for ${periodLabel} after saving pre-reset financial snapshot.`,
  });

  return NextResponse.json({
    ok: true,
    message: `Working sheet for ${periodLabel} reset safely while preserving historical snapshots.`,
  });
}
