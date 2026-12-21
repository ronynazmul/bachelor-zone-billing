'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Bell,
  BookOpen,
  CalendarCheck2,
  Calculator,
  Code2,
  CreditCard,
  FileBarChart2,
  Globe2,
  LayoutDashboard,
  LogOut,
  Menu,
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
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { lang, t, toggleLang, soundEnabled, setSoundEnabled, triggerSound } =
    useAppPreferences();

  const navItems = [
    { href: '/dashboard', label: t.nav.dashboard, icon: LayoutDashboard },
    { href: '/meals', label: t.nav.meals, icon: CalendarCheck2 },
    { href: '/market', label: t.nav.market, icon: ShoppingBag },
    { href: '/billing', label: t.nav.billing, icon: Calculator },
    { href: '/payments', label: t.nav.payments, icon: CreditCard },
    { href: '/reports', label: t.nav.reports, icon: FileBarChart2 },
    { href: '/schedules', label: t.nav.schedules, icon: UtensilsCrossed },
    { href: '/events', label: t.nav.events, icon: PartyPopper },
    { href: '/wifi', label: t.nav.wifi, icon: Wifi },
    { href: '/tutorials', label: t.nav.tutorials, icon: BookOpen },
    {
      href: '/notifications',
      label: t.nav.notifications,
      icon: Bell,
      badge: unreadNotifications,
    },
    { href: '/settings', label: t.nav.settings, icon: Settings },
    { href: '/about-developers', label: t.nav.aboutDevelopers, icon: Code2 },
  ];

  async function handleLogout() {
    triggerSound('click');
    const supabase = createSupabaseBrowserClient();
    await supabase.auth.signOut();
    router.push('/login');
    router.refresh();
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-72 lg:flex-col lg:fixed lg:inset-y-0 z-30 glass-card border-r border-slate-800/80">
        <div className="p-5 border-b border-slate-800/80 flex items-center justify-between">
          <Link href="/dashboard" onClick={() => triggerSound('click')}>
            <BrandLogo variant="header-dark" size="sm" />
          </Link>
        </div>

        <div className="px-5 py-3 border-b border-slate-800/60 bg-slate-900/40">
          <p className="text-xs uppercase tracking-wider text-sky-400 font-semibold truncate">
            {messName}
          </p>
          <div className="flex items-center justify-between mt-1">
            <p className="text-sm font-medium text-slate-200 truncate">{userFullName}</p>
            {isMessAdmin && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                <ShieldCheck className="w-3 h-3" />
                Admin
              </span>
            )}
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {isMessAdmin && (
            <Link
              href="/admin"
              onClick={() => triggerSound('click')}
              className={cn(
                'flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all mb-2',
                pathname.startsWith('/admin')
                  ? 'bg-gradient-to-r from-amber-500/25 to-orange-500/20 text-amber-200 border border-amber-400/40 shadow-lg shadow-amber-500/10'
                  : 'text-amber-300/90 hover:bg-amber-500/10 border border-amber-500/20'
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
                  'flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all',
                  active
                    ? 'bg-gradient-to-r from-sky-500/25 via-indigo-500/20 to-purple-500/15 text-white border border-sky-400/35 shadow-md shadow-sky-500/10'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800/55'
                )}
              >
                <span className="flex items-center gap-3 truncate">
                  <Icon
                    className={cn(
                      'w-4 h-4 shrink-0',
                      active ? 'text-sky-400' : 'text-slate-400'
                    )}
                  />
                  <span className="truncate">{item.label}</span>
                </span>
                {typeof item.badge === 'number' && item.badge > 0 && (
                  <span className="px-2 py-0.5 text-xs font-bold rounded-full bg-rose-500 text-white">
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800/80 space-y-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                triggerSound('click');
                toggleLang();
              }}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-slate-800/80 hover:bg-slate-700/80 text-sky-300 border border-slate-700"
            >
              <Globe2 className="w-3.5 h-3.5" />
              {t.switchLang}
            </button>
            <button
              type="button"
              onClick={() => setSoundEnabled(!soundEnabled)}
              aria-label={soundEnabled ? t.soundOn : t.soundOff}
              className="inline-flex items-center justify-center p-2 rounded-xl text-xs bg-slate-800/80 hover:bg-slate-700/80 text-slate-300 border border-slate-700"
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
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/30 transition"
          >
            <LogOut className="w-3.5 h-3.5" />
            {t.auth.logoutBtn}
          </button>
        </div>
      </aside>

      {/* Mobile Top Header */}
      <header className="lg:hidden sticky top-0 z-40 glass-card border-b border-slate-800/80 px-4 py-3 flex items-center justify-between">
        <Link href="/dashboard" className="flex items-center gap-2">
          <BrandLogo variant="icon" size="sm" />
          <div>
            <span className="text-sm font-extrabold text-white">
              Bachelor Zone <span className="text-sky-400">Billing</span>
            </span>
            <p className="text-[11px] text-slate-400 truncate max-w-[180px]">{messName}</p>
          </div>
        </Link>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              triggerSound('click');
              toggleLang();
            }}
            className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-800 text-sky-300 border border-slate-700"
          >
            {lang === 'bn' ? 'EN' : 'বাংলা'}
          </button>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label="Toggle Menu"
            className="p-2 rounded-lg bg-slate-800 text-slate-200 border border-slate-700"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </header>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 top-[61px] z-30 bg-slate-950/95 backdrop-blur-xl overflow-y-auto p-4 space-y-2">
          {isMessAdmin && (
            <Link
              href="/admin"
              onClick={() => {
                triggerSound('click');
                setMobileMenuOpen(false);
              }}
              className="flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold bg-amber-500/20 text-amber-200 border border-amber-400/40"
            >
              <ShieldCheck className="w-4 h-4 text-amber-400" />
              {t.nav.adminPanel}
            </Link>
          )}
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => {
                  triggerSound('click');
                  setMobileMenuOpen(false);
                }}
                className={cn(
                  'flex items-center justify-between px-4 py-3 rounded-xl text-sm font-medium',
                  active
                    ? 'bg-sky-500/25 text-white border border-sky-400/35'
                    : 'text-slate-300 bg-slate-900/60'
                )}
              >
                <span className="flex items-center gap-3">
                  <Icon className="w-4 h-4 text-sky-400" />
                  {item.label}
                </span>
                {typeof item.badge === 'number' && item.badge > 0 && (
                  <span className="px-2 py-0.5 text-xs font-bold rounded-full bg-rose-500 text-white">
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
          <button
            type="button"
            onClick={handleLogout}
            className="w-full mt-3 flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-sm font-semibold bg-rose-500/20 text-rose-300 border border-rose-500/30"
          >
            <LogOut className="w-4 h-4" />
            {t.auth.logoutBtn}
          </button>
        </div>
      )}

      {/* Main Content Area */}
      <main className="flex-1 lg:pl-72 min-h-screen">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">{children}</div>
      </main>
    </div>
  );
}
