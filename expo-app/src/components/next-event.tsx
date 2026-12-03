import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { EventCard } from '@/components/event-card';
import { Card, Label, Row, T } from '@/components/ui';
import { supabase } from '@/lib/supabase';
import { useEvents } from '@/lib/termine';

/** Nächste Termine mit Zu-/Absage (Heute, Team) und – falls geteilt – der Plan fürs nächste Training */
export function NextEvents({ playerId, count = 1, title = 'Nächster Termin' }: { playerId: string; count?: number; title?: string }) {
  const ev = useEvents(playerId);
  const [plan, setPlan] = useState<{ title: string; focus: string | null; items: { title: string; minutes?: number }[]; starts_at: string } | null>(null);
  useEffect(() => {
    supabase.rpc('next_training_plan', { p_player: playerId }).then(({ data }) => setPlan((data as typeof plan) ?? null));
  }, [playerId]);
  const next = ev.items.filter((e) => !e.cancelled && new Date(e.starts_at).getTime() > Date.now() - 2 * 3600 * 1000).slice(0, count);
  if (!next.length && !plan) return null;
  return (
    <View style={{ gap: 10 }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Label>{title}</Label>
        <T size={13} weight="700" color="primary" onPress={() => router.push('/termine')}>
          Alle Termine ›
        </T>
      </Row>
      {next.map((e) => (
        <EventCard key={e.id} e={e} playerId={playerId} onChange={ev.reload} />
      ))}
      {plan && (
        <Card style={{ gap: 4 }}>
          <Label color="primary">📋 Im nächsten Training</Label>
          <T weight="700">{plan.focus || plan.title}</T>
          <T size={13} color="textSecondary">
            {plan.items.map((i) => i.title).join(' · ')}
          </T>
        </Card>
      )}
    </View>
  );
}
