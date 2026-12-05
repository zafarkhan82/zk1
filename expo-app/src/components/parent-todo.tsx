import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';

import { Card, T } from '@/components/ui';
import { Font } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { supabase } from '@/lib/supabase';

interface Fee {
  id: string;
  title: string;
  cents: number;
  paid: boolean;
  parent_says_paid: boolean;
}

const euro = (c: number) => (c / 100).toLocaleString('de-DE', { style: 'currency', currency: 'EUR' });

/** Eltern: alles, was zu tun ist – je eine Zeile mit einem Ziel. Nichts zu tun → ein Satz. */
export function ParentTodo({ playerId, name, toConfirm }: { playerId: string; name: string; toConfirm: number }) {
  const theme = useTheme();
  const [fees, setFees] = useState<Fee[]>([]);
  const [asks, setAsks] = useState(0);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let live = true;
    Promise.all([supabase.rpc('my_fees', { p_player: playerId }), supabase.rpc('redemption_requests_for', { p_player: playerId })]).then(([f, r]) => {
      if (!live) return;
      setFees(((f.data as Fee[]) ?? []).filter((x) => !x.paid && !x.parent_says_paid));
      setAsks(((r.data as { status: string; is_parent: boolean }[]) ?? []).filter((q) => q.status === 'offen' && q.is_parent).length);
      setReady(true);
    });
    return () => {
      live = false;
    };
  }, [playerId]);

  const items: { emoji: string; text: string; go: () => void }[] = [];
  for (const f of fees) items.push({ emoji: '💶', text: `Beitrag offen: ${euro(f.cents)} – ${f.title}`, go: () => router.push('/termine') });
  if (asks) items.push({ emoji: '🎁', text: asks === 1 ? `${name} möchte einen Gutschein einlösen` : `${name} möchte ${asks} Gutscheine einlösen`, go: () => router.push('/punkte') });
  if (toConfirm) items.push({ emoji: '✅', text: toConfirm === 1 ? 'Der Trainer hat ein Ergebnis eingetragen – bitte bestätigen' : `Der Trainer hat ${toConfirm} Ergebnisse eingetragen – bitte bestätigen`, go: () => router.push('/tagebuch') });

  if (!ready) return null;
  if (!items.length)
    return (
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Text aria-hidden style={{ fontSize: 24 }}>
          👍
        </Text>
        <T weight="700" style={{ flex: 1 }}>
          Gerade ist nichts zu tun.
        </T>
      </Card>
    );
  return (
    <View style={{ gap: 10 }}>
      {items.map((it) => (
        <Card key={it.text} onPress={it.go} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 2, borderColor: theme.gold }}>
          <Text aria-hidden style={{ fontSize: 24 }}>
            {it.emoji}
          </Text>
          <T weight="700" style={{ flex: 1 }}>
            {it.text}
          </T>
          <Text aria-hidden style={{ fontFamily: Font.black, fontSize: 22, color: theme.primary }}>
            ›
          </Text>
        </Card>
      ))}
    </View>
  );
}
