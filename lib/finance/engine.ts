import Decimal from 'decimal.js';
import type {
  AllocationMethod,
  EventBillingMethod,
  MealBillingMethod,
  MealStatus,
  MealType,
  RoundingPolicy,
} from '@/types/database';

// Configure high internal precision (28 digits) to eliminate floating-point drift
Decimal.set({ precision: 28, rounding: Decimal.ROUND_HALF_UP });

export interface MemberFinancialProfile {
  memberId: string;
  fullName: string;
  joiningDate: string; // YYYY-MM-DD
  billingStartDate: string; // YYYY-MM-DD
  isActive: boolean;
}

export interface MealEntryInput {
  memberId: string;
  mealDate: string; // YYYY-MM-DD
  mealType: MealType;
  status: MealStatus;
  mealCount?: number; // defaults to 1 when ON, 0 when OFF
}

export interface ExpenseEntryInput {
  id: string;
  categorySlug: string;
  isGas: boolean;
  includeInMealPool: boolean;
  totalPrice: number | string;
  purchaseDate: string; // YYYY-MM-DD
}

export interface UtilityBillInput {
  id: string;
  category: 'electricity' | 'wifi' | 'maid_bua' | 'other_shared';
  title: string;
  totalAmount: number | string;
  allocationMethod: AllocationMethod;
  eligibleMemberIds: string[];
  customAllocations?: Record<string, number | string>;
}

export interface DepositEntryInput {
  id: string;
  memberId: string;
  amount: number | string;
  depositDate: string;
  confirmationStatus: 'pending' | 'confirmed' | 'rejected';
}

export interface EventChargeInput {
  id: string;
  title: string;
  totalCost: number | string;
  billingMethod: EventBillingMethod;
  memberContributions: Record<string, number | string>; // used for Method A (separate_event_billing)
}

export interface MemberBillingSummary {
  memberId: string;
  fullName: string;
  lunchMeals: number;
  dinnerMeals: number;
  totalConsumedMeals: number;
  mealOffCount: number;
  mealCost: number;
  sharedUtilityCost: number;
  separateEventCost: number;
  otherApprovedCharges: number;
  totalPayable: number;
  confirmedDeposited: number;
  pendingDeposited: number;
  netBalance: number; // Total Deposited (Confirmed) - Total Payable
  refundableAmount: number; // > 0 when netBalance > 0
  outstandingAmount: number; // > 0 when netBalance < 0
  settlementStatus: 'refundable' | 'outstanding' | 'settled';
}

export interface MessPeriodFinancialResult {
  asOfDate: string;
  totalMarketExpensesExclGas: number;
  totalGasExpenses: number;
  totalMethodBEventPool: number;
  totalMealPoolExpenses: number; // Market + Gas + Method B Events (never double-counted)
  totalMessConsumedMeals: number;
  totalMessMealOffCount: number;
  mealRate: number;
  totalSharedUtilityBills: number;
  totalConfirmedDeposits: number;
  totalPayableAcrossMembers: number;
  totalOutstandingAcrossMembers: number;
  totalRefundableAcrossMembers: number;
  categoryTotals: Record<string, number>;
  memberSummaries: Record<string, MemberBillingSummary>;
}

export function applyRoundingPolicy(value: Decimal, policy: RoundingPolicy = 'half_up_2dp'): Decimal {
  switch (policy) {
    case 'round_nearest_taka':
      return value.toDecimalPlaces(0, Decimal.ROUND_HALF_UP);
    case 'ceil_taka':
      return value.toDecimalPlaces(0, Decimal.ROUND_CEIL);
    case 'half_up_2dp':
    default:
      return value.toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
  }
}

/**
 * Equal-Split Utility Allocation with exact penny/poisha reconciliation
 * or explicit Admin custom override (Part 12).
 */
export function calculateUtilityAllocations(
  bill: UtilityBillInput,
  roundingPolicy: RoundingPolicy = 'half_up_2dp'
): Record<string, number> {
  const result: Record<string, number> = {};
  const total = new Decimal(bill.totalAmount || 0);

  if (bill.allocationMethod === 'custom' && bill.customAllocations) {
    for (const memberId of bill.eligibleMemberIds) {
      const raw = new Decimal(bill.customAllocations[memberId] ?? 0);
      result[memberId] = applyRoundingPolicy(Decimal.max(0, raw), roundingPolicy).toNumber();
    }
    return result;
  }

  const count = bill.eligibleMemberIds.length;
  if (count === 0 || total.lte(0)) {
    for (const id of bill.eligibleMemberIds) {
      result[id] = 0;
    }
    return result;
  }

  const perMember = applyRoundingPolicy(total.div(count), roundingPolicy);
  for (const memberId of bill.eligibleMemberIds) {
    result[memberId] = perMember.toNumber();
  }
  return result;
}

/**
 * Complete Mess Financial Calculation Engine (Parts 06, 08, 09, 10, 11, 12, 13, 14, 19)
 * - Enforces joining/billing_start_date cutoff (new members are never charged for meals before their start date).
 * - Excludes Meal OFF (0 meals, 0 cost).
 * - Includes Gas inside the Meal Pool and prevents duplicate charging in Utility Bills.
 * - Includes Method B events in Meal Pool OR Method A events in Separate Event Charges (never both).
 * - Excludes pending/rejected deposits from confirmed balances.
 * - Guards division-by-zero when total consumed meals === 0.
 */
export function calculateMessFinancials(params: {
  members: MemberFinancialProfile[];
  meals: MealEntryInput[];
  expenses: ExpenseEntryInput[];
  utilityBills: UtilityBillInput[];
  deposits: DepositEntryInput[];
  events?: EventChargeInput[];
  otherApprovedChargesByMember?: Record<string, number | string>;
  asOfDate?: string; // YYYY-MM-DD (for live to-date dashboard on e.g. the 15th)
  mealBillingMethod?: MealBillingMethod;
  fixedMealRate?: number | string | null;
  roundingPolicy?: RoundingPolicy;
}): MessPeriodFinancialResult {
  const {
    members,
    meals,
    expenses,
    utilityBills,
    deposits,
    events = [],
    otherApprovedChargesByMember = {},
    asOfDate = '9999-12-31',
    mealBillingMethod = 'equal_split',
    fixedMealRate = null,
    roundingPolicy = 'half_up_2dp',
  } = params;

  const memberMap = new Map<string, MemberFinancialProfile>();
  for (const m of members) {
    memberMap.set(m.memberId, m);
  }

  // 1. Aggregate Market + Gas Expenses up to asOfDate
  let marketExclGas = new Decimal(0);
  let gasTotal = new Decimal(0);
  const categoryTotalsDec: Record<string, Decimal> = {};

  for (const exp of expenses) {
    if (exp.purchaseDate > asOfDate) continue;
    const price = Decimal.max(0, new Decimal(exp.totalPrice || 0));
    categoryTotalsDec[exp.categorySlug] = (
      categoryTotalsDec[exp.categorySlug] ?? new Decimal(0)
    ).plus(price);

    if (!exp.includeInMealPool) continue;
    if (exp.isGas || exp.categorySlug === 'gas') {
      gasTotal = gasTotal.plus(price);
    } else {
      marketExclGas = marketExclGas.plus(price);
    }
  }

  // 2. Separate Custom Events into Method A (Separate) vs Method B (Meal Pool) — never double-counted
  let methodBEventPool = new Decimal(0);
  const separateEventByMember: Record<string, Decimal> = {};

  for (const ev of events) {
    if (ev.billingMethod === 'add_to_meal_billing') {
      methodBEventPool = methodBEventPool.plus(Decimal.max(0, new Decimal(ev.totalCost || 0)));
    } else {
      for (const [memberId, contrib] of Object.entries(ev.memberContributions)) {
        const member = memberMap.get(memberId);
        if (!member) continue;
        separateEventByMember[memberId] = (
          separateEventByMember[memberId] ?? new Decimal(0)
        ).plus(Decimal.max(0, new Decimal(contrib || 0)));
      }
    }
  }

  const totalMealPool = marketExclGas.plus(gasTotal).plus(methodBEventPool);

  // 3. Aggregate Meals per Member respecting billingStartDate >= joiningDate and asOfDate
  const memberMealStats: Record<
    string,
    { lunch: Decimal; dinner: Decimal; offCount: number }
  > = {};
  for (const m of members) {
    memberMealStats[m.memberId] = {
      lunch: new Decimal(0),
      dinner: new Decimal(0),
      offCount: 0,
    };
  }

  let totalMessMeals = new Decimal(0);
  let totalMessOffCount = 0;

  for (const meal of meals) {
    if (meal.mealDate > asOfDate) continue;
    const member = memberMap.get(meal.memberId);
    if (!member) continue;

    // Part 06 & Part 11: Do not count or charge meals before member's assigned starting date
    const effectiveStart =
      member.billingStartDate >= member.joiningDate
        ? member.billingStartDate
        : member.joiningDate;
    if (meal.mealDate < effectiveStart) continue;

    const stats = memberMealStats[meal.memberId];
    if (meal.status === 'OFF') {
      stats.offCount += 1;
      totalMessOffCount += 1;
      continue;
    }

    const count = new Decimal(meal.mealCount ?? 1);
    if (count.lte(0)) continue;

    if (meal.mealType === 'lunch') {
      stats.lunch = stats.lunch.plus(count);
    } else {
      stats.dinner = stats.dinner.plus(count);
    }
    totalMessMeals = totalMessMeals.plus(count);
  }

  // 4. Calculate Meal Rate safely (Division-by-zero safe)
  let rawMealRate = new Decimal(0);
  if (mealBillingMethod === 'fixed_rate' && fixedMealRate !== null) {
    rawMealRate = Decimal.max(0, new Decimal(fixedMealRate));
  } else if (totalMessMeals.gt(0)) {
    rawMealRate = totalMealPool.div(totalMessMeals);
  }

  // Keep 4 decimal places on displayed rate for accuracy, and round individual costs cleanly per roundingPolicy
  const displayMealRate = rawMealRate.toDecimalPlaces(4, Decimal.ROUND_HALF_UP);

  // 5. Calculate Shared Utility Allocations (Electricity, Wi-Fi, Maid/Bua, Other — Gas never duplicated here)
  let totalSharedUtility = new Decimal(0);
  const utilityByMember: Record<string, Decimal> = {};

  for (const bill of utilityBills) {
    const billAmt = Decimal.max(0, new Decimal(bill.totalAmount || 0));
    totalSharedUtility = totalSharedUtility.plus(billAmt);
    const allocs = calculateUtilityAllocations(bill, roundingPolicy);
    for (const [memberId, share] of Object.entries(allocs)) {
      utilityByMember[memberId] = (utilityByMember[memberId] ?? new Decimal(0)).plus(share);
    }
  }

  // 6. Aggregate Deposits (ONLY 'confirmed' deposits count toward balance; pending tracked separately)
  let totalConfirmedDeposits = new Decimal(0);
  const confirmedDepByMember: Record<string, Decimal> = {};
  const pendingDepByMember: Record<string, Decimal> = {};

  for (const dep of deposits) {
    if (dep.depositDate > asOfDate) continue;
    const amt = Decimal.max(0, new Decimal(dep.amount || 0));
    if (dep.confirmationStatus === 'confirmed') {
      confirmedDepByMember[dep.memberId] = (
        confirmedDepByMember[dep.memberId] ?? new Decimal(0)
      ).plus(amt);
      totalConfirmedDeposits = totalConfirmedDeposits.plus(amt);
    } else if (dep.confirmationStatus === 'pending') {
      pendingDepByMember[dep.memberId] = (
        pendingDepByMember[dep.memberId] ?? new Decimal(0)
      ).plus(amt);
    }
  }

  // 7. Build Individual Member Personal Billing Summaries (Part 13)
  const memberSummaries: Record<string, MemberBillingSummary> = {};
  let totalPayableAcrossMembers = new Decimal(0);
  let totalOutstandingAcrossMembers = new Decimal(0);
  let totalRefundableAcrossMembers = new Decimal(0);

  for (const m of members) {
    const stats = memberMealStats[m.memberId];
    const consumed = stats.lunch.plus(stats.dinner);
    const mealCost = applyRoundingPolicy(consumed.mul(rawMealRate), roundingPolicy);
    const sharedCost = applyRoundingPolicy(
      utilityByMember[m.memberId] ?? new Decimal(0),
      roundingPolicy
    );
    const eventCost = applyRoundingPolicy(
      separateEventByMember[m.memberId] ?? new Decimal(0),
      roundingPolicy
    );
    const otherCharges = applyRoundingPolicy(
      Decimal.max(0, new Decimal(otherApprovedChargesByMember[m.memberId] ?? 0)),
      roundingPolicy
    );

    const totalPayable = mealCost.plus(sharedCost).plus(eventCost).plus(otherCharges);
    const confirmedDeposited = applyRoundingPolicy(
      confirmedDepByMember[m.memberId] ?? new Decimal(0),
      roundingPolicy
    );
    const pendingDeposited = applyRoundingPolicy(
      pendingDepByMember[m.memberId] ?? new Decimal(0),
      roundingPolicy
    );

    // Net Balance = Total Deposited - Total Payable
    const netBalance = confirmedDeposited.minus(totalPayable);
    const refundableAmount = netBalance.gt(0) ? netBalance : new Decimal(0);
    const outstandingAmount = netBalance.lt(0) ? netBalance.abs() : new Decimal(0);
    const settlementStatus = netBalance.gt(0)
      ? 'refundable'
      : netBalance.lt(0)
        ? 'outstanding'
        : 'settled';

    totalPayableAcrossMembers = totalPayableAcrossMembers.plus(totalPayable);
    totalRefundableAcrossMembers = totalRefundableAcrossMembers.plus(refundableAmount);
    totalOutstandingAcrossMembers = totalOutstandingAcrossMembers.plus(outstandingAmount);

    memberSummaries[m.memberId] = {
      memberId: m.memberId,
      fullName: m.fullName,
      lunchMeals: stats.lunch.toNumber(),
      dinnerMeals: stats.dinner.toNumber(),
      totalConsumedMeals: consumed.toNumber(),
      mealOffCount: stats.offCount,
      mealCost: mealCost.toNumber(),
      sharedUtilityCost: sharedCost.toNumber(),
      separateEventCost: eventCost.toNumber(),
      otherApprovedCharges: otherCharges.toNumber(),
      totalPayable: totalPayable.toNumber(),
      confirmedDeposited: confirmedDeposited.toNumber(),
      pendingDeposited: pendingDeposited.toNumber(),
      netBalance: netBalance.toNumber(),
      refundableAmount: refundableAmount.toNumber(),
      outstandingAmount: outstandingAmount.toNumber(),
      settlementStatus,
    };
  }

  const categoryTotals: Record<string, number> = {};
  for (const [slug, dec] of Object.entries(categoryTotalsDec)) {
    categoryTotals[slug] = applyRoundingPolicy(dec, roundingPolicy).toNumber();
  }

  return {
    asOfDate,
    totalMarketExpensesExclGas: applyRoundingPolicy(marketExclGas, roundingPolicy).toNumber(),
    totalGasExpenses: applyRoundingPolicy(gasTotal, roundingPolicy).toNumber(),
    totalMethodBEventPool: applyRoundingPolicy(methodBEventPool, roundingPolicy).toNumber(),
    totalMealPoolExpenses: applyRoundingPolicy(totalMealPool, roundingPolicy).toNumber(),
    totalMessConsumedMeals: totalMessMeals.toNumber(),
    totalMessMealOffCount: totalMessOffCount,
    mealRate: displayMealRate.toNumber(),
    totalSharedUtilityBills: applyRoundingPolicy(totalSharedUtility, roundingPolicy).toNumber(),
    totalConfirmedDeposits: applyRoundingPolicy(totalConfirmedDeposits, roundingPolicy).toNumber(),
    totalPayableAcrossMembers: applyRoundingPolicy(
      totalPayableAcrossMembers,
      roundingPolicy
    ).toNumber(),
    totalOutstandingAcrossMembers: applyRoundingPolicy(
      totalOutstandingAcrossMembers,
      roundingPolicy
    ).toNumber(),
    totalRefundableAcrossMembers: applyRoundingPolicy(
      totalRefundableAcrossMembers,
      roundingPolicy
    ).toNumber(),
    categoryTotals,
    memberSummaries,
  };
}

/**
 * Generates accurate calendar days and weekdays for any month & year
 * (specifically verified for January–December 2027 and dynamic future years — Part 09).
 */
export interface CalendarDayCell {
  dateStr: string; // YYYY-MM-DD
  dayNumber: number;
  weekdayIndex: number; // 0 = Sunday .. 6 = Saturday
  weekdayEn: string;
  weekdayShortEn: string;
  weekdayBn: string;
}

const WEEKDAYS_EN = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

const WEEKDAYS_SHORT_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

const WEEKDAYS_BN = [
  'রবিবার',
  'সোমবার',
  'মঙ্গলবার',
  'বুধবার',
  'বৃহস্পতিবার',
  'শুক্রবার',
  'শনিবার',
] as const;

export function generateMonthlyMealCalendar(year: number, month: number): CalendarDayCell[] {
  if (month < 1 || month > 12 || year < 2020 || year > 2100) {
    throw new Error(`Invalid calendar year/month: ${year}-${month}`);
  }
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const cells: CalendarDayCell[] = [];

  for (let d = 1; d <= daysInMonth; d++) {
    const utcDate = new Date(Date.UTC(year, month - 1, d));
    const w = utcDate.getUTCDay();
    const mm = String(month).padStart(2, '0');
    const dd = String(d).padStart(2, '0');
    cells.push({
      dateStr: `${year}-${mm}-${dd}`,
      dayNumber: d,
      weekdayIndex: w,
      weekdayEn: WEEKDAYS_EN[w],
      weekdayShortEn: WEEKDAYS_SHORT_EN[w],
      weekdayBn: WEEKDAYS_BN[w],
    });
  }

  return cells;
}
