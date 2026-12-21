import React from 'react';
import { redirect } from 'next/navigation';
import { AppShell } from '@/components/layout/AppShell';
import { WifiAndCommunityClient } from '@/features/wifi/WifiAndCommunityClient';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getServerMessContext } from '@/services/auth-context';
import type { WifiDirectoryItem } from '@/types/database';

export const dynamic = 'force-dynamic';

export default async function WifiPage() {
  const ctx = await getServerMessContext();
  if (!ctx) redirect('/login');
  if (!ctx.membership || !ctx.isApprovedMember) redirect('/dashboard');

  const messId = ctx.membership.mess_id;
  const messName = ctx.membership.mess_groups?.name ?? 'Bachelor Zone Mess';
  const supabase = await createSupabaseServerClient();

  const [{ data: wifiDir }, { data: waSettings }, { data: adminReqs }] = await Promise.all([
    supabase.rpc('get_mess_wifi_directory', { p_mess_id: messId }),
    supabase.from('whatsapp_settings').select('*').eq('mess_id', messId).maybeSingle(),
    ctx.isMessAdmin
      ? supabase
          .from('wifi_access_requests')
          .select('id, network_id, member_id, status, wifi_networks(network_name), profiles:member_id(full_name)')
          .eq('mess_id', messId)
          .order('created_at', { ascending: false })
      : Promise.resolve({ data: [] }),
  ]);

  return (
    <AppShell
      userFullName={ctx.profile?.full_name ?? 'Member'}
      messName={messName}
      isMessAdmin={ctx.isMessAdmin}
    >
      <WifiAndCommunityClient
        messId={messId}
        currentUserId={ctx.userId}
        isMessAdmin={ctx.isMessAdmin}
        networks={((wifiDir ?? []) as WifiDirectoryItem[])}
        accessRequests={(adminReqs ?? []).map((r) => ({
          id: r.id,
          networkId: r.network_id,
          networkName:
            (r.wifi_networks as { network_name?: string } | null)?.network_name ?? 'Wi-Fi',
          memberId: r.member_id,
          memberName: (r.profiles as { full_name?: string } | null)?.full_name ?? 'Member',
          status: r.status,
        }))}
        whatsappSettings={
          waSettings
            ? {
                groupInviteUrl: waSettings.group_invite_url,
                adminDisplayName: waSettings.admin_display_name,
                adminPhone: waSettings.admin_phone,
                adminWhatsappNumber: waSettings.admin_whatsapp_number,
                adminEmail: waSettings.admin_email,
              }
            : null
        }
      />
    </AppShell>
  );
}
