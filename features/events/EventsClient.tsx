'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { PartyPopper, PlusCircle } from 'lucide-react';
import { useAppPreferences } from '@/components/providers/AppPreferencesProvider';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import { formatBDT } from '@/lib/utils';
import type { EventBillingMethod } from '@/types/database';

export interface EventViewItem {
  id: string;
  title: string;
  description: string | null;
  eventDate: string;
  eventTime: string | null;
  totalCost: number;
  fixedContribution: number | null;
  billingMethod: EventBillingMethod;
  paymentDeadline: string | null;
  myContribution: number;
  myPaymentStatus: string;
}

export interface EventsClientProps {
  messId: string;
  currentUserId: string;
  isMessAdmin: boolean;
  events: EventViewItem[];
  activeMembers: Array<{ userId: string; fullName: string }>;
}

export function EventsClient({
  messId,
  currentUserId,
  isMessAdmin,
  events,
  activeMembers,
}: EventsClientProps) {
  const router = useRouter();
  const { lang, triggerSound } = useAppPreferences();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [eventDate, setEventDate] = useState(new Date().toISOString().slice(0, 10));
  const [eventTime, setEventTime] = useState('20:00');
  const [totalCost, setTotalCost] = useState('');
  const [billingMethod, setBillingMethod] = useState<EventBillingMethod>('separate_event_billing');
  const [paymentDeadline, setPaymentDeadline] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleCreateEvent(e: React.FormEvent) {
    e.preventDefault();
    if (!isMessAdmin) return;
    setBusy(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const costNum = Number(totalCost);
      const count = Math.max(1, activeMembers.length);
      const perPerson = Number((costNum / count).toFixed(2));

      const { data: ev, error } = await supabase
        .from('custom_events')
        .insert({
          mess_id: messId,
          title: title.trim(),
          description: description.trim() || null,
          event_date: eventDate,
          event_time: eventTime || null,
          total_cost: costNum,
          fixed_contribution: billingMethod === 'separate_event_billing' ? perPerson : 0,
          billing_method: billingMethod,
          payment_deadline: paymentDeadline || null,
          created_by: currentUserId,
        })
        .select('id')
        .single();

      if (error || !ev) throw error ?? new Error('Failed to create event');

      // Create member eligibility records without double-charging Method B
      const memberRows = activeMembers.map((m) => ({
        mess_id: messId,
        event_id: ev.id,
        member_id: m.userId,
        is_eligible: true,
        required_contribution: billingMethod === 'separate_event_billing' ? perPerson : 0,
        payment_status:
          billingMethod === 'add_to_meal_billing'
            ? ('included_in_meal_pool' as const)
            : ('unpaid' as const),
      }));
      await supabase.from('event_members').insert(memberRows);

      // Notify all eligible members
      const notifRows = activeMembers.map((m) => ({
        mess_id: messId,
        recipient_id: m.userId,
        notification_type: 'custom_event' as const,
        title_en: `New Mess Event: ${title}`,
        title_bn: `নতুন মেস ইভেন্ট: ${title}`,
        body_en:
          billingMethod === 'separate_event_billing'
            ? `Scheduled for ${eventDate}. Required separate contribution: ৳${perPerson}.`
            : `Scheduled for ${eventDate}. Cost (৳${costNum}) added directly to Meal Billing Pool.`,
        body_bn:
          billingMethod === 'separate_event_billing'
            ? `${eventDate} তারিখে ইভেন্ট। আপনার নির্ধারিত চাঁদা: ৳${perPerson}।`
            : `${eventDate} তারিখে ইভেন্ট। মোট খরচ (৳${costNum}) মিল বিলিং পুলে যুক্ত হয়েছে।`,
        deep_link: '/events',
      }));
      await supabase.from('notifications').insert(notifRows);

      triggerSound('approved');
      setTitle('');
      setDescription('');
      setTotalCost('');
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="glass-card rounded-3xl p-6">
        <h1 className="text-xl sm:text-2xl font-extrabold text-white flex items-center gap-2">
          <PartyPopper className="w-6 h-6 text-pink-400" />
          <span>
            {lang === 'bn'
              ? 'কাস্টম ইভেন্ট, পিকনিক ও ফিস্ট (Method A ও Method B)'
              : 'Custom Events, Picnics & Feasts (Single-Count Billing)'}
          </span>
        </h1>
        <p className="text-xs text-slate-400 mt-1">
          {lang === 'bn'
            ? 'Method A: আলাদা ইভেন্ট বিলিং • Method B: মিল বিলিং পুলে যুক্ত (কখনও একই ইভেন্ট দুইবার গণনা হয় না)।'
            : 'Method A: Separate Custom Event Billing • Method B: Add Cost to Meal Pool (never counted twice).'}
        </p>
      </div>

      {isMessAdmin && (
        <form onSubmit={handleCreateEvent} className="glass-card rounded-3xl p-6 space-y-4">
          <h2 className="text-base font-extrabold text-white flex items-center gap-2">
            <PlusCircle className="w-5 h-5 text-pink-400" />
            <span>{lang === 'bn' ? 'নতুন কাস্টম ইভেন্ট তৈরি করুন' : 'Create Custom Event'}</span>
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Event Title</label>
              <input
                type="text"
                required
                placeholder="Mess Winter BBQ Night"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Event Date</label>
              <input
                type="date"
                required
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Time</label>
              <input
                type="time"
                value={eventTime}
                onChange={(e) => setEventTime(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Total Event Cost (৳)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                placeholder="5000"
                value={totalCost}
                onChange={(e) => setTotalCost(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Billing Method</label>
              <select
                value={billingMethod}
                onChange={(e) => setBillingMethod(e.target.value as EventBillingMethod)}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
              >
                <option value="separate_event_billing">
                  Method A: Separate Custom Event Billing
                </option>
                <option value="add_to_meal_billing">
                  Method B: Add Event Cost to Meal Billing Pool
                </option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Payment Deadline</label>
              <input
                type="date"
                value={paymentDeadline}
                onChange={(e) => setPaymentDeadline(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
              />
            </div>
          </div>

          <input
            type="text"
            placeholder={lang === 'bn' ? 'ইভেন্ট বিবরণ...' : 'Event description & menu details...'}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
          />

          <button
            type="submit"
            disabled={busy}
            className="px-6 py-2.5 rounded-xl text-xs font-bold text-white btn-glossy"
          >
            {busy ? '...' : lang === 'bn' ? 'ইভেন্ট তৈরি ও নোটিফাই করুন' : 'Create Event & Notify Members'}
          </button>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {events.length === 0 ? (
          <div className="glass-card rounded-3xl p-6 text-xs text-slate-400">
            {lang === 'bn' ? 'এখনও কোনো কাস্টম ইভেন্ট নেই।' : 'No custom events created yet.'}
          </div>
        ) : (
          events.map((ev) => (
            <div key={ev.id} className="glass-card glass-card-3d rounded-3xl p-6 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-pink-300">
                  {ev.eventDate} {ev.eventTime ? `• ${ev.eventTime}` : ''}
                </span>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-800 text-sky-300">
                  {ev.billingMethod === 'separate_event_billing'
                    ? 'Method A (Separate)'
                    : 'Method B (Meal Pool)'}
                </span>
              </div>
              <h3 className="text-lg font-extrabold text-white">{ev.title}</h3>
              {ev.description && <p className="text-xs text-slate-300">{ev.description}</p>}
              <div className="pt-3 border-t border-slate-800 flex items-center justify-between text-xs">
                <span className="text-slate-400">
                  Total Cost: {formatBDT(ev.totalCost, lang)}
                </span>
                <span className="font-extrabold text-emerald-300">
                  {ev.billingMethod === 'add_to_meal_billing'
                    ? lang === 'bn'
                      ? 'মিল রেটে অন্তর্ভুক্ত'
                      : 'Included in Meal Rate'
                    : `My Share: ${formatBDT(ev.myContribution, lang)} (${ev.myPaymentStatus})`}
                </span>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
