import { Platform } from 'react-native';

import { supabase } from '@/lib/supabase';

/** Öffentlicher VAPID-Schlüssel (der private liegt nur als Secret in Supabase) */
const VAPID_PUBLIC = 'BA9AUqgtxAm-CW7S6Sxrvm0scwoNYrgDTT6BPMKSHxLXpAiOB9EGew-q9aK0MKf0Tb0SvuArYD-TOCoF_p2Jwnk';

const web = () => Platform.OS === 'web' && typeof window !== 'undefined' && typeof navigator !== 'undefined';

export function isIOS() {
  return web() && /iphone|ipad|ipod/i.test(navigator.userAgent);
}
/** Läuft als installierte App (Home-Bildschirm) */
export function isStandalone() {
  if (!web()) return false;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return window.matchMedia?.('(display-mode: standalone)').matches || (navigator as any).standalone === true;
}
export function pushSupported() {
  return web() && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
}

/** Service Worker registrieren (schneller Start, Push). Einmal beim App-Start. */
export function registerServiceWorker() {
  if (!web() || !('serviceWorker' in navigator)) return;
  if (location.hostname === 'localhost' && location.port !== '8766') return; // nicht im Entwicklungsserver
  navigator.serviceWorker.register('/zk1/sw.js', { scope: '/zk1/' }).catch(() => {});
}

function keyBytes(b64: string) {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

export type PushState = 'unsupported' | 'needs-install' | 'denied' | 'off' | 'on';

export async function pushState(): Promise<PushState> {
  if (!web()) return 'unsupported';
  if (isIOS() && !isStandalone()) return 'needs-install';
  if (!pushSupported()) return 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  const reg = await navigator.serviceWorker.getRegistration('/zk1/');
  const sub = await reg?.pushManager.getSubscription();
  return sub && Notification.permission === 'granted' ? 'on' : 'off';
}

export async function enablePush() {
  if (!pushSupported()) throw new Error('Dieses Gerät unterstützt keine Mitteilungen.');
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') throw new Error('Mitteilungen wurden nicht erlaubt. Du kannst das in den Einstellungen deines Geräts ändern.');
  const reg = (await navigator.serviceWorker.getRegistration('/zk1/')) ?? (await navigator.serviceWorker.register('/zk1/sw.js', { scope: '/zk1/' }));
  await navigator.serviceWorker.ready;
  const sub =
    (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(VAPID_PUBLIC) }));
  const j = sub.toJSON();
  const { error } = await supabase.rpc('save_push_subscription', {
    p_endpoint: sub.endpoint,
    p_p256dh: j.keys?.p256dh ?? '',
    p_auth: j.keys?.auth ?? '',
    p_ua: navigator.userAgent.slice(0, 300),
  });
  if (error) throw error;
}

export async function disablePush() {
  if (!pushSupported()) return;
  const reg = await navigator.serviceWorker.getRegistration('/zk1/');
  const sub = await reg?.pushManager.getSubscription();
  if (!sub) return;
  await supabase.rpc('delete_push_subscription', { p_endpoint: sub.endpoint });
  await sub.unsubscribe();
}

/** Nach einer Aktion die Betroffenen benachrichtigen (Server prüft alles; Fehler sind egal) */
export function notify(type: 'rating' | 'redemption_request', id: string) {
  supabase.functions.invoke('notify', { body: { type, id } }).catch(() => {});
}
