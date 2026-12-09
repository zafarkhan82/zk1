import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

import { Button, Card, Label, T } from '@/components/ui';
import { useTheme } from '@/hooks/use-theme';
import { disablePush, enablePush, isIOS, isStandalone, pushState, type PushState } from '@/lib/push';
import { errorText } from '@/lib/supabase';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let deferredPrompt: any = null;
if (Platform.OS === 'web' && typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
  });
}

/** App installieren und Mitteilungen einschalten („Du wurdest bewertet“, Gutschein-Anfragen) */
export function PushCard({ compact }: { compact?: boolean }) {
  const theme = useTheme();
  const [state, setState] = useState<PushState | null>(null);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [canInstall, setCanInstall] = useState(false);
  useEffect(() => {
    pushState().then(setState);
    setCanInstall(!!deferredPrompt && !isStandalone());
  }, []);
  if (!state || state === 'unsupported') return null;
  if (compact && state === 'on') return null;

  const toggle = async () => {
    setBusy(true);
    setMsg('');
    try {
      if (state === 'on') await disablePush();
      else await enablePush();
      setState(await pushState());
    } catch (e) {
      setMsg(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card style={{ gap: 8, borderColor: state === 'on' ? theme.success : theme.primary, borderWidth: 1 }}>
      <Label color={state === 'on' ? 'success' : 'primary'}>Mitteilungen</Label>
      {state === 'needs-install' ? (
        <>
          <T weight="700">Hol dir Go4Pro auf den Home-Bildschirm</T>
          <T size={13} color="textSecondary">
            Auf dem iPhone gibt es Mitteilungen („Du wurdest bewertet!“) nur in der installierten App: unten auf Teilen tippen → „Zum Home-Bildschirm“ → Go4Pro vom Home-Bildschirm öffnen.
          </T>
        </>
      ) : (
        <>
          <T weight="700">{state === 'on' ? 'Mitteilungen sind an' : 'Sofort erfahren, wenn dich jemand bewertet'}</T>
          <T size={13} color="textSecondary">
            {state === 'denied'
              ? 'Mitteilungen sind in den Einstellungen deines Browsers bzw. Geräts blockiert.'
              : state === 'on'
                ? 'Du bekommst eine Mitteilung bei neuen Bewertungen und Gutschein-Anfragen – auf diesem Gerät.'
                : 'Neue Bewertungen und Gutschein-Anfragen kommen als Mitteilung aufs Handy – auch wenn die App zu ist.'}
          </T>
          {state !== 'denied' && (
            <Button title={busy ? 'Einen Moment …' : state === 'on' ? 'Ausschalten' : 'Mitteilungen einschalten'} variant={state === 'on' ? 'secondary' : 'primary'} disabled={busy} onPress={toggle} />
          )}
        </>
      )}
      {canInstall && !isIOS() && (
        <Button
          title="Als App installieren"
          variant="secondary"
          onPress={async () => {
            await deferredPrompt?.prompt();
            deferredPrompt = null;
            setCanInstall(false);
          }}
        />
      )}
      {!!msg && <T size={12} style={{ color: theme.danger }}>{msg}</T>}
    </Card>
  );
}
