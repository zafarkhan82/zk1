import { useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { FeedbackFlow } from '@/components/feedback-flow';
import { Card, H, Label, Logo, Row, Screen, T } from '@/components/ui';
import { useTheme } from '@/hooks/use-theme';
import { useFeedbackForm } from '@/lib/feedback';

/**
 * Persönlicher Feedback-Link (ohne Passwort): gilt nur für ein Kind und ein Spiel, bis zur Frist.
 * Keine Anmeldung, kein Tracking, nicht in Suchmaschinen.
 */
export default function TokenFeedback() {
  const { token } = useLocalSearchParams<{ token: string }>();
  const theme = useTheme();
  const t = String(token ?? '');
  const { form, error } = useFeedbackForm(t ? { token: t } : null);
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const m = document.createElement('meta');
    m.name = 'robots';
    m.content = 'noindex, nofollow';
    document.head.appendChild(m);
    return () => m.remove();
  }, []);

  return (
    <Screen>
      <Row style={{ gap: 10 }}>
        <Logo size={32} />
        <Label color="text">Go4Pro · Feedback nach dem Spiel</Label>
      </Row>
      {error ? (
        <Card style={{ gap: 10 }}>
          <H size={26}>Link funktioniert nicht</H>
          <T color="textSecondary">{error} Frag dein Trainerteam nach einem neuen Link.</T>
        </Card>
      ) : !form ? (
        <View style={{ paddingVertical: 60 }}>
          <ActivityIndicator color={theme.primary} />
        </View>
      ) : (
        <>
          <T size={14} color="textSecondary">
            Hallo {form.me.nickname}! {form.request.team} · {form.request.title}
          </T>
          <FeedbackFlow form={form} token={t} />
        </>
      )}
    </Screen>
  );
}
