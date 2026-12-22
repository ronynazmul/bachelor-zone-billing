'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { AlertCircle, CheckCircle2, Mail } from 'lucide-react';
import { BrandLogo } from '@/components/branding/BrandLogo';
import { useAppPreferences } from '@/components/providers/AppPreferencesProvider';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';

export default function ForgotPasswordPage() {
  const { lang, t, triggerSound } = useAppPreferences();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  async function handleReset(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);
    try {
      const appOrigin =
        process.env.NEXT_PUBLIC_APP_URL && !process.env.NEXT_PUBLIC_APP_URL.includes('localhost')
          ? process.env.NEXT_PUBLIC_APP_URL.replace(/\/$/, '')
          : window.location.origin;
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${appOrigin}/auth/callback?next=/reset-password`,
      });
      if (error) throw error;
      triggerSound('request_submitted');
      setSent(true);
    } catch (err) {
      triggerSound('error');
      setErrorMsg(err instanceof Error ? err.message : 'Failed to send password reset email.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <div className="w-full max-w-md glass-card rounded-3xl p-7">
        <BrandLogo variant="header-dark" size="sm" className="mb-5" />
        <h1 className="text-xl font-extrabold text-white">
          {lang === 'bn' ? 'পাসওয়ার্ড রিকভারি' : 'Secure Password Recovery'}
        </h1>
        <p className="text-xs text-slate-400 mt-1">
          {lang === 'bn'
            ? 'আপনার নিবন্ধিত ইমেইলে নিরাপদ পাসওয়ার্ড রিসেট লিংক পাঠানো হবে।'
            : 'We will send a secure one-time password reset link to your registered email.'}
        </p>

        {errorMsg && (
          <div className="mt-4 flex items-center gap-2 p-3 rounded-xl bg-rose-500/15 border border-rose-500/35 text-xs text-rose-200">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {sent ? (
          <div className="mt-5 p-4 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-xs text-emerald-200 flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <span>
              {lang === 'bn'
                ? 'রিসেট লিংক পাঠানো হয়েছে! আপনার ইমেইল ইনবক্স চেক করুন।'
                : 'Reset link sent! Please check your email inbox.'}
            </span>
          </div>
        ) : (
          <form onSubmit={handleReset} className="mt-5 space-y-4">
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
                  placeholder="user@example.com"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-900/80 border border-slate-700 text-sm text-white focus:outline-none focus:border-sky-400"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl text-sm font-bold text-white btn-glossy"
            >
              {loading ? '...' : t.auth.resetPasswordBtn}
            </button>
          </form>
        )}

        <div className="mt-5 text-center">
          <Link href="/login" className="text-xs text-sky-400 font-semibold hover:underline">
            ← {t.auth.loginBtn}
          </Link>
        </div>
      </div>
    </div>
  );
}
