'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Bell,
  BookOpen,
  CalendarCheck2,
  Calculator,
  Code2,
  CreditCard,
  FileBarChart2,
  Globe2,
  Grid,
  LayoutDashboard,
  LogOut,
  PartyPopper,
  Settings,
  ShieldCheck,
  ShoppingBag,
  UtensilsCrossed,
  Volume2,
  VolumeX,
  Wifi,
  X,
} from 'lucide-react';
import { BrandLogo } from '@/components/branding/BrandLogo';
import { useAppPreferences } from '@/components/providers/AppPreferencesProvider';
import { Ambient3DBackdrop, Tilt3DCard } from '@/components/ui/ThreeDMotion';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import { cn } from '@/lib/utils';

export interface AppShellProps {
  children: React.ReactNode;
  userFullName?: string;
  messName?: string;
  isMessAdmin?: boolean;
  unreadNotifications?: number;
}

export function AppShell({
  children,
  userFullName = 'Mess Member',
  messName = 'Bachelor Zone Mess',
  isMessAdmin = false,
  unreadNotifications = 0,
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [hubOpen, setHubOpen] = useState(false);
  const { lang, t, toggleLang, soundEnabled, setSoundEnabled, reducedMotion, triggerSound } =
    useAppPreferences();

  const navItems = [
    { href: '/dashboard', label: t.nav.dashboard, shortBn: 'হোম', shortEn: 'Home', icon: LayoutDashboard, color: 'from-sky-400 to-indigo-500' },
    { href: '/meals', label: t.nav.meals, shortBn: 'মিল', shortEn: 'Meals', icon: CalendarCheck2, color: 'from-emerald-400 to-teal-500' },
    { href: '/market', label: t.nav.market, shortBn: 'বাজার', shortEn: 'Market', icon: ShoppingBag, color: 'from-amber-400 to-orange-500' },
    { href: '/billing', label: t.nav.billing, shortBn: 'বিলিং', shortEn: 'Billing', icon: Calculator, color: 'from-purple-400 to-fuchsia-500' },
    { href: '/payments', label: t.nav.payments, shortBn: 'জমা', shortEn: 'Pay', icon: CreditCard, color: 'from-cyan-400 to-blue-500' },
    { href: '/reports', label: t.nav.reports, shortBn: 'রিপোর্ট', shortEn: 'Reports', icon: FileBarChart2, color: 'from-indigo-400 to-violet-500' },
    { href: '/schedules', label: t.nav.schedules, shortBn: 'রুটিন', shortEn: 'Routine', icon: UtensilsCrossed, color: 'from-teal-400 to-emerald-500' },
    { href: '/events', label: t.nav.events, shortBn: 'ইভেন্ট', shortEn: 'Events', icon: PartyPopper, color: 'from-pink-400 to-rose-500' },
    { href: '/wifi', label: t.nav.wifi, shortBn: 'ওয়াই-ফাই', shortEn: 'Wi-Fi', icon: Wifi, color: 'from-sky-400 to-cyan-500' },
    { href: '/tutorials', label: t.nav.tutorials, shortBn: 'টিউটোরিয়াল', shortEn: 'Learn', icon: BookOpen, color: 'from-rose-400 to-orange-500' },
    {
      href: '/notifications',
      label: t.nav.notifications,
      shortBn: 'অ্যালার্ট',
      shortEn: 'Alerts',
      icon: Bell,
      badge: unreadNotifications,
      color: 'from-amber-400 to-yellow-500',
    },
    { href: '/settings', label: t.nav.settings, shortBn: 'সেটিংস', shortEn: 'Settings', icon: Settings, color: 'from-slate-400 to-slate-500' },
    { href: '/about-developers', label: t.nav.aboutDevelopers, shortBn: 'ডেভেলপার', shortEn: 'Devs', icon: Code2, color: 'from-indigo-400 to-sky-500' },
  ];

  // Primary 4 tabs for Native Mobile Bottom Dock + 5th "3D App Hub" launcher button
  const primaryMobileTabs = navItems.slice(0, 4);

  async function handleLogout() {
    triggerSound('click');
    const supabase = createSupabaseBrowserClient();
    await supabase.auth.signOut();
    router.push('/login');
    router.refresh();
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row relative">
      <Ambient3DBackdrop />

      {/* Desktop 3D Glass Sidebar */}
      <aside className="hidden lg:flex lg:w-72 lg:flex-col lg:fixed lg:inset-y-0 z-30 glass-card border-r border-slate-800/80">
        <div className="p-5 border-b border-slate-800/80 flex items-center justify-between">
          <Link href="/dashboard" onClick={() => triggerSound('click')} className="animate-float-3d">
            <BrandLogo variant="header-dark" size="sm" />
          </Link>
        </div>

        <div className="px-5 py-3.5 border-b border-slate-800/60 bg-slate-900/55">
          <p className="text-[11px] uppercase tracking-wider text-sky-400 font-bold truncate">
            {messName}
          </p>
          <div className="flex items-center justify-between mt-1">
            <p className="text-sm font-bold text-slate-100 truncate">{userFullName}</p>
            {isMessAdmin && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 shadow-sm shadow-emerald-500/20">
                <ShieldCheck className="w-3 h-3" />
                Admin
              </span>
            )}
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1.5">
          {isMessAdmin && (
            <Link
              href="/admin"
              onClick={() => triggerSound('click')}
              className={cn(
                'flex items-center gap-3 px-3.5 py-3 rounded-2xl text-sm font-bold transition-all mb-2',
                pathname.startsWith('/admin')
                  ? 'bg-gradient-to-r from-amber-500/30 to-orange-500/25 text-amber-100 border border-amber-400/50 shadow-lg shadow-amber-500/20 translate-x-1'
                  : 'text-amber-300 hover:bg-amber-500/15 border border-amber-500/25'
              )}
            >
              <ShieldCheck className="w-4 h-4 text-amber-400 shrink-0" />
              <span>{t.nav.adminPanel}</span>
            </Link>
          )}

          {navItems.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => triggerSound('click')}
                className={cn(
                  'flex items-center justify-between px-3.5 py-2.5 rounded-2xl text-sm font-semibold transition-all duration-200',
                  active
                    ? 'bg-gradient-to-r from-sky-500/30 via-indigo-500/25 to-purple-500/20 text-white border border-sky-400/45 shadow-lg shadow-sky-500/15 translate-x-1'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800/60 hover:translate-x-0.5'
                )}
              >
                <span className="flex items-center gap-3 truncate">
                  <span
                    className={cn(
                      'w-7 h-7 rounded-xl flex items-center justify-center shrink-0 transition-transform',
                      active
                        ? `bg-gradient-to-br ${item.color} text-slate-950 shadow-md`
                        : 'bg-slate-900/90 text-slate-400 border border-slate-800'
                    )}
                  >
                    <Icon className="w-3.5 h-3.5" />
                  </span>
                  <span className="truncate">{item.label}</span>
                </span>
                {typeof item.badge === 'number' && item.badge > 0 && (
                  <span className="px-2 py-0.5 text-xs font-extrabold rounded-full bg-rose-500 text-white shadow-md shadow-rose-500/40">
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800/80 space-y-2.5">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                triggerSound('click');
                toggleLang();
              }}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-slate-800/90 hover:bg-slate-700 text-sky-300 border border-slate-700 shadow-inner"
            >
              <Globe2 className="w-3.5 h-3.5" />
              {t.switchLang}
            </button>
            <button
              type="button"
              onClick={() => setSoundEnabled(!soundEnabled)}
              aria-label={soundEnabled ? t.soundOn : t.soundOff}
              className="inline-flex items-center justify-center p-2 rounded-xl text-xs bg-slate-800/90 hover:bg-slate-700 text-slate-300 border border-slate-700"
            >
              {soundEnabled ? (
                <Volume2 className="w-4 h-4 text-emerald-400" />
              ) : (
                <VolumeX className="w-4 h-4 text-slate-500" />
              )}
            </button>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-xs font-bold bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/35 transition"
          >
            <LogOut className="w-3.5 h-3.5" />
            {t.auth.logoutBtn}
          </button>
        </div>
      </aside>

      {/* Native Mobile Top Status Capsule Bar */}
      <header className="lg:hidden sticky top-0 z-40 px-3 pt-2.5 pb-1.5">
        <div className="glass-card rounded-2xl px-3.5 py-2.5 flex items-center justify-between">
          <Link
            href="/dashboard"
            onClick={() => triggerSound('click')}
            className="flex items-center gap-2.5 min-w-0"
          >
            <BrandLogo variant="icon" size="sm" />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-black text-white truncate">
                  {messName}
                </span>
                {isMessAdmin && (
                  <span className="px-1.5 py-0.5 rounded-md text-[9px] font-extrabold uppercase bg-amber-500/25 text-amber-300 border border-amber-400/40">
                    Admin
                  </span>
                )}
              </div>
              <p className="text-[11px] text-sky-300/90 font-medium truncate">{userFullName}</p>
            </div>
          </Link>

          <div className="flex items-center gap-1.5 shrink-0">
            <Link
              href="/notifications"
              onClick={() => triggerSound('click')}
              className="relative p-2 rounded-xl bg-slate-900/90 border border-slate-700/80 text-slate-200"
              aria-label="Notifications"
            >
              <Bell className="w-4 h-4 text-sky-300" />
              {unreadNotifications > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rose-500 text-[10px] font-black text-white flex items-center justify-center shadow">
                  {unreadNotifications > 9 ? '9+' : unreadNotifications}
                </span>
              )}
            </Link>

            <button
              type="button"
              onClick={() => setSoundEnabled(!soundEnabled)}
              aria-label="Toggle Sound"
              className="p-2 rounded-xl bg-slate-900/90 border border-slate-700/80"
            >
              {soundEnabled ? (
                <Volume2 className="w-4 h-4 text-emerald-400" />
              ) : (
                <VolumeX className="w-4 h-4 text-slate-500" />
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                triggerSound('click');
                toggleLang();
              }}
              className="px-2.5 py-1.5 rounded-xl text-xs font-extrabold bg-gradient-to-r from-sky-500/25 to-indigo-500/25 text-sky-200 border border-sky-400/35"
            >
              {lang === 'bn' ? 'EN' : 'বাং'}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Stage with 3D X/Y/Z Route Entrance Motion & Bottom Dock Safe Padding */}
      <main className="flex-1 lg:pl-72 min-h-screen pb-28 lg:pb-10">
        <motion.div
          key={pathname}
          initial={
            reducedMotion
              ? false
              : { opacity: 0, y: 18, rotateX: 4, scale: 0.985 }
          }
          animate={{ opacity: 1, y: 0, rotateX: 0, scale: 1 }}
          transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
          style={{ transformPerspective: 1200 }}
          className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 py-3 sm:py-7"
        >
          {children}
        </motion.div>
      </main>

      {/* Native Mobile 3D Floating Bottom Tab Bar */}
      <nav
        aria-label="Mobile Bottom Navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 native-bottom-dock px-2 pt-2"
      >
        <div className="max-w-md mx-auto grid grid-cols-5 gap-1 items-center">
          {primaryMobileTabs.map((tab) => {
            const Icon = tab.icon;
            const active = pathname === tab.href || pathname.startsWith(`${tab.href}/`);
            return (
              <Link
                key={tab.href}
                href={tab.href}
                onClick={() => {
                  triggerSound('click');
                  setHubOpen(false);
                }}
                className="relative flex flex-col items-center justify-center py-1 group"
              >
                <motion.div
                  whileTap={reducedMotion ? undefined : { scale: 0.86, y: 2 }}
                  animate={
                    active && !reducedMotion
                      ? { y: -5, scale: 1.08 }
                      : { y: 0, scale: 1 }
                  }
                  transition={{ type: 'spring', stiffness: 380, damping: 22 }}
                  className={cn(
                    'w-11 h-9 rounded-2xl flex items-center justify-center transition-all',
                    active
                      ? `bg-gradient-to-br ${tab.color} text-slate-950 shadow-lg shadow-sky-500/35 border border-white/40`
                      : 'text-slate-400 bg-slate-900/60 border border-slate-800/80'
                  )}
                >
                  <Icon className="w-4 h-4 stroke-[2.4]" />
                </motion.div>
                <span
                  className={cn(
                    'text-[10px] mt-1 font-bold tracking-tight truncate max-w-[64px]',
                    active ? 'text-sky-300' : 'text-slate-400'
                  )}
                >
                  {lang === 'bn' ? tab.shortBn : tab.shortEn}
                </span>
              </Link>
            );
          })}

          {/* 5th Tab: 3D App Hub Launcher Sheet */}
          <button
            type="button"
            onClick={() => {
              triggerSound('click');
              setHubOpen((v) => !v);
            }}
            className="relative flex flex-col items-center justify-center py-1"
          >
            <motion.div
              whileTap={reducedMotion ? undefined : { scale: 0.86 }}
              animate={hubOpen && !reducedMotion ? { rotateZ: 90, y: -5 } : { rotateZ: 0, y: 0 }}
              className={cn(
                'w-11 h-9 rounded-2xl flex items-center justify-center border',
                hubOpen
                  ? 'bg-gradient-to-br from-amber-400 to-orange-500 text-slate-950 border-white/50 shadow-lg shadow-amber-500/30'
                  : 'bg-slate-900/80 text-sky-300 border-sky-500/30'
              )}
            >
              {hubOpen ? <X className="w-4 h-4 stroke-[2.6]" /> : <Grid className="w-4 h-4" />}
            </motion.div>
            <span className="text-[10px] mt-1 font-bold text-sky-300">
              {lang === 'bn' ? 'সব মেনু' : 'All Apps'}
            </span>
          </button>
        </div>
      </nav>

      {/* Native Mobile 3D App Hub Bottom Sheet */}
      <AnimatePresence>
        {hubOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setHubOpen(false)}
            className="lg:hidden fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex flex-col justify-end"
          >
            <motion.div
              initial={{ y: '100%', rotateX: 12 }}
              animate={{ y: 0, rotateX: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', stiffness: 320, damping: 30 }}
              style={{ transformPerspective: 1100 }}
              onClick={(e) => e.stopPropagation()}
              className="glass-card rounded-t-[32px] p-5 pb-10 max-h-[84vh] overflow-y-auto border-t-2 border-sky-400/40"
            >
              <div className="w-12 h-1.5 rounded-full bg-slate-700 mx-auto mb-4" />
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-base font-black text-white">
                    {lang === 'bn' ? 'সকল মডিউল ও ফিচার' : '3D Smart Mess Hub'}
                  </h2>
                  <p className="text-[11px] text-slate-400">{messName}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setHubOpen(false)}
                  className="p-2 rounded-xl bg-slate-900 text-slate-300 border border-slate-700"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {isMessAdmin && (
                <Link
                  href="/admin"
                  onClick={() => {
                    triggerSound('click');
                    setHubOpen(false);
                  }}
                  className="mb-4 flex items-center justify-between p-4 rounded-2xl bg-gradient-to-r from-amber-500/25 via-orange-500/20 to-amber-500/15 border border-amber-400/45 shadow-lg shadow-amber-500/15"
                >
                  <span className="flex items-center gap-3 text-sm font-black text-amber-200">
                    <ShieldCheck className="w-5 h-5 text-amber-400" />
                    {t.nav.adminPanel}
                  </span>
                  <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-amber-400 text-slate-950">
                    Open
                  </span>
                </Link>
              )}

              <div className="grid grid-cols-3 gap-3">
                {navItems.map((item, idx) => {
                  const Icon = item.icon;
                  const active = pathname === item.href;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => {
                        triggerSound('click');
                        setHubOpen(false);
                      }}
                    >
                      <Tilt3DCard
                        maxTilt={14}
                        depthZ={14}
                        delay={idx * 0.02}
                        className={cn(
                          'rounded-2xl p-3.5 flex flex-col items-center text-center gap-2 h-full',
                          active ? 'border-sky-400/60 bg-sky-500/15' : ''
                        )}
                      >
                        <div
                          className={`w-11 h-11 rounded-2xl bg-gradient-to-br ${item.color} flex items-center justify-center text-slate-950 shadow-lg`}
                        >
                          <Icon className="w-5 h-5 stroke-[2.3]" />
                        </div>
                        <span className="text-[11px] font-bold text-slate-100 leading-tight line-clamp-2">
                          {item.label}
                        </span>
                      </Tilt3DCard>
                    </Link>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={handleLogout}
                className="w-full mt-5 py-3 rounded-2xl text-xs font-extrabold bg-rose-500/20 text-rose-200 border border-rose-500/40 flex items-center justify-center gap-2"
              >
                <LogOut className="w-4 h-4" />
                {t.auth.logoutBtn}
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
