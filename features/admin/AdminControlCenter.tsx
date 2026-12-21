'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Lock,
  Megaphone,
  RefreshCcw,
  RotateCcw,
  ShieldCheck,
  UserCheck,
  UserX,
  X,
} from 'lucide-react';
import { useAppPreferences } from '@/components/providers/AppPreferencesProvider';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import { formatBDT } from '@/lib/utils';

export interface PendingMemberItem {
  membershipId: string;
  userId: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  requestedAt: string;
}

export interface ActiveMemberItem {
  membershipId: string;
  userId: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  role: string;
  joiningDate: string | null;
  billingStartDate: string | null;
  initialMealStatus: 'ON' | 'OFF';
  roomOrSeat: string | null;
}

export interface PendingMealRequestItem {
  id: string;
  memberId: string;
  memberName: string;
  mealDate: string;
  mealType: 'lunch' | 'dinner' | 'both';
  requestedStatus: 'ON' | 'OFF';
  reason: string | null;
  createdAt: string;
}

export interface PendingDepositItem {
  id: string;
  memberId: string;
  memberName: string;
  amount: number;
  depositDate: string;
  paymentMethod: string;
  transactionReference: string | null;
}

export interface AccountingPeriodItem {
  id: string;
  periodYear: number;
  periodMonth: number;
  periodLabel: string;
  status: 'open' | 'closed' | 'reopened';
  calculatedMealRate: number;
  totalConsumedMeals: number;
}

export interface AdminControlCenterProps {
  messId: string;
  messName: string;
  adminLoginCode: string;
  mealBillingMethod: 'equal_split' | 'fixed_rate' | 'custom_weighted';
  fixedMealRate: number | null;
  pendingMembers: PendingMemberItem[];
  activeMembers: ActiveMemberItem[];
  pendingMealRequests: PendingMealRequestItem[];
  pendingDeposits: PendingDepositItem[];
  accountingPeriods: AccountingPeriodItem[];
}

export function AdminControlCenter({
  messId,
  messName,
  adminLoginCode,
  mealBillingMethod,
  fixedMealRate,
  pendingMembers,
  activeMembers,
  pendingMealRequests,
  pendingDeposits,
  accountingPeriods,
}: AdminControlCenterProps) {
  const router = useRouter();
  const { lang, triggerSound } = useAppPreferences();

  const today = new Date().toISOString().slice(0, 10);
  const [joinDates, setJoinDates] = useState<Record<string, string>>({});
  const [billingDates, setBillingDates] = useState<Record<string, string>>({});
  const [initialMealStatuses, setInitialMealStatuses] = useState<Record<string, 'ON' | 'OFF'>>({});
  const [rooms, setRooms] = useState<Record<string, string>>({});

  // Announcement state
  const [announceTitleEn, setAnnounceTitleEn] = useState('');
  const [announceTitleBn, setAnnounceTitleBn] = useState('');
  const [announceBodyEn, setAnnounceBodyEn] = useState('');
  const [announceBodyBn, setAnnounceBodyBn] = useState('');

  // Billing method customization
  const [selectedBillingMethod, setSelectedBillingMethod] = useState(mealBillingMethod);
  const [customFixedRate, setCustomFixedRate] = useState(
    fixedMealRate !== null ? String(fixedMealRate) : ''
  );

  // Accounting period management
  const now = new Date();
  const [periodYear, setPeriodYear] = useState(now.getFullYear());
  const [periodMonth, setPeriodMonth] = useState(now.getMonth() + 1);

  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  async function decideMembership(membershipId: string, decision: 'approved' | 'rejected') {
    setBusy(true);
    setFeedback(null);
    try {
      const jDate = joinDates[membershipId] ?? today;
      const bDate = billingDates[membershipId] ?? jDate;
      const res = await fetch('/api/admin/memberships', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          membershipId,
          decision,
          joiningDate: jDate,
          billingStartDate: bDate,
          initialMealStatus: initialMealStatuses[membershipId] ?? 'ON',
          roomOrSeat: rooms[membershipId] ?? '',
        }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) throw new Error(json.error ?? 'Operation failed');
      triggerSound('approved');
      setFeedback({
        type: 'ok',
        msg:
          decision === 'approved'
            ? lang === 'bn'
              ? 'সদস্য অনুমোদিত এবং মিল শীটে যুক্ত করা হয়েছে!'
              : 'Member approved and initialized on the meal sheet!'
            : lang === 'bn'
              ? 'আবেদন বাতিল করা হয়েছে।'
              : 'Membership rejected.',
      });
      router.refresh();
    } catch (err) {
      triggerSound('error');
      setFeedback({ type: 'err', msg: err instanceof Error ? err.message : 'Failed' });
    } finally {
      setBusy(false);
    }
  }

  async function decideMealRequest(req: PendingMealRequestItem, decision: 'approved' | 'rejected') {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/meals/requests', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requestId: req.id,
          decision,
        }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) throw new Error(json.error ?? 'Failed to review meal request');
      triggerSound(decision === 'approved' ? 'approved' : 'meal_off');
      router.refresh();
    } catch (err) {
      triggerSound('error');
      setFeedback({ type: 'err', msg: err instanceof Error ? err.message : 'Failed' });
    } finally {
      setBusy(false);
    }
  }

  async function reviewDeposit(depositId: string, action: 'confirmed' | 'rejected') {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/deposits/review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ depositId, action }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) throw new Error(json.error ?? 'Failed to review deposit');
      triggerSound('payment_confirmed');
      router.refresh();
    } catch (err) {
      triggerSound('error');
      setFeedback({ type: 'err', msg: err instanceof Error ? err.message : 'Failed' });
    } finally {
      setBusy(false);
    }
  }

  async function handleUpdateBillingMethod(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase
        .from('mess_groups')
        .update({
          meal_billing_method: selectedBillingMethod,
          fixed_meal_rate:
            selectedBillingMethod === 'fixed_rate' && customFixedRate
              ? Number(customFixedRate)
              : null,
        })
        .eq('id', messId);
      if (error) throw error;
      triggerSound('approved');
      setFeedback({
        type: 'ok',
        msg:
          lang === 'bn'
            ? 'বিলিং পদ্ধতি সফলভাবে আপডেট হয়েছে।'
            : 'Billing calculation method updated.',
      });
      router.refresh();
    } catch (err) {
      triggerSound('error');
      setFeedback({ type: 'err', msg: err instanceof Error ? err.message : 'Failed' });
    } finally {
      setBusy(false);
    }
  }

  async function handlePeriodOperation(
    operation: 'close_month' | 'reopen_month' | 'reset_working_sheet'
  ) {
    if (operation === 'reset_working_sheet') {
      const confirmed = window.confirm(
        lang === 'bn'
          ? 'নিশ্চিতকরণ: বর্তমান মাসের চলমান মিল শীট ডিফল্ট অবস্থায় রিসেট হবে, তবে পূর্ববর্তী মাসের সকল ফাইনান্সিয়াল রিপোর্ট ও স্ন্যাপশট অক্ষত থাকবে। এগিয়ে যাবেন?'
          : 'Confirm: Reset current working meal sheet while preserving all historical financial snapshots and previous monthly reports?'
      );
      if (!confirmed) return;
    }

    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/periods', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messId,
          year: periodYear,
          month: periodMonth,
          operation,
        }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string; message?: string };
      if (!res.ok || !json.ok) throw new Error(json.error ?? 'Period action failed');
      triggerSound('approved');
      setFeedback({ type: 'ok', msg: json.message ?? 'Accounting period updated.' });
      router.refresh();
    } catch (err) {
      triggerSound('error');
      setFeedback({ type: 'err', msg: err instanceof Error ? err.message : 'Failed' });
    } finally {
      setBusy(false);
    }
  }

  async function handleSendAnnouncement(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/announcements', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messId,
          titleEn: announceTitleEn || announceTitleBn,
          titleBn: announceTitleBn || announceTitleEn,
          bodyEn: announceBodyEn || announceBodyBn,
          bodyBn: announceBodyBn || announceBodyEn,
        }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) throw new Error(json.error ?? 'Announcement failed');
      triggerSound('notification');
      setAnnounceTitleEn('');
      setAnnounceTitleBn('');
      setAnnounceBodyEn('');
      setAnnounceBodyBn('');
      setFeedback({
        type: 'ok',
        msg:
          lang === 'bn'
            ? 'সকল সক্রিয় সদস্যকে ঘোষণা নোটিফিকেশন পাঠানো হয়েছে!'
            : 'Announcement dispatched to all active mess members!',
      });
    } catch (err) {
      triggerSound('error');
      setFeedback({ type: 'err', msg: err instanceof Error ? err.message : 'Failed' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-8">
      {/* Admin Header Banner */}
      <div className="glass-card rounded-3xl p-6 border border-amber-400/35 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold bg-amber-500/20 text-amber-300 border border-amber-400/30">
            <ShieldCheck className="w-4 h-4" />
            <span>
              {lang === 'bn' ? 'প্রাইমারি অ্যাডমিন প্যানেল' : 'Primary Administrator Control Center'}
            </span>
          </div>
          <h1 className="text-2xl font-extrabold text-white mt-2">{messName}</h1>
        </div>
        <div className="px-4 py-2.5 rounded-2xl bg-slate-950/80 border border-slate-800">
          <p className="text-[11px] text-slate-400">Fixed Admin User ID</p>
          <p className="text-sm font-mono font-bold text-amber-300">{adminLoginCode}</p>
        </div>
      </div>

      {feedback && (
        <div
          className={`p-4 rounded-2xl border text-xs font-medium flex items-center gap-2.5 ${
            feedback.type === 'ok'
              ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-200'
              : 'bg-rose-500/15 border-rose-500/35 text-rose-200'
          }`}
        >
          {feedback.type === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
          )}
          <span>{feedback.msg}</span>
        </div>
      )}

      {/* 1. Pending Member Approvals Queue (Part 06 & 07) */}
      <section className="glass-card rounded-3xl p-6">
        <h2 className="text-lg font-extrabold text-white mb-1">
          {lang === 'bn'
            ? `১. অপেক্ষমাণ সদস্য অনুমোদন (${pendingMembers.length})`
            : `1. Pending Account Approvals (${pendingMembers.length})`}
        </h2>
        <p className="text-xs text-slate-400 mb-4">
          {lang === 'bn'
            ? 'অনুমোদনের সময় Joining Date এবং Billing Start Date নির্ধারণ করুন। আগের কোনো মিল বা খরচের চার্জ নতুন সদস্যের ওপর প্রযোজ্য হবে না।'
            : 'Assign Joining Date & Billing Start Date upon approval. Members are never charged before their assigned starting date.'}
        </p>

        {pendingMembers.length === 0 ? (
          <p className="text-xs text-slate-400 py-4">
            {lang === 'bn' ? 'কোনো অপেক্ষমাণ সদস্য আবেদন নেই।' : 'No pending account approvals.'}
          </p>
        ) : (
          <div className="space-y-4">
            {pendingMembers.map((pm) => (
              <div
                key={pm.membershipId}
                className="p-4 rounded-2xl bg-slate-900/75 border border-slate-800 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-white">{pm.fullName}</p>
                    <p className="text-xs text-slate-400">
                      {pm.email ?? '—'} • {pm.phone ?? '—'}
                    </p>
                  </div>
                  <span className="text-[11px] px-2.5 py-1 rounded-full bg-amber-500/20 text-amber-300">
                    Pending Approval
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Joining Date</label>
                    <input
                      type="date"
                      value={joinDates[pm.membershipId] ?? today}
                      onChange={(e) =>
                        setJoinDates((p) => ({ ...p, [pm.membershipId]: e.target.value }))
                      }
                      className="w-full px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">
                      Billing Start Date
                    </label>
                    <input
                      type="date"
                      value={billingDates[pm.membershipId] ?? joinDates[pm.membershipId] ?? today}
                      onChange={(e) =>
                        setBillingDates((p) => ({ ...p, [pm.membershipId]: e.target.value }))
                      }
                      className="w-full px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">
                      Initial Meal Status
                    </label>
                    <select
                      value={initialMealStatuses[pm.membershipId] ?? 'ON'}
                      onChange={(e) =>
                        setInitialMealStatuses((p) => ({
                          ...p,
                          [pm.membershipId]: e.target.value as 'ON' | 'OFF',
                        }))
                      }
                      className="w-full px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
                    >
                      <option value="ON">Meal ON</option>
                      <option value="OFF">Meal OFF</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Room / Seat</label>
                    <input
                      type="text"
                      placeholder="Room 3B"
                      value={rooms[pm.membershipId] ?? ''}
                      onChange={(e) =>
                        setRooms((p) => ({ ...p, [pm.membershipId]: e.target.value }))
                      }
                      className="w-full px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-3 pt-1">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => decideMembership(pm.membershipId, 'approved')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-emerald-500 hover:bg-emerald-400 text-slate-950"
                  >
                    <UserCheck className="w-3.5 h-3.5" />
                    {lang === 'bn' ? 'অনুমোদন করুন' : 'Approve Member'}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => decideMembership(pm.membershipId, 'rejected')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/40"
                  >
                    <UserX className="w-3.5 h-3.5" />
                    {lang === 'bn' ? 'বাতিল করুন' : 'Reject'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 2. Quick Approval Queues: Meal OFF Requests & Pending Deposits */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="glass-card rounded-3xl p-6">
          <h2 className="text-base font-extrabold text-white mb-3">
            {lang === 'bn'
              ? `২. অপেক্ষমাণ Meal OFF রিকোয়েস্ট (${pendingMealRequests.length})`
              : `2. Pending Meal OFF Requests (${pendingMealRequests.length})`}
          </h2>
          {pendingMealRequests.length === 0 ? (
            <p className="text-xs text-slate-400">
              {lang === 'bn' ? 'কোনো অপেক্ষমাণ মিল রিকোয়েস্ট নেই।' : 'No pending meal requests.'}
            </p>
          ) : (
            <div className="space-y-3">
              {pendingMealRequests.map((req) => (
                <div
                  key={req.id}
                  className="p-3.5 rounded-2xl bg-slate-900/75 border border-slate-800 flex items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-sm font-bold text-white">
                      {req.memberName} •{' '}
                      <span className="text-sky-400">
                        {req.mealDate} ({req.mealType.toUpperCase()}) → Meal {req.requestedStatus}
                      </span>
                    </p>
                    {req.reason && <p className="text-xs text-slate-400 mt-0.5">{req.reason}</p>}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => decideMealRequest(req, 'approved')}
                      className="p-2 rounded-xl bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 hover:bg-emerald-500/30"
                      title="Approve"
                    >
                      <Check className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => decideMealRequest(req, 'rejected')}
                      className="p-2 rounded-xl bg-rose-500/20 text-rose-300 border border-rose-500/40 hover:bg-rose-500/30"
                      title="Reject"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="glass-card rounded-3xl p-6">
          <h2 className="text-base font-extrabold text-white mb-3">
            {lang === 'bn'
              ? `৩. অপেক্ষমাণ জমা কনফার্মেশন (${pendingDeposits.length})`
              : `3. Pending Deposit Confirmations (${pendingDeposits.length})`}
          </h2>
          {pendingDeposits.length === 0 ? (
            <p className="text-xs text-slate-400">
              {lang === 'bn'
                ? 'কোনো অপেক্ষমাণ জমা নেই (অনুমোদনের আগে ব্যালেন্সে যোগ হয় না)।'
                : 'No pending deposits awaiting confirmation.'}
            </p>
          ) : (
            <div className="space-y-3">
              {pendingDeposits.map((dep) => (
                <div
                  key={dep.id}
                  className="p-3.5 rounded-2xl bg-slate-900/75 border border-slate-800 flex items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-sm font-bold text-white">
                      {dep.memberName} •{' '}
                      <span className="text-emerald-400">{formatBDT(dep.amount, lang)}</span>
                    </p>
                    <p className="text-xs text-slate-400">
                      {dep.depositDate} • {dep.paymentMethod.toUpperCase()}{' '}
                      {dep.transactionReference ? `(${dep.transactionReference})` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => reviewDeposit(dep.id, 'confirmed')}
                      className="p-2 rounded-xl bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                      title="Confirm Deposit"
                    >
                      <Check className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => reviewDeposit(dep.id, 'rejected')}
                      className="p-2 rounded-xl bg-rose-500/20 text-rose-300 border border-rose-500/40"
                      title="Reject Deposit"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* 4. Accounting Period Close / Snapshot / Reopen / Safe Working Reset (Part 16) */}
      <section className="glass-card rounded-3xl p-6 space-y-4">
        <h2 className="text-lg font-extrabold text-white">
          {lang === 'bn'
            ? '৪. অ্যাকাউন্টিং পিরিয়ড ও মাস ক্লোজ / স্ন্যাপশট (ইতিহাস সংরক্ষিত থাকে)'
            : '4. Accounting Period & Safe Month Close / Reopen (Preserves Historical Snapshots)'}
        </h2>
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="block text-xs text-slate-400 mb-1">Year</label>
            <input
              type="number"
              min={2026}
              max={2035}
              value={periodYear}
              onChange={(e) => setPeriodYear(Number(e.target.value))}
              className="w-28 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Month (1–12)</label>
            <input
              type="number"
              min={1}
              max={12}
              value={periodMonth}
              onChange={(e) => setPeriodMonth(Number(e.target.value))}
              className="w-24 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white"
            />
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => handlePeriodOperation('close_month')}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold bg-sky-500 text-slate-950"
          >
            <Lock className="w-3.5 h-3.5" />
            {lang === 'bn' ? 'মাস ক্লোজ ও ফাইনাল রিপোর্ট সংরক্ষণ' : 'Close Month & Save Snapshot'}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => handlePeriodOperation('reopen_month')}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold bg-indigo-500/25 text-indigo-200 border border-indigo-400/40"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            {lang === 'bn' ? 'পুনরায় খুলুন ও রিক্যালকুলেট' : 'Reopen & Recalculate'}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => handlePeriodOperation('reset_working_sheet')}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold bg-amber-500/20 text-amber-200 border border-amber-400/40"
          >
            <RefreshCcw className="w-3.5 h-3.5" />
            {lang === 'bn' ? 'চলমান শীট রিসেট (ইতিহাস অক্ষত)' : 'Reset Working Sheet (Keep History)'}
          </button>
        </div>

        {accountingPeriods.length > 0 && (
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
            {accountingPeriods.map((ap) => (
              <div
                key={ap.id}
                className="p-3.5 rounded-2xl bg-slate-900/70 border border-slate-800 text-xs"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-white">{ap.periodLabel}</span>
                  <span className="px-2 py-0.5 rounded-full bg-slate-800 text-sky-300 uppercase text-[10px] font-bold">
                    {ap.status}
                  </span>
                </div>
                <p className="text-slate-400 mt-1">
                  Rate: {formatBDT(ap.calculatedMealRate, lang)} • Meals: {ap.totalConsumedMeals}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 5. Billing Calculation Method & Admin Announcements */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form onSubmit={handleUpdateBillingMethod} className="glass-card rounded-3xl p-6 space-y-4">
          <h2 className="text-base font-extrabold text-white">
            {lang === 'bn'
              ? '৫. মিল রেট পদ্ধতি কাস্টমাইজেশন (ডিফল্ট: Equal Split)'
              : '5. Meal Rate Calculation Method (Default: Equal Split)'}
          </h2>
          <select
            value={selectedBillingMethod}
            onChange={(e) =>
              setSelectedBillingMethod(
                e.target.value as 'equal_split' | 'fixed_rate' | 'custom_weighted'
              )
            }
            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white"
          >
            <option value="equal_split">Equal Split — (Market + Gas) ÷ Consumed Meals</option>
            <option value="fixed_rate">Fixed Rate Override (Admin Authorized)</option>
          </select>
          {selectedBillingMethod === 'fixed_rate' && (
            <input
              type="number"
              step="0.01"
              min="0"
              required
              placeholder="Fixed Meal Rate in BDT (e.g. 60)"
              value={customFixedRate}
              onChange={(e) => setCustomFixedRate(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white"
            />
          )}
          <button
            type="submit"
            disabled={busy}
            className="px-5 py-2.5 rounded-xl text-xs font-bold text-white btn-glossy"
          >
            {lang === 'bn' ? 'পদ্ধতি সংরক্ষণ করুন' : 'Save Billing Method'}
          </button>
        </form>

        <form onSubmit={handleSendAnnouncement} className="glass-card rounded-3xl p-6 space-y-3">
          <h2 className="text-base font-extrabold text-white flex items-center gap-2">
            <Megaphone className="w-4 h-4 text-amber-400" />
            <span>
              {lang === 'bn' ? '৬. মেস ঘোষণা পাঠান (নোটিফিকেশন)' : '6. Send Mess Announcement'}
            </span>
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              required
              placeholder="শিরোনাম (বাংলা)"
              value={announceTitleBn}
              onChange={(e) => setAnnounceTitleBn(e.target.value)}
              className="px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
            />
            <input
              type="text"
              placeholder="Title (English)"
              value={announceTitleEn}
              onChange={(e) => setAnnounceTitleEn(e.target.value)}
              className="px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
            />
          </div>
          <textarea
            rows={2}
            required
            placeholder={
              lang === 'bn'
                ? 'সকল সদস্যের জন্য বার্তা লিখুন...'
                : 'Write announcement message for all active members...'
            }
            value={announceBodyBn}
            onChange={(e) => {
              setAnnounceBodyBn(e.target.value);
              if (!announceBodyEn) setAnnounceBodyEn(e.target.value);
            }}
            className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
          />
          <button
            type="submit"
            disabled={busy}
            className="px-5 py-2.5 rounded-xl text-xs font-bold text-white btn-glossy"
          >
            {lang === 'bn' ? 'ঘোষণা পাঠান' : 'Broadcast Announcement'}
          </button>
        </form>
      </div>

      {/* 7. Active Mess Roster */}
      <section className="glass-card rounded-3xl p-6">
        <h2 className="text-base font-extrabold text-white mb-4">
          {lang === 'bn'
            ? `৭. সক্রিয় মেস সদস্য তালিকা (${activeMembers.length})`
            : `7. Active Mess Members (${activeMembers.length})`}
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="py-2.5 pr-4">Name</th>
                <th className="py-2.5 pr-4">Role</th>
                <th className="py-2.5 pr-4">Phone / Email</th>
                <th className="py-2.5 pr-4">Joining Date</th>
                <th className="py-2.5 pr-4">Billing Start</th>
                <th className="py-2.5">Room / Default Meal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {activeMembers.map((m) => (
                <tr key={m.membershipId} className="text-slate-200">
                  <td className="py-3 pr-4 font-semibold">{m.fullName}</td>
                  <td className="py-3 pr-4 uppercase text-[11px] text-sky-400 font-bold">
                    {m.role}
                  </td>
                  <td className="py-3 pr-4 text-slate-400">
                    {m.phone ?? m.email ?? '—'}
                  </td>
                  <td className="py-3 pr-4">{m.joiningDate ?? '—'}</td>
                  <td className="py-3 pr-4">{m.billingStartDate ?? '—'}</td>
                  <td className="py-3">
                    {m.roomOrSeat ? `${m.roomOrSeat} • ` : ''}Meal {m.initialMealStatus}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
