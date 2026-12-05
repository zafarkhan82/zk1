import { router, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator } from 'react-native';

import { FeedbackFlow } from '@/components/feedback-flow';
import { Button, Card, H, Label, Screen, T } from '@/components/ui';
import { useTheme } from '@/hooks/use-theme';
import { useAuth } from '@/lib/auth';
import { useFeedbackForm } from '@/lib/feedback';
import { useStore } from '@/lib/store';

/** Feedback nach dem Spiel – mit Login (Kind oder Eltern für das gewählte Kind) */
export default function FeedbackScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const theme = useTheme();
  const { session } = useAuth();
  const { state } = useStore();
  const player = state.profile?.id;
  const { form, error } = useFeedbackForm(session && player && id ? { request: String(id), player } : null);

  if (!session)
    return (
      <Screen>
        <Card style={{ gap: 12 }}>
          <H size={26}>Feedback nach dem Spiel</H>
          <T color="textSecondary">Melde dich an, um dein Feedback abzugeben. Du hast einen persönlichen Link vom Trainerteam? Dann öffne einfach diesen Link.</T>
          <Button title="Anmelden" onPress={() => router.replace('/login')} />
        </Card>
      </Screen>
    );
  if (error)
    return (
      <Screen>
        <Card style={{ gap: 10 }}>
          <H size={26}>Feedback nicht möglich</H>
          <T color="textSecondary">{error}</T>
          <Button title="Zur Startseite" variant="secondary" onPress={() => router.replace('/')} />
        </Card>
      </Screen>
    );
  if (!form) return <ActivityIndicator color={theme.primary} style={{ marginTop: 80 }} />;
  return (
    <Screen>
      <Label>{form.request.team} · {form.request.title}</Label>
      <FeedbackFlow form={form} />
    </Screen>
  );
}
