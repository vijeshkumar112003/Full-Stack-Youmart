// v1.20 push notifications. After sign-in the phone's Expo push token is sent to the server, which
// pushes every inbox message (order placed / shipped / delivered, refunds, returns, back in stock,
// cart reminders...). Tapping a notification opens its screen. Sign-out removes the token.
import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { router, type Href } from 'expo-router';
import { api } from '@/lib/api';
import { getJSON, removeKey, setJSON } from '@/lib/storage';
import { onBeforeLogout, useSession } from '@/stores/session';

const TOKEN_KEY = 'push.token';

// Shown as a banner even while the app is open.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

function projectId(): string | undefined {
  const extra = Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined;
  return extra?.eas?.projectId ?? Constants.easConfig?.projectId;
}

/** Asks permission (once), gets this phone's push token and links it to the signed-in customer. */
export async function registerForPush(): Promise<void> {
  if (!Device.isDevice || Platform.OS === 'web') return; // emulators can't receive pushes
  const id = projectId();
  if (!id) return; // the EAS project isn't set up yet (app.json extra.eas.projectId)

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('orders', {
      name: 'Orders and deliveries',
      importance: Notifications.AndroidImportance.HIGH,
      sound: 'default',
    });
    await Notifications.setNotificationChannelAsync('offers', {
      name: 'Offers and reminders',
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }

  let { status } = await Notifications.getPermissionsAsync();
  if (status !== 'granted') status = (await Notifications.requestPermissionsAsync()).status;
  if (status !== 'granted') return;

  const token = (await Notifications.getExpoPushTokenAsync({ projectId: id })).data;
  await api.notifications.registerPushDevice({
    token,
    platform: Platform.OS === 'ios' ? 'ios' : 'android',
  });
  await setJSON(TOKEN_KEY, token);
}

/** Runs just before sign-out (needs the session): this phone stops getting that customer's pushes. */
export async function unregisterPush(): Promise<void> {
  const token = await getJSON<string>(TOKEN_KEY);
  if (!token) return;
  await api.notifications.unregisterPushDevice(token).catch(() => undefined);
  await removeKey(TOKEN_KEY);
}

function openLink(data: unknown): void {
  const link = (data as { link?: unknown } | null)?.link;
  if (typeof link === 'string' && link.startsWith('/')) router.push(link as Href);
  else router.push('/inbox');
}

/** Mount once (root layout): registers after sign-in and handles taps on notifications. */
export function usePushNotifications(): void {
  const session = useSession();
  const handledCold = useRef(false);

  useEffect(() => {
    if (session.status === 'authenticated') void registerForPush().catch(() => undefined);
  }, [session.status]);

  // Sign-out: remove this phone's token while the session is still valid.
  useEffect(() => onBeforeLogout(unregisterPush), []);

  useEffect(() => {
    // Opened by tapping a notification while the app was closed.
    if (!handledCold.current) {
      handledCold.current = true;
      void Notifications.getLastNotificationResponseAsync().then((r) => {
        if (r) openLink(r.notification.request.content.data);
      });
    }
    const sub = Notifications.addNotificationResponseReceivedListener((r) =>
      openLink(r.notification.request.content.data),
    );
    return () => sub.remove();
  }, []);
}
