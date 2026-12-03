import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, Text, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { Button, Row, T } from '@/components/ui';
import { Font } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { FACES, ROLE, feedbackOptions, submitRating, type InboxEncounter, type InboxTarget, type Phrase } from '@/lib/ratings';
import { errorText, supabase } from '@/lib/supabase';

/**
 * Schnell-Bewerten: eine Person nach der anderen, ein Tipp auf ein großes Gesicht – fertig.
 * Ziel: unter 10 Sekunden pro Person. Optional vorher ein Lob antippen.
 */
export function QuickRate({ enc, raterPlayer, onRated }: { enc: InboxEncounter; raterPlayer: string | null; onRated: (t: InboxTarget, points: number, bonus: number) => void }) {
  const theme = useTheme();
  const [skipped, setSkipped] = useState<string[]>([]);
  const open = enc.targets.filter((t) => !t.done && !skipped.includes(t.player_id));
  const t = open[0] ?? null;
  const [praise, setPraise] = useState<string | null>(null);
  const [phrases, setPhrases] = useState<Phrase[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const x = useRef(new Animated.Value(0)).current;
  // Taps direkt nach dem Kartenwechsel ignorieren (sonst landet ein Doppeltipp bei der nächsten Person)
  const shownAt = useRef(0);

  useEffect(() => {
    setPraise(null);
    setErr('');
    if (!t) return;
    shownAt.current = Date.now();
    x.setValue(40);
    Animated.spring(x, { toValue: 0, useNativeDriver: true, friction: 8 }).start();
    feedbackOptions(t.player_id).then((o) => setPhrases(o.lob.slice(0, 4)));
  }, [t?.player_id, x]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!t) {
    const done = enc.targets.filter((y) => y.done).length;
    return (
      <View style={{ alignItems: 'center', gap: 6, padding: 16 }}>
        <Text style={{ fontSize: 40 }}>🎉</Text>
        <T weight="800">{done === enc.targets.length ? 'Alle bewertet – stark!' : 'Fertig für jetzt'}</T>
        {skipped.length > 0 && <Button title={`${skipped.length} übersprungene nochmal`} variant="secondary" onPress={() => setSkipped([])} />}
      </View>
    );
  }

  const faces = FACES;
  const rate = async (v: number) => {
    if (Date.now() - shownAt.current < 450 || busy) return;
    if (t.kid && v < 3) return;
    setBusy(true);
    setErr('');
    try {
      const scores = Object.fromEntries(t.categories.map((c) => [c, v]));
      const r = await submitRating(enc.id, t.player_id, raterPlayer, scores, praise, null);
      onRated(t, r.points, r.team_bonus ?? 0);
    } catch (e) {
      setErr(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const done = enc.targets.filter((y) => y.done).length;
  return (
    <Animated.View style={{ gap: 14, padding: 14, borderRadius: 18, backgroundColor: theme.background, transform: [{ translateX: x }] }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <T size={12} weight="700" color="textSecondary">
          {done + 1} / {enc.targets.length}
        </T>
        <Pressable accessibilityRole="button" onPress={() => setSkipped((s) => [...s, t.player_id])} hitSlop={8}>
          <T size={12} weight="700" color="textSecondary">
            Überspringen ›
          </T>
        </Pressable>
      </Row>
      <View style={{ alignItems: 'center', gap: 6 }}>
        <Avatar uri={t.avatar} name={t.nickname} size={88} ring={theme.primary} />
        <Text style={{ color: theme.text, fontFamily: Font.display, fontSize: 32 }}>
          {t.jersey ? `#${t.jersey} ` : ''}
          {t.nickname}
        </Text>
        <T size={12} color="textSecondary">
          {ROLE[t.role]} · Wie war {t.nickname} heute?
        </T>
      </View>
      {phrases.length > 0 && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'center' }}>
          {phrases.map((p) => (
            <Pressable
              key={p.code}
              accessibilityRole="button"
              aria-pressed={praise === p.code}
              onPress={() => setPraise(praise === p.code ? null : p.code)}
              style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, borderWidth: 1.5,
                borderColor: praise === p.code ? theme.gold : theme.border, backgroundColor: praise === p.code ? 'rgba(245,200,75,0.15)' : 'transparent' }}>
              <Text style={{ color: theme.text, fontFamily: Font.semibold, fontSize: 12 }}>{p.text}</Text>
            </Pressable>
          ))}
        </View>
      )}
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {faces.map((f) => (
          <Pressable
            key={f.v}
            accessibilityRole="button"
            accessibilityLabel={`${f.v} von 6: ${f.label}`}
            accessibilityState={{ disabled: busy || (!!t.kid && f.v < 3) }}
            disabled={busy || (!!t.kid && f.v < 3)}
            onPress={() => rate(f.v)}
            style={({ pressed }) => ({
              flex: 1,
              minHeight: 64,
              borderRadius: 16,
              alignItems: 'center',
              justifyContent: 'center',
              gap: 2,
              backgroundColor: pressed ? theme.primarySoft : theme.backgroundSelected,
              transform: [{ scale: pressed ? 0.94 : 1 }],
              opacity: t.kid && f.v < 3 ? 0.2 : busy ? 0.5 : 1,
            })}>
            <Text style={{ fontSize: 28 }}>{t.kid && f.v < 3 ? '🛡️' : f.emoji}</Text>
            <Text style={{ color: theme.textSecondary, fontFamily: Font.black, fontSize: 12 }}>{f.v}</Text>
          </Pressable>
        ))}
      </View>
      {t.kid && (
        <T size={11} color="textSecondary" style={{ textAlign: 'center' }}>
          🛡️ {t.nickname} ist unter 12 – hier gibt es nur freundliche Bewertungen (ab 3).
        </T>
      )}
      {!!err && <T size={12} style={{ color: theme.danger }}>{err}</T>}
    </Animated.View>
  );
}

/** Spieler*in des Spiels wählen (eigenes Team) */
export function MvpVote({ enc, raterPlayer, myVote, onVoted }: {
  enc: InboxEncounter;
  raterPlayer: string | null;
  myVote: { candidate: string; result: { votes: number; revealed: boolean; winners: { player_id: string; nickname: string }[] } } | null;
  onVoted: () => void;
}) {
  const theme = useTheme();
  const [err, setErr] = useState('');
  const cands = enc.targets.filter((t) => t.role === (raterPlayer ? 'mitspieler' : 'trainer'));
  if (!cands.length) return null;
  const vote = async (id: string) => {
    setErr('');
    const { error } = await supabase.rpc('vote_mvp', { p_encounter: enc.id, p_voter_player: raterPlayer, p_candidate: id });
    if (error) return setErr(errorText(error));
    onVoted();
  };
  return (
    <View style={{ gap: 8, padding: 12, borderRadius: 14, backgroundColor: theme.background }}>
      <T weight="800">🏅 Wer war Spieler*in {enc.kind === 'training' ? 'des Trainings' : 'des Spiels'}?</T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {cands.map((c) => {
          const on = myVote?.candidate === c.player_id;
          return (
            <Pressable
              key={c.player_id}
              accessibilityRole="button"
              aria-pressed={on}
              accessibilityLabel={`${c.nickname} wählen`}
              onPress={() => vote(c.player_id)}
              style={{ alignItems: 'center', gap: 2, width: 62, paddingVertical: 6, borderRadius: 12, borderWidth: 1.5, borderColor: on ? theme.gold : 'transparent',
                backgroundColor: on ? 'rgba(245,200,75,0.12)' : theme.backgroundSelected }}>
              <Avatar uri={c.avatar} name={c.nickname} size={34} />
              <Text numberOfLines={1} style={{ color: theme.text, fontFamily: Font.semibold, fontSize: 11, maxWidth: 58 }}>
                {c.nickname}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {myVote &&
        (myVote.result.revealed && myVote.result.winners.length > 0 ? (
          <T size={14} weight="800" color="goldText">
            🏆 Gewählt: {myVote.result.winners.map((w) => w.nickname).join(' & ')}! Jede*r war heute wichtig fürs Team.
          </T>
        ) : (
          <T size={12} color="textSecondary">
            Danke für deine Stimme! {myVote.result.votes === 1 ? '1 Stimme' : `${myVote.result.votes} Stimmen`} bisher – das Ergebnis gibt's morgen. 🤫
          </T>
        ))}
      {!!err && <T size={12} style={{ color: theme.danger }}>{err}</T>}
    </View>
  );
}
