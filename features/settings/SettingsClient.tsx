'use client';

import React, { useState } from 'react';
import { BellRing, CheckCircle2, Globe2, Settings, Sparkles, Volume2 } from 'lucide-react';
import { useAppPreferences } from '@/components/providers/AppPreferencesProvider';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';

export interface SettingsClientProps {
  userId: string;
  initialFullName: string;
  initialPhone: string;
  initialNotifPrefs: {
    push_enabled: boolean;
    meal_updates: boolean;
    expense_updates: boolean;
    billing_reminders: boolean;
    schedule_reminders: boolean;
    event_alerts: boolean;
  };
}

export function SettingsClient({
  userId,
  initialFullName,
  initialPhone,
  initialNotifPrefs,
}: SettingsClientProps) {
  const {
    lang,
    setLang,
    soundEnabled,
    setSoundEnabled,
    vibrationEnabled,
    setVibrationEnabled,
    reducedMotion,
    setReducedMotion,
    triggerSound,
  } = useAppPreferences();

  const [fullName, setFullName] = useState(initialFullName);
  const [prefs, setPrefs] = useState(initialNotifPrefs);
  const [saved, setSaved] = useState(false);

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSaved(false);
    const supabase = createSupabaseBrowserClient();

    await Promise.all([
      supabase
        .from('profiles')
        .update({
          full_name: fullName.trim(),
          preferred_language: lang,
          sound_enabled: soundEnabled,
          vibration_enabled: vibrationEnabled,
          reduced_motion: reducedMotion,
        })
        .eq('id', userId),
      supabase.from('notification_preferences').upsert({
        user_id: userId,
        ...prefs,
      }),
    ]);

    triggerSound('approved');
    setSaved(true);
  }

  return (
    <form onSubmit={handleSaveSettings} className="max-w-3xl space-y-6">
      <div className="glass-card rounded-3xl p-6">
        <h1 className="text-xl sm:text-2xl font-extrabold text-white flex items-center gap-2">
          <Settings className="w-6 h-6 text-sky-400" />
          <span>{lang === 'bn' ? 'অ্যাপ ও প্রোফাইল সেটিংস' : 'Application & Profile Settings'}</span>
        </h1>
        {saved && (
          <p className="mt-3 inline-flex items-center gap-1.5 text-xs text-emerald-300 bg-emerald-500/15 px-3 py-1.5 rounded-xl border border-emerald-500/30">
            <CheckCircle2 className="w-4 h-4" />
            {lang === 'bn' ? 'সেটিংস সফলভাবে সংরক্ষিত হয়েছে!' : 'Settings saved!'}
          </p>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-5">
          <div>
            <label className="block text-xs text-slate-400 mb-1">
              {lang === 'bn' ? 'পূর্ণ নাম' : 'Full Name'}
            </label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">
              {lang === 'bn' ? 'নিবন্ধিত মোবাইল' : 'Registered Mobile'}
            </label>
            <input
              type="text"
              disabled
              value={initialPhone || '—'}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900/60 border border-slate-800 text-sm text-slate-400"
            />
          </div>
        </div>
      </div>

      {/* Language, Sound, Vibration & Reduced Motion (Part 25) */}
      <div className="glass-card rounded-3xl p-6 space-y-4">
        <h2 className="text-base font-extrabold text-white flex items-center gap-2">
          <Globe2 className="w-5 h-5 text-sky-400" />
          <span>
            {lang === 'bn'
              ? 'ভাষা, সাউন্ড ইফেক্ট ও অ্যাক্সেসিবিলিটি'
              : 'Language (বাংলা + English), Sound Effects & Motion'}
          </span>
        </h2>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              setLang('bn');
              triggerSound('click');
            }}
            className={`px-4 py-2 rounded-xl text-xs font-bold border ${
              lang === 'bn'
                ? 'bg-sky-500 text-slate-950 border-sky-400'
                : 'bg-slate-900 text-slate-300 border-slate-700'
            }`}
          >
            বাংলা (Bengali)
          </button>
          <button
            type="button"
            onClick={() => {
              setLang('en');
              triggerSound('click');
            }}
            className={`px-4 py-2 rounded-xl text-xs font-bold border ${
              lang === 'en'
                ? 'bg-sky-500 text-slate-950 border-sky-400'
                : 'bg-slate-900 text-slate-300 border-slate-700'
            }`}
          >
            English
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
          <label className="p-3.5 rounded-2xl bg-slate-900/75 border border-slate-800 flex items-center justify-between text-xs text-slate-200 cursor-pointer">
            <span className="flex items-center gap-2">
              <Volume2 className="w-4 h-4 text-emerald-400" />
              Master Sound ON/OFF
            </span>
            <input
              type="checkbox"
              checked={soundEnabled}
              onChange={(e) => setSoundEnabled(e.target.checked)}
            />
          </label>

          <label className="p-3.5 rounded-2xl bg-slate-900/75 border border-slate-800 flex items-center justify-between text-xs text-slate-200 cursor-pointer">
            <span>Haptic Vibration</span>
            <input
              type="checkbox"
              checked={vibrationEnabled}
              onChange={(e) => setVibrationEnabled(e.target.checked)}
            />
          </label>

          <label className="p-3.5 rounded-2xl bg-slate-900/75 border border-slate-800 flex items-center justify-between text-xs text-slate-200 cursor-pointer">
            <span className="flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-amber-300" />
              Reduced Motion
            </span>
            <input
              type="checkbox"
              checked={reducedMotion}
              onChange={(e) => setReducedMotion(e.target.checked)}
            />
          </label>
        </div>
      </div>

      {/* Notification Preferences (Part 22) */}
      <div className="glass-card rounded-3xl p-6 space-y-4">
        <h2 className="text-base font-extrabold text-white flex items-center gap-2">
          <BellRing className="w-5 h-5 text-amber-400" />
          <span>{lang === 'bn' ? 'নোটিফিকেশন পছন্দসমূহ' : 'Notification Preferences'}</span>
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          {(
            [
              ['push_enabled', 'Android FCM Push Notifications'],
              ['meal_updates', 'Meal ON/OFF Approvals & Updates'],
              ['expense_updates', 'New Market & Gas Expense Alerts'],
              ['billing_reminders', '1st-of-Month Unpaid Bill Reminders'],
              ['schedule_reminders', 'Shopping (Bazar) & Cooking Reminders'],
              ['event_alerts', 'Custom Event & Payment Deadlines'],
            ] as const
          ).map(([key, label]) => (
            <label
              key={key}
              className="p-3.5 rounded-2xl bg-slate-900/75 border border-slate-800 flex items-center justify-between text-slate-200 cursor-pointer"
            >
              <span>{label}</span>
              <input
                type="checkbox"
                checked={prefs[key]}
                onChange={(e) => setPrefs((p) => ({ ...p, [key]: e.target.checked }))}
              />
            </label>
          ))}
        </div>
      </div>

      <button
        type="submit"
        className="px-7 py-3 rounded-2xl text-sm font-bold text-white btn-glossy"
      >
        {lang === 'bn' ? 'সব সেটিংস সংরক্ষণ করুন' : 'Save All Preferences'}
      </button>
    </form>
  );
}
