'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  Clock,
  Coins,
  CreditCard,
  PartyPopper,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Users,
  Utensils,
} from 'lucide-react';
import { useAppPreferences } from '@/components/providers/AppPreferencesProvider';
import { Tilt3DCard } from '@/components/ui/ThreeDMotion';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import { formatBDT, toBengaliDigits } from '@/lib/utils';
import type { MemberBillingSummary } from '@/lib/finance/engine';

export interface DashboardClientProps {
  mode: 'onboarding' | 'pending_approval' | 'active';
  userId: string;
  userEmail: string | null;
  userFullName: string;
  userPhone: string | null;
  availableMesses?: Array<{ id: string; name: string; slug: string }>;
  messName?: string;
  asOfDate?: string;
  isMessAdmin?: boolean;
  personalSummary?: MemberBillingSummary | null;
  messMetrics?: {
    mealRate: number;
    activeMembersCount: number;
    totalMessConsumedMeals: number;
    totalMarketAndGasExpenses: number;
    upcomingShoppingDuty: {
      shoppingDate: string;
      memberName: string;
      responsibility: string;
    } | null;
    pendingRequestsCount: number;
    upcomingEventsCount: number;
  };
}

export function DashboardClient({
  mode,
  userId,
  userEmail,
  userFullName,
  userPhone,
  availableMesses = [],
  messName,
  asOfDate,
  personalSummary,
  messMetrics,
}: DashboardClientProps) {
  const router = useRouter();
  const { lang, t, triggerSound } = useAppPreferences();

  const [newMessName, setNewMessName] = useState('DIU Bachelor Zone Mess');
  const [newMessSlug, setNewMessSlug] = useState('diu-bachelor-zone');
  const [adminLoginCode, setAdminLoginCode] = useState('ADMIN-BZB-01');
  const [contactPhone, setContactPhone] = useState(userPhone ?? '');
  const [joiningDate, setJoiningDate] = useState(new Date().toISOString().slice(0, 10));
  const [selectedJoinMessId, setSelectedJoinMessId] = useState(availableMesses[0]?.id ?? '');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleBootstrapMess(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setBusy(true);
    try {
      const res = await fetch('/api/admin/bootstrap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messName: newMessName,
          messSlug: newMessSlug,
          adminLoginCode,
          contactPhone,
          contactEmail: userEmail ?? '',
          joiningDate,
        }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        throw new Error(json.error ?? 'Failed to initialize mess');
      }
      triggerSound('approved');
      router.refresh();
    } catch (err) {
      triggerSound('error');
      setErrorMsg(err instanceof Error ? err.message : 'Bootstrap failed');
    } finally {
      setBusy(false);
    }
  }

  async function handleJoinExistingMess(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedJoinMessId) return;
    setErrorMsg(null);
    setBusy(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.from('mess_memberships').insert({
        mess_id: selectedJoinMessId,
        user_id: userId,
        role: 'member',
        approval_status: 'pending',
        membership_status: 'pending',
      });
      if (error) throw error;
      triggerSound('request_submitted');
      router.refresh();
    } catch (err) {
      triggerSound('error');
      setErrorMsg(err instanceof Error ? err.message : 'Could not submit join request');
    } finally {
      setBusy(false);
    }
  }

  if (mode === 'pending_approval') {
    return (
      <div className="max-w-xl mx-auto mt-6">
        <Tilt3DCard maxTilt={10} depthZ={20} className="rounded-3xl p-8 text-center">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-slate-950 shadow-xl flex items-center justify-center mb-5">
            <Clock className="w-8 h-8 stroke-[2.4]" />
          </div>
          <h1 className="text-2xl font-black text-white">{t.auth.pendingApprovalTitle}</h1>
          {messName && (
            <p className="mt-1 text-sm font-bold text-sky-400">
              {lang === 'bn' ? `মেস: ${messName}` : `Mess: ${messName}`}
            </p>
          )}
          <p className="mt-4 text-sm text-slate-300 leading-relaxed">{t.auth.pendingApprovalBody}</p>
        </Tilt3DCard>
      </div>
    );
  }

  if (mode === 'onboarding') {
    return (
      <div className="max-w-4xl mx-auto space-y-5">
        <Tilt3DCard maxTilt={7} depthZ={14} className="rounded-3xl p-6 sm:p-8">
          <h1 className="text-xl sm:text-2xl font-black text-white">
            {lang === 'bn'
              ? `স্বাগতম, ${userFullName}! আপনার মেস যুক্ত করুন`
              : `Welcome, ${userFullName}! Connect to Your Mess`}
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 mt-1">
            {lang === 'bn'
              ? 'বিদ্যমান মেসে সদস্যপদের আবেদন করুন অথবা প্রাইমারি অ্যাডমিন হিসেবে নতুন মেস ও অ্যাডমিন ইউজার আইডি সেটআপ করুন।'
              : 'Request membership in an existing Mess, or initialize a new Mess as the Primary Administrator.'}
          </p>

          {errorMsg && (
            <div className="mt-4 flex items-center gap-2 p-3.5 rounded-2xl bg-rose-500/15 border border-rose-500/40 text-xs text-rose-200">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-5">
            {availableMesses.length > 0 && (
              <form
                onSubmit={handleJoinExistingMess}
                className="p-5 rounded-2xl bg-slate-950/75 border border-sky-500/30 space-y-4"
              >
                <h2 className="text-base font-extrabold text-sky-300">
                  {lang === 'bn' ? '১. বিদ্যমান মেসে যোগ দিন' : '1. Join an Existing Mess'}
                </h2>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    {lang === 'bn' ? 'মেস নির্বাচন করুন' : 'Select Mess Group'}
                  </label>
                  <select
                    value={selectedJoinMessId}
                    onChange={(e) => setSelectedJoinMessId(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white"
                  >
                    {availableMesses.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full py-3 rounded-xl text-sm font-black text-white btn-glossy"
                >
                  {lang === 'bn' ? 'সদস্যপদের রিকোয়েস্ট পাঠান' : 'Submit Membership Request'}
                </button>
              </form>
            )}

            <form
              onSubmit={handleBootstrapMess}
              className="p-5 rounded-2xl bg-slate-950/75 border border-amber-500/35 space-y-4"
            >
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-amber-400 shrink-0" />
                <h2 className="text-base font-extrabold text-amber-300">
                  {lang === 'bn'
                    ? 'প্রাইমারি অ্যাডমিন ও নতুন মেস সেটআপ'
                    : 'Initialize New Mess as Primary Admin'}
                </h2>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  {lang === 'bn' ? 'মেসের নাম' : 'Mess Name'}
                </label>
                <input
                  type="text"
                  required
                  value={newMessName}
                  onChange={(e) => setNewMessName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    {lang === 'bn' ? 'মেস স্লাগ' : 'Mess Slug'}
                  </label>
                  <input
                    type="text"
                    required
                    value={newMessSlug}
                    onChange={(e) => setNewMessSlug(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Fixed Admin ID
                  </label>
                  <input
                    type="text"
                    required
                    value={adminLoginCode}
                    onChange={(e) => setAdminLoginCode(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-xs text-amber-200 font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    {lang === 'bn' ? 'অ্যাডমিন মোবাইল' : 'Admin BD Mobile'}
                  </label>
                  <input
                    type="tel"
                    required
                    placeholder="017XXXXXXXX"
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    {lang === 'bn' ? 'বিলিং শুরু' : 'Billing Start Date'}
                  </label>
                  <input
                    type="date"
                    required
                    value={joiningDate}
                    onChange={(e) => setJoiningDate(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full py-3 rounded-xl text-sm font-black bg-gradient-to-r from-amber-400 via-amber-500 to-orange-600 text-slate-950 shadow-lg shadow-amber-500/30 active:translate-y-0.5 transition"
              >
                {busy
                  ? '...'
                  : lang === 'bn'
                    ? 'মেস ও প্রাইমারি অ্যাডমিন চালু করুন'
                    : 'Create Mess & Activate Primary Admin'}
              </button>
            </form>
          </div>
        </Tilt3DCard>
      </div>
    );
  }

  const summary = personalSummary ?? {
    memberId: userId,
    fullName: userFullName,
    lunchMeals: 0,
    dinnerMeals: 0,
    totalConsumedMeals: 0,
    mealOffCount: 0,
    mealCost: 0,
    sharedUtilityCost: 0,
    separateEventCost: 0,
    otherApprovedCharges: 0,
    totalPayable: 0,
    confirmedDeposited: 0,
    pendingDeposited: 0,
    netBalance: 0,
    refundableAmount: 0,
    outstandingAmount: 0,
    settlementStatus: 'settled' as const,
  };

  const metrics = messMetrics ?? {
    mealRate: 0,
    activeMembersCount: 0,
    totalMessConsumedMeals: 0,
    totalMarketAndGasExpenses: 0,
    upcomingShoppingDuty: null,
    pendingRequestsCount: 0,
    upcomingEventsCount: 0,
  };

  const fmtNum = (n: number) => (lang === 'bn' ? toBengaliDigits(n) : String(n));

  const cards = [
    {
      label: t.dashboard.cards.totalMeals,
      value: fmtNum(summary.totalConsumedMeals),
      icon: Utensils,
      accent: 'text-sky-300',
      badgeBg: 'from-sky-400 to-blue-500',
    },
    {
      label: t.dashboard.cards.totalMealOff,
      value: fmtNum(summary.mealOffCount),
      icon: CalendarClock,
      accent: 'text-rose-300',
      badgeBg: 'from-rose-400 to-pink-500',
    },
    {
      label: t.dashboard.cards.lunchMeals,
      value: fmtNum(summary.lunchMeals),
      icon: Utensils,
      accent: 'text-amber-300',
      badgeBg: 'from-amber-400 to-orange-500',
    },
    {
      label: t.dashboard.cards.dinnerMeals,
      value: fmtNum(summary.dinnerMeals),
      icon: Utensils,
      accent: 'text-indigo-300',
      badgeBg: 'from-indigo-400 to-violet-500',
    },
    {
      label: t.dashboard.cards.currentMealRate,
      value: formatBDT(metrics.mealRate, lang),
      icon: Coins,
      accent: 'text-cyan-300',
      badgeBg: 'from-cyan-400 to-teal-500',
    },
    {
      label: t.dashboard.cards.personalMealCost,
      value: formatBDT(summary.mealCost, lang),
      icon: Coins,
      accent: 'text-sky-300',
      badgeBg: 'from-sky-400 to-indigo-500',
    },
    {
      label: t.dashboard.cards.sharedBill,
      value: formatBDT(summary.sharedUtilityCost, lang),
      icon: CreditCard,
      accent: 'text-purple-300',
      badgeBg: 'from-purple-400 to-fuchsia-500',
    },
    {
      label: t.dashboard.cards.eventCharges,
      value: formatBDT(summary.separateEventCost, lang),
      icon: PartyPopper,
      accent: 'text-pink-300',
      badgeBg: 'from-pink-400 to-rose-500',
    },
    {
      label: t.dashboard.cards.totalPayable,
      value: formatBDT(summary.totalPayable, lang),
      icon: TrendingUp,
      accent: 'text-orange-300',
      badgeBg: 'from-orange-400 to-amber-500',
    },
    {
      label: t.dashboard.cards.totalDeposited,
      value: formatBDT(summary.confirmedDeposited, lang),
      icon: CheckCircle2,
      accent: 'text-emerald-300',
      badgeBg: 'from-emerald-400 to-green-500',
    },
    {
      label: t.dashboard.cards.remainingBalance,
      value: formatBDT(summary.outstandingAmount, lang),
      icon: TrendingDown,
      accent: summary.outstandingAmount > 0 ? 'text-rose-400' : 'text-slate-300',
      badgeBg: 'from-rose-400 to-red-500',
    },
    {
      label: t.dashboard.cards.refundableBalance,
      value: formatBDT(summary.refundableAmount, lang),
      icon: ArrowUpRight,
      accent: summary.refundableAmount > 0 ? 'text-emerald-400' : 'text-slate-300',
      badgeBg: 'from-emerald-400 to-teal-500',
    },
    {
      label: t.dashboard.cards.activeMembers,
      value: fmtNum(metrics.activeMembersCount),
      icon: Users,
      accent: 'text-sky-300',
      badgeBg: 'from-sky-400 to-cyan-500',
    },
    {
      label: t.dashboard.cards.messTotalMeals,
      value: fmtNum(metrics.totalMessConsumedMeals),
      icon: Utensils,
      accent: 'text-teal-300',
      badgeBg: 'from-teal-400 to-emerald-500',
    },
    {
      label: t.dashboard.cards.totalMarketExpenses,
      value: formatBDT(metrics.totalMarketAndGasExpenses, lang),
      icon: ShoppingBag,
      accent: 'text-amber-300',
      badgeBg: 'from-amber-400 to-yellow-500',
    },
    {
      label: t.dashboard.cards.upcomingShoppingDuty,
      value: metrics.upcomingShoppingDuty
        ? `${metrics.upcomingShoppingDuty.shoppingDate} (${metrics.upcomingShoppingDuty.memberName})`
        : lang === 'bn'
          ? 'নির্ধারিত নেই'
          : 'None scheduled',
      icon: ShoppingBag,
      accent: 'text-indigo-300',
      badgeBg: 'from-indigo-400 to-blue-500',
    },
    {
      label: t.dashboard.cards.pendingRequests,
      value: fmtNum(metrics.pendingRequestsCount),
      icon: Clock,
      accent: metrics.pendingRequestsCount > 0 ? 'text-amber-300' : 'text-slate-300',
      badgeBg: 'from-amber-400 to-orange-500',
    },
    {
      label: t.dashboard.cards.upcomingEvents,
      value: fmtNum(metrics.upcomingEventsCount),
      icon: PartyPopper,
      accent: 'text-fuchsia-300',
      badgeBg: 'from-fuchsia-400 to-purple-500',
    },
  ];

  return (
    <div className="space-y-5">
      {/* 3D FinTech Wallet Hero Card (Native Mobile Banking Feel) */}
      <Tilt3DCard
        maxTilt={8}
        depthZ={22}
        glowColor="rgba(16, 185, 129, 0.25)"
        className="rounded-[28px] p-5 sm:p-7 border border-sky-400/40 bg-gradient-to-br from-slate-900/95 via-indigo-950/75 to-emerald-950/60"
      >
        <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
          <div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-sky-500/20 text-sky-200 border border-sky-400/35">
              <Sparkles className="w-3 h-3 text-amber-300" />
              {t.dashboard.liveUpToDate}: {asOfDate}
            </span>
            <h1 className="text-xl sm:text-3xl font-black text-white mt-2">
              {t.dashboard.welcome}, {userFullName}
            </h1>
          </div>

          <motion.div
            whileHover={{ scale: 1.04 }}
            className="px-4 py-2.5 rounded-2xl bg-slate-950/80 border border-emerald-400/35 text-right shadow-lg"
          >
            <p className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">
              {t.dashboard.cards.currentMealRate}
            </p>
            <p className="text-xl font-black text-emerald-400">
              {formatBDT(metrics.mealRate, lang)}
            </p>
          </motion.div>
        </div>

        {/* Bengali / English Natural Summary Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 text-xs sm:text-sm font-semibold text-slate-100 bg-slate-950/65 border border-slate-800/90 rounded-2xl p-3.5">
          <p>{t.dashboard.summarySentenceMeals(fmtNum(summary.totalConsumedMeals))}</p>
          <p>{t.dashboard.summarySentenceOff(fmtNum(summary.mealOffCount))}</p>
          <p className="text-orange-300">
            {t.dashboard.summarySentencePayable(formatBDT(summary.totalPayable, lang))}
          </p>
          <p className="text-sky-300">
            {t.dashboard.summarySentenceDeposited(formatBDT(summary.confirmedDeposited, lang))}
          </p>
          <p
            className={
              summary.refundableAmount > 0
                ? 'text-emerald-400 font-black'
                : summary.outstandingAmount > 0
                  ? 'text-rose-400 font-black'
                  : 'text-emerald-300 font-black'
            }
          >
            {summary.refundableAmount > 0
              ? t.dashboard.summarySentenceRefund(formatBDT(summary.refundableAmount, lang))
              : summary.outstandingAmount > 0
                ? t.dashboard.summarySentenceDue(formatBDT(summary.outstandingAmount, lang))
                : t.dashboard.summarySentenceSettled}
          </p>
        </div>
      </Tilt3DCard>

      {/* 18 Interactive 3D X-Y-Z Bento Metric Cards (2-col compact mobile app grid, 4-col desktop) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4">
        {cards.map((card, idx) => {
          const Icon = card.icon;
          return (
            <Tilt3DCard
              key={card.label}
              delay={Math.min(idx * 0.03, 0.45)}
              maxTilt={13}
              depthZ={16}
              className="rounded-2xl p-4 h-full"
            >
              <div className="flex items-start justify-between gap-2">
                <p className="text-[11px] sm:text-xs font-bold text-slate-300 leading-snug">
                  {card.label}
                </p>
                <div
                  className={`w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-gradient-to-br ${card.badgeBg} text-slate-950 flex items-center justify-center shrink-0 shadow-md`}
                >
                  <Icon className="w-4 h-4 stroke-[2.4]" />
                </div>
              </div>
              <p className={`mt-3 text-base sm:text-xl font-black truncate ${card.accent}`}>
                {card.value}
              </p>
            </Tilt3DCard>
          );
        })}
      </div>
    </div>
  );
}
