'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { AlertCircle, ArrowLeft, Eye, EyeOff, Globe2, Lock, Mail, Phone } from 'lucide-react';
import { BrandLogo } from '@/components/branding/BrandLogo';
import { useAppPreferences } from '@/components/providers/AppPreferencesProvider';
import { Ambient3DBackdrop, Tilt3DCard } from '@/components/ui/ThreeDMotion';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import { isValidBangladeshPhone, normalizeBangladeshPhone } from '@/lib/validators';

export default function LoginPage() {
  const { lang, t, toggleLang, reducedMotion, triggerSound } = useAppPreferences();
  const [mode, setMode] = useState<'email' | 'phone'>('email');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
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

        // First resolve the registered email linked to this Bangladesh mobile number
        const { data: linkedEmail } = await supabase.rpc('resolve_login_email_by_phone', {
          p_phone: normalizedPhone,
        });

        if (linkedEmail && typeof linkedEmail === 'string') {
          const { error } = await supabase.auth.signInWithPassword({
            email: linkedEmail,
            password,
          });
          if (error) throw error;
        } else {
          const { error } = await supabase.auth.signInWithPassword({
            phone: normalizedPhone,
            password,
          });
          if (error) throw error;
        }
      } else {
        const cleanIdentifier = email.trim();
        // Also gracefully handle if user typed their BD phone number inside the Email tab!
        if (isValidBangladeshPhone(cleanIdentifier)) {
          const normalizedPhone = normalizeBangladeshPhone(cleanIdentifier);
          const { data: linkedEmail } = await supabase.rpc('resolve_login_email_by_phone', {
            p_phone: normalizedPhone,
          });
          if (!linkedEmail || typeof linkedEmail !== 'string') {
            throw new Error(
              lang === 'bn'
                ? 'এই মোবাইল নম্বরে কোনো অ্যাকাউন্ট পাওয়া যায়নি। অনুগ্রহ করে আগে রেজিস্ট্রেশন করুন।'
                : 'No account found for this mobile number. Please register first.'
            );
          }
          const { error } = await supabase.auth.signInWithPassword({
            email: linkedEmail,
            password,
          });
          if (error) throw error;
        } else {
          const { error } = await supabase.auth.signInWithPassword({
            email: cleanIdentifier,
            password,
          });
          if (error) throw error;
        }
      }

      triggerSound('approved');
      // Full navigation ensures fresh server auth cookies immediately inside Android WebView & Desktop
      window.location.assign('/dashboard');
    } catch (err) {
      triggerSound('error');
      const raw = err instanceof Error ? err.message : 'Authentication failed.';
      const friendly =
        raw.toLowerCase().includes('invalid login credentials')
          ? lang === 'bn'
            ? 'ইমেইল/মোবাইল অথবা পাসওয়ার্ড সঠিক নয়।'
            : 'Invalid email/mobile or password.'
          : raw;
      setErrorMsg(friendly);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col justify-center items-center px-4 py-8 relative">
      <Ambient3DBackdrop />

      <div className="w-full max-w-md">
        <div className="flex items-center justify-between mb-4 px-1">
          <Link
            href="/"
            onClick={() => triggerSound('click')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-900/80 text-slate-300 border border-slate-800"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-sky-400" />
            {lang === 'bn' ? 'হোম' : 'Home'}
          </Link>
          <button
            type="button"
            onClick={() => {
              triggerSound('click');
              toggleLang();
            }}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-extrabold bg-slate-900/90 text-sky-300 border border-sky-500/30"
          >
            <Globe2 className="w-3.5 h-3.5" />
            {t.switchLang}
          </button>
        </div>

        <Tilt3DCard maxTilt={6} depthZ={12} className="rounded-[30px] p-6 sm:p-8">
          <div className="flex flex-col items-center text-center mb-5">
            <motion.div
              animate={reducedMotion ? undefined : { y: [0, -5, 0], rotateY: [-6, 6, -6] }}
              transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
              className="mb-3"
            >
              <BrandLogo variant="icon" size="lg" />
            </motion.div>
            <h1 className="text-xl sm:text-2xl font-black text-white">{t.auth.loginTitle}</h1>
            <p className="text-xs text-slate-400 mt-1">{t.tagline}</p>
          </div>

          <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-slate-950/85 border border-slate-800">
            <button
              type="button"
              onClick={() => {
                triggerSound('click');
                setMode('email');
                setErrorMsg(null);
              }}
              className={`py-2.5 rounded-xl text-xs font-extrabold transition ${
                mode === 'email'
                  ? 'bg-gradient-to-r from-sky-500/30 to-indigo-500/30 text-sky-200 border border-sky-400/40 shadow'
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
              className={`py-2.5 rounded-xl text-xs font-extrabold transition ${
                mode === 'phone'
                  ? 'bg-gradient-to-r from-sky-500/30 to-indigo-500/30 text-sky-200 border border-sky-400/40 shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {t.auth.phoneTab}
            </button>
          </div>

          {errorMsg && (
            <div className="mt-4 flex items-start gap-2.5 p-3 rounded-xl bg-rose-500/15 border border-rose-500/35 text-xs text-rose-200">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {mode === 'email' ? (
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">
                  {t.auth.emailLabel}
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-sky-400 absolute left-3.5 top-3.5" />
                  <input
                    type="text"
                    required
                    autoComplete="username"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="student@diu.edu.bd / 017XXXXXXXX"
                    className="w-full pl-10 pr-4 py-3 rounded-2xl bg-slate-950/85 border border-slate-700/90 text-sm text-white focus:outline-none focus:border-sky-400"
                  />
                </div>
              </div>
            ) : (
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">
                  {t.auth.phoneLabel}
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-sky-400 absolute left-3.5 top-3.5" />
                  <input
                    type="tel"
                    required
                    autoComplete="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="017XXXXXXXX / +88017XXXXXXXX"
                    className="w-full pl-10 pr-4 py-3 rounded-2xl bg-slate-950/85 border border-slate-700/90 text-sm text-white focus:outline-none focus:border-sky-400"
                  />
                </div>
              </div>
            )}

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-bold text-slate-300">
                  {t.auth.passwordLabel}
                </label>
                <Link
                  href="/forgot-password"
                  className="text-xs font-semibold text-sky-400 hover:text-sky-300"
                >
                  {t.auth.forgotPassword}
                </Link>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-sky-400 absolute left-3.5 top-3.5" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-10 pr-11 py-3 rounded-2xl bg-slate-950/85 border border-slate-700/90 text-sm text-white focus:outline-none focus:border-sky-400"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label="Toggle password visibility"
                  className="absolute right-3 top-3 text-slate-400 hover:text-sky-300"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 rounded-2xl text-sm font-black text-white btn-glossy disabled:opacity-60 cursor-pointer"
            >
              {loading ? '...' : t.auth.loginBtn}
            </button>
          </form>

          <p className="mt-6 text-center text-xs text-slate-400">
            {lang === 'bn' ? 'এখনও অ্যাকাউন্ট নেই?' : "Don't have an account yet?"}{' '}
            <Link href="/register" className="text-sky-400 font-extrabold hover:underline">
              {t.auth.registerBtn}
            </Link>
          </p>
        </Tilt3DCard>
      </div>
    </div>
  );
}
