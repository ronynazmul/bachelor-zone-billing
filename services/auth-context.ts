import 'server-only';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import type { MessGroupRow, MessMembershipRow, ProfileRow } from '@/types/database';

export interface AuthenticatedMessContext {
  userId: string;
  email: string | null;
  profile: ProfileRow | null;
  membership: (MessMembershipRow & { mess_groups?: MessGroupRow }) | null;
  isMessAdmin: boolean;
  isApprovedMember: boolean;
}

/**
 * Authoritative Server-Side Auth & Role Verifier (Part 07 & Part 27)
 * Never trusts client role flags — inspects auth.getUser(), profiles, mess_memberships, and admin_accounts.
 */
export async function getServerMessContext(): Promise<AuthenticatedMessContext | null> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return null;
  }

  const [{ data: profile }, { data: memberships }, { data: adminRows }] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', user.id).maybeSingle(),
    supabase
      .from('mess_memberships')
      .select('*, mess_groups(*)')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(1),
    supabase
      .from('admin_accounts')
      .select('id, mess_id, admin_login_code, is_active')
      .eq('user_id', user.id)
      .eq('is_active', true),
  ]);

  const activeMembership = (memberships?.[0] ?? null) as
    | (MessMembershipRow & { mess_groups?: MessGroupRow })
    | null;

  const isMessAdmin = Boolean(
    activeMembership &&
      adminRows?.some((a) => a.mess_id === activeMembership.mess_id && a.is_active)
  );

  const isApprovedMember = Boolean(
    isMessAdmin ||
      (activeMembership &&
        activeMembership.approval_status === 'approved' &&
        activeMembership.membership_status === 'active')
  );

  return {
    userId: user.id,
    email: user.email ?? null,
    profile: (profile as ProfileRow | null) ?? null,
    membership: activeMembership,
    isMessAdmin,
    isApprovedMember,
  };
}
