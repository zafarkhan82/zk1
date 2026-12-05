import { router } from 'expo-router';
import { Text, View } from 'react-native';

import { Card, Label, T } from '@/components/ui';
import { Font } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useOpenFeedback } from '@/lib/feedback';
import { deadlineText } from '@/lib/feedback-logic';

/** Startseite: offenes „Feedback nach dem Spiel“ (nur solange die Frist läuft und noch nicht abgegeben) */
export function OpenFeedbackCard({ playerId }: { playerId: string }) {
  const theme = useTheme();
  const open = useOpenFeedback(playerId).filter((x) => !x.done);
  if (!open.length) return null;
  return (
    <>
      {open.map((f) => (
        <Card key={f.id} onPress={() => router.push({ pathname: '/feedback/[id]', params: { id: f.id } })} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, borderWidth: 2, borderColor: theme.gold }}>
          <View aria-hidden style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: theme.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ fontSize: 24 }}>🗣️</Text>
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Label color="goldText">Feedback nach dem Spiel · {deadlineText(f.deadline)}</Label>
            <T weight="800" size={16}>
              {f.title}
            </T>
            <T size={13} color="textSecondary">
              Wie war's? Wer hat dir geholfen? Dauert unter einer Minute · +10 Punkte
            </T>
          </View>
          <Text aria-hidden style={{ fontFamily: Font.black, fontSize: 22, color: theme.primary }}>
            ›
          </Text>
        </Card>
      ))}
    </>
  );
}
