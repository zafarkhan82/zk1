import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Card, Row, T } from '@/components/ui';
import { Font } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { errorText } from '@/lib/supabase';
import { EVENT_KIND, respond, whenDe, type Answer, type EventItem } from '@/lib/termine';

const ANSWERS: { id: Answer; label: string; emoji: string }[] = [
  { id: 'zugesagt', label: 'Dabei', emoji: '👍' },
  { id: 'vielleicht', label: 'Vielleicht', emoji: '🤔' },
  { id: 'abgesagt', label: 'Nicht dabei', emoji: '👎' },
];

/** Termin-Karte: für Familien mit Zu-/Absage-Knöpfen, für Trainer*innen mit Zählern */
export function EventCard({ e, playerId, onChange, showTeam }: { e: EventItem; playerId: string | null; onChange?: () => void; showTeam?: boolean }) {
  const theme = useTheme();
  const [status, setStatus] = useState(e.my_status);
  const [err, setErr] = useState('');
  const k = EVENT_KIND[e.kind];
  const past = new Date(e.ends_at ?? new Date(new Date(e.starts_at).getTime() + 90 * 60 * 1000).toISOString()).getTime() < Date.now();
  const answer = async (a: Answer) => {
    if (!playerId) return;
    setErr('');
    const prev = status;
    setStatus(a);
    try {
      await respond(e.id, playerId, a);
      onChange?.();
    } catch (x) {
      setStatus(prev);
      setErr(errorText(x));
    }
  };
  return (
    <Card style={{ gap: 10, opacity: e.cancelled ? 0.55 : 1 }}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${e.title} öffnen`} onPress={() => router.push({ pathname: '/termin/[id]', params: { id: e.id } })} style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
        <View style={{ width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.backgroundSelected }}>
          <Text style={{ fontSize: 22 }}>{k.emoji}</Text>
        </View>
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <T weight="800" numberOfLines={1}>
            {e.cancelled ? 'ABGESAGT · ' : past ? 'VORBEI · ' : ''}
            {e.title}
          </T>
          <T size={13} color="textSecondary">
            {whenDe(e.starts_at)}
            {e.location ? ` · ${e.location}` : ''}
          </T>
          {showTeam && (
            <T size={12} color="textSecondary" numberOfLines={1}>
              {e.team}
            </T>
          )}
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <T size={13} weight="800" color="success">
            {e.yes}/{e.members}
          </T>
          <T size={10} color="textSecondary">
            dabei
          </T>
        </View>
      </Pressable>
      {!!playerId && !e.cancelled && !past && (
        <Row style={{ gap: 6 }}>
          {ANSWERS.map((a) => {
            const on = status === a.id;
            const tone = a.id === 'zugesagt' ? theme.success : a.id === 'abgesagt' ? theme.danger : theme.gold;
            return (
              <Pressable
                key={a.id}
                accessibilityRole="button"
                accessibilityLabel={a.label}
                aria-pressed={on}
                onPress={() => answer(a.id)}
                style={({ pressed }) => ({
                  flex: 1,
                  minHeight: 40,
                  borderRadius: 12,
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexDirection: 'row',
                  gap: 4,
                  borderWidth: 1.5,
                  borderColor: on ? tone : theme.border,
                  backgroundColor: on ? tone + '33' : 'transparent',
                  opacity: pressed ? 0.8 : 1,
                })}>
                <Text style={{ fontSize: 14 }}>{a.emoji}</Text>
                <Text style={{ color: theme.text, fontFamily: on ? Font.black : Font.semibold, fontSize: 12 }}>{a.label}</Text>
              </Pressable>
            );
          })}
        </Row>
      )}
      {(e.rides > 0 || e.has_plan) && (
        <T size={12} color="textSecondary" onPress={() => router.push({ pathname: '/termin/[id]', params: { id: e.id } })}>
          {e.rides > 0 ? `🚗 ${e.rides} Fahrgemeinschaft${e.rides > 1 ? 'en' : ''}` : ''}
          {e.rides > 0 && e.has_plan ? ' · ' : ''}
          {e.has_plan ? '📋 Trainingsplan ›' : ''}
        </T>
      )}
      {!!err && <T size={12} style={{ color: theme.danger }}>{err}</T>}
    </Card>
  );
}
