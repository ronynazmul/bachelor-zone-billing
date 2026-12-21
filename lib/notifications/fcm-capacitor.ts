'use client';

import { Capacitor } from '@capacitor/core';
import { PushNotifications } from '@capacitor/push-notifications';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';

/**
 * Registers Android Firebase Cloud Messaging (FCM) device token via Capacitor
 * and persists it on the authenticated user's profile row (Part 22 & Part 30).
 */
export async function registerAndroidPushNotifications(userId: string): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;

  const permStatus = await PushNotifications.checkPermissions();
  let receive = permStatus.receive;
  if (receive === 'prompt') {
    const req = await PushNotifications.requestPermissions();
    receive = req.receive;
  }
  if (receive !== 'granted') return;

  await PushNotifications.addListener('registration', async (token) => {
    const supabase = createSupabaseBrowserClient();
    await supabase
      .from('profiles')
      .update({ fcm_token: token.value })
      .eq('id', userId);
  });

  await PushNotifications.register();
}
