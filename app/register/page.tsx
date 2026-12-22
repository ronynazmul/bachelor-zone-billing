'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Globe2,
  Home,
  Lock,
  Mail,
  Phone,
  User,
} from 'lucide-react';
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
  const { lang, t, toggleLang, triggerSound } = useAppPreferences();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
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

    if (password.length < 6) {
      triggerSound('error');
      setErrorMsg(
        lang === 'bn'
          ? 'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।'
          : 'Password must be at least 6 characters.'
      );
      return;
    }

    const normalizedPhone = normalizeBangladeshPhone(phone);
    const cleanEmail = email.trim().toLowerCase();
    const supabase = createSupabaseBrowserClient();
    setLoading(true);

    try {
      const appOrigin =
        process.env.NEXT_PUBLIC_APP_URL && !process.env.NEXT_PUBLIC_APP_URL.includes('localhost')
          ? process.env.NEXT_PUBLIC_APP_URL.replace(/\/$/, '')
          : window.location.origin;

      const { data, error } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        options: {
          emailRedirectTo: `${appOrigin}/auth/callback?next=/dashboard`,
          data: {
            full_name: fullName.trim(),
            phone: normalizedPhone,
            requested_mess_id: selectedMessId || null,
          },
        },
      });

      if (error) throw error;

      // Because our DB trigger auto-confirms email_confirmed_at BEFORE INSERT,
      // ensure an active session is established immediately even if signUp didn't return one directly.
      let activeSession = data.session;
      if (!activeSession) {
        const signInRes = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });
        if (!signInRes.error && signInRes.data.session) {
          activeSession = signInRes.data.session;
        }
      }

      if (activeSession && selectedMessId) {
        await supabase
          .from('mess_memberships')
          .upsert(
            {
              mess_id: selectedMessId,
              user_id: activeSession.user.id,
              role: 'member',
              approval_status: 'pending',
              membership_status: 'pending',
            },
            { onConflict: 'mess_id,user_id' }
          );
      }

      triggerSound('approved');

      if (activeSession) {
        setSuccessMsg(
          lang === 'bn'
            ? 'অ্যাকাউন্ট তৈরি সফল হয়েছে! ড্যাশবোর্ডে প্রবেশ করা হচ্ছে...'
            : 'Account created! Redirecting to dashboard...'
        );
        window.location.assign('/dashboard');
        return;
      }

      setSuccessMsg(
        lang === 'bn'
          ? 'রেজিস্ট্রেশন সম্পন্ন হয়েছে! এখন লগইন পেজ থেকে প্রবেশ করুন।'
          : 'Registration complete! You can now sign in.'
      );
      window.location.assign('/login');
    } catch (err) {
      triggerSound('error');
      const raw = err instanceof Error ? err.message : 'Registration failed.';
      const friendly =
        raw.toLowerCase().includes('already registered')
          ? lang === 'bn'
            ? 'এই ইমেইল দিয়ে ইতিমধ্যেই অ্যাকাউন্ট খোলা আছে। অনুগ্রহ করে লগইন করুন।'
            : 'An account with this email already exists. Please sign in.'
          : raw;
      setErrorMsg(friendly);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col justify-center items-center px-4 py-8 relative">
      <Ambient3DBackdrop />

      <div className="w-full max-w-lg">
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
          <div className="flex flex-col items-center text-center mb-4">
            <BrandLogo variant="icon" size="md" className="mb-3" />
            <h1 className="text-xl sm:text-2xl font-black text-white">{t.auth.registerTitle}</h1>
            <p className="text-xs text-slate-400 mt-1">
              {lang === 'bn'
                ? 'ইমেইল ও বাংলাদেশি মোবাইল নম্বর দিয়ে রেজিস্ট্রেশন করুন — পরে ইমেইল বা মোবাইল যেকোনোটি দিয়েই লগইন করতে পারবেন।'
                : 'Register with Email & BD Mobile — afterwards you can sign in using either Email or Mobile!'}
            </p>
          </div>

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
              <label className="block text-xs font-bold text-slate-300 mb-1.5">
                {t.auth.fullNameLabel}
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-sky-400 absolute left-3.5 top-3.5" />
                <input
                  type="text"
                  required
                  autoComplete="name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder={lang === 'bn' ? 'যেমন: মো. নাজমুল ইসলাম' : 'e.g., Md Nazmul Islam'}
                  className="w-full pl-10 pr-4 py-3 rounded-2xl bg-slate-950/85 border border-slate-700 text-sm text-white focus:outline-none focus:border-sky-400"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">
                {t.auth.emailLabel}
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-sky-400 absolute left-3.5 top-3.5" />
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="resident@diu.edu.bd"
                  className="w-full pl-10 pr-4 py-3 rounded-2xl bg-slate-950/85 border border-slate-700 text-sm text-white focus:outline-none focus:border-sky-400"
                />
              </div>
            </div>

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
                  className="w-full pl-10 pr-4 py-3 rounded-2xl bg-slate-950/85 border border-slate-700 text-sm text-white focus:outline-none focus:border-sky-400"
                />
              </div>
            </div>

            {messList.length > 0 && (
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">
                  {t.auth.selectMessLabel}
                </label>
                <div className="relative">
                  <Home className="w-4 h-4 text-sky-400 absolute left-3.5 top-3.5" />
                  <select
                    value={selectedMessId}
                    onChange={(e) => setSelectedMessId(e.target.value)}
                    className="w-full pl-10 pr-4 py-3 rounded-2xl bg-slate-950/90 border border-slate-700 text-sm text-white focus:outline-none focus:border-sky-400"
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
              <label className="block text-xs font-bold text-slate-300 mb-1.5">
                {t.auth.passwordLabel}
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-sky-400 absolute left-3.5 top-3.5" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={lang === 'bn' ? 'কমপক্ষে ৬ অক্ষর' : 'Minimum 6 characters'}
                  className="w-full pl-10 pr-11 py-3 rounded-2xl bg-slate-950/85 border border-slate-700 text-sm text-white focus:outline-none focus:border-sky-400"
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
              {loading ? '...' : t.auth.registerBtn}
            </button>
          </form>

          <p className="mt-6 text-center text-xs text-slate-400">
            {lang === 'bn' ? 'ইতিমধ্যে অ্যাকাউন্ট আছে?' : 'Already registered?'}{' '}
            <Link href="/login" className="text-sky-400 font-extrabold hover:underline">
              {t.auth.loginBtn}
            </Link>
          </p>
        </Tilt3DCard>
      </div>
    </div>
  );
}
