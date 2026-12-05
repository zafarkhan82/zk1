import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, Text } from 'react-native';

import { Button, Card, Row, T } from '@/components/ui';
import { Font } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { usePoints, useRatingInbox, useReceivedRatings } from '@/lib/ratings';
import { supabase } from '@/lib/supabase';

/** Herzstück der Startseite: offene Bewertungen, wer mich zuletzt wie bewertet hat (live), Punkte */
export function RatingHero({ playerId }: { playerId: string }) {
  const theme = useTheme();
  const rec = useReceivedRatings(playerId);
  const inbox = useRatingInbox(playerId);
  const { info, reload: reloadPoints } = usePoints(playerId, rec.tick + inbox.open);
  const { reload: reloadInbox } = inbox;
  const { reload: reloadRec } = rec;
  useFocusEffect(
    useCallback(() => {
      reloadInbox();
      reloadRec();
      reloadPoints();
    }, [reloadInbox, reloadRec, reloadPoints]),
  );
  const s = rec.summary;
  // Eltern: offene Gutschein-Anfragen des Kindes
  const [asks, setAsks] = useState(0);
  useEffect(() => {
    supabase.rpc('redemption_requests_for', { p_player: playerId }).then(({ data }) =>
      setAsks(((data as { status: string; is_parent: boolean }[]) ?? []).filter((q) => q.status === 'offen' && q.is_parent).length),
    );
  }, [playerId, rec.tick, info?.balance]);
  const open = inbox.open;

  return (
    <Card style={{ gap: 10, borderWidth: open > 0 ? 2 : 0, borderColor: theme.gold }}>
      <T weight="800" size={18}>
        {open > 0 ? '⭐ Wer war heute gut?' : '⭐ Alles bewertet – super!'}
      </T>
      <T size={14} color="textSecondary">
        {open > 0
          ? `Gib deinen Mitspieler*innen Sterne. Für jede Bewertung bekommst du 10 Punkte.`
          : s?.count
            ? `Du hast ${s.count === 1 ? '1 Bewertung' : `${s.count} Bewertungen`} bekommen.`
            : 'Nach dem nächsten Training geht es los.'}
      </T>
      {open > 0 && <Button title={open === 1 ? 'Jetzt bewerten (1 offen)' : `Jetzt bewerten (${open} offen)`} onPress={() => router.push('/bewerten')} />}
      {asks > 0 && (
        <Button title={asks === 1 ? '1 Gutschein-Anfrage freigeben' : `${asks} Gutschein-Anfragen freigeben`} variant="secondary" onPress={() => router.push('/punkte')} />
      )}
      <Row style={{ justifyContent: 'space-between' }}>
        <Pressable accessibilityRole="link" onPress={() => router.push('/bewertungen')} hitSlop={8} style={{ minHeight: 44, justifyContent: 'center' }}>
          <Text style={{ color: theme.primary, fontFamily: Font.bold, fontSize: 14, textDecorationLine: 'underline' }}>Wie andere mich bewerten</Text>
        </Pressable>
        <Pressable accessibilityRole="link" onPress={() => router.push('/punkte')} hitSlop={8} style={{ minHeight: 44, justifyContent: 'center' }}>
          <Text style={{ color: theme.goldText, fontFamily: Font.black, fontSize: 14 }}>🎁 {info?.balance ?? 0} Punkte</Text>
        </Pressable>
      </Row>
    </Card>
  );
}
