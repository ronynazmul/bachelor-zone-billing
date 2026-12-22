'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertCircle, CheckCircle2, Globe2, Home, Lock, Mail, Phone, User } from 'lucide-react';
import { BrandLogo } from '@/components/branding/BrandLogo';
import { useAppPreferences } from '@/components/providers/AppPreferencesProvider';
import { Ambient3DBackdrop, Tilt3DCard } from '@/components/ui/ThreeDMotion';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import { isValidBangladeshPhone, normalizeBangladeshPhone } from '@/lib/validators';

interface MessOption {
  id: string;
  name: string;
  slug: string;
}

export default function RegisterPage() {
  const router = useRouter();
  const { lang, t, toggleLang, triggerSound } = useAppPreferences();

  const [authChannel, setAuthChannel] = useState<'email' | 'phone'>('email');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [messList, setMessList] = useState<MessOption[]>([]);
  const [selectedMessId, setSelectedMessId] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    const supabase = createSupabaseBrowserClient();
    supabase
      .from('mess_groups')
      .select('id, name, slug')
      .eq('is_active', true)
      .order('created_at', { ascending: true })
      .then(({ data }) => {
        if (data && data.length > 0) {
          setMessList(data as MessOption[]);
          setSelectedMessId(data[0].id);
        }
      });
  }, []);

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (fullName.trim().length < 2) {
      setErrorMsg(lang === 'bn' ? 'অনুগ্রহ করে পূর্ণ নাম লিখুন।' : 'Please enter your full name.');
      return;
    }

    if (!isValidBangladeshPhone(phone)) {
      triggerSound('error');
      setErrorMsg(
        lang === 'bn'
          ? 'সঠিক বাংলাদেশি মোবাইল নম্বর দিন (+8801XXXXXXXXX বা 01XXXXXXXXX)।'
          : 'Invalid Bangladesh mobile number. Use +8801XXXXXXXXX or 01XXXXXXXXX.'
      );
      return;
    }

    const normalizedPhone = normalizeBangladeshPhone(phone);
    const supabase = createSupabaseBrowserClient();
    setLoading(true);

    try {
      const appOrigin =
        process.env.NEXT_PUBLIC_APP_URL && !process.env.NEXT_PUBLIC_APP_URL.includes('localhost')
          ? process.env.NEXT_PUBLIC_APP_URL.replace(/\/$/, '')
          : window.location.origin;

      const signUpPayload =
        authChannel === 'phone'
          ? {
              phone: normalizedPhone,
              password,
              options: {
                data: {
                  full_name: fullName.trim(),
                  phone: normalizedPhone,
                  requested_mess_id: selectedMessId || null,
                },
              },
            }
          : {
              email: email.trim(),
              password,
              options: {
                emailRedirectTo: `${appOrigin}/auth/callback?next=/dashboard`,
                data: {
                  full_name: fullName.trim(),
                  phone: normalizedPhone,
                  requested_mess_id: selectedMessId || null,
                },
              },
            };

      const { data, error } = await supabase.auth.signUp(signUpPayload);
      if (error) throw error;

      // If a session is immediately active and a target mess exists, submit pending membership request
      if (data.session && data.user && selectedMessId) {
        await supabase.from('mess_memberships').insert({
          mess_id: selectedMessId,
          user_id: data.user.id,
          role: 'member',
          approval_status: 'pending',
          membership_status: 'pending',
        });
      }

      triggerSound('request_submitted');

      if (data.session) {
        router.push('/dashboard');
        router.refresh();
      } else {
        setSuccessMsg(
          lang === 'bn'
            ? 'রেজিস্ট্রেশন সফল হয়েছে! আপনার ইমেইল/মোবাইল ভেরিফাই করুন। ভেরিফিকেশনের পর অ্যাকাউন্টটি অ্যাডমিন অনুমোদনের (Pending Approval) তালিকায় যুক্ত হবে।'
            : 'Registration submitted! Please verify your email/phone; once signed in, your account enters Pending Approval until the Mess Admin approves your Joining Date.'
        );
      }
    } catch (err) {
      triggerSound('error');
      setErrorMsg(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col justify-center items-center px-4 py-8 relative">
      <Ambient3DBackdrop />
      <Tilt3DCard maxTilt={7} depthZ={16} className="w-full max-w-lg rounded-[30px] p-6 sm:p-8">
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

        <h1 className="text-xl sm:text-2xl font-extrabold text-white">{t.auth.registerTitle}</h1>
        <p className="text-xs sm:text-sm text-slate-400 mt-1">
          {lang === 'bn'
            ? 'অ্যাডমিন অনুমোদনের পর আপনার Joining Date থেকে মিল ও বিলিং হিসাব শুরু হবে।'
            : 'Your meal sheet and billing calculations start strictly from your Admin-assigned Joining Date.'}
        </p>

        <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-900/80 border border-slate-800 mt-5">
          <button
            type="button"
            onClick={() => setAuthChannel('email')}
            className={`py-2 rounded-lg text-xs font-bold transition ${
              authChannel === 'email'
                ? 'bg-sky-500/25 text-sky-200 border border-sky-400/40'
                : 'text-slate-400'
            }`}
          >
            {lang === 'bn' ? 'ইমেইল + বিডি মোবাইল' : 'Email + BD Mobile'}
          </button>
          <button
            type="button"
            onClick={() => setAuthChannel('phone')}
            className={`py-2 rounded-lg text-xs font-bold transition ${
              authChannel === 'phone'
                ? 'bg-sky-500/25 text-sky-200 border border-sky-400/40'
                : 'text-slate-400'
            }`}
          >
            {lang === 'bn' ? 'এসএমএস ফোন রেজিস্ট্রেশন' : 'Direct SMS Phone Auth'}
          </button>
        </div>

        {authChannel === 'phone' && (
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

        {successMsg && (
          <div className="mt-4 flex items-start gap-2.5 p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-xs text-emerald-200">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <span>{successMsg}</span>
          </div>
        )}

        <form onSubmit={handleRegister} className="mt-5 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              {t.auth.fullNameLabel}
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder={lang === 'bn' ? 'যেমন: তানভীর আহমেদ' : 'e.g., Tanvir Ahmed'}
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-900/80 border border-slate-700 text-sm text-white focus:outline-none focus:border-sky-400"
              />
            </div>
          </div>

          {authChannel === 'email' && (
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
                  placeholder="resident@diu.edu.bd"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-900/80 border border-slate-700 text-sm text-white focus:outline-none focus:border-sky-400"
                />
              </div>
            </div>
          )}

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
                placeholder="017XXXXXXXX / +88017XXXXXXXX"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-900/80 border border-slate-700 text-sm text-white focus:outline-none focus:border-sky-400"
              />
            </div>
          </div>

          {messList.length > 0 && (
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                {t.auth.selectMessLabel}
              </label>
              <div className="relative">
                <Home className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                <select
                  value={selectedMessId}
                  onChange={(e) => setSelectedMessId(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-900/90 border border-slate-700 text-sm text-white focus:outline-none focus:border-sky-400"
                >
                  {messList.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                  <option value="">
                    {lang === 'bn'
                      ? '+ নতুন মেস তৈরি করব (প্রাইমারি অ্যাডমিন হিসেবে)'
                      : '+ Initialize a New Mess (as Primary Admin)'}
                  </option>
                </select>
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              {t.auth.passwordLabel}
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={lang === 'bn' ? 'কমপক্ষে ৮ অক্ষর' : 'Minimum 8 characters'}
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-900/80 border border-slate-700 text-sm text-white focus:outline-none focus:border-sky-400"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl text-sm font-bold text-white btn-glossy disabled:opacity-60"
          >
            {loading ? '...' : t.auth.registerBtn}
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-slate-400">
          {lang === 'bn' ? 'ইতিমধ্যে অ্যাকাউন্ট আছে?' : 'Already registered?'}{' '}
          <Link href="/login" className="text-sky-400 font-semibold hover:underline">
            {t.auth.loginBtn}
          </Link>
        </p>
      </Tilt3DCard>
    </div>
  );
}
