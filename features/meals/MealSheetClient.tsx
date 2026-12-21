'use client';

import React, { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, ChevronLeft, ChevronRight, Send, X } from 'lucide-react';
import { useAppPreferences } from '@/components/providers/AppPreferencesProvider';
import { generateMonthlyMealCalendar } from '@/lib/finance/engine';
import { toBengaliDigits } from '@/lib/utils';

export interface SheetMember {
  userId: string;
  fullName: string;
  billingStartDate: string;
  defaultStatus: 'ON' | 'OFF';
}

export interface SheetMealCell {
  memberId: string;
  mealDate: string;
  mealType: 'lunch' | 'dinner';
  status: 'ON' | 'OFF';
}

export interface UserMealRequestHistory {
  id: string;
  mealDate: string;
  mealType: 'lunch' | 'dinner' | 'both';
  requestedStatus: 'ON' | 'OFF';
  decisionStatus: string;
  reason: string | null;
}

export interface MealSheetClientProps {
  messId: string;
  currentUserId: string;
  isMessAdmin: boolean;
  initialYear: number;
  initialMonth: number;
  members: SheetMember[];
  mealRecords: SheetMealCell[];
  myRequests: UserMealRequestHistory[];
}

const MONTH_NAMES_EN = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const MONTH_NAMES_BN = [
  'জানুয়ারি',
  'ফেব্রুয়ারি',
  'মার্চ',
  'এপ্রিল',
  'মে',
  'জুন',
  'জুলাই',
  'আগস্ট',
  'সেপ্টেম্বর',
  'অক্টোবর',
  'নভেম্বর',
  'ডিসেম্বর',
];

export function MealSheetClient({
  messId,
  isMessAdmin,
  initialYear,
  initialMonth,
  members,
  mealRecords,
  myRequests,
}: MealSheetClientProps) {
  const router = useRouter();
  const { lang, t, triggerSound } = useAppPreferences();

  const [year, setYear] = useState(initialYear);
  const [month, setMonth] = useState(initialMonth);

  // Meal OFF Request Form
  const [reqDate, setReqDate] = useState(
    `${initialYear}-${String(initialMonth).padStart(2, '0')}-01`
  );
  const [reqMealType, setReqMealType] = useState<'lunch' | 'dinner' | 'both'>('dinner');
  const [reqStatus, setReqStatus] = useState<'OFF' | 'ON'>('OFF');
  const [reqReason, setReqReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const calendarDays = useMemo(() => generateMonthlyMealCalendar(year, month), [year, month]);

  const recordMap = useMemo(() => {
    const map = new Map<string, 'ON' | 'OFF'>();
    for (const r of mealRecords) {
      map.set(`${r.memberId}:${r.mealDate}:${r.mealType}`, r.status);
    }
    return map;
  }, [mealRecords]);

  function navigatePeriod(nextYear: number, nextMonth: number) {
    triggerSound('click');
    setYear(nextYear);
    setMonth(nextMonth);
    router.push(`/meals?year=${nextYear}&month=${nextMonth}`);
  }

  function handlePrevMonth() {
    if (month === 1) navigatePeriod(year - 1, 12);
    else navigatePeriod(year, month - 1);
  }

  function handleNextMonth() {
    if (month === 12) navigatePeriod(year + 1, 1);
    else navigatePeriod(year, month + 1);
  }

  async function handleAdminToggle(
    memberId: string,
    mealDate: string,
    mealType: 'lunch' | 'dinner',
    currentStatus: 'ON' | 'OFF'
  ) {
    if (!isMessAdmin) return;
    const nextStatus = currentStatus === 'ON' ? 'OFF' : 'ON';
    triggerSound(nextStatus === 'ON' ? 'meal_on' : 'meal_off');
    const res = await fetch('/api/meals/toggle', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messId,
        memberId,
        mealDate,
        mealType,
        status: nextStatus,
      }),
    });
    if (res.ok) {
      router.refresh();
    }
  }

  async function handleSubmitMealRequest(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setMsg(null);
    try {
      const res = await fetch('/api/meals/requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messId,
          mealDate: reqDate,
          mealType: reqMealType,
          requestedStatus: reqStatus,
          reason: reqReason,
        }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) throw new Error(json.error ?? 'Failed to submit request');
      triggerSound('request_submitted');
      setReqReason('');
      setMsg(
        lang === 'bn'
          ? 'আপনার Meal OFF/ON রিকোয়েস্ট অ্যাডমিনের কাছে পাঠানো হয়েছে!'
          : 'Your Meal OFF/ON request has been submitted to the Admin!'
      );
      router.refresh();
    } catch (err) {
      triggerSound('error');
      setMsg(err instanceof Error ? err.message : 'Error');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Top Month & Year Selector (Includes Quick Jump to 2027 Jan-Dec + Dynamic Years) */}
      <div className="glass-card rounded-3xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-white">{t.meals.title}</h1>
          <p className="text-xs text-slate-400 mt-1">
            {lang === 'bn'
              ? 'সবুজ টিক (✓) = Meal ON (১ মিল গণনা হবে) • লাল ক্রস (✕) = Meal OFF (০ মিল, কোনো চার্জ নেই)'
              : 'Green Check (✓) = Meal ON (1 Meal counted) • Red Cross (✕) = Meal OFF (0 Meal, zero charge)'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handlePrevMonth}
            className="p-2 rounded-xl bg-slate-900 border border-slate-700 text-slate-200 hover:bg-slate-800"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <select
            value={month}
            onChange={(e) => navigatePeriod(year, Number(e.target.value))}
            className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs font-bold text-white"
          >
            {MONTH_NAMES_EN.map((mName, idx) => (
              <option key={mName} value={idx + 1}>
                {lang === 'bn' ? MONTH_NAMES_BN[idx] : mName}
              </option>
            ))}
          </select>

          <select
            value={year}
            onChange={(e) => navigatePeriod(Number(e.target.value), month)}
            className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs font-bold text-sky-300"
          >
            {[2026, 2027, 2028, 2029, 2030].map((yr) => (
              <option key={yr} value={yr}>
                {lang === 'bn' ? toBengaliDigits(yr) : yr}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleNextMonth}
            className="p-2 rounded-xl bg-slate-900 border border-slate-700 text-slate-200 hover:bg-slate-800"
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => navigatePeriod(2027, 1)}
            className="px-3 py-2 rounded-xl text-xs font-semibold bg-sky-500/15 text-sky-300 border border-sky-400/30 hover:bg-sky-500/25"
          >
            {lang === 'bn' ? '২০২৭ ক্যালেন্ডার' : '2027 Sheet'}
          </button>
        </div>
      </div>

      {/* Meal OFF Request Card for Residents */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <form
          onSubmit={handleSubmitMealRequest}
          className="glass-card rounded-3xl p-6 space-y-4 lg:col-span-1"
        >
          <h2 className="text-base font-extrabold text-white">{t.meals.requestOffTitle}</h2>
          {msg && (
            <p className="text-xs p-2.5 rounded-xl bg-sky-500/15 border border-sky-400/30 text-sky-200">
              {msg}
            </p>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1">{t.meals.selectDate}</label>
              <input
                type="date"
                required
                value={reqDate}
                onChange={(e) => setReqDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Status</label>
              <select
                value={reqStatus}
                onChange={(e) => setReqStatus(e.target.value as 'OFF' | 'ON')}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
              >
                <option value="OFF">Meal OFF</option>
                <option value="ON">Meal ON</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1">{t.meals.selectMealType}</label>
            <select
              value={reqMealType}
              onChange={(e) => setReqMealType(e.target.value as 'lunch' | 'dinner' | 'both')}
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
            >
              <option value="lunch">{t.meals.lunch}</option>
              <option value="dinner">{t.meals.dinner}</option>
              <option value="both">{t.meals.bothMeals}</option>
            </select>
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1">{t.meals.reasonOptional}</label>
            <input
              type="text"
              value={reqReason}
              onChange={(e) => setReqReason(e.target.value)}
              placeholder={lang === 'bn' ? 'যেমন: বাসায় যাব' : 'e.g., Visiting home'}
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold text-white btn-glossy"
          >
            <Send className="w-3.5 h-3.5" />
            {t.meals.submitRequest}
          </button>
        </form>

        {/* User Request Status History */}
        <div className="glass-card rounded-3xl p-6 lg:col-span-2">
          <h2 className="text-base font-extrabold text-white mb-3">
            {lang === 'bn' ? 'আমার সাম্প্রতিক Meal OFF/ON রিকোয়েস্ট ইতিহাস' : 'My Recent Meal Requests'}
          </h2>
          {myRequests.length === 0 ? (
            <p className="text-xs text-slate-400">
              {lang === 'bn' ? 'এখনও কোনো রিকোয়েস্ট পাঠানো হয়নি।' : 'No meal requests submitted yet.'}
            </p>
          ) : (
            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
              {myRequests.map((r) => (
                <div
                  key={r.id}
                  className="p-3 rounded-2xl bg-slate-900/70 border border-slate-800 flex items-center justify-between text-xs"
                >
                  <div>
                    <span className="font-bold text-white">{r.mealDate}</span> •{' '}
                    <span className="uppercase text-sky-300">{r.mealType}</span> →{' '}
                    <span className="font-semibold">Meal {r.requestedStatus}</span>
                    {r.reason && <span className="text-slate-400"> ({r.reason})</span>}
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase ${
                      r.decisionStatus === 'approved'
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : r.decisionStatus === 'rejected'
                          ? 'bg-rose-500/20 text-rose-300'
                          : 'bg-amber-500/20 text-amber-300'
                    }`}
                  >
                    {r.decisionStatus}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Multi-Member Calendar Meal Sheet Grid (Supports 8–10+ members comfortably with sticky Date/Weekday column) */}
      <div className="glass-card rounded-3xl p-4 sm:p-6 overflow-hidden">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-base font-extrabold text-white">
            {lang === 'bn'
              ? `${MONTH_NAMES_BN[month - 1]} ${toBengaliDigits(year)} — পূর্ণাঙ্গ মেস মিল শীট`
              : `${MONTH_NAMES_EN[month - 1]} ${year} — Official Mess Meal Sheet`}
          </h2>
          {isMessAdmin && (
            <span className="text-[11px] text-amber-300 font-semibold">
              {lang === 'bn'
                ? 'অ্যাডমিন মোড: যেকোনো সেলে ক্লিক করে সরাসরি Meal ON/OFF পরিবর্তন করুন'
                : 'Admin Mode: Click any Lunch/Dinner badge to toggle Meal ON / Meal OFF'}
            </span>
          )}
        </div>

        <div className="overflow-x-auto rounded-2xl border border-slate-800">
          <table className="min-w-full text-xs border-collapse">
            <thead className="bg-slate-900/95">
              <tr>
                <th className="sticky left-0 z-20 bg-slate-900 px-3 py-3 text-left font-bold text-slate-300 border-b border-r border-slate-800 min-w-[132px]">
                  {lang === 'bn' ? 'তারিখ ও বার' : 'Date & Day'}
                </th>
                {members.map((m) => (
                  <th
                    key={m.userId}
                    className="px-3 py-3 text-center font-bold text-slate-200 border-b border-r border-slate-800 min-w-[116px]"
                  >
                    <div className="truncate max-w-[110px] mx-auto">{m.fullName}</div>
                    <div className="text-[10px] font-normal text-slate-400 mt-0.5">L / D</div>
                  </th>
                ))}
                <th className="px-3 py-3 text-center font-bold text-sky-300 border-b border-slate-800 min-w-[84px]">
                  {lang === 'bn' ? 'মোট মিল' : 'Day Total'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {calendarDays.map((day) => {
                let dayTotal = 0;

                return (
                  <tr key={day.dateStr} className="hover:bg-slate-900/40">
                    <td className="sticky left-0 z-10 bg-slate-950/95 px-3 py-2.5 border-r border-slate-800 font-medium">
                      <div className="text-white font-bold">
                        {lang === 'bn' ? toBengaliDigits(day.dateStr) : day.dateStr}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {lang === 'bn' ? day.weekdayBn : day.weekdayEn}
                      </div>
                    </td>

                    {members.map((m) => {
                      const beforeJoin = day.dateStr < m.billingStartDate;
                      const lunchStatus: 'ON' | 'OFF' = beforeJoin
                        ? 'OFF'
                        : recordMap.get(`${m.userId}:${day.dateStr}:lunch`) ?? m.defaultStatus;
                      const dinnerStatus: 'ON' | 'OFF' = beforeJoin
                        ? 'OFF'
                        : recordMap.get(`${m.userId}:${day.dateStr}:dinner`) ?? m.defaultStatus;

                      if (!beforeJoin) {
                        if (lunchStatus === 'ON') dayTotal += 1;
                        if (dinnerStatus === 'ON') dayTotal += 1;
                      }

                      return (
                        <td
                          key={m.userId}
                          className="px-2 py-2 text-center border-r border-slate-800/60"
                        >
                          {beforeJoin ? (
                            <span
                              className="text-[10px] text-slate-600"
                              title={`Joined ${m.billingStartDate}`}
                            >
                              Not Joined
                            </span>
                          ) : (
                            <div className="inline-flex items-center gap-1.5">
                              {/* Lunch Cell: Green check for ON, Red cross for OFF */}
                              <button
                                type="button"
                                disabled={!isMessAdmin}
                                onClick={() =>
                                  handleAdminToggle(m.userId, day.dateStr, 'lunch', lunchStatus)
                                }
                                title={`Lunch: Meal ${lunchStatus}`}
                                className={`w-7 h-7 rounded-lg inline-flex items-center justify-center border transition ${
                                  lunchStatus === 'ON'
                                    ? 'bg-emerald-500/20 border-emerald-500/45 text-emerald-400'
                                    : 'bg-rose-500/20 border-rose-500/45 text-rose-400'
                                } ${isMessAdmin ? 'cursor-pointer hover:scale-105' : 'cursor-default'}`}
                              >
                                {lunchStatus === 'ON' ? (
                                  <Check className="w-3.5 h-3.5 stroke-[3]" />
                                ) : (
                                  <X className="w-3.5 h-3.5 stroke-[3]" />
                                )}
                              </button>

                              {/* Dinner Cell: Green check for ON, Red cross for OFF */}
                              <button
                                type="button"
                                disabled={!isMessAdmin}
                                onClick={() =>
                                  handleAdminToggle(m.userId, day.dateStr, 'dinner', dinnerStatus)
                                }
                                title={`Dinner: Meal ${dinnerStatus}`}
                                className={`w-7 h-7 rounded-lg inline-flex items-center justify-center border transition ${
                                  dinnerStatus === 'ON'
                                    ? 'bg-emerald-500/20 border-emerald-500/45 text-emerald-400'
                                    : 'bg-rose-500/20 border-rose-500/45 text-rose-400'
                                } ${isMessAdmin ? 'cursor-pointer hover:scale-105' : 'cursor-default'}`}
                              >
                                {dinnerStatus === 'ON' ? (
                                  <Check className="w-3.5 h-3.5 stroke-[3]" />
                                ) : (
                                  <X className="w-3.5 h-3.5 stroke-[3]" />
                                )}
                              </button>
                            </div>
                          )}
                        </td>
                      );
                    })}

                    <td className="px-3 py-2 text-center font-extrabold text-sky-300">
                      {lang === 'bn' ? toBengaliDigits(dayTotal) : dayTotal}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
