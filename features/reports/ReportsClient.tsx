'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, FileBarChart2, TrendingDown, TrendingUp } from 'lucide-react';
import { useAppPreferences } from '@/components/providers/AppPreferencesProvider';
import { formatBDT } from '@/lib/utils';
import type { MessPeriodFinancialResult } from '@/lib/finance/engine';

export interface AnnualMonthPoint {
  monthLabel: string;
  marketAndGas: number;
  sharedUtilities: number;
  mealRate: number;
  totalMeals: number;
}

export interface ReportsClientProps {
  year: number;
  month: number;
  isCurrentMonthIncomplete: boolean;
  currentPeriod: MessPeriodFinancialResult;
  previousPeriod: MessPeriodFinancialResult;
  annualSeries: AnnualMonthPoint[];
}

export function ReportsClient({
  year,
  month,
  isCurrentMonthIncomplete,
  currentPeriod,
  previousPeriod,
  annualSeries,
}: ReportsClientProps) {
  const router = useRouter();
  const { lang, triggerSound } = useAppPreferences();

  const comparisonCategories = [
    {
      key: 'chicken',
      labelEn: 'Chicken Cost',
      labelBn: 'মুরগি খরচ',
      prev: previousPeriod.categoryTotals['chicken'] ?? 0,
      curr: currentPeriod.categoryTotals['chicken'] ?? 0,
    },
    {
      key: 'fish',
      labelEn: 'Fish Cost',
      labelBn: 'মাছ খরচ',
      prev: previousPeriod.categoryTotals['fish'] ?? 0,
      curr: currentPeriod.categoryTotals['fish'] ?? 0,
    },
    {
      key: 'rice',
      labelEn: 'Rice Cost',
      labelBn: 'চাল খরচ',
      prev: previousPeriod.categoryTotals['rice'] ?? 0,
      curr: currentPeriod.categoryTotals['rice'] ?? 0,
    },
    {
      key: 'vegetables',
      labelEn: 'Vegetables Cost',
      labelBn: 'শাকসবজি খরচ',
      prev: previousPeriod.categoryTotals['vegetables'] ?? 0,
      curr: currentPeriod.categoryTotals['vegetables'] ?? 0,
    },
    {
      key: 'gas',
      labelEn: 'Gas Cost',
      labelBn: 'গ্যাস খরচ',
      prev: previousPeriod.totalGasExpenses,
      curr: currentPeriod.totalGasExpenses,
    },
    {
      key: 'market',
      labelEn: 'Total Market (Excl. Gas)',
      labelBn: 'মোট বাজার (গ্যাস ব্যতীত)',
      prev: previousPeriod.totalMarketExpensesExclGas,
      curr: currentPeriod.totalMarketExpensesExclGas,
    },
    {
      key: 'utilities',
      labelEn: 'Total Shared Bills',
      labelBn: 'মোট শেয়ার্ড ইউটিলিটি',
      prev: previousPeriod.totalSharedUtilityBills,
      curr: currentPeriod.totalSharedUtilityBills,
    },
    {
      key: 'meal_rate',
      labelEn: 'Meal Rate',
      labelBn: 'মিল রেট',
      prev: previousPeriod.mealRate,
      curr: currentPeriod.mealRate,
    },
  ];

  const chartData = comparisonCategories.slice(0, 5).map((item) => ({
    name: lang === 'bn' ? item.labelBn : item.labelEn,
    Previous: item.prev,
    Current: item.curr,
  }));

  function handleSelectPeriod(nextYear: number, nextMonth: number) {
    triggerSound('click');
    router.push(`/reports?year=${nextYear}&month=${nextMonth}`);
  }

  return (
    <div className="space-y-6">
      {/* Header & Period Picker */}
      <div className="glass-card rounded-3xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-white flex items-center gap-2">
            <FileBarChart2 className="w-6 h-6 text-sky-400" />
            <span>
              {lang === 'bn'
                ? `মাসিক ও বার্ষিক আর্থিক রিপোর্ট (${year}-${String(month).padStart(2, '0')})`
                : `Monthly & Annual Financial Reports (${year}-${String(month).padStart(2, '0')})`}
            </span>
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            {lang === 'bn'
              ? 'পূর্ববর্তী মাসের সাথে ক্যাটাগরি-ভিত্তিক তুলনা এবং জানুয়ারি–ডিসেম্বর বার্ষিক ট্রেন্ড।'
              : 'Category-by-category month-over-month comparison and January–December annual analytics.'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={month}
            onChange={(e) => handleSelectPeriod(year, Number(e.target.value))}
            className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs font-bold text-white"
          >
            {Array.from({ length: 12 }, (_, idx) => idx + 1).map((m) => (
              <option key={m} value={m}>
                Month {m}
              </option>
            ))}
          </select>
          <select
            value={year}
            onChange={(e) => handleSelectPeriod(Number(e.target.value), month)}
            className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs font-bold text-sky-300"
          >
            {[2026, 2027, 2028].map((yr) => (
              <option key={yr} value={yr}>
                {yr}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Part 15 Guard: Explicit notice when viewing an incomplete in-progress month */}
      {isCurrentMonthIncomplete && (
        <div className="p-4 rounded-2xl bg-amber-500/15 border border-amber-400/35 flex items-start gap-3 text-xs text-amber-200">
          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold">
              {lang === 'bn'
                ? 'চলমান অসম্পূর্ণ মাসের লাইভ প্রিভিউ (চুড়ান্ত মাসিক তুলনা নয়)'
                : 'In-Progress Partial Month Notice (Not a Finalized Full-Month Comparison)'}
            </p>
            <p className="text-amber-200/80 mt-0.5">
              {lang === 'bn'
                ? `এই মাস এখনও শেষ হয়নি (আজ পর্যন্ত হিসাব: ${currentPeriod.asOfDate})। পূর্ণ মাসের চূড়ান্ত তুলনার জন্য মাস শেষে ক্লোজ করা রিপোর্ট দেখুন।`
                : `This month is still in progress (calculated through ${currentPeriod.asOfDate}). Values below reflect partial month-to-date activity rather than a closed full month.`}
            </p>
          </div>
        </div>
      )}

      {/* 9 Monthly Summary KPIs (Part 15) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {[
          {
            label: lang === 'bn' ? 'বাজার খরচ' : 'Market Expenses',
            val: formatBDT(currentPeriod.totalMarketExpensesExclGas, lang),
          },
          {
            label: lang === 'bn' ? 'গ্যাস খরচ' : 'Gas Expenses',
            val: formatBDT(currentPeriod.totalGasExpenses, lang),
          },
          {
            label: lang === 'bn' ? 'মোট খাওয়া মিল' : 'Total Consumed Meals',
            val: String(currentPeriod.totalMessConsumedMeals),
          },
          {
            label: lang === 'bn' ? 'মিল রেট' : 'Meal Rate',
            val: formatBDT(currentPeriod.mealRate, lang),
          },
          {
            label: lang === 'bn' ? 'শেয়ার্ড বিল' : 'Shared Utility Bills',
            val: formatBDT(currentPeriod.totalSharedUtilityBills, lang),
          },
          {
            label: lang === 'bn' ? 'মোট অনুমোদিত জমা' : 'Confirmed Deposits',
            val: formatBDT(currentPeriod.totalConfirmedDeposits, lang),
          },
          {
            label: lang === 'bn' ? 'মোট প্রদেয় বিল' : 'Total Payable',
            val: formatBDT(currentPeriod.totalPayableAcrossMembers, lang),
          },
          {
            label: lang === 'bn' ? 'মোট বকেয়া' : 'Total Outstanding',
            val: formatBDT(currentPeriod.totalOutstandingAcrossMembers, lang),
          },
          {
            label: lang === 'bn' ? 'মোট ফেরতযোগ্য' : 'Total Refundable',
            val: formatBDT(currentPeriod.totalRefundableAcrossMembers, lang),
          },
        ].map((kpi) => (
          <div key={kpi.label} className="glass-card rounded-2xl p-4">
            <p className="text-[11px] text-slate-400">{kpi.label}</p>
            <p className="text-base font-extrabold text-white mt-1">{kpi.val}</p>
          </div>
        ))}
      </div>

      {/* Previous Month Comparison Table + Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass-card rounded-3xl p-6">
          <h2 className="text-base font-extrabold text-white mb-4">
            {lang === 'bn'
              ? 'পূর্ববর্তী মাসের সাথে তুলনামূলক পার্থক্য'
              : 'Previous vs Selected Month Comparison'}
          </h2>
          <div className="space-y-2.5">
            {comparisonCategories.map((row) => {
              const diff = Number((row.curr - row.prev).toFixed(2));
              return (
                <div
                  key={row.key}
                  className="p-3 rounded-2xl bg-slate-900/75 border border-slate-800 flex items-center justify-between text-xs"
                >
                  <div>
                    <p className="font-bold text-white">
                      {lang === 'bn' ? row.labelBn : row.labelEn}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      Prev: {formatBDT(row.prev, lang)} → Selected: {formatBDT(row.curr, lang)}
                    </p>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 font-extrabold ${
                      diff > 0
                        ? 'text-rose-400'
                        : diff < 0
                          ? 'text-emerald-400'
                          : 'text-slate-400'
                    }`}
                  >
                    {diff > 0 ? (
                      <TrendingUp className="w-3.5 h-3.5" />
                    ) : diff < 0 ? (
                      <TrendingDown className="w-3.5 h-3.5" />
                    ) : null}
                    {formatBDT(diff, lang, { showSign: true })}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="glass-card rounded-3xl p-6">
          <h2 className="text-base font-extrabold text-white mb-4">
            {lang === 'bn'
              ? 'ক্যাটাগরি খরচ তুলনা চার্ট (মুরগি, মাছ, চাল, সবজি, গ্যাস)'
              : 'Category Cost Comparison Chart (BDT ৳)'}
          </h2>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} />
                <YAxis stroke="#94a3b8" fontSize={11} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    borderColor: '#334155',
                    borderRadius: '12px',
                    fontSize: '12px',
                  }}
                />
                <Legend />
                <Bar dataKey="Previous" fill="#6366f1" radius={[6, 6, 0, 0]} />
                <Bar dataKey="Current" fill="#10b981" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Annual January - December Overview Chart */}
      <div className="glass-card rounded-3xl p-6">
        <h2 className="text-base font-extrabold text-white mb-4">
          {lang === 'bn'
            ? `বার্ষিক রিপোর্ট (জানুয়ারি – ডিসেম্বর ${year})`
            : `Annual Report Overview (January – December ${year})`}
        </h2>
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={annualSeries}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis dataKey="monthLabel" stroke="#94a3b8" fontSize={11} />
              <YAxis stroke="#94a3b8" fontSize={11} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0f172a',
                  borderColor: '#334155',
                  borderRadius: '12px',
                  fontSize: '12px',
                }}
              />
              <Legend />
              <Line
                type="monotone"
                dataKey="marketAndGas"
                name="Market + Gas (৳)"
                stroke="#38bdf8"
                strokeWidth={2.5}
              />
              <Line
                type="monotone"
                dataKey="sharedUtilities"
                name="Shared Utilities (৳)"
                stroke="#a855f7"
                strokeWidth={2.5}
              />
              <Line
                type="monotone"
                dataKey="mealRate"
                name="Meal Rate (৳)"
                stroke="#10b981"
                strokeWidth={2.5}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
