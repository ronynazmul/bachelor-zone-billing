'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Calculator, CheckCircle2, PlusCircle, ShieldAlert, Zap } from 'lucide-react';
import { useAppPreferences } from '@/components/providers/AppPreferencesProvider';
import { formatBDT } from '@/lib/utils';
import type { MemberBillingSummary } from '@/lib/finance/engine';

export interface UtilityBillView {
  id: string;
  category: string;
  title: string;
  totalAmount: number;
  allocationMethod: string;
  billingYear: number;
  billingMonth: number;
  myAllocatedShare: number;
}

export interface BillingClientProps {
  messId: string;
  isMessAdmin: boolean;
  currentYear: number;
  currentMonth: number;
  mealRate: number;
  mySummary: MemberBillingSummary | null;
  allMemberSummaries: MemberBillingSummary[]; // Passed only when isMessAdmin === true
  utilityBills: UtilityBillView[];
  activeMembers: Array<{ userId: string; fullName: string }>;
}

export function BillingClient({
  messId,
  isMessAdmin,
  currentYear,
  currentMonth,
  mealRate,
  mySummary,
  allMemberSummaries,
  utilityBills,
  activeMembers,
}: BillingClientProps) {
  const router = useRouter();
  const { lang, triggerSound } = useAppPreferences();

  const [category, setCategory] = useState<'electricity' | 'wifi' | 'maid_bua' | 'other_shared'>(
    'electricity'
  );
  const [title, setTitle] = useState('');
  const [totalAmount, setTotalAmount] = useState('');
  const [allocationMethod, setAllocationMethod] = useState<'equal_split' | 'custom'>(
    'equal_split'
  );
  const [customShares, setCustomShares] = useState<Record<string, string>>({});
  const [overrideReason, setOverrideReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function handleAddUtilityBill(e: React.FormEvent) {
    e.preventDefault();
    if (!isMessAdmin) return;
    setBusy(true);
    setErr(null);

    try {
      const customAllocations: Record<string, number> = {};
      if (allocationMethod === 'custom') {
        for (const m of activeMembers) {
          customAllocations[m.userId] = Number(customShares[m.userId] ?? 0);
        }
      }

      const res = await fetch('/api/utilities', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messId,
          billingYear: currentYear,
          billingMonth: currentMonth,
          category,
          title,
          totalAmount: Number(totalAmount),
          allocationMethod,
          eligibleMemberIds: activeMembers.map((m) => m.userId),
          customAllocations: allocationMethod === 'custom' ? customAllocations : undefined,
          overrideReason: allocationMethod === 'custom' ? overrideReason : undefined,
        }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) throw new Error(json.error ?? 'Failed to add utility bill');
      triggerSound('approved');
      setTitle('');
      setTotalAmount('');
      setOverrideReason('');
      router.refresh();
    } catch (error) {
      triggerSound('error');
      setErr(error instanceof Error ? error.message : 'Failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Personal Monthly Billing Statement (Part 13) */}
      <div className="glass-card rounded-3xl p-6 sm:p-7 border border-sky-400/30">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-white flex items-center gap-2">
              <Calculator className="w-6 h-6 text-sky-400" />
              <span>
                {lang === 'bn'
                  ? `আমার ব্যক্তিগত মাসিক বিল বিবরণী (${currentYear}-${String(currentMonth).padStart(2, '0')})`
                  : `My Personal Monthly Billing (${currentYear}-${String(currentMonth).padStart(2, '0')})`}
              </span>
            </h1>
            <p className="text-xs text-slate-400 mt-1">
              Total Payable = Meal Cost + Shared Utility Bills + Separate Event Charges
            </p>
          </div>

          {mySummary && (
            <span
              className={`px-4 py-1.5 rounded-full text-xs font-extrabold uppercase ${
                mySummary.settlementStatus === 'refundable'
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                  : mySummary.settlementStatus === 'outstanding'
                    ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                    : 'bg-sky-500/20 text-sky-300 border border-sky-400/40'
              }`}
            >
              {mySummary.settlementStatus === 'refundable'
                ? lang === 'bn'
                  ? `ফেরত পাবেন: ${formatBDT(mySummary.refundableAmount, lang)}`
                  : `Refundable: ${formatBDT(mySummary.refundableAmount, lang)}`
                : mySummary.settlementStatus === 'outstanding'
                  ? lang === 'bn'
                    ? `বকেয়া: ${formatBDT(mySummary.outstandingAmount, lang)}`
                    : `Outstanding: ${formatBDT(mySummary.outstandingAmount, lang)}`
                  : lang === 'bn'
                    ? 'সম্পূর্ণ পরিশোধিত (Fully Settled)'
                    : 'Fully Settled'}
            </span>
          )}
        </div>

        {mySummary && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <div className="p-4 rounded-2xl bg-slate-900/75 border border-slate-800">
              <p className="text-[11px] text-slate-400">
                {lang === 'bn' ? 'মিল খরচ' : 'Meal Cost'} ({mySummary.totalConsumedMeals} ×{' '}
                {formatBDT(mealRate, lang)})
              </p>
              <p className="text-lg font-extrabold text-sky-300 mt-1">
                {formatBDT(mySummary.mealCost, lang)}
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-slate-900/75 border border-slate-800">
              <p className="text-[11px] text-slate-400">
                {lang === 'bn' ? 'শেয়ার্ড ইউটিলিটি' : 'Shared Utilities'}
              </p>
              <p className="text-lg font-extrabold text-purple-300 mt-1">
                {formatBDT(mySummary.sharedUtilityCost, lang)}
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-slate-900/75 border border-slate-800">
              <p className="text-[11px] text-slate-400">
                {lang === 'bn' ? 'কাস্টম ইভেন্ট' : 'Event Charges'}
              </p>
              <p className="text-lg font-extrabold text-pink-300 mt-1">
                {formatBDT(mySummary.separateEventCost, lang)}
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-slate-900/75 border border-orange-500/30">
              <p className="text-[11px] text-slate-400">
                {lang === 'bn' ? 'মোট প্রদেয় বিল' : 'Total Payable'}
              </p>
              <p className="text-lg font-extrabold text-orange-300 mt-1">
                {formatBDT(mySummary.totalPayable, lang)}
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-slate-900/75 border border-emerald-500/30">
              <p className="text-[11px] text-slate-400">
                {lang === 'bn' ? 'অনুমোদিত জমা' : 'Confirmed Deposited'}
              </p>
              <p className="text-lg font-extrabold text-emerald-400 mt-1">
                {formatBDT(mySummary.confirmedDeposited, lang)}
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-slate-900/75 border border-slate-800">
              <p className="text-[11px] text-slate-400">
                {lang === 'bn' ? 'নিট ব্যালেন্স' : 'Net Balance'}
              </p>
              <p
                className={`text-lg font-extrabold mt-1 ${
                  mySummary.netBalance >= 0 ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {formatBDT(mySummary.netBalance, lang, { showSign: true })}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Admin Add Shared Utility Bill (Electricity, Wi-Fi, Maid/Bua, Other — Gas Excluded) */}
      {isMessAdmin && (
        <form onSubmit={handleAddUtilityBill} className="glass-card rounded-3xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-extrabold text-white flex items-center gap-2">
              <PlusCircle className="w-5 h-5 text-purple-400" />
              <span>
                {lang === 'bn'
                  ? 'শেয়ার্ড ইউটিলিটি বিল যুক্ত করুন (বিদ্যুৎ, ওয়াই-ফাই, বুয়া)'
                  : 'Add Shared Utility Bill (Electricity, Wi-Fi, Maid/Bua, Other)'}
              </span>
            </h2>
            <span className="inline-flex items-center gap-1 text-[11px] text-amber-300 bg-amber-500/10 px-2.5 py-1 rounded-full border border-amber-400/25">
              <ShieldAlert className="w-3.5 h-3.5" />
              {lang === 'bn'
                ? 'ডাবল চার্জ রোধে গ্যাস বিল এখানে নিষিদ্ধ (বাজার মডিউলে যুক্ত করুন)'
                : 'Gas is excluded here to prevent double-charging'}
            </span>
          </div>

          {err && (
            <p className="text-xs p-3 rounded-xl bg-rose-500/15 border border-rose-500/35 text-rose-200">
              {err}
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Category</label>
              <select
                value={category}
                onChange={(e) =>
                  setCategory(
                    e.target.value as 'electricity' | 'wifi' | 'maid_bua' | 'other_shared'
                  )
                }
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
              >
                <option value="electricity">Electricity (বিদ্যুৎ)</option>
                <option value="wifi">Wi-Fi (ইন্টারনেট)</option>
                <option value="maid_bua">Maid / Bua (বুয়া বিল)</option>
                <option value="other_shared">Other Shared Bill (অন্যান্য)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Bill Title</label>
              <input
                type="text"
                required
                placeholder="e.g., DESCO Postpaid Bill"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Total Amount (৳)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                placeholder="2000"
                value={totalAmount}
                onChange={(e) => setTotalAmount(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Allocation Method</label>
              <select
                value={allocationMethod}
                onChange={(e) => setAllocationMethod(e.target.value as 'equal_split' | 'custom')}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
              >
                <option value="equal_split">Equal Split (সমান ভাগে)</option>
                <option value="custom">Custom Override (অডিট লগ সহ)</option>
              </select>
            </div>
          </div>

          {allocationMethod === 'custom' && (
            <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {activeMembers.map((m) => (
                  <div key={m.userId}>
                    <label className="block text-[11px] text-slate-300 truncate mb-1">
                      {m.fullName} (৳)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={customShares[m.userId] ?? '0'}
                      onChange={(e) =>
                        setCustomShares((p) => ({ ...p, [m.userId]: e.target.value }))
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
                    />
                  </div>
                ))}
              </div>
              <input
                type="text"
                required
                placeholder="Reason for custom allocation override (recorded in Audit History)"
                value={overrideReason}
                onChange={(e) => setOverrideReason(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="px-6 py-2.5 rounded-xl text-xs font-bold text-white btn-glossy"
          >
            {busy ? '...' : lang === 'bn' ? 'শেয়ার্ড বিল সংরক্ষণ করুন' : 'Save Shared Utility Bill'}
          </button>
        </form>
      )}

      {/* Shared Utility Bills List */}
      <div className="glass-card rounded-3xl p-6">
        <h2 className="text-base font-extrabold text-white mb-4 flex items-center gap-2">
          <Zap className="w-4 h-4 text-purple-400" />
          <span>{lang === 'bn' ? 'মাসিক শেয়ার্ড ইউটিলিটি বিলসমূহ' : 'Monthly Shared Utility Bills'}</span>
        </h2>
        {utilityBills.length === 0 ? (
          <p className="text-xs text-slate-400">
            {lang === 'bn' ? 'এই মাসে এখনও কোনো শেয়ার্ড বিল যুক্ত হয়নি।' : 'No shared utility bills added for this month.'}
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {utilityBills.map((ub) => (
              <div
                key={ub.id}
                className="p-4 rounded-2xl bg-slate-900/75 border border-slate-800 space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase text-purple-300">
                    {ub.category.replace('_', ' ')}
                  </span>
                  <span className="text-[11px] text-slate-400">{ub.allocationMethod}</span>
                </div>
                <p className="text-sm font-bold text-white">{ub.title}</p>
                <div className="flex items-center justify-between pt-2 border-t border-slate-800 text-xs">
                  <span className="text-slate-400">
                    Total: {formatBDT(ub.totalAmount, lang)}
                  </span>
                  <span className="font-bold text-sky-300">
                    My Share: {formatBDT(ub.myAllocatedShare, lang)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Admin-Only All Members Financial Ledger (Part 13 & Part 27: strictly visible to Admin only) */}
      {isMessAdmin && allMemberSummaries.length > 0 && (
        <div className="glass-card rounded-3xl p-6">
          <h2 className="text-base font-extrabold text-white mb-4 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            <span>
              {lang === 'bn'
                ? 'সকল সদস্যের সম্পূর্ণ আর্থিক খতিয়ান (অ্যাডমিন ভিউ)'
                : 'All Members Complete Financial Ledger (Admin View)'}
            </span>
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="py-2.5 pr-3">Member</th>
                  <th className="py-2.5 pr-3">Meals (OFF)</th>
                  <th className="py-2.5 pr-3">Meal Cost</th>
                  <th className="py-2.5 pr-3">Utilities</th>
                  <th className="py-2.5 pr-3">Events</th>
                  <th className="py-2.5 pr-3">Total Payable</th>
                  <th className="py-2.5 pr-3">Deposited</th>
                  <th className="py-2.5">Status / Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {allMemberSummaries.map((ms) => (
                  <tr key={ms.memberId} className="text-slate-200">
                    <td className="py-3 pr-3 font-bold">{ms.fullName}</td>
                    <td className="py-3 pr-3">
                      {ms.totalConsumedMeals} ({ms.mealOffCount} OFF)
                    </td>
                    <td className="py-3 pr-3">{formatBDT(ms.mealCost, lang)}</td>
                    <td className="py-3 pr-3">{formatBDT(ms.sharedUtilityCost, lang)}</td>
                    <td className="py-3 pr-3">{formatBDT(ms.separateEventCost, lang)}</td>
                    <td className="py-3 pr-3 font-bold text-orange-300">
                      {formatBDT(ms.totalPayable, lang)}
                    </td>
                    <td className="py-3 pr-3 font-bold text-emerald-300">
                      {formatBDT(ms.confirmedDeposited, lang)}
                    </td>
                    <td className="py-3 font-bold">
                      {ms.settlementStatus === 'refundable' ? (
                        <span className="text-emerald-400">
                          Refund {formatBDT(ms.refundableAmount, lang)}
                        </span>
                      ) : ms.settlementStatus === 'outstanding' ? (
                        <span className="text-rose-400">
                          Due {formatBDT(ms.outstandingAmount, lang)}
                        </span>
                      ) : (
                        <span className="text-sky-300">Settled</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
