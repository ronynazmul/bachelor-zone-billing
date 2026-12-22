'use client';

import React from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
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
import { Ambient3DBackdrop, Tilt3DCard } from '@/components/ui/ThreeDMotion';

export default function LandingPage() {
  const { lang, toggleLang, reducedMotion, triggerSound } = useAppPreferences();

  const highlights = [
    {
      icon: CalendarCheck2,
      gradient: 'from-emerald-400 to-teal-500',
      titleBn: 'স্মার্ট মিল শীট (Meal ON / Meal OFF)',
      titleEn: 'Smart Meal Sheet (Meal ON / Meal OFF)',
      descBn:
        'জানুয়ারি–ডিসেম্বর ২০২৭ ও পরবর্তী বছরের ডায়নামিক ক্যালেন্ডার এবং ওয়ান-ক্লিক Meal OFF রিকোয়েস্ট।',
      descEn:
        'Dynamic Jan–Dec 2027+ calendar sheet with instant Meal OFF request & admin approval.',
    },
    {
      icon: Calculator,
      gradient: 'from-sky-400 to-indigo-500',
      titleBn: 'স্বয়ংক্রিয় ইকুয়াল-স্প্লিট মিল রেট (৳)',
      titleEn: 'Precision Equal-Split Meal Rate (৳)',
      descBn:
        'বাজার + গ্যাস খরচ ÷ মোট খাওয়া মিল — নির্ভুল দশমিক হিসাব এবং Joining Date সুরক্ষা।',
      descEn:
        '(Market + Gas) ÷ Total Consumed Meals with exact Decimal.js precision & Joining Date cutoff.',
    },
    {
      icon: ShieldCheck,
      gradient: 'from-purple-400 to-fuchsia-500',
      titleBn: 'শেয়ার্ড বিল ও অনুমোদিত জমা লেজার',
      titleEn: 'Shared Utility Bills & Verified Deposits',
      descBn:
        'বিদ্যুৎ, ওয়াই-ফাই, বুয়া বিল বণ্টন এবং অ্যাডমিন অনুমোদিত পেমেন্ট কনফার্মেশন।',
      descEn:
        'Electricity, Wi-Fi & Maid equal/custom allocation plus Admin-verified deposit ledger.',
    },
    {
      icon: Wifi,
      gradient: 'from-amber-400 to-orange-500',
      titleBn: 'সুরক্ষিত ওয়াই-ফাই ভল্ট ও কমিউনিটি',
      titleEn: 'Protected Wi-Fi Vault & Schedules',
      descBn:
        'অনুমোদনভিত্তিক ওয়াই-ফাই পাসওয়ার্ড, বাজার ডিউটি, ৭ দিনের রান্নার রুটিন ও কাস্টম ইভেন্ট।',
      descEn:
        'Approval-gated Wi-Fi credentials, Bazar roster, 7-day cooking menu, and Custom Events.',
    },
  ];

  return (
    <div className="min-h-screen flex flex-col relative overflow-x-hidden">
      <Ambient3DBackdrop />

      {/* Native Mobile-First Floating Top Capsule Header */}
      <header className="sticky top-0 z-30 px-3 sm:px-6 pt-3">
        <div className="max-w-6xl mx-auto glass-card rounded-2xl px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <BrandLogo variant="icon" size="sm" />
            <div>
              <p className="text-sm sm:text-base font-black text-white leading-tight">
                Bachelor Zone <span className="text-sky-400">Billing</span>
              </p>
              <p className="text-[10px] sm:text-xs text-slate-400">
                {lang === 'bn' ? 'স্মার্ট মেস বিলিং অ্যাপ' : 'Smart Mess App v5.0'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                triggerSound('click');
                toggleLang();
              }}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-extrabold bg-slate-900/90 text-sky-300 border border-sky-500/30"
            >
              <Globe2 className="w-3.5 h-3.5" />
              {lang === 'bn' ? 'EN' : 'বাংলা'}
            </button>
            <Link
              href="/login"
              onClick={() => triggerSound('click')}
              className="px-3.5 py-1.5 rounded-xl text-xs font-extrabold text-white btn-glossy"
            >
              {lang === 'bn' ? 'লগইন' : 'Sign In'}
            </Link>
          </div>
        </div>
      </header>

      {/* 3D Interactive App Welcome Stage */}
      <section className="flex-1 max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-14 flex flex-col items-center text-center">
        <motion.div
          initial={reducedMotion ? false : { opacity: 0, y: -14, scale: 0.94 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.45 }}
          className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-sky-500/15 border border-sky-400/35 text-sky-200 text-xs font-bold mb-6 shadow-lg shadow-sky-500/10"
        >
          <Sparkles className="w-3.5 h-3.5 text-amber-300" />
          <span>
            {lang === 'bn'
              ? 'ভার্সন ৫.০ • ৩ডি স্মার্ট মেস ও বিলিং অ্যাপ (৳)'
              : 'Version 5.0 • 3D Smart Mess & FinTech App (BDT ৳)'}
          </span>
        </motion.div>

        {/* Floating 3D Emblem Cube/Orb */}
        <motion.div
          animate={
            reducedMotion
              ? undefined
              : {
                  y: [0, -10, 0],
                  rotateY: [-8, 8, -8],
                  rotateX: [4, -4, 4],
                }
          }
          transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
          style={{ transformPerspective: 900, transformStyle: 'preserve-3d' }}
          className="mb-6 p-3 rounded-[34px] glass-card border border-sky-400/40 shadow-2xl shadow-sky-500/25"
        >
          <BrandLogo variant="icon" size="xl" />
        </motion.div>

        <motion.h1
          initial={reducedMotion ? false : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.08 }}
          className="text-3xl sm:text-5xl lg:text-6xl font-black tracking-tight text-white max-w-3xl leading-tight"
        >
          Bachelor Zone{' '}
          <span className="bg-gradient-to-r from-sky-400 via-indigo-400 to-emerald-400 bg-clip-text text-transparent">
            Billing
          </span>
        </motion.h1>

        <motion.p
          initial={reducedMotion ? false : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.14 }}
          className="mt-4 text-sm sm:text-lg text-slate-300 max-w-xl leading-relaxed"
        >
          {lang === 'bn'
            ? 'ব্যাচেলর, ডিআইইউ শিক্ষার্থী ও মেস বাসিন্দাদের জন্য স্মার্ট মিল শীট (Meal ON/OFF), বাজার ও গ্যাস পুল, শেয়ার্ড বিল এবং রিয়েল-টাইম ফাইনান্সিয়াল লেজার।'
            : 'Real-time Meal ON/OFF, Market & Gas Pool, Shared Utilities, and Verified Deposits — engineered as a fast 3D native-feel experience.'}
        </motion.p>

        {/* Native Mobile Action Stack */}
        <motion.div
          initial={reducedMotion ? false : { opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.2 }}
          className="mt-7 w-full max-w-md grid grid-cols-1 sm:grid-cols-2 gap-3.5"
        >
          <Link
            href="/register"
            onClick={() => triggerSound('click')}
            className="inline-flex items-center justify-center gap-2 px-6 py-4 rounded-2xl text-sm font-black text-white btn-glossy"
          >
            {lang === 'bn' ? 'নতুন অ্যাকাউন্ট খুলুন' : 'Create Account'}
            <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            href="/login"
            onClick={() => triggerSound('click')}
            className="inline-flex items-center justify-center gap-2 px-6 py-4 rounded-2xl text-sm font-black text-slate-100 glass-card glass-card-3d"
          >
            {lang === 'bn' ? 'অ্যাপে প্রবেশ করুন' : 'Open Dashboard'}
          </Link>
        </motion.div>

        <Link
          href="/about-developers"
          onClick={() => triggerSound('click')}
          className="mt-4 inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl text-xs font-bold text-sky-300 bg-sky-500/12 border border-sky-400/30 hover:bg-sky-500/20 transition"
        >
          <Code2 className="w-4 h-4" />
          {lang === 'bn' ? 'অফিসিয়াল ডেভেলপার পরিচিতি দেখুন' : 'Meet the Development Team'}
        </Link>

        {/* 3D Interactive X/Y/Z Feature Bento Grid */}
        <div className="mt-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 w-full text-left">
          {highlights.map((item, idx) => {
            const Icon = item.icon;
            return (
              <Tilt3DCard
                key={item.titleEn}
                delay={0.12 + idx * 0.07}
                maxTilt={12}
                depthZ={20}
                className="rounded-3xl p-5 h-full"
              >
                <div
                  className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${item.gradient} flex items-center justify-center mb-4 shadow-lg text-slate-950`}
                >
                  <Icon className="w-6 h-6 stroke-[2.3]" />
                </div>
                <h2 className="text-base font-extrabold text-white">
                  {lang === 'bn' ? item.titleBn : item.titleEn}
                </h2>
                <p className="mt-2 text-xs sm:text-sm text-slate-300/90 leading-relaxed">
                  {lang === 'bn' ? item.descBn : item.descEn}
                </p>
              </Tilt3DCard>
            );
          })}
        </div>

        <div className="mt-10 glass-card rounded-2xl px-5 py-3.5 inline-flex flex-wrap items-center justify-center gap-4 text-xs text-slate-300">
          <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-300">
            <Smartphone className="w-4 h-4" />
            Android App + Web Admin
          </span>
          <span className="text-slate-600">•</span>
          <span>Supabase Realtime + Forced RLS</span>
          <span className="text-slate-600">•</span>
          <span>বাংলা + English</span>
        </div>
      </section>
    </div>
  );
}
