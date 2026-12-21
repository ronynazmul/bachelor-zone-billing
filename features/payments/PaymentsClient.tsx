'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, CheckCircle2, Clock, CreditCard, PlusCircle, X, XCircle } from 'lucide-react';
import { useAppPreferences } from '@/components/providers/AppPreferencesProvider';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import { formatBDT } from '@/lib/utils';
import type { PaymentMethod } from '@/types/database';

export interface DepositListItem {
  id: string;
  memberId: string;
  memberName: string;
  amount: number;
  depositDate: string;
  paymentMethod: PaymentMethod;
  transactionReference: string | null;
  confirmationStatus: 'pending' | 'confirmed' | 'rejected';
  confirmedAt: string | null;
  notes: string | null;
}

export interface PaymentsClientProps {
  messId: string;
  currentUserId: string;
  isMessAdmin: boolean;
  deposits: DepositListItem[];
  activeMembers: Array<{ userId: string; fullName: string }>;
}

export function PaymentsClient({
  messId,
  currentUserId,
  isMessAdmin,
  deposits,
  activeMembers,
}: PaymentsClientProps) {
  const router = useRouter();
  const { lang, triggerSound } = useAppPreferences();

  const [targetMemberId, setTargetMemberId] = useState(currentUserId);
  const [amount, setAmount] = useState('');
  const [depositDate, setDepositDate] = useState(new Date().toISOString().slice(0, 10));
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('bkash');
  const [txRef, setTxRef] = useState('');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const confirmedTotal = deposits
    .filter((d) => d.memberId === currentUserId && d.confirmationStatus === 'confirmed')
    .reduce((acc, d) => acc + d.amount, 0);

  const pendingTotal = deposits
    .filter((d) => d.memberId === currentUserId && d.confirmationStatus === 'pending')
    .reduce((acc, d) => acc + d.amount, 0);

  async function handleSubmitDeposit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const supabase = createSupabaseBrowserClient();
      const memberToRecord = isMessAdmin ? targetMemberId : currentUserId;

      const { data: inserted, error } = await supabase
        .from('deposits')
        .insert({
          mess_id: messId,
          member_id: memberToRecord,
          amount: Number(amount),
          deposit_date: depositDate,
          payment_method: paymentMethod,
          transaction_reference: txRef.trim() || null,
          notes: notes.trim() || null,
          confirmation_status: 'pending',
          submitted_by: currentUserId,
        })
        .select('id')
        .single();

      if (error) throw error;

      // If Admin added the deposit directly, auto-confirm via the transactional RPC
      if (isMessAdmin && inserted?.id) {
        await fetch('/api/deposits/review', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ depositId: inserted.id, action: 'confirmed' }),
        });
        triggerSound('payment_confirmed');
      } else {
        triggerSound('request_submitted');
      }

      setAmount('');
      setTxRef('');
      setNotes('');
      setMsg(
        isMessAdmin
          ? lang === 'bn'
            ? 'জমা যুক্ত ও কনফার্ম করা হয়েছে!'
            : 'Deposit recorded and confirmed!'
          : lang === 'bn'
            ? 'জমার তথ্য পাঠানো হয়েছে! অ্যাডমিন কনফার্ম করলে মূল ব্যালেন্সে যোগ হবে।'
            : 'Deposit submitted! It will be added to your confirmed balance once approved by Admin.'
      );
      router.refresh();
    } catch (err) {
      triggerSound('error');
      setMsg(err instanceof Error ? err.message : 'Failed');
    } finally {
      setBusy(false);
    }
  }

  async function handleAdminReview(depositId: string, action: 'confirmed' | 'rejected') {
    setBusy(true);
    try {
      const res = await fetch('/api/deposits/review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ depositId, action }),
      });
      if (res.ok) {
        triggerSound('payment_confirmed');
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="glass-card rounded-2xl p-5 border border-emerald-500/30">
          <p className="text-xs text-slate-400">
            {lang === 'bn' ? 'আমার অনুমোদিত মোট জমা' : 'My Confirmed Deposits'}
          </p>
          <p className="text-2xl font-extrabold text-emerald-400 mt-2">
            {formatBDT(confirmedTotal, lang)}
          </p>
        </div>
        <div className="glass-card rounded-2xl p-5 border border-amber-500/25">
          <p className="text-xs text-slate-400">
            {lang === 'bn'
              ? 'অপেক্ষমাণ জমা (অনুমোদনের আগে ব্যালেন্সে যোগ হয় না)'
              : 'Pending Deposits (Excluded until Admin confirms)'}
          </p>
          <p className="text-2xl font-extrabold text-amber-300 mt-2">
            {formatBDT(pendingTotal, lang)}
          </p>
        </div>
      </div>

      {/* Submit / Record Deposit Form */}
      <form onSubmit={handleSubmitDeposit} className="glass-card rounded-3xl p-6 space-y-4">
        <h1 className="text-lg font-extrabold text-white flex items-center gap-2">
          <PlusCircle className="w-5 h-5 text-emerald-400" />
          <span>
            {isMessAdmin
              ? lang === 'bn'
                ? 'সদস্যের জমা যুক্ত ও কনফার্ম করুন'
                : 'Add & Confirm Member Deposit'
              : lang === 'bn'
                ? 'জমা / পেমেন্ট কনফার্মেশন পাঠান'
                : 'Submit Deposit for Admin Confirmation'}
          </span>
        </h1>

        {msg && (
          <p className="text-xs p-3 rounded-xl bg-sky-500/15 border border-sky-400/30 text-sky-200">
            {msg}
          </p>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          {isMessAdmin && (
            <div>
              <label className="block text-xs text-slate-400 mb-1">Member</label>
              <select
                value={targetMemberId}
                onChange={(e) => setTargetMemberId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
              >
                {activeMembers.map((m) => (
                  <option key={m.userId} value={m.userId}>
                    {m.fullName}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs text-slate-400 mb-1">Amount (BDT ৳)</label>
            <input
              type="number"
              step="0.01"
              min="1"
              required
              placeholder="3500"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
            />
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1">Date</label>
            <input
              type="date"
              required
              value={depositDate}
              onChange={(e) => setDepositDate(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
            />
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1">Payment Method</label>
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
            >
              <option value="bkash">bKash (বিকাশ)</option>
              <option value="nagad">Nagad (নগদ)</option>
              <option value="rocket">Rocket (রকেট)</option>
              <option value="cash">Cash (নগদ টাকা)</option>
              <option value="bank_transfer">Bank Transfer</option>
              <option value="other">Other</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input
            type="text"
            placeholder={lang === 'bn' ? 'TrxID / রেফারেন্স নম্বর' : 'Transaction Reference / TrxID'}
            value={txRef}
            onChange={(e) => setTxRef(e.target.value)}
            className="px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
          />
          <input
            type="text"
            placeholder={lang === 'bn' ? 'মন্তব্য (ঐচ্ছিক)' : 'Optional Note'}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
          />
        </div>

        <button
          type="submit"
          disabled={busy}
          className="px-6 py-2.5 rounded-xl text-xs font-bold text-white btn-glossy"
        >
          {busy ? '...' : lang === 'bn' ? 'জমা সাবমিট করুন' : 'Submit Deposit'}
        </button>
      </form>

      {/* Deposit History */}
      <div className="glass-card rounded-3xl p-6">
        <h2 className="text-base font-extrabold text-white mb-4 flex items-center gap-2">
          <CreditCard className="w-4 h-4 text-sky-400" />
          <span>{lang === 'bn' ? 'জমা ও পেমেন্ট ইতিহাস' : 'Deposit & Confirmation History'}</span>
        </h2>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="py-2.5 pr-4">Date</th>
                {isMessAdmin && <th className="py-2.5 pr-4">Member</th>}
                <th className="py-2.5 pr-4">Method &amp; Ref</th>
                <th className="py-2.5 pr-4">Amount</th>
                <th className="py-2.5 pr-4">Status</th>
                {isMessAdmin && <th className="py-2.5">Action</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {deposits.map((d) => (
                <tr key={d.id} className="text-slate-200">
                  <td className="py-3 pr-4 whitespace-nowrap">{d.depositDate}</td>
                  {isMessAdmin && <td className="py-3 pr-4 font-semibold">{d.memberName}</td>}
                  <td className="py-3 pr-4">
                    <span className="uppercase font-semibold text-sky-300">{d.paymentMethod}</span>
                    {d.transactionReference && (
                      <span className="text-slate-400 ml-1.5">({d.transactionReference})</span>
                    )}
                  </td>
                  <td className="py-3 pr-4 font-bold text-white">{formatBDT(d.amount, lang)}</td>
                  <td className="py-3 pr-4">
                    {d.confirmationStatus === 'confirmed' ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-bold">
                        <CheckCircle2 className="w-3 h-3" /> Confirmed
                      </span>
                    ) : d.confirmationStatus === 'rejected' ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-500/20 text-rose-300 font-bold">
                        <XCircle className="w-3 h-3" /> Rejected
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-bold">
                        <Clock className="w-3 h-3" /> Pending
                      </span>
                    )}
                  </td>
                  {isMessAdmin && (
                    <td className="py-3">
                      {d.confirmationStatus === 'pending' && (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleAdminReview(d.id, 'confirmed')}
                            className="p-1.5 rounded-lg bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleAdminReview(d.id, 'rejected')}
                            className="p-1.5 rounded-lg bg-rose-500/20 text-rose-300 border border-rose-500/40"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
