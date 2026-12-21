import { NextResponse } from 'next/server';
import { createSupabaseServiceRoleClient } from '@/lib/supabase/server';

/**
 * Scheduled 365-Day Data & Storage Retention Cleanup Job (Part 28)
 * - Purges ONLY eligible expired transactional records older than retention_days (365).
 * - Cleans up orphaned expired receipt files from Supabase Storage.
 * - Writes deletion audit logs & notifies Primary Admin.
 * - NEVER deletes user accounts, profiles, or open accounting periods.
 */
export async function GET(request: Request) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get('authorization');

  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: 'Unauthorized cron request' }, { status: 401 });
  }

  const supabase = createSupabaseServiceRoleClient();
  const { data, error } = await supabase.rpc('execute_retention_cleanup', {
    p_mess_id: null,
  });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const result = data as {
    deleted_meals?: number;
    deleted_market_expenses?: number;
    storage_paths_to_remove?: Array<{ bucket: string; path: string }>;
  };

  let removedStorageCount = 0;
  const byBucket = new Map<string, string[]>();
  for (const item of result?.storage_paths_to_remove ?? []) {
    if (!item.bucket || !item.path) continue;
    const list = byBucket.get(item.bucket) ?? [];
    list.push(item.path);
    byBucket.set(item.bucket, list);
  }

  for (const [bucket, paths] of byBucket.entries()) {
    if (paths.length > 0) {
      const { data: removed } = await supabase.storage.from(bucket).remove(paths);
      removedStorageCount += removed?.length ?? 0;
    }
  }

  return NextResponse.json({
    ok: true,
    summary: result,
    removedStorageFiles: removedStorageCount,
  });
}
