import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { SafetyCard } from '@/components/safety-card';
import { Stars } from '@/components/stars';
import { Button, Card, Chip, EmptyState, H, Label, Num, Progress, Row, Screen, T, Wrap } from '@/components/ui';
import { Font } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import {
  CATEGORY,
  CATEGORY_ORDER,
  KIND,
  ROLE,
  stars,
  timeAgo,
  useGivenRatings,
  useReceivedRatings,
  type ReceivedItem,
} from '@/lib/ratings';
import { useStore } from '@/lib/store';
import { errorText, supabase } from '@/lib/supabase';

/** Meine Bewertungen: wer mich wie bewertet hat (live) – und was ich selbst vergeben habe */
export default function Bewertungen() {
  const { spieler } = useLocalSearchParams<{ spieler?: string }>();
  const { state, players } = useStore();
  const theme = useTheme();
  const playerId = spieler ?? state.profile?.id;
  const [tab, setTab] = useState<'erhalten' | 'vergeben'>('erhalten');
  const [flash, setFlash] = useState(false);
  const rec = useReceivedRatings(playerId, () => setFlash(true));
  const given = useGivenRatings(spieler ? null : (state.profile?.id ?? null), rec.tick);

  useEffect(() => {
    if (!flash) return;
    const t = setTimeout(() => setFlash(false), 3000);
    return () => clearTimeout(t);
  }, [flash]);

  const s = rec.summary;
  const me = players.find((p) => p.id === playerId);
  const kid = !!me && new Date().getFullYear() - me.birthYear < 12;
  const [retracted, setRetracted] = useState<string[]>([]);
  const [fb, setFb] = useState<Record<string, { praise: string | null; tip: string | null }>>({});
  useEffect(() => {
    if (!playerId) return;
    supabase.rpc('rating_feedback', { p_player: playerId }).then(({ data }) => setFb((data as typeof fb) ?? {}));
  }, [playerId, rec.tick]);

  return (
    <Screen>
      <Row style={{ justifyContent: 'space-between' }}>
        <H size={40}>Bewertungen</H>
        <Row style={{ gap: 6 }}>
          <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: theme.success }} />
          <T size={12} weight="700" color="textSecondary">
            LIVE
          </T>
        </Row>
      </Row>
      {flash && (
        <Card style={{ borderColor: theme.gold, borderWidth: 1.5 }}>
          <T weight="800">⭐ Neue Bewertung eingegangen!</T>
        </Card>
      )}

      <Wrap>
        <Chip label={`Erhalten${s?.count ? ` (${s.count})` : ''}`} selected={tab === 'erhalten'} onPress={() => setTab('erhalten')} />
        {!spieler && <Chip label={`Vergeben${given.length ? ` (${given.length})` : ''}`} selected={tab === 'vergeben'} onPress={() => setTab('vergeben')} />}
      </Wrap>

      {rec.loading ? (
        <ActivityIndicator color={theme.primary} style={{ marginTop: 30 }} />
      ) : tab === 'erhalten' ? (
        <>
          {s && s.count > 0 && <SummaryCard s={s} kid={kid} />}
          <SafetyCard kid={kid} />
          <TipSummary fb={fb} />
          {rec.items.length === 0 ? (
            <EmptyState
              emoji="⭐"
              title="Noch keine Bewertungen"
              text="Nach Training, Spiel oder Turnier bewerten dich Trainer*innen, Mitspieler*innen und Gegner. Du siehst hier sofort, wer dich wie bewertet hat."
              action={<Button title="Andere bewerten" onPress={() => router.push('/bewerten')} />}
            />
          ) : (
            rec.items.map((it) => <RatingItem key={it.id} it={it} canReport={!spieler} onReported={rec.reload} fb={fb[it.id]} kid={kid} />)
          )}
        </>
      ) : given.length === 0 ? (
        <EmptyState emoji="📝" title="Noch nichts vergeben" text="Bewerte deine Mitspieler*innen – für jede Bewertung gibt es 10 Punkte." action={<Button title="Jetzt bewerten" onPress={() => router.push('/bewerten')} />} />
      ) : (
        given.map((g, i) => (
          <Card key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 }}>
            <Avatar uri={g.rated_avatar} name={g.rated} size={40} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <T weight="700" numberOfLines={1}>
                {g.rated}
              </T>
              <T size={12} color="textSecondary" numberOfLines={1}>
                {KIND[g.kind].emoji} {g.encounter} · {timeAgo(g.at)}
              </T>
            </View>
            <View style={{ alignItems: 'flex-end', gap: 2 }}>
              <Stars value={g.avg} size={12} />
              <T size={12} weight="700">
                {stars(g.avg)}
              </T>
              {g.can_retract && (
                <Pressable
                  accessibilityRole="button"
                  onPress={async () => {
                    const { error } = await supabase.rpc('retract_rating', { p_rating: g.id });
                    if (!error) rec.reload();
                    setRetracted((x) => [...x, g.id]);
                  }}
                  style={{ minHeight: 32, justifyContent: 'center' }}>
                  <T size={12} weight="700" color="primary">
                    {retracted.includes(g.id) ? 'zurückgezogen ✓' : '↩︎ Zurückziehen'}
                  </T>
                </Pressable>
              )}
            </View>
          </Card>
        ))
      )}
    </Screen>
  );
}

function SummaryCard({ s, kid }: { s: NonNullable<ReturnType<typeof useReceivedRatings>['summary']>; kid: boolean }) {
  const theme = useTheme();
  return (
    <Card style={{ gap: 14 }}>
      <Row style={{ gap: 16 }}>
        <View style={{ alignItems: 'center' }}>
          <Num size={56} color="goldText">
            {stars(s.avg)}
          </Num>
          <T size={11} color="textSecondary">
            von 6
          </T>
        </View>
        <View style={{ flex: 1, gap: 6 }}>
          <Stars value={s.avg} size={20} />
          <T size={13} color="textSecondary">
            {s.count === 1 ? '1 Bewertung' : `${s.count} Bewertungen`} in 180 Tagen · {s.week} diese Woche
          </T>
          <Row style={{ gap: 6, flexWrap: 'wrap' }}>
            {(['trainer', 'mitspieler', 'gegner'] as const)
              .filter((r) => s[r] != null)
              .map((r) => (
                <View key={r} style={{ paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, backgroundColor: theme.backgroundSelected }}>
                  <T size={11} weight="700">
                    {ROLE[r]} {stars(s[r])}
                  </T>
                </View>
              ))}
          </Row>
        </View>
      </Row>
      <View style={{ gap: 8 }}>
        {CATEGORY_ORDER.filter((c) => s[c] != null).map((c) => (
          <View key={c} style={{ gap: 4 }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <T size={13} weight="600">
                {CATEGORY[c].label}
              </T>
              <T size={13} weight="800">
                {stars(s[c])}
              </T>
            </Row>
            <Progress value={((s[c] ?? 1) - 1) / 5} color={theme.gold} height={7} />
          </View>
        ))}
      </View>
      {!kid && (
        <T size={11} color="textSecondary">
          Bewertungen zählen 30 % deiner Gesamtwertung – Trainer*innen doppelt.
        </T>
      )}
    </Card>
  );
}

const REASONS: { id: string; label: string }[] = [
  { id: 'gemein', label: '😠 Gemein gemeint' },
  { id: 'ohne_grund', label: '🤔 Zu schlecht ohne Grund' },
  { id: 'nicht_dabei', label: '🚫 War gar nicht dabei' },
  { id: 'sonstiges', label: '💬 Etwas anderes' },
];

function RatingItem({ it, canReport, onReported, fb, kid }: { it: ReceivedItem; canReport: boolean; onReported: () => void; fb?: { praise: string | null; tip: string | null }; kid: boolean }) {
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [reason, setReason] = useState<string | null>(null);
  const [msg, setMsg] = useState('');
  const report = async () => {
    const { error } = await supabase.rpc('report_rating', { p_rating: it.id, p_reason: reason ?? 'sonstiges' });
    setReporting(false);
    setMsg(error ? errorText(error) : '');
    onReported();
  };
  const who = it.role === 'trainer' ? '🧢 Trainer*in' : it.role === 'gegner' ? '⚽ Gegner' : '👕 Aus deinem Team';
  return (
    <Card style={{ gap: 10, paddingVertical: 14 }}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Bewertung von ${it.rater ?? ROLE[it.role]} ${open ? 'zuklappen' : 'aufklappen'}`} onPress={() => setOpen((o) => !o)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Avatar uri={it.rater_avatar} name={it.rater ?? ROLE[it.role]} size={44} ring={it.role === 'trainer' ? theme.primary : undefined} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <T weight="800" numberOfLines={1}>
            {it.rater ?? ROLE[it.role]}
          </T>
          <T size={12} color="textSecondary" numberOfLines={2}>
            {who}
            {it.via_parent ? ' · Konto der Eltern' : ''} · {it.encounter.title} · {timeAgo(it.at)}
          </T>
        </View>
        <View style={{ alignItems: 'flex-end', gap: 2 }}>
          {kid && it.avg < 3 ? (
            <Text style={{ color: theme.text, fontFamily: Font.bold, fontSize: 13, textAlign: 'right' }}>💪 Da geht{'\n'}noch was</Text>
          ) : (
            <>
              <Text style={{ color: theme.goldText, fontFamily: Font.number, fontSize: 24 }}>{stars(it.avg)}</Text>
              <Stars value={it.avg} size={10} />
            </>
          )}
        </View>
      </Pressable>
      {!!fb?.praise && <T size={14}>👏 {fb.praise}</T>}
      {open && (
        <View style={{ gap: 6 }}>
          {CATEGORY_ORDER.filter((c) => it.scores[c] != null).map((c) => (
            <Row key={c} style={{ justifyContent: 'space-between' }}>
              <T size={13}>{CATEGORY[c].label}</T>
              {kid && (it.scores[c] ?? 0) < 3 ? <T size={13}>💪 Da geht noch was</T> : <Stars value={it.scores[c]} size={14} />}
            </Row>
          ))}
          {!!fb?.tip && <T size={14}>💡 {fb.tip}</T>}
        </View>
      )}
      {canReport &&
        (it.reported ? (
          <T size={12} color="textSecondary">
            🛡️ Gemeldet – deine Trainerin/dein Trainer schaut es sich an. {it.rater ?? 'Die Person'} erfährt nicht, dass du gemeldet hast.
          </T>
        ) : reporting ? (
          <View style={{ gap: 8, padding: 12, borderRadius: 14, backgroundColor: theme.background }}>
            <T weight="800">Findest du diese Bewertung unfair? 😟</T>
            <Wrap>
              {REASONS.map((r) => (
                <Chip key={r.id} label={r.label} selected={reason === r.id} onPress={() => setReason(r.id)} />
              ))}
            </Wrap>
            <T size={12} color="textSecondary">
              {it.rater ?? 'Die Person'} erfährt nicht, dass du sie gemeldet hast. Deine Trainerin/dein Trainer entscheidet, ob die Bewertung ausgeblendet wird.
            </T>
            <Row style={{ gap: 8 }}>
              <Button title="Ja, melden" disabled={!reason} onPress={report} style={{ flex: 1 }} />
              <Button title="Nein, zurück" variant="secondary" onPress={() => setReporting(false)} style={{ flex: 1 }} />
            </Row>
          </View>
        ) : (
          <Row style={{ justifyContent: 'space-between' }}>
            <Label style={{ fontSize: 11 }}>{open ? 'Weniger anzeigen' : 'Details antippen'}</Label>
            <Pressable accessibilityRole="button" accessibilityLabel="Bewertung melden" onPress={() => setReporting(true)} style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 }}>
              <T size={13} weight="700" color="textSecondary">
                🚩 Unfair?
              </T>
            </Pressable>
          </Row>
        ))}
      {!!msg && <T size={12} style={{ color: theme.danger }}>{msg}</T>}
    </Card>
  );
}

/** Gleiche Tipps zusammenfassen statt sie in jeder Bewertung zu wiederholen */
function TipSummary({ fb }: { fb: Record<string, { praise: string | null; tip: string | null }> }) {
  const tips = new Map<string, number>();
  const praise = new Map<string, number>();
  Object.values(fb).forEach((x) => {
    if (x.tip) tips.set(x.tip, (tips.get(x.tip) ?? 0) + 1);
    if (x.praise) praise.set(x.praise, (praise.get(x.praise) ?? 0) + 1);
  });
  const topP = [...praise.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);
  const topT = [...tips.entries()].sort((a, b) => b[1] - a[1]).slice(0, 2);
  if (!topP.length && !topT.length) return null;
  return (
    <Card style={{ gap: 6 }}>
      <Label color="primary">Das sagen die anderen über dich</Label>
      {topP.map(([t, n]) => (
        <T key={t} size={14}>
          👏 {t} {n > 1 ? <T size={12} color="textSecondary">({n}×)</T> : null}
        </T>
      ))}
      {topT.map(([t, n]) => (
        <T key={t} size={14}>
          💡 {t} {n > 1 ? <T size={12} color="textSecondary">({n}×)</T> : null}
        </T>
      ))}
    </Card>
  );
}

