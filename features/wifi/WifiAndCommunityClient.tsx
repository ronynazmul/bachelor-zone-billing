'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Check,
  Copy,
  ExternalLink,
  KeyRound,
  Lock,
  Mail,
  MessageCircle,
  Phone,
  PlusCircle,
  ShieldOff,
  Wifi,
  X,
} from 'lucide-react';
import { useAppPreferences } from '@/components/providers/AppPreferencesProvider';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import type { WifiDirectoryItem } from '@/types/database';

export interface WifiAccessRequestAdminView {
  id: string;
  networkId: string;
  networkName: string;
  memberId: string;
  memberName: string;
  status: string;
}

export interface WhatsappSettingsView {
  groupInviteUrl: string | null;
  adminDisplayName: string;
  adminPhone: string;
  adminWhatsappNumber: string | null;
  adminEmail: string | null;
}

export interface WifiAndCommunityClientProps {
  messId: string;
  currentUserId: string;
  isMessAdmin: boolean;
  networks: WifiDirectoryItem[];
  accessRequests: WifiAccessRequestAdminView[];
  whatsappSettings: WhatsappSettingsView | null;
}

export function WifiAndCommunityClient({
  messId,
  currentUserId,
  isMessAdmin,
  networks,
  accessRequests,
  whatsappSettings,
}: WifiAndCommunityClientProps) {
  const router = useRouter();
  const { lang, triggerSound } = useAppPreferences();

  // Admin add Wi-Fi states
  const [netName, setNetName] = useState('');
  const [netPassword, setNetPassword] = useState('');
  const [netLocation, setNetLocation] = useState('');
  const [netDesc, setNetDesc] = useState('');

  // Admin WhatsApp config states
  const [inviteUrl, setInviteUrl] = useState(whatsappSettings?.groupInviteUrl ?? '');
  const [adminDisplayName, setAdminDisplayName] = useState(
    whatsappSettings?.adminDisplayName ?? 'Mess Administrator'
  );
  const [adminPhone, setAdminPhone] = useState(whatsappSettings?.adminPhone ?? '');
  const [adminEmail, setAdminEmail] = useState(whatsappSettings?.adminEmail ?? '');
  const [busy, setBusy] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  async function handleAddWifi(e: React.FormEvent) {
    e.preventDefault();
    if (!isMessAdmin) return;
    setBusy(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.from('wifi_networks').insert({
        mess_id: messId,
        network_name: netName.trim(),
        wifi_password: netPassword,
        location: netLocation.trim() || null,
        description: netDesc.trim() || null,
        created_by: currentUserId,
      });
      if (error) throw error;
      triggerSound('approved');
      setNetName('');
      setNetPassword('');
      setNetLocation('');
      setNetDesc('');
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleRequestWifiAccess(networkId: string) {
    setBusy(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.from('wifi_access_requests').insert({
        mess_id: messId,
        network_id: networkId,
        member_id: currentUserId,
        status: 'pending',
      });
      if (error) throw error;
      triggerSound('request_submitted');
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleAdminDecideWifi(
    req: WifiAccessRequestAdminView,
    status: 'approved' | 'rejected' | 'revoked'
  ) {
    if (!isMessAdmin) return;
    setBusy(true);
    try {
      const supabase = createSupabaseBrowserClient();
      await supabase
        .from('wifi_access_requests')
        .update({
          status,
          reviewed_by: currentUserId,
          reviewed_at: new Date().toISOString(),
          ...(status === 'revoked' ? { revoked_at: new Date().toISOString() } : {}),
        })
        .eq('id', req.id);

      await supabase.from('notifications').insert({
        mess_id: messId,
        recipient_id: req.memberId,
        notification_type: status === 'approved' ? 'wifi_approval' : 'wifi_rejection',
        title_en:
          status === 'approved'
            ? `Wi-Fi Access Approved: ${req.networkName}`
            : `Wi-Fi Access ${status.toUpperCase()}: ${req.networkName}`,
        title_bn:
          status === 'approved'
            ? `ওয়াই-ফাই অ্যাক্সেস অনুমোদিত: ${req.networkName}`
            : `ওয়াই-ফাই অ্যাক্সেস আপডেট (${status}): ${req.networkName}`,
        body_en:
          status === 'approved'
            ? 'You can now view the protected Wi-Fi credentials in the Wi-Fi module.'
            : `Your access status is now: ${status}.`,
        body_bn:
          status === 'approved'
            ? 'আপনি এখন ওয়াই-ফাই মডিউলে পাসওয়ার্ড দেখতে পারবেন।'
            : `আপনার অ্যাক্সেস স্ট্যাটাস: ${status}।`,
        deep_link: '/wifi',
      });

      triggerSound(status === 'approved' ? 'approved' : 'meal_off');
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveWhatsapp(e: React.FormEvent) {
    e.preventDefault();
    if (!isMessAdmin) return;
    setBusy(true);
    try {
      const supabase = createSupabaseBrowserClient();
      await supabase.from('whatsapp_settings').upsert(
        {
          mess_id: messId,
          group_invite_url: inviteUrl.trim() || null,
          admin_display_name: adminDisplayName.trim(),
          admin_phone: adminPhone.trim(),
          admin_whatsapp_number: adminPhone.trim(),
          admin_email: adminEmail.trim() || null,
          updated_by: currentUserId,
        },
        { onConflict: 'mess_id' }
      );
      triggerSound('approved');
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  function copyPassword(id: string, pwd: string) {
    void navigator.clipboard.writeText(pwd);
    triggerSound('click');
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1600);
  }

  const cleanWaDigits = (whatsappSettings?.adminWhatsappNumber ?? whatsappSettings?.adminPhone ?? '')
    .replace(/[^0-9]/g, '');

  return (
    <div className="space-y-8">
      {/* PART 20: PROTECTED WI-FI MANAGEMENT */}
      <section className="glass-card rounded-3xl p-6 space-y-5">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-white flex items-center gap-2">
            <Wifi className="w-6 h-6 text-sky-400" />
            <span>
              {lang === 'bn'
                ? 'মেস ওয়াই-ফাই ভল্ট (অনুমোদন ব্যতীত পাসওয়ার্ড গোপন থাকে)'
                : 'Protected Mess Wi-Fi Vault (RLS Credential Protection)'}
            </span>
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            {lang === 'bn'
              ? 'সদস্য অ্যাক্সেস রিকোয়েস্ট পাঠানোর পর অ্যাডমিন অনুমোদন করলেই কেবল পাসওয়ার্ড প্রদর্শিত হয়।'
              : 'Wi-Fi passwords remain masked at the PostgreSQL database layer until the Admin approves your request.'}
          </p>
        </div>

        {isMessAdmin && (
          <form
            onSubmit={handleAddWifi}
            className="p-4 rounded-2xl bg-slate-900/75 border border-slate-800 grid grid-cols-1 sm:grid-cols-5 gap-3 items-end"
          >
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">SSID / Network Name</label>
              <input
                type="text"
                required
                placeholder="BachelorZone_5G"
                value={netName}
                onChange={(e) => setNetName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Wi-Fi Password</label>
              <input
                type="text"
                required
                placeholder="StrongPass#2027"
                value={netPassword}
                onChange={(e) => setNetPassword(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Location</label>
              <input
                type="text"
                placeholder="3rd Floor Common Hall"
                value={netLocation}
                onChange={(e) => setNetLocation(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Description</label>
              <input
                type="text"
                placeholder="100 Mbps Fiber"
                value={netDesc}
                onChange={(e) => setNetDesc(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="py-2 px-4 rounded-xl text-xs font-bold text-white btn-glossy inline-flex items-center justify-center gap-1.5"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              {lang === 'bn' ? 'নেটওয়ার্ক যুক্ত করুন' : 'Add Wi-Fi'}
            </button>
          </form>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {networks.length === 0 ? (
            <p className="text-xs text-slate-400">
              {lang === 'bn' ? 'এখনও কোনো ওয়াই-ফাই নেটওয়ার্ক যুক্ত হয়নি।' : 'No Wi-Fi networks added yet.'}
            </p>
          ) : (
            networks.map((net) => (
              <div
                key={net.id}
                className="p-5 rounded-2xl bg-slate-900/75 border border-slate-800 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="text-base font-extrabold text-white">{net.network_name}</span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-sky-500/20 text-sky-300">
                    {net.access_status}
                  </span>
                </div>
                {net.location && <p className="text-xs text-slate-400">{net.location}</p>}
                {net.description && <p className="text-xs text-slate-300">{net.description}</p>}

                {net.wifi_password ? (
                  <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-between">
                    <div className="flex items-center gap-2 text-xs font-mono text-emerald-300">
                      <KeyRound className="w-4 h-4 shrink-0" />
                      <span>{net.wifi_password}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => copyPassword(net.id, net.wifi_password!)}
                      className="text-xs text-emerald-300 hover:text-white inline-flex items-center gap-1"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      {copiedId === net.id ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                ) : (
                  <div className="pt-1">
                    {net.access_status === 'not_requested' ? (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleRequestWifiAccess(net.id)}
                        className="w-full py-2 rounded-xl text-xs font-bold text-white btn-glossy inline-flex items-center justify-center gap-1.5"
                      >
                        <Lock className="w-3.5 h-3.5" />
                        {lang === 'bn' ? 'পাসওয়ার্ড অ্যাক্সেস রিকোয়েস্ট পাঠান' : 'Request Wi-Fi Access'}
                      </button>
                    ) : (
                      <p className="text-xs text-amber-300">
                        {lang === 'bn'
                          ? `অ্যাক্সেস স্ট্যাটাস: ${net.access_status}`
                          : `Access status: ${net.access_status}`}
                      </p>
                    )}
                  </div>
                )}
              </div>
            ))
          )}
        </div>

        {/* Admin Wi-Fi Access Approval & Revocation Table */}
        {isMessAdmin && accessRequests.length > 0 && (
          <div className="pt-3">
            <h3 className="text-sm font-extrabold text-white mb-2">
              {lang === 'bn'
                ? 'সদস্যদের ওয়াই-ফাই অ্যাক্সেস অনুমোদন ও রিভোক'
                : 'Manage Member Wi-Fi Access Requests & Revocations'}
            </h3>
            <div className="space-y-2">
              {accessRequests.map((ar) => (
                <div
                  key={ar.id}
                  className="p-3 rounded-xl bg-slate-900/70 border border-slate-800 flex items-center justify-between text-xs"
                >
                  <div>
                    <span className="font-bold text-white">{ar.memberName}</span> •{' '}
                    <span className="text-sky-300">{ar.networkName}</span> ({ar.status})
                  </div>
                  <div className="flex items-center gap-2">
                    {ar.status !== 'approved' && (
                      <button
                        type="button"
                        onClick={() => handleAdminDecideWifi(ar, 'approved')}
                        className="p-1.5 rounded-lg bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                        title="Approve"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {ar.status === 'pending' && (
                      <button
                        type="button"
                        onClick={() => handleAdminDecideWifi(ar, 'rejected')}
                        className="p-1.5 rounded-lg bg-rose-500/20 text-rose-300 border border-rose-500/40"
                        title="Reject"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {ar.status === 'approved' && (
                      <button
                        type="button"
                        onClick={() => handleAdminDecideWifi(ar, 'revoked')}
                        className="px-2.5 py-1 rounded-lg bg-rose-500/20 text-rose-300 border border-rose-500/40 inline-flex items-center gap-1"
                      >
                        <ShieldOff className="w-3 h-3" /> Revoke
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* PART 21: WHATSAPP COMMUNITY & DIRECT ADMIN CONTACT */}
      <section className="glass-card rounded-3xl p-6 space-y-5">
        <h2 className="text-xl font-extrabold text-white flex items-center gap-2">
          <MessageCircle className="w-5 h-5 text-emerald-400" />
          <span>
            {lang === 'bn'
              ? 'হোয়াটসঅ্যাপ গ্রুপ কমিউনিটি ও অ্যাডমিন যোগাযোগ'
              : 'WhatsApp Community & Direct Administrator Contact'}
          </span>
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="p-5 rounded-2xl bg-slate-900/75 border border-slate-800 space-y-4">
            <div>
              <p className="text-xs text-slate-400">
                {lang === 'bn' ? 'মেস অ্যাডমিনিস্ট্রেটর' : 'Mess Administrator'}
              </p>
              <p className="text-lg font-extrabold text-white mt-0.5">
                {whatsappSettings?.adminDisplayName ?? 'Primary Administrator'}
              </p>
            </div>

            <div className="space-y-2 text-xs text-slate-200">
              {whatsappSettings?.adminPhone && (
                <a
                  href={`tel:${whatsappSettings.adminPhone}`}
                  className="flex items-center gap-2 text-sky-300 hover:underline"
                >
                  <Phone className="w-4 h-4" />
                  <span>{whatsappSettings.adminPhone}</span>
                </a>
              )}
              {whatsappSettings?.adminEmail && (
                <a
                  href={`mailto:${whatsappSettings.adminEmail}`}
                  className="flex items-center gap-2 text-sky-300 hover:underline"
                >
                  <Mail className="w-4 h-4" />
                  <span>{whatsappSettings.adminEmail}</span>
                </a>
              )}
            </div>

            <div className="flex flex-wrap gap-3 pt-2">
              {whatsappSettings?.groupInviteUrl && (
                <a
                  href={whatsappSettings.groupInviteUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold bg-emerald-500 hover:bg-emerald-400 text-slate-950"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  {lang === 'bn'
                    ? 'হোয়াটসঅ্যাপ গ্রুপ ইনভাইট লিংক খুলুন'
                    : 'Open Official WhatsApp Group Invite'}
                </a>
              )}
              {cleanWaDigits && (
                <a
                  href={`https://wa.me/${cleanWaDigits}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold bg-slate-800 hover:bg-slate-700 text-emerald-300 border border-emerald-500/30"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  {lang === 'bn' ? 'অ্যাডমিনকে সরাসরি মেসেজ দিন' : 'Message Admin on WhatsApp'}
                </a>
              )}
            </div>

            <p className="text-[11px] text-slate-400">
              {lang === 'bn'
                ? 'দ্রষ্টব্য: ইনভাইট লিংকে ক্লিক করলে WhatsApp অ্যাপ খুলে জয়েন করার বাটন দেখাবে (স্বয়ংক্রিয়ভাবে যুক্ত করে না)।'
                : 'Note: Opening the official WhatsApp invite link launches WhatsApp where you can tap Join Group.'}
            </p>
          </div>

          {isMessAdmin && (
            <form
              onSubmit={handleSaveWhatsapp}
              className="p-5 rounded-2xl bg-slate-900/75 border border-slate-800 space-y-3"
            >
              <h3 className="text-sm font-extrabold text-amber-300">
                {lang === 'bn'
                  ? 'অ্যাডমিন: হোয়াটসঅ্যাপ ও যোগাযোগের তথ্য আপডেট করুন'
                  : 'Admin: Configure Official WhatsApp & Contact Details'}
              </h3>
              <input
                type="url"
                placeholder="https://chat.whatsapp.com/InviteCodeHere"
                value={inviteUrl}
                onChange={(e) => setInviteUrl(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
              />
              <input
                type="text"
                required
                placeholder="Admin Display Name"
                value={adminDisplayName}
                onChange={(e) => setAdminDisplayName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="tel"
                  required
                  placeholder="+88017XXXXXXXX"
                  value={adminPhone}
                  onChange={(e) => setAdminPhone(e.target.value)}
                  className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
                />
                <input
                  type="email"
                  placeholder="admin@example.com"
                  value={adminEmail}
                  onChange={(e) => setAdminEmail(e.target.value)}
                  className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="px-5 py-2 rounded-xl text-xs font-bold text-white btn-glossy"
              >
                {lang === 'bn' ? 'তথ্য সংরক্ষণ করুন' : 'Save Contact Settings'}
              </button>
            </form>
          )}
        </div>
      </section>
    </div>
  );
}
