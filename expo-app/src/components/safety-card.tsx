import { useState } from 'react';
import { Linking, Pressable } from 'react-native';

import { Card, T } from '@/components/ui';
import { useTheme } from '@/hooks/use-theme';

/** Sichtbarer Schutz gegen Mobbing – Hilfe zuerst, in Kindersprache */
export function SafetyCard({ kid }: { kid: boolean }) {
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  return (
    <Card style={{ gap: 8, borderColor: theme.success, borderWidth: 1 }}>
      <T weight="800">😢 Bist du traurig wegen einer Bewertung?</T>
      <T size={14}>Sag es Mama, Papa oder deinem Trainer. Oder ruf kostenlos an:</T>
      <Pressable accessibilityRole="link" accessibilityLabel="Nummer gegen Kummer anrufen" onPress={() => Linking.openURL('tel:116111')} style={{ minHeight: 44, justifyContent: 'center' }}>
        <T size={18} weight="800" color="primary">
          📞 116 111 – Nummer gegen Kummer
        </T>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={() => setOpen((o) => !o)} style={{ minHeight: 36, justifyContent: 'center' }}>
        <T size={13} weight="700" color="success">
          🛡️ So schützen wir dich {open ? '▲' : '▼'}
        </T>
      </Pressable>
      {open && (
        <>
          <T size={13}>• Nur wer mitgespielt hat, darf dich bewerten.</T>
          <T size={13}>• Gemeine Bewertungen kannst du melden – dein Trainer kann sie löschen.</T>
          <T size={13}>• Wer dich gemeldet hat, erfährt niemand.</T>
          <T size={13}>• Ganz komische Bewertungen zählen nur halb.</T>
          {kid && <T size={13}>• Du bist unter 12: Du bekommst nur freundliche Bewertungen.</T>}
        </>
      )}
    </Card>
  );
}
