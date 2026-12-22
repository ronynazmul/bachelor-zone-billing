'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  Award,
  Building2,
  Code2,
  Crown,
  Globe2,
  GraduationCap,
  Mail,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { BrandLogo } from '@/components/branding/BrandLogo';
import { useAppPreferences } from '@/components/providers/AppPreferencesProvider';
import { Ambient3DBackdrop, Tilt3DCard } from '@/components/ui/ThreeDMotion';
import { APP_CONFIG, DEVELOPER_TEAM, type DeveloperConstantProfile } from '@/lib/constants/app';

function DeveloperPortrait({
  dev,
  hasUploadedFile,
}: {
  dev: DeveloperConstantProfile;
  hasUploadedFile: boolean;
}) {
  const [imgMissing, setImgMissing] = useState(!hasUploadedFile);
  const initials = dev.name
    .split(' ')
    .filter((p) => p.toLowerCase() !== 'md')
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();

  return (
    <div
      className={`relative w-40 h-40 sm:w-44 sm:h-44 mx-auto rounded-3xl p-1 shadow-2xl ${
        dev.isLeader
          ? 'bg-gradient-to-br from-amber-300 via-sky-400 to-emerald-400 shadow-amber-500/30'
          : 'bg-gradient-to-br from-sky-400 via-indigo-500 to-emerald-400 shadow-sky-500/25'
      }`}
    >
      <div className="w-full h-full rounded-[20px] overflow-hidden bg-slate-950 flex items-center justify-center relative">
        {!imgMissing ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={dev.photoPath}
            alt={dev.name}
            onError={() => setImgMissing(true)}
            className="w-full h-full object-cover object-top"
          />
        ) : (
          <div className="flex flex-col items-center justify-center text-center px-2">
            <span className="text-3xl font-black bg-gradient-to-r from-sky-300 to-emerald-300 bg-clip-text text-transparent">
              {initials}
            </span>
            <span className="text-[10px] text-slate-400 mt-1">
              Developer {dev.devNumber}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

export function AboutDevelopersView({
  existingPhotos = {},
}: {
  existingPhotos?: Record<string, boolean>;
}) {
  const { lang, toggleLang, reducedMotion, triggerSound } = useAppPreferences();

  return (
    <div className="min-h-screen py-8 px-4 sm:px-6 lg:px-8 relative">
      <Ambient3DBackdrop />

      <div className="max-w-5xl mx-auto space-y-8">
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/dashboard"
            onClick={() => triggerSound('click')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-slate-900/90 text-slate-200 border border-slate-800 hover:border-sky-400/40"
          >
            <ArrowLeft className="w-4 h-4 text-sky-400" />
            {lang === 'bn' ? 'ড্যাশবোর্ডে ফিরে যান' : 'Back to Dashboard'}
          </Link>

          <button
            type="button"
            onClick={() => {
              triggerSound('click');
              toggleLang();
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-900 text-sky-300 border border-slate-700"
          >
            <Globe2 className="w-3.5 h-3.5" />
            {lang === 'bn' ? 'English' : 'বাংলা'}
          </button>
        </div>

        {/* Hero Title */}
        <Tilt3DCard maxTilt={6} depthZ={16} className="rounded-3xl p-8 text-center border border-sky-400/30">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-sky-500/15 border border-sky-400/30 text-sky-300 text-xs font-bold mb-4">
            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
            <span>
              {lang === 'bn'
                ? 'অফিসিয়াল ডেভেলপমেন্ট টিম (সোর্স-কন্ট্রোলড অপরিবর্তনীয় প্রোফাইল)'
                : 'Official Development Team • Source-Controlled Application Identity'}
            </span>
          </div>

          <div className="flex justify-center mb-4">
            <BrandLogo variant="icon" size="lg" />
          </div>

          <h1 className="text-3xl sm:text-4xl font-black text-white tracking-tight">
            {lang === 'bn' ? 'ডেভেলপার পরিচিতি' : 'About Developers & Engineering Team'}
          </h1>
          <p className="text-sm text-slate-300 max-w-2xl mx-auto mt-3 leading-relaxed">
            {lang === 'bn'
              ? 'Bachelor Zone Billing (Version 5.0) বাংলাদেশের ব্যাচেলর ও মেস বাসিন্দাদের দৈনন্দিন মিল ও আর্থিক হিসাব স্বচ্ছ, নির্ভুল এবং আধুনিক প্রযুক্তিনির্ভর করার লক্ষ্যে ডিজাইন ও ডেভেলপ করা হয়েছে।'
              : 'Bachelor Zone Billing (Version 5.0) is architected and engineered to bring precision FinTech billing, transparent meal tracking, and secure multi-platform access to shared bachelor residences across Bangladesh.'}
          </p>
        </Tilt3DCard>

        {/* 3D Glassmorphic Developer Cards (1st: Developer 02 Team Leader Md Nazmul Islam, 2nd: Developer 01 Md Rafiul Iadayen) */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-7">
          {DEVELOPER_TEAM.map((dev, index) => (
            <motion.div
              key={dev.id}
              initial={reducedMotion ? false : { opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: index * 0.12 }}
            >
              <Tilt3DCard
                maxTilt={11}
                depthZ={22}
                glowColor={
                  dev.isLeader ? 'rgba(251, 191, 36, 0.28)' : 'rgba(56, 189, 248, 0.24)'
                }
                className={`rounded-3xl p-7 sm:p-8 h-full ${
                  dev.isLeader ? 'border-amber-400/50' : 'border-sky-400/25'
                }`}
              >
                <div className="flex items-center justify-between mb-5 gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-3 py-1 rounded-full text-xs font-extrabold bg-indigo-500/20 text-indigo-200 border border-indigo-400/35">
                      Developer {dev.devNumber}
                    </span>
                    {dev.isLeader && (
                      <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-black bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 shadow-md shadow-amber-500/25">
                        <Crown className="w-3.5 h-3.5" />
                        {lang === 'bn' ? 'টিম লিডার' : 'Team Leader'}
                      </span>
                    )}
                  </div>
                  <Award className={`w-5 h-5 ${dev.isLeader ? 'text-amber-300' : 'text-sky-300'}`} />
                </div>

                <DeveloperPortrait dev={dev} hasUploadedFile={Boolean(existingPhotos[dev.id])} />

                <div className="text-center mt-6 space-y-2">
                  <h2 className="text-2xl font-black text-white tracking-tight">{dev.name}</h2>
                  <p
                    className={`text-xs font-bold ${
                      dev.isLeader ? 'text-amber-300' : 'text-sky-300'
                    }`}
                  >
                    {lang === 'bn' ? dev.roleBn : dev.roleEn}
                  </p>
                </div>

                <div className="mt-5 p-4 rounded-2xl bg-slate-950/75 border border-slate-800/90 space-y-2.5 text-xs">
                  <div className="flex items-center gap-2.5 text-slate-200">
                    <GraduationCap className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span className="font-semibold">
                      {lang === 'bn' ? dev.departmentBn : dev.department}
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5 text-slate-300">
                    <Building2 className="w-4 h-4 text-sky-400 shrink-0" />
                    <span>{lang === 'bn' ? dev.universityBn : dev.university}</span>
                  </div>
                  <div className="flex items-center gap-2.5 pt-1">
                    <Mail className="w-4 h-4 text-amber-300 shrink-0" />
                    <a
                      href={`mailto:${dev.email}`}
                      className="font-semibold text-sky-300 hover:text-sky-200 hover:underline break-all"
                    >
                      {dev.email}
                    </a>
                  </div>
                </div>

                <p className="mt-4 text-xs text-slate-300/90 leading-relaxed text-center">
                  {lang === 'bn' ? dev.bioBn : dev.bioEn}
                </p>
              </Tilt3DCard>
            </motion.div>
          ))}
        </div>

        {/* Version, Official Support & Copyright Footer */}
        <footer className="glass-card rounded-3xl p-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-300">
          <div className="flex items-center gap-3">
            <Code2 className="w-5 h-5 text-sky-400 shrink-0" />
            <div>
              <p className="font-bold text-white">
                {APP_CONFIG.name} • Version {APP_CONFIG.version}
              </p>
              <p className="text-slate-400">{APP_CONFIG.copyright}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-semibold">
              <ShieldCheck className="w-3.5 h-3.5" />
              Official Support:{' '}
              <a href="mailto:md.nazmul.islam4748@gmail.com" className="underline">
                md.nazmul.islam4748@gmail.com
              </a>
            </span>
          </div>
        </footer>
      </div>
    </div>
  );
}
