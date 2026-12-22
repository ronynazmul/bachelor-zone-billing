import 'server-only';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import {
  calculateMessFinancials,
  type DepositEntryInput,
  type EventChargeInput,
  type ExpenseEntryInput,
  type MealEntryInput,
  type MemberFinancialProfile,
  type MessPeriodFinancialResult,
  type UtilityBillInput,
} from '@/lib/finance/engine';
import type { MessGroupRow } from '@/types/database';

export interface LiveMessSnapshot {
  mess: MessGroupRow;
  year: number;
  month: number;
  periodStart: string;
  periodEnd: string;
  asOfDate: string;
  activeMembersCount: number;
  pendingMembershipCount: number;
  pendingMealRequestCount: number;
  upcomingShoppingDuty: {
    shoppingDate: string;
    memberName: string;
    responsibility: string;
  } | null;
  upcomingEventsCount: number;
  financials: MessPeriodFinancialResult;
}

/**
 * Fetches real database records for a given Mess & Month/Year and calculates
 * exact live-to-date financials using the Decimal engine (Part 08, 11, 12, 13, 14).
 */
export async function getLiveMessSnapshot(params: {
  messId: string;
  year?: number;
  month?: number;
  asOfDate?: string;
}): Promise<LiveMessSnapshot | null> {
  const supabase = await createSupabaseServerClient();
  const now = new Date();
  const year = params.year ?? now.getFullYear();
  const month = params.month ?? now.getMonth() + 1;

  const mm = String(month).padStart(2, '0');
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const periodStart = `${year}-${mm}-01`;
  const periodEnd = `${year}-${mm}-${String(daysInMonth).padStart(2, '0')}`;

  // If viewing current month, calculate up to today (Part 08: "If a user opens on the 15th, show up to that date")
  const todayStr = now.toISOString().slice(0, 10);
  const defaultAsOf =
    todayStr >= periodStart && todayStr <= periodEnd ? todayStr : periodEnd;
  const asOfDate = params.asOfDate ?? defaultAsOf;

  const [
    { data: mess },
    { data: memberships },
    { data: mealRecords },
    { data: marketExpenses },
    { data: utilityBills },
    { data: utilityAllocations },
    { data: deposits },
    { data: customEvents },
    { data: eventMembers },
    { data: bazarSchedules },
    { count: pendingMealReqCount },
  ] = await Promise.all([
    supabase.from('mess_groups').select('*').eq('id', params.messId).maybeSingle(),
    supabase
      .from('mess_memberships')
      .select('*, profiles:user_id(id, full_name, email, phone, avatar_url)')
      .eq('mess_id', params.messId),
    supabase
      .from('meal_records')
      .select('*')
      .eq('mess_id', params.messId)
      .gte('meal_date', periodStart)
      .lte('meal_date', periodEnd),
    supabase
      .from('market_expenses')
      .select('*, expense_categories(*)')
      .eq('mess_id', params.messId)
      .gte('purchase_date', periodStart)
      .lte('purchase_date', periodEnd),
    supabase
      .from('utility_bills')
      .select('*')
      .eq('mess_id', params.messId)
      .eq('billing_year', year)
      .eq('billing_month', month),
    supabase.from('utility_allocations').select('*').eq('mess_id', params.messId),
    supabase
      .from('deposits')
      .select('*')
      .eq('mess_id', params.messId)
      .gte('deposit_date', periodStart)
      .lte('deposit_date', periodEnd),
    supabase
      .from('custom_events')
      .select('*')
      .eq('mess_id', params.messId)
      .gte('event_date', periodStart)
      .lte('event_date', periodEnd)
      .neq('status', 'cancelled'),
    supabase.from('event_members').select('*').eq('mess_id', params.messId),
    supabase
      .from('bazar_schedules')
      .select('*, profiles:assigned_member_id(full_name)')
      .eq('mess_id', params.messId)
      .gte('shopping_date', todayStr)
      .eq('completion_status', 'upcoming')
      .order('shopping_date', { ascending: true })
      .limit(1),
    supabase
      .from('meal_requests')
      .select('id', { count: 'exact', head: true })
      .eq('mess_id', params.messId)
      .eq('decision_status', 'pending'),
  ]);

  if (!mess) return null;

  const approvedMemberships = (memberships ?? []).filter(
    (m) => m.approval_status === 'approved' && m.membership_status === 'active'
  );
  const pendingMemberships = (memberships ?? []).filter((m) => m.approval_status === 'pending');

  const memberProfiles: MemberFinancialProfile[] = approvedMemberships.map((m) => ({
    memberId: m.user_id,
    fullName:
      (m.profiles as { full_name?: string } | null)?.full_name ?? 'Mess Member',
    joiningDate: m.joining_date ?? periodStart,
    billingStartDate: m.billing_start_date ?? m.joining_date ?? periodStart,
    isActive: true,
  }));

  const mealsInput: MealEntryInput[] = (mealRecords ?? []).map((r) => ({
    memberId: r.member_id,
    mealDate: r.meal_date,
    mealType: r.meal_type,
    status: r.status,
    mealCount: Number(r.meal_count),
  }));

  const expensesInput: ExpenseEntryInput[] = (marketExpenses ?? []).map((e) => ({
    id: e.id,
    categorySlug: e.expense_categories?.slug ?? 'other_groceries',
    isGas: Boolean(e.expense_categories?.is_gas),
    includeInMealPool: e.expense_categories?.include_in_meal_pool ?? true,
    totalPrice: Number(e.total_price),
    purchaseDate: e.purchase_date,
  }));

  const allocByBill = new Map<string, typeof utilityAllocations>();
  for (const a of utilityAllocations ?? []) {
    const list = allocByBill.get(a.utility_bill_id) ?? [];
    list.push(a);
    allocByBill.set(a.utility_bill_id, list);
  }

  const utilityInput: UtilityBillInput[] = (utilityBills ?? []).map((ub) => {
    const billAllocs = allocByBill.get(ub.id) ?? [];
    const eligibleIds =
      billAllocs.length > 0
        ? billAllocs.filter((a) => a.is_eligible).map((a) => a.member_id)
        : memberProfiles.map((m) => m.memberId);

    const customMap: Record<string, number> = {};
    for (const a of billAllocs) {
      customMap[a.member_id] = Number(a.allocated_amount);
    }

    return {
      id: ub.id,
      category: ub.category,
      title: ub.title,
      totalAmount: Number(ub.total_amount),
      allocationMethod: ub.allocation_method,
      eligibleMemberIds: eligibleIds,
      customAllocations: ub.allocation_method === 'custom' ? customMap : undefined,
    };
  });

  const depositsInput: DepositEntryInput[] = (deposits ?? []).map((d) => ({
    id: d.id,
    memberId: d.member_id,
    amount: Number(d.amount),
    depositDate: d.deposit_date,
    confirmationStatus: d.confirmation_status,
  }));

  const evMembersByEvent = new Map<string, Record<string, number>>();
  for (const em of eventMembers ?? []) {
    if (!em.is_eligible) continue;
    const map = evMembersByEvent.get(em.event_id) ?? {};
    map[em.member_id] = Number(em.required_contribution);
    evMembersByEvent.set(em.event_id, map);
  }

  const eventsInput: EventChargeInput[] = (customEvents ?? []).map((ce) => ({
    id: ce.id,
    title: ce.title,
    totalCost: Number(ce.total_cost),
    billingMethod: ce.billing_method,
    memberContributions: evMembersByEvent.get(ce.id) ?? {},
  }));

  const financials = calculateMessFinancials({
    members: memberProfiles,
    meals: mealsInput,
    expenses: expensesInput,
    utilityBills: utilityInput,
    deposits: depositsInput,
    events: eventsInput,
    asOfDate,
    mealBillingMethod: mess.meal_billing_method,
    fixedMealRate: mess.fixed_meal_rate,
    roundingPolicy: mess.rounding_policy,
  });

  const nextBazar = bazarSchedules?.[0];
  const upcomingShoppingDuty = nextBazar
    ? {
        shoppingDate: nextBazar.shopping_date,
        memberName:
          (nextBazar.profiles as { full_name?: string } | null)?.full_name ?? 'Assigned Member',
        responsibility: nextBazar.responsibility_title,
      }
    : null;

  const upcomingEventsCount = (customEvents ?? []).filter(
    (e) => e.event_date >= todayStr && e.status === 'upcoming'
  ).length;

  return {
    mess: mess as MessGroupRow,
    year,
    month,
    periodStart,
    periodEnd,
    asOfDate,
    activeMembersCount: approvedMemberships.length,
    pendingMembershipCount: pendingMemberships.length,
    pendingMealRequestCount: pendingMealReqCount ?? 0,
    upcomingShoppingDuty,
    upcomingEventsCount,
    financials,
  };
}
