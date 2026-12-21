import { describe, expect, it } from 'vitest';
import {
  calculateMessFinancials,
  generateMonthlyMealCalendar,
} from '@/lib/finance/engine';

describe('Financial Calculation Engine & 2027 Calendar Verification', () => {
  it('computes exact Equal Split Meal Rate including Gas and excludes Meal OFF (Part 11 spec example)', () => {
    const members = [
      {
        memberId: 'm1',
        fullName: 'Rafiul',
        joiningDate: '2027-01-01',
        billingStartDate: '2027-01-01',
        isActive: true,
      },
      {
        memberId: 'm2',
        fullName: 'Nazmul',
        joiningDate: '2027-01-01',
        billingStartDate: '2027-01-01',
        isActive: true,
      },
    ];

    const expenses = [
      {
        id: 'e1',
        categorySlug: 'chicken',
        isGas: false,
        includeInMealPool: true,
        totalPrice: 10500,
        purchaseDate: '2027-01-05',
      },
      {
        id: 'e2',
        categorySlug: 'gas',
        isGas: true,
        includeInMealPool: true,
        totalPrice: 1500,
        purchaseDate: '2027-01-06',
      },
    ];

    // Total meal expenses = 12,000; Total consumed meals = 40 + 160 = 200 -> Rate = 60
    const meals = [
      {
        memberId: 'm1',
        mealDate: '2027-01-10',
        mealType: 'lunch' as const,
        status: 'ON' as const,
        mealCount: 40,
      },
      {
        memberId: 'm1',
        mealDate: '2027-01-11',
        mealType: 'dinner' as const,
        status: 'OFF' as const,
      },
      {
        memberId: 'm2',
        mealDate: '2027-01-10',
        mealType: 'lunch' as const,
        status: 'ON' as const,
        mealCount: 160,
      },
    ];

    const result = calculateMessFinancials({
      members,
      meals,
      expenses,
      utilityBills: [],
      deposits: [
        {
          id: 'd1',
          memberId: 'm1',
          amount: 3500,
          depositDate: '2027-01-02',
          confirmationStatus: 'confirmed',
        },
        {
          id: 'd2',
          memberId: 'm1',
          amount: 9999,
          depositDate: '2027-01-03',
          confirmationStatus: 'pending', // Pending MUST NOT be added to confirmed balance
        },
      ],
    });

    expect(result.totalMarketExpensesExclGas).toBe(10500);
    expect(result.totalGasExpenses).toBe(1500);
    expect(result.totalMealPoolExpenses).toBe(12000);
    expect(result.totalMessConsumedMeals).toBe(200);
    expect(result.mealRate).toBe(60);

    const m1 = result.memberSummaries['m1'];
    expect(m1.totalConsumedMeals).toBe(40);
    expect(m1.mealOffCount).toBe(1);
    expect(m1.mealCost).toBe(2400);
    expect(m1.confirmedDeposited).toBe(3500);
    expect(m1.pendingDeposited).toBe(9999);
    expect(m1.refundableAmount).toBe(1100);
    expect(m1.settlementStatus).toBe('refundable');
  });

  it('never charges a new member for meals prior to their billing_start_date and handles 0 meals without NaN', () => {
    const members = [
      {
        memberId: 'late-joiner',
        fullName: 'Tanvir',
        joiningDate: '2027-02-15',
        billingStartDate: '2027-02-15',
        isActive: true,
      },
    ];

    const meals = [
      {
        memberId: 'late-joiner',
        mealDate: '2027-02-10', // Before joining date! Must be ignored.
        mealType: 'lunch' as const,
        status: 'ON' as const,
        mealCount: 1,
      },
    ];

    const result = calculateMessFinancials({
      members,
      meals,
      expenses: [
        {
          id: 'e1',
          categorySlug: 'rice',
          isGas: false,
          includeInMealPool: true,
          totalPrice: 2000,
          purchaseDate: '2027-02-05',
        },
      ],
      utilityBills: [],
      deposits: [],
    });

    expect(result.totalMessConsumedMeals).toBe(0);
    expect(result.mealRate).toBe(0); // Safe division by zero guard
    expect(result.memberSummaries['late-joiner'].mealCost).toBe(0);
  });

  it('splits Shared Utility Bills equally (৳2,000 / 10 = ৳200) and never double-counts Method A vs Method B events', () => {
    const members = Array.from({ length: 10 }, (_, idx) => ({
      memberId: `u${idx + 1}`,
      fullName: `Member ${idx + 1}`,
      joiningDate: '2027-03-01',
      billingStartDate: '2027-03-01',
      isActive: true,
    }));

    const result = calculateMessFinancials({
      members,
      meals: members.map((m) => ({
        memberId: m.memberId,
        mealDate: '2027-03-01',
        mealType: 'lunch' as const,
        status: 'ON' as const,
        mealCount: 10,
      })),
      expenses: [],
      utilityBills: [
        {
          id: 'ub1',
          category: 'electricity',
          title: 'DESCO March 2027',
          totalAmount: 2000,
          allocationMethod: 'equal_split',
          eligibleMemberIds: members.map((m) => m.memberId),
        },
      ],
      deposits: [],
      events: [
        {
          id: 'evA',
          title: 'Annual Picnic (Separate)',
          totalCost: 5000,
          billingMethod: 'separate_event_billing',
          memberContributions: { u1: 500 },
        },
        {
          id: 'evB',
          title: 'Special Feast (In Meal Pool)',
          totalCost: 1000,
          billingMethod: 'add_to_meal_billing',
          memberContributions: { u1: 999 }, // Ignored when Method B is selected so it is never double-charged!
        },
      ],
    });

    expect(result.memberSummaries['u1'].sharedUtilityCost).toBe(200);
    expect(result.memberSummaries['u1'].separateEventCost).toBe(500);
    expect(result.totalMethodBEventPool).toBe(1000);
    expect(result.mealRate).toBe(10); // 1000 pool / 100 total meals = 10
    expect(result.memberSummaries['u1'].mealCost).toBe(100);
    expect(result.memberSummaries['u1'].totalPayable).toBe(800); // 100 meal + 200 utility + 500 separate event
  });

  it('generates exact dates and weekdays for January–December 2027 (Part 09)', () => {
    const jan2027 = generateMonthlyMealCalendar(2027, 1);
    expect(jan2027).toHaveLength(31);
    // Jan 1, 2027 is Friday
    expect(jan2027[0].dateStr).toBe('2027-01-01');
    expect(jan2027[0].weekdayEn).toBe('Friday');
    expect(jan2027[0].weekdayBn).toBe('শুক্রবার');

    const feb2027 = generateMonthlyMealCalendar(2027, 2);
    expect(feb2027).toHaveLength(28); // 2027 is not a leap year

    const dec2027 = generateMonthlyMealCalendar(2027, 12);
    expect(dec2027).toHaveLength(31);
    // Dec 31, 2027 is Friday
    expect(dec2027[30].dateStr).toBe('2027-12-31');
    expect(dec2027[30].weekdayEn).toBe('Friday');
  });
});
