import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { BadgeRow } from '@/components/badges';
import { Icon } from '@/components/icons';
import { Stars } from '@/components/stars';
import { Button, Card, Label, Row, T } from '@/components/ui';
import { Font } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { ROLE, stars, timeAgo, usePoints, useRatingInbox, useReceivedRatings } from '@/lib/ratings';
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
  const latest = rec.items.slice(0, 3);

  return (
    <Card style={{ gap: 14, borderColor: theme.gold, borderWidth: 1 }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Row style={{ gap: 8 }}>
          <Label color="goldText">Bewertungen</Label>
          <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: theme.success }} />
          <T size={11} weight="700" color="textSecondary">
            LIVE
          </T>
        </Row>
        <Pressable accessibilityRole="button" onPress={() => router.push('/punkte')} hitSlop={6} style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: 'rgba(245,200,75,0.14)' }}>
          <Text style={{ color: theme.goldText, fontFamily: Font.black, fontSize: 13 }}>{info?.balance ?? 0} Punkte ›</Text>
        </Pressable>
      </Row>

      <BadgeRow playerId={playerId} refreshKey={rec.tick + inbox.open} />
      <Pressable accessibilityRole="button" onPress={() => router.push('/bewertungen')} style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
        <Text style={{ color: theme.goldText, fontFamily: Font.number, fontSize: 58, lineHeight: 62 }}>{stars(s?.avg)}</Text>
        <View style={{ flex: 1, gap: 4 }}>
          <Stars value={s?.avg} size={18} />
          <T size={13} color="textSecondary">
            {s?.count ? `${s.count === 1 ? '1 Bewertung' : `${s.count} Bewertungen`} · ${s.week} diese Woche` : 'Noch keine Bewertungen – nach dem nächsten Training geht’s los.'}
          </T>
        </View>
        <Icon.Chevron color={theme.textSecondary} />
      </Pressable>

      {latest.length > 0 && (
        <View style={{ gap: 8 }}>
          {latest.map((it) => (
            <Pressable key={it.id} accessibilityRole="button" onPress={() => router.push('/bewertungen')} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Avatar uri={it.rater_avatar} name={it.rater ?? ROLE[it.role]} size={34} ring={it.role === 'trainer' ? theme.primary : undefined} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <T size={14} weight="700" numberOfLines={1}>
                  {it.rater ?? ROLE[it.role]}
                </T>
                <T size={11} color="textSecondary" numberOfLines={1}>
                  {ROLE[it.role]} · {it.encounter.title} · {timeAgo(it.at)}
                </T>
              </View>
              <Text style={{ color: theme.goldText, fontFamily: Font.number, fontSize: 20 }}>{stars(it.avg)}</Text>
            </Pressable>
          ))}
        </View>
      )}

      {asks > 0 && (
        <Button title={asks === 1 ? '1 Gutschein-Anfrage freigeben' : `${asks} Gutschein-Anfragen freigeben`} variant="secondary" onPress={() => router.push('/punkte')} />
      )}
      {inbox.open > 0 ? (
        <Button title={inbox.open === 1 ? '1 offene Bewertung' : `${inbox.open} offene Bewertungen`} onPress={() => router.push('/bewerten')} />
      ) : (
        <Button title="Bewerten" variant="secondary" onPress={() => router.push('/bewerten')} />
      )}
    </Card>
  );
}
