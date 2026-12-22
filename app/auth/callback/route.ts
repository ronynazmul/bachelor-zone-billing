import { NextResponse, type NextRequest } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';

/**
 * Supabase Auth PKCE & Email Verification / Password Reset Callback Handler
 * Prevents `localhost:3000` connection refused errors on Android & Production
 * by exchanging the auth code on the live server origin and redirecting cleanly.
 */
export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get('code');
  const nextPath = requestUrl.searchParams.get('next') ?? '/dashboard';
  const safeNext = nextPath.startsWith('/') ? nextPath : '/dashboard';

  if (code) {
    const supabase = await createSupabaseServerClient();
    await supabase.auth.exchangeCodeForSession(code);
  }

  const productionOrigin =
    process.env.NEXT_PUBLIC_APP_URL && !process.env.NEXT_PUBLIC_APP_URL.includes('localhost')
      ? process.env.NEXT_PUBLIC_APP_URL.replace(/\/$/, '')
      : requestUrl.origin;

  return NextResponse.redirect(`${productionOrigin}${safeNext}`);
}
