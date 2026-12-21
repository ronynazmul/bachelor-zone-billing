'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Bell, CheckCheck, ExternalLink } from 'lucide-react';
import { useAppPreferences } from '@/components/providers/AppPreferencesProvider';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import type { NotificationRow } from '@/types/database';

export function NotificationsClient({
  userId,
  initialNotifications,
}: {
  userId: string;
  initialNotifications: NotificationRow[];
}) {
  const { lang, triggerSound } = useAppPreferences();
  const [items, setItems] = useState<NotificationRow[]>(initialNotifications);

  // Live Supabase Realtime subscription for incoming notifications (Part 02 & Part 22)
  useEffect(() => {
    const supabase = createSupabaseBrowserClient();
    const channel = supabase
      .channel(`user-notifs-${userId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `recipient_id=eq.${userId}`,
        },
        (payload) => {
          const newNotif = payload.new as NotificationRow;
          setItems((prev) => [newNotif, ...prev]);
          triggerSound('notification');
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [userId, triggerSound]);

  async function markAllRead() {
    triggerSound('click');
    const supabase = createSupabaseBrowserClient();
    await supabase
      .from('notifications')
      .update({ is_read: true, read_at: new Date().toISOString() })
      .eq('recipient_id', userId)
      .eq('is_read', false);
    setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
  }

  async function markSingleRead(id: string) {
    const supabase = createSupabaseBrowserClient();
    await supabase
      .from('notifications')
      .update({ is_read: true, read_at: new Date().toISOString() })
      .eq('id', id);
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
  }

  return (
    <div className="space-y-6">
      <div className="glass-card rounded-3xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-white flex items-center gap-2">
            <Bell className="w-6 h-6 text-sky-400" />
            <span>{lang === 'bn' ? 'রিয়েল-টাইম নোটিফিকেশন সেন্টার' : 'Real-Time Notification Center'}</span>
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            {lang === 'bn'
              ? 'মিল অনুমোদন, জমা কনফার্মেশন, বাজার ডিউটি, ইভেন্ট ও মাসিক বকেয়া রিমাইন্ডার।'
              : 'Live Supabase Realtime + FCM Push history with deep links to relevant screens.'}
          </p>
        </div>

        <button
          type="button"
          onClick={markAllRead}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-slate-800 hover:bg-slate-700 text-sky-300 border border-slate-700"
        >
          <CheckCheck className="w-4 h-4" />
          {lang === 'bn' ? 'সবগুলো পঠিত চিহ্নিত করুন' : 'Mark All as Read'}
        </button>
      </div>

      <div className="space-y-3">
        {items.length === 0 ? (
          <div className="glass-card rounded-3xl p-8 text-center text-xs text-slate-400">
            {lang === 'bn' ? 'এখনও কোনো নোটিফিকেশন নেই।' : 'No notifications yet.'}
          </div>
        ) : (
          items.map((n) => (
            <div
              key={n.id}
              onClick={() => !n.is_read && void markSingleRead(n.id)}
              className={`glass-card rounded-2xl p-4 flex items-start justify-between gap-4 transition ${
                !n.is_read ? 'border-sky-400/45 bg-sky-500/5' : 'opacity-80'
              }`}
            >
              <div>
                <div className="flex items-center gap-2">
                  {!n.is_read && <span className="w-2 h-2 rounded-full bg-sky-400" />}
                  <h2 className="text-sm font-bold text-white">
                    {lang === 'bn' ? n.title_bn : n.title_en}
                  </h2>
                </div>
                <p className="text-xs text-slate-300 mt-1">
                  {lang === 'bn' ? n.body_bn : n.body_en}
                </p>
                <p className="text-[11px] text-slate-500 mt-1.5">
                  {new Date(n.created_at).toLocaleString()}
                </p>
              </div>
              {n.deep_link && (
                <Link
                  href={n.deep_link}
                  className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-900 text-sky-300 border border-slate-700 hover:bg-slate-800"
                >
                  Open <ExternalLink className="w-3 h-3" />
                </Link>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
