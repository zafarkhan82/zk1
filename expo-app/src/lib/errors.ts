import { Platform } from 'react-native';

import { supabase } from '@/lib/supabase';

/** Unerwartete Fehler an Go4Pro melden (anonymisiert: Meldung, Seite, Browser – keine Inhalte) */
export function reportError(e: unknown) {
  try {
    const err = e as { message?: string; stack?: string };
    const path = Platform.OS === 'web' && typeof location !== 'undefined' ? location.pathname.replace(/[0-9a-f-]{36}/g, ':id') : null;
    const ua = Platform.OS === 'web' && typeof navigator !== 'undefined' ? navigator.userAgent : Platform.OS;
    supabase
      .rpc('log_client_error', { p_message: String(err?.message ?? e).slice(0, 500), p_stack: err?.stack?.slice(0, 2000) ?? null, p_path: path, p_ua: ua })
      .then(() => {}, () => {});
  } catch {
    /* Melden darf nie selbst stören */
  }
}

let installed = false;
export function installErrorReporting() {
  if (installed || Platform.OS !== 'web' || typeof window === 'undefined') return;
  installed = true;
  window.addEventListener('error', (e) => reportError(e.error ?? e.message));
  window.addEventListener('unhandledrejection', (e) => reportError(e.reason));
}
