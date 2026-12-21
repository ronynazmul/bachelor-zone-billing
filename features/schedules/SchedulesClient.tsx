'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { CalendarDays, CheckCircle2, ChefHat, PlusCircle, ShoppingBag } from 'lucide-react';
import { useAppPreferences } from '@/components/providers/AppPreferencesProvider';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import type { CookingScheduleRow, DayOfWeek } from '@/types/database';

export interface BazarDutyView {
  id: string;
  memberId: string;
  memberName: string;
  shoppingDate: string;
  responsibilityTitle: string;
  description: string | null;
  completionStatus: string;
}

export interface SchedulesClientProps {
  messId: string;
  currentUserId: string;
  isMessAdmin: boolean;
  bazarDuties: BazarDutyView[];
  cookingSchedules: CookingScheduleRow[];
  activeMembers: Array<{ userId: string; fullName: string }>;
}

const ORDERED_DAYS: Array<{ key: DayOfWeek; labelEn: string; labelBn: string }> = [
  { key: 'saturday', labelEn: 'Saturday', labelBn: 'শনিবার' },
  { key: 'sunday', labelEn: 'Sunday', labelBn: 'রবিবার' },
  { key: 'monday', labelEn: 'Monday', labelBn: 'সোমবার' },
  { key: 'tuesday', labelEn: 'Tuesday', labelBn: 'মঙ্গলবার' },
  { key: 'wednesday', labelEn: 'Wednesday', labelBn: 'বুধবার' },
  { key: 'thursday', labelEn: 'Thursday', labelBn: 'বৃহস্পতিবার' },
  { key: 'friday', labelEn: 'Friday', labelBn: 'শুক্রবার' },
];

export function SchedulesClient({
  messId,
  currentUserId,
  isMessAdmin,
  bazarDuties,
  cookingSchedules,
  activeMembers,
}: SchedulesClientProps) {
  const router = useRouter();
  const { lang, triggerSound } = useAppPreferences();

  // Bazar Duty states
  const [assignedMemberId, setAssignedMemberId] = useState(
    activeMembers[0]?.userId ?? currentUserId
  );
  const [shoppingDate, setShoppingDate] = useState(new Date().toISOString().slice(0, 10));
  const [responsibility, setResponsibility] = useState('Daily Bazar Duty');
  const [bazarDesc, setBazarDesc] = useState('');

  // Cooking Schedule edit states
  const [editDay, setEditDay] = useState<DayOfWeek>('saturday');
  const [overrideDate, setOverrideDate] = useState('');
  const [lunchBn, setLunchBn] = useState('');
  const [lunchEn, setLunchEn] = useState('');
  const [dinnerBn, setDinnerBn] = useState('');
  const [dinnerEn, setDinnerEn] = useState('');
  const [notifyMenu, setNotifyMenu] = useState(false);

  const [busy, setBusy] = useState(false);

  async function handleAssignBazar(e: React.FormEvent) {
    e.preventDefault();
    if (!isMessAdmin) return;
    setBusy(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.from('bazar_schedules').insert({
        mess_id: messId,
        assigned_member_id: assignedMemberId,
        shopping_date: shoppingDate,
        responsibility_title: responsibility.trim(),
        description: bazarDesc.trim() || null,
        completion_status: 'upcoming',
        assigned_by: currentUserId,
      });
      if (error) throw error;

      // Send immediate Bazar duty notification + reminder entry (Part 17 & 22)
      await supabase.from('notifications').insert({
        mess_id: messId,
        recipient_id: assignedMemberId,
        notification_type: 'shopping_duty',
        title_en: 'Shopping (Bazar) Duty Assigned',
        title_bn: 'আপনাকে বাজার ডিউটি নির্ধারণ করা হয়েছে',
        body_en: `You are assigned "${responsibility}" on ${shoppingDate}.`,
        body_bn: `${shoppingDate} তারিখে আপনার "${responsibility}" নির্ধারিত হয়েছে।`,
        deep_link: '/schedules',
      });

      triggerSound('approved');
      setBazarDesc('');
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleMarkDutyDone(dutyId: string) {
    if (!isMessAdmin) return;
    const supabase = createSupabaseBrowserClient();
    await supabase
      .from('bazar_schedules')
      .update({ completion_status: 'completed', completed_at: new Date().toISOString() })
      .eq('id', dutyId);
    triggerSound('approved');
    router.refresh();
  }

  async function handleSaveCookingMenu(e: React.FormEvent) {
    e.preventDefault();
    if (!isMessAdmin) return;
    setBusy(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const isOverride = Boolean(overrideDate);

      if (isOverride) {
        const { error } = await supabase.from('cooking_schedules').upsert(
          {
            mess_id: messId,
            schedule_type: 'date_override',
            day_of_week: null,
            override_date: overrideDate,
            lunch_menu_bn: lunchBn || lunchEn,
            lunch_menu_en: lunchEn || lunchBn,
            dinner_menu_bn: dinnerBn || dinnerEn,
            dinner_menu_en: dinnerEn || dinnerBn,
            notify_members: notifyMenu,
            updated_by: currentUserId,
          },
          { onConflict: 'mess_id,override_date' }
        );
        if (error) throw error;
      } else {
        const { error } = await supabase.from('cooking_schedules').upsert(
          {
            mess_id: messId,
            schedule_type: 'weekly_recurring',
            day_of_week: editDay,
            override_date: null,
            lunch_menu_bn: lunchBn || lunchEn,
            lunch_menu_en: lunchEn || lunchBn,
            dinner_menu_bn: dinnerBn || dinnerEn,
            dinner_menu_en: dinnerEn || dinnerBn,
            notify_members: notifyMenu,
            updated_by: currentUserId,
          },
          { onConflict: 'mess_id,schedule_type,day_of_week' }
        );
        if (error) throw error;
      }

      if (notifyMenu) {
        const notifs = activeMembers.map((m) => ({
          mess_id: messId,
          recipient_id: m.userId,
          notification_type: 'cooking_schedule' as const,
          title_en: 'Cooking Menu Updated',
          title_bn: 'রান্নার মেনু আপডেট হয়েছে',
          body_en: `${isOverride ? overrideDate : editDay.toUpperCase()}: Lunch - ${lunchEn || lunchBn}, Dinner - ${dinnerEn || dinnerBn}`,
          body_bn: `${isOverride ? overrideDate : editDay}: দুপুর - ${lunchBn || lunchEn}, রাত - ${dinnerBn || dinnerEn}`,
          deep_link: '/schedules',
        }));
        await supabase.from('notifications').insert(notifs);
      }

      triggerSound('approved');
      setLunchBn('');
      setLunchEn('');
      setDinnerBn('');
      setDinnerEn('');
      setOverrideDate('');
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  const weeklyMap = new Map<DayOfWeek, CookingScheduleRow>();
  const overrides: CookingScheduleRow[] = [];
  for (const cs of cookingSchedules) {
    if (cs.schedule_type === 'weekly_recurring' && cs.day_of_week) {
      weeklyMap.set(cs.day_of_week, cs);
    } else if (cs.schedule_type === 'date_override') {
      overrides.push(cs);
    }
  }

  return (
    <div className="space-y-8">
      {/* PART 17: BAZAR / SHOPPING SCHEDULE */}
      <section className="glass-card rounded-3xl p-6 space-y-5">
        <h1 className="text-xl font-extrabold text-white flex items-center gap-2">
          <ShoppingBag className="w-5 h-5 text-sky-400" />
          <span>{lang === 'bn' ? 'বাজার ডিউটি শিডিউল (Bazar Schedule)' : 'Shopping (Bazar) Schedule'}</span>
        </h1>

        {isMessAdmin && (
          <form
            onSubmit={handleAssignBazar}
            className="p-4 rounded-2xl bg-slate-900/75 border border-slate-800 grid grid-cols-1 sm:grid-cols-5 gap-3 items-end"
          >
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Member</label>
              <select
                value={assignedMemberId}
                onChange={(e) => setAssignedMemberId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
              >
                {activeMembers.map((m) => (
                  <option key={m.userId} value={m.userId}>
                    {m.fullName}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Shopping Date</label>
              <input
                type="date"
                required
                value={shoppingDate}
                onChange={(e) => setShoppingDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Responsibility</label>
              <input
                type="text"
                required
                value={responsibility}
                onChange={(e) => setResponsibility(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Note</label>
              <input
                type="text"
                placeholder="Morning wet market"
                value={bazarDesc}
                onChange={(e) => setBazarDesc(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="py-2 px-4 rounded-xl text-xs font-bold text-white btn-glossy inline-flex items-center justify-center gap-1.5"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              {lang === 'bn' ? 'ডিউটি দিন' : 'Assign Duty'}
            </button>
          </form>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {bazarDuties.length === 0 ? (
            <p className="text-xs text-slate-400">
              {lang === 'bn' ? 'এখনও কোনো বাজার ডিউটি নির্ধারণ করা হয়নি।' : 'No shopping duties scheduled yet.'}
            </p>
          ) : (
            bazarDuties.map((duty) => (
              <div
                key={duty.id}
                className="p-4 rounded-2xl bg-slate-900/70 border border-slate-800 flex items-start justify-between gap-2"
              >
                <div>
                  <span className="text-xs font-bold text-sky-400">{duty.shoppingDate}</span>
                  <p className="text-sm font-extrabold text-white mt-0.5">{duty.memberName}</p>
                  <p className="text-xs text-slate-300">{duty.responsibilityTitle}</p>
                  {duty.description && (
                    <p className="text-[11px] text-slate-400 mt-0.5">{duty.description}</p>
                  )}
                </div>
                <div className="flex flex-col items-end gap-1.5">
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                      duty.completionStatus === 'completed'
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-amber-500/20 text-amber-300'
                    }`}
                  >
                    {duty.completionStatus}
                  </span>
                  {isMessAdmin && duty.completionStatus !== 'completed' && (
                    <button
                      type="button"
                      onClick={() => handleMarkDutyDone(duty.id)}
                      className="text-[11px] text-emerald-400 hover:underline inline-flex items-center gap-1"
                    >
                      <CheckCircle2 className="w-3 h-3" /> Done
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      {/* PART 18: RECURRING 7-DAY COOKING SCHEDULE (SATURDAY - FRIDAY) + SPECIAL DATE OVERRIDES */}
      <section className="glass-card rounded-3xl p-6 space-y-5">
        <h2 className="text-xl font-extrabold text-white flex items-center gap-2">
          <ChefHat className="w-5 h-5 text-emerald-400" />
          <span>
            {lang === 'bn'
              ? 'সাপ্তাহিক রান্নার রুটিন (শনিবার – শুক্রবার) ও বিশেষ দিনের মেনু'
              : 'Weekly Cooking Schedule (Saturday – Friday) & Date Overrides'}
          </span>
        </h2>

        {isMessAdmin && (
          <form
            onSubmit={handleSaveCookingMenu}
            className="p-4 rounded-2xl bg-slate-900/75 border border-slate-800 space-y-3"
          >
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">
                  Weekly Day (Saturday–Friday)
                </label>
                <select
                  value={editDay}
                  onChange={(e) => setEditDay(e.target.value as DayOfWeek)}
                  disabled={Boolean(overrideDate)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
                >
                  {ORDERED_DAYS.map((d) => (
                    <option key={d.key} value={d.key}>
                      {d.labelEn} ({d.labelBn})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">
                  Or Special Date Override (Optional)
                </label>
                <input
                  type="date"
                  value={overrideDate}
                  onChange={(e) => setOverrideDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
                />
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-300 pt-5">
                <input
                  type="checkbox"
                  checked={notifyMenu}
                  onChange={(e) => setNotifyMenu(e.target.checked)}
                />
                {lang === 'bn'
                  ? 'সকল সদস্যকে মেনু নোটিফিকেশন পাঠান'
                  : 'Notify members about menu update'}
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <input
                type="text"
                required
                placeholder="দুপুরের মেনু (বাংলা)"
                value={lunchBn}
                onChange={(e) => setLunchBn(e.target.value)}
                className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
              />
              <input
                type="text"
                placeholder="Lunch Menu (English)"
                value={lunchEn}
                onChange={(e) => setLunchEn(e.target.value)}
                className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
              />
              <input
                type="text"
                required
                placeholder="রাতের মেনু (বাংলা)"
                value={dinnerBn}
                onChange={(e) => setDinnerBn(e.target.value)}
                className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
              />
              <input
                type="text"
                placeholder="Dinner Menu (English)"
                value={dinnerEn}
                onChange={(e) => setDinnerEn(e.target.value)}
                className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="px-5 py-2 rounded-xl text-xs font-bold text-white btn-glossy"
            >
              {lang === 'bn' ? 'মেনু সংরক্ষণ করুন' : 'Save Cooking Menu'}
            </button>
          </form>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {ORDERED_DAYS.map((day) => {
            const row = weeklyMap.get(day.key);
            return (
              <div
                key={day.key}
                className="p-4 rounded-2xl bg-slate-900/70 border border-slate-800 space-y-2"
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-extrabold text-emerald-300">
                    {lang === 'bn' ? day.labelBn : day.labelEn}
                  </span>
                  <CalendarDays className="w-4 h-4 text-slate-500" />
                </div>
                <div className="text-xs">
                  <p className="text-slate-400">Lunch:</p>
                  <p className="text-white font-semibold">
                    {row ? (lang === 'bn' ? row.lunch_menu_bn : row.lunch_menu_en) : '—'}
                  </p>
                </div>
                <div className="text-xs">
                  <p className="text-slate-400">Dinner:</p>
                  <p className="text-white font-semibold">
                    {row ? (lang === 'bn' ? row.dinner_menu_bn : row.dinner_menu_en) : '—'}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        {overrides.length > 0 && (
          <div className="pt-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-amber-300 mb-2">
              {lang === 'bn' ? 'বিশেষ তারিখের মেনু ওভাররাইড' : 'Special Date Menu Overrides'}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {overrides.map((ov) => (
                <div
                  key={ov.id}
                  className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-400/30 text-xs"
                >
                  <p className="font-bold text-amber-300">{ov.override_date}</p>
                  <p className="text-slate-200 mt-1">
                    Lunch: {lang === 'bn' ? ov.lunch_menu_bn : ov.lunch_menu_en}
                  </p>
                  <p className="text-slate-200">
                    Dinner: {lang === 'bn' ? ov.dinner_menu_bn : ov.dinner_menu_en}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
