'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertCircle, Globe2, Lock, Mail, Phone } from 'lucide-react';
import { BrandLogo } from '@/components/branding/BrandLogo';
import { useAppPreferences } from '@/components/providers/AppPreferencesProvider';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import { isValidBangladeshPhone, normalizeBangladeshPhone } from '@/lib/validators';

export default function LoginPage() {
  const router = useRouter();
  const { lang, t, toggleLang, triggerSound } = useAppPreferences();
  const [mode, setMode] = useState<'email' | 'phone'>('email');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);

    const supabase = createSupabaseBrowserClient();
    setLoading(true);

    try {
      if (mode === 'phone') {
        if (!isValidBangladeshPhone(phone)) {
          throw new Error(
            lang === 'bn'
              ? 'সঠিক বাংলাদেশি মোবাইল নম্বর দিন (+8801XXXXXXXXX অথবা 01XXXXXXXXX)।'
              : 'Enter a valid Bangladesh mobile number (+8801XXXXXXXXX or 01XXXXXXXXX).'
          );
        }
        const normalizedPhone = normalizeBangladeshPhone(phone);
        const { error } = await supabase.auth.signInWithPassword({
          phone: normalizedPhone,
          password,
        });
        if (error) throw error;
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) throw error;
      }

      triggerSound('approved');
      router.push('/dashboard');
      router.refresh();
    } catch (err) {
      triggerSound('error');
      const message = err instanceof Error ? err.message : 'Authentication failed.';
      setErrorMsg(message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col justify-center items-center px-4 py-10">
      <div className="w-full max-w-md glass-card rounded-3xl p-7 sm:p-8">
        <div className="flex items-center justify-between mb-6">
          <Link href="/">
            <BrandLogo variant="header-dark" size="sm" />
          </Link>
          <button
            type="button"
            onClick={() => {
              triggerSound('click');
              toggleLang();
            }}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-800 text-sky-300 border border-slate-700"
          >
            <Globe2 className="w-3.5 h-3.5" />
            {t.switchLang}
          </button>
        </div>

        <h1 className="text-xl sm:text-2xl font-extrabold text-white">{t.auth.loginTitle}</h1>
        <p className="text-xs sm:text-sm text-slate-400 mt-1">{t.tagline}</p>

        {/* Auth Method Switcher */}
        <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-900/80 border border-slate-800 mt-6">
          <button
            type="button"
            onClick={() => {
              triggerSound('click');
              setMode('email');
              setErrorMsg(null);
            }}
            className={`py-2 rounded-lg text-xs font-bold transition ${
              mode === 'email'
                ? 'bg-sky-500/25 text-sky-200 border border-sky-400/40'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            {t.auth.emailTab}
          </button>
          <button
            type="button"
            onClick={() => {
              triggerSound('click');
              setMode('phone');
              setErrorMsg(null);
            }}
            className={`py-2 rounded-lg text-xs font-bold transition ${
              mode === 'phone'
                ? 'bg-sky-500/25 text-sky-200 border border-sky-400/40'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            {t.auth.phoneTab}
          </button>
        </div>

        {mode === 'phone' && (
          <p className="mt-3 text-[11px] text-amber-300/90 bg-amber-500/10 border border-amber-400/25 rounded-xl p-2.5">
            {t.auth.smsProviderNotice}
          </p>
        )}

        {errorMsg && (
          <div className="mt-4 flex items-start gap-2.5 p-3 rounded-xl bg-rose-500/15 border border-rose-500/35 text-xs text-rose-200">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {mode === 'email' ? (
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                {t.auth.emailLabel}
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="student@diu.edu.bd"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-900/80 border border-slate-700 text-sm text-white focus:outline-none focus:border-sky-400"
                />
              </div>
            </div>
          ) : (
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                {t.auth.phoneLabel}
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+88017XXXXXXXX / 017XXXXXXXX"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-900/80 border border-slate-700 text-sm text-white focus:outline-none focus:border-sky-400"
                />
              </div>
            </div>
          )}

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-semibold text-slate-300">
                {t.auth.passwordLabel}
              </label>
              <Link
                href="/forgot-password"
                className="text-xs font-medium text-sky-400 hover:text-sky-300"
              >
                {t.auth.forgotPassword}
              </Link>
            </div>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-900/80 border border-slate-700 text-sm text-white focus:outline-none focus:border-sky-400"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl text-sm font-bold text-white btn-glossy disabled:opacity-60"
          >
            {loading ? '...' : t.auth.loginBtn}
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-slate-400">
          {lang === 'bn' ? 'এখনও অ্যাকাউন্ট নেই?' : "Don't have an account yet?"}{' '}
          <Link href="/register" className="text-sky-400 font-semibold hover:underline">
            {t.auth.registerBtn}
          </Link>
        </p>
      </div>
    </div>
  );
}
