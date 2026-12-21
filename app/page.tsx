'use client';

import React from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Calculator,
  CalendarCheck2,
  Code2,
  Globe2,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Wifi,
} from 'lucide-react';
import { BrandLogo } from '@/components/branding/BrandLogo';
import { useAppPreferences } from '@/components/providers/AppPreferencesProvider';

export default function LandingPage() {
  const { lang, toggleLang, triggerSound } = useAppPreferences();

  const highlights = [
    {
      icon: CalendarCheck2,
      titleBn: 'স্মার্ট মিল শীট (Meal ON / Meal OFF)',
      titleEn: 'Smart Meal Sheet (Meal ON / Meal OFF)',
      descBn: 'জানুয়ারি–ডিসেম্বর ২০২৭ ও পরবর্তী বছরের ডায়নামিক ক্যালেন্ডার এবং ওয়ান-ক্লিক Meal OFF রিকোয়েস্ট।',
      descEn: 'Dynamic Jan–Dec 2027+ calendar sheet with instant Meal OFF request & admin approval.',
    },
    {
      icon: Calculator,
      titleBn: 'স্বয়ংক্রিয় ইকুয়াল-স্প্লিট মিল রেট (৳)',
      titleEn: 'Precision Equal-Split Meal Rate (৳)',
      descBn: 'বাজার + গ্যাস খরচ ÷ মোট খাওয়া মিল — নির্ভুল দশমিক হিসাব এবং Joining Date সুরক্ষা।',
      descEn: '(Market + Gas) ÷ Total Consumed Meals with exact Decimal.js precision & Joining Date cutoff.',
    },
    {
      icon: ShieldCheck,
      titleBn: 'শেয়ার্ড বিল ও অনুমোদিত জমা লেজার',
      titleEn: 'Shared Utility Bills & Verified Deposits',
      descBn: 'বিদ্যুৎ, ওয়াই-ফাই, বুয়া বিল বণ্টন এবং অ্যাডমিন অনুমোদিত পেমেন্ট কনফার্মেশন।',
      descEn: 'Electricity, Wi-Fi & Maid equal/custom allocation plus Admin-verified deposit ledger.',
    },
    {
      icon: Wifi,
      titleBn: 'সুরক্ষিত ওয়াই-ফাই ভল্ট ও কমিউনিটি',
      titleEn: 'Protected Wi-Fi Vault & Schedules',
      descBn: 'অনুমোদনভিত্তিক ওয়াই-ফাই পাসওয়ার্ড, বাজার ডিউটি, ৭ দিনের রান্নার রুটিন ও কাস্টম ইভেন্ট।',
      descEn: 'Approval-gated Wi-Fi credentials, Bazar roster, 7-day cooking menu, and Custom Events.',
    },
  ];

  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-30 glass-card border-b border-slate-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex items-center justify-between">
          <BrandLogo variant="header-dark" size="md" />
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                triggerSound('click');
                toggleLang();
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-800/90 hover:bg-slate-700 text-sky-300 border border-slate-700"
            >
              <Globe2 className="w-4 h-4" />
              {lang === 'bn' ? 'English' : 'বাংলা'}
            </button>
            <Link
              href="/login"
              onClick={() => triggerSound('click')}
              className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-200 hover:text-white bg-slate-800/70 border border-slate-700"
            >
              {lang === 'bn' ? 'লগইন' : 'Sign In'}
            </Link>
            <Link
              href="/register"
              onClick={() => triggerSound('click')}
              className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold text-white btn-glossy"
            >
              {lang === 'bn' ? 'রেজিস্ট্রেশন' : 'Get Started'}
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 flex flex-col items-center text-center">
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-sky-500/15 border border-sky-400/30 text-sky-300 text-xs sm:text-sm font-semibold mb-6">
          <Sparkles className="w-4 h-4 text-amber-300" />
          <span>
            {lang === 'bn'
              ? 'ভার্সন ৫.০ • ব্যাচেলর, ডিআইইউ শিক্ষার্থী ও মেস বাসিন্দাদের জন্য'
              : 'Version 5.0 • Built for Bachelor & DIU Student Shared Messes in Bangladesh'}
          </span>
        </div>

        <BrandLogo variant="icon" size="xl" className="mb-6" />

        <h1 className="text-4xl sm:text-6xl font-black tracking-tight text-white max-w-4xl leading-tight">
          Bachelor Zone{' '}
          <span className="bg-gradient-to-r from-sky-400 via-indigo-400 to-emerald-400 bg-clip-text text-transparent">
            Billing
          </span>
        </h1>

        <p className="mt-5 text-base sm:text-xl text-slate-300 max-w-2xl leading-relaxed">
          {lang === 'bn'
            ? 'মিল হিসাব (Meal ON/OFF), বাজার ও গ্যাস খরচ, শেয়ার্ড ইউটিলিটি বিল, অনুমোদিত জমা এবং মাসিক রিপোর্ট — সবকিছু এক প্ল্যাটফর্মে (বাংলাদেশি টাকা ৳)।'
            : 'Complete Smart Mess Management & Billing System in BDT (৳) — Real-time Meal ON/OFF, Market & Gas Pool, Shared Utilities, Verified Deposits, and Android + Web Admin Panel.'}
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
          <Link
            href="/register"
            onClick={() => triggerSound('click')}
            className="inline-flex items-center gap-2 px-7 py-3.5 rounded-2xl text-base font-bold text-white btn-glossy"
          >
            {lang === 'bn' ? 'নতুন মেস সদস্য অ্যাকাউন্ট খুলুন' : 'Register Mess Account'}
            <ArrowRight className="w-5 h-5" />
          </Link>
          <Link
            href="/login"
            onClick={() => triggerSound('click')}
            className="inline-flex items-center gap-2 px-7 py-3.5 rounded-2xl text-base font-bold text-slate-100 glass-card glass-card-3d"
          >
            {lang === 'bn' ? 'ড্যাশবোর্ডে প্রবেশ করুন' : 'Open Dashboard'}
          </Link>
          <Link
            href="/about-developers"
            onClick={() => triggerSound('click')}
            className="inline-flex items-center gap-2 px-5 py-3.5 rounded-2xl text-sm font-semibold text-sky-300 bg-sky-500/10 border border-sky-400/25 hover:bg-sky-500/20 transition"
          >
            <Code2 className="w-4 h-4" />
            {lang === 'bn' ? 'ডেভেলপার টিম' : 'Development Team'}
          </Link>
        </div>

        {/* Feature Cards */}
        <div className="mt-16 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 w-full text-left">
          {highlights.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.titleEn} className="glass-card glass-card-3d rounded-2xl p-6">
                <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-sky-500/25 to-indigo-500/25 border border-sky-400/30 flex items-center justify-center mb-4">
                  <Icon className="w-5 h-5 text-sky-300" />
                </div>
                <h2 className="text-base font-bold text-white">
                  {lang === 'bn' ? item.titleBn : item.titleEn}
                </h2>
                <p className="mt-2 text-sm text-slate-300/90 leading-relaxed">
                  {lang === 'bn' ? item.descBn : item.descEn}
                </p>
              </div>
            );
          })}
        </div>

        {/* Platform Strip */}
        <div className="mt-12 glass-card rounded-2xl px-6 py-4 inline-flex flex-wrap items-center justify-center gap-6 text-xs sm:text-sm text-slate-300">
          <span className="inline-flex items-center gap-2">
            <Smartphone className="w-4 h-4 text-emerald-400" />
            Android App (APK &amp; AAB) + Web Admin Panel
          </span>
          <span className="text-slate-600">•</span>
          <span>Supabase PostgreSQL + Strict RLS</span>
          <span className="text-slate-600">•</span>
          <span>বাংলা + English</span>
        </div>
      </section>
    </div>
  );
}
