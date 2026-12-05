import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, Text, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { MvpVote, QuickRate } from '@/components/quick-rate';
import { StarInput } from '@/components/stars';
import { Button, Card, Chip, EmptyState, H, Label, Row, Screen, T, Wrap, confirmAction } from '@/components/ui';
import { Font } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { CATEGORY, KIND, ROLE, feedbackOptions, submitRating, useRatingInbox, type Category, type InboxEncounter, type InboxTarget, type Phrase } from '@/lib/ratings';
import { supabase } from '@/lib/supabase';
import { useStore } from '@/lib/store';
import { errorText } from '@/lib/supabase';

const dateDe = (d: string) => new Date(d + 'T12:00:00').toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit' });

/** Bewerten: offene Begegnungen der letzten 7 Tage – Mitspieler*innen, Gegner*innen, als Trainer*in das ganze Team */
export default function Bewerten() {
  const params = useLocalSearchParams<{ als?: string; begegnung?: string }>();
  const { players, state, isStaff, appMode } = useStore();
  const theme = useTheme();
  const canTrainer = isStaff;
  const hasPlayer = players.length > 0 && !!state.profile;
  const [asTrainer, setAsTrainer] = useState(params.als === 'trainer' || (!hasPlayer && canTrainer) || (appMode === 'trainer' && canTrainer));
  const raterPlayer = asTrainer ? null : (state.profile?.id ?? null);
  const inbox = useRatingInbox(raterPlayer, asTrainer || hasPlayer);
  const [sel, setSel] = useState<{ enc: string; target: string } | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [quick, setQuick] = useState(true);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [votes, setVotes] = useState<Record<string, any>>({});
  const loadVotes = useCallback(() => {
    supabase.rpc('my_mvp_votes', { p_voter_player: raterPlayer }).then(({ data }) => setVotes((data as Record<string, unknown>) ?? {}));
  }, [raterPlayer]);
  useEffect(() => {
    loadVotes();
  }, [loadVotes]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  const onDone = (enc: InboxEncounter, t: InboxTarget, points: number, bonus = 0) => {
    setToast(
      bonus
        ? `🎉 Team-Ziel geschafft! +${bonus} Bonuspunkte für alle!`
        : points
          ? `+${points} ⭐ Danke für ${t.nickname}!`
          : `✓ ${t.nickname} bewertet. Heute gibt's keine Punkte mehr (max. 10 Bewertungen) – morgen wieder!`,
    );
    const next = enc.targets.find((x) => !x.done && x.player_id !== t.player_id);
    setSel(next ? { enc: enc.id, target: next.player_id } : null);
    inbox.reload();
  };

  return (
    <>
    <Screen>
      <Row style={{ justifyContent: 'space-between' }}>
        <H size={44}>Bewerten</H>
        {inbox.open > 0 && (
          <View style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: theme.primarySoft }}>
            <Text style={{ color: theme.primary, fontFamily: Font.black, fontSize: 14 }}>{inbox.open} offen</Text>
          </View>
        )}
      </Row>
      <T color="textSecondary" size={14}>
        {asTrainer ? 'Du bewertest als Trainer*in. ' : players.length > 1 || !state.profile?.isMe ? `Du bewertest für ${state.profile?.nickname}. ` : ''}
        Wie war's? Tipp auf ein Gesicht! 😀 +10 Punkte pro Bewertung. Bitte ehrlich und freundlich – dein Name ist sichtbar.
      </T>

      <Wrap>
        <Chip label="⚡ Schnell" selected={quick} onPress={() => setQuick(true)} />
        <Chip label="🎯 Genau (alle Kategorien)" selected={!quick} onPress={() => setQuick(false)} />
      </Wrap>
      {canTrainer && hasPlayer && (
        <Wrap>
          <Chip label={`Als ${state.profile?.nickname}`} selected={!asTrainer} onPress={() => (setAsTrainer(false), setSel(null))} />
          <Chip label="Als Trainer*in" selected={asTrainer} onPress={() => (setAsTrainer(true), setSel(null))} />
        </Wrap>
      )}
      {asTrainer && <Button title="+ Begegnung anlegen" variant="secondary" onPress={() => router.push('/begegnung-neu')} />}


      {inbox.loading ? (
        <ActivityIndicator color={theme.primary} style={{ marginTop: 30 }} />
      ) : !!inbox.error ? (
        <Card style={{ borderColor: theme.danger }}>
          <T>{inbox.error}</T>
        </Card>
      ) : inbox.items.length === 0 ? (
        <EmptyState
          emoji="⭐"
          title="Gerade nichts zu bewerten"
          text={
            asTrainer
              ? 'Lege nach dem Training oder Spiel eine Begegnung an. Spiele aus dem Spielplan erscheinen automatisch.'
              : 'Sobald dein Team trainiert oder spielt, kannst du hier deine Mitspieler*innen und die Gegner bewerten. Dein Team braucht dafür eine Trainer*in in Go4Pro.'
          }
          action={asTrainer ? undefined : <Button title="Meine Bewertungen ansehen" variant="secondary" onPress={() => router.push('/bewertungen')} />}
        />
      ) : (
        [...inbox.items].sort((a, b) => Number(b.targets.some((t) => !t.done)) - Number(a.targets.some((t) => !t.done))).map((e) => (
          <EncounterCard
            key={e.id}
            enc={e}
            raterPlayer={raterPlayer}
            selected={sel?.enc === e.id ? sel.target : null}
            onSelect={(tid) => setSel(tid ? { enc: e.id, target: tid } : null)}
            onDone={(t, p, b) => onDone(e, t, p, b)}
            quick={quick}
            vote={votes[e.id] ?? null}
            onVoted={loadVotes}
          />
        ))
      )}
    </Screen>
      {toast && (
        <View
          pointerEvents="none"
          style={[
            { position: 'absolute', left: 12, right: 12, top: 12, alignItems: 'center', zIndex: 60 },
            Platform.OS === 'web' ? ({ position: 'fixed' } as object) : null,
          ]}>
          <View style={{ maxWidth: 520, width: '100%', flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderRadius: 18, backgroundColor: theme.backgroundSelected, borderWidth: 1.5, borderColor: theme.gold }}>
            <Text style={{ fontSize: 24 }}>⭐</Text>
            <T weight="700" size={14} style={{ flex: 1 }}>
              {toast}
            </T>
          </View>
        </View>
      )}
    </>
  );
}

function EncounterCard({
  enc,
  raterPlayer,
  selected,
  onSelect,
  onDone,
  quick,
  vote,
  onVoted,
}: {
  enc: InboxEncounter;
  raterPlayer: string | null;
  selected: string | null;
  onSelect: (id: string | null) => void;
  onDone: (t: InboxTarget, points: number, bonus?: number) => void;
  quick: boolean;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  vote: any;
  onVoted: () => void;
}) {
  const theme = useTheme();
  const done = enc.targets.filter((t) => t.done).length;
  const target = enc.targets.find((t) => t.player_id === selected) ?? null;
  const own = enc.targets.filter((t) => t.role !== 'gegner');
  const opp = enc.targets.filter((t) => t.role === 'gegner');

  return (
    <Card style={{ gap: 12 }}>
      <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Label color="primary">
            {KIND[enc.kind].emoji} {KIND[enc.kind].label} · {dateDe(enc.date)}
          </Label>
          <T weight="800" size={17}>
            {enc.title}
          </T>
          {!!enc.opponent && !(enc.title.includes(enc.opponent.split(' ')[0]) && enc.team && enc.title.includes(enc.team.split(' ')[0])) && (
            <T size={13} color="textSecondary">
              {enc.team} – {enc.opponent}
            </T>
          )}
        </View>
        <T size={13} weight="700" color={done === enc.targets.length ? 'success' : 'textSecondary'}>
          {done}/{enc.targets.length}
        </T>
      </Row>

      {!!enc.my_team && (enc.team_total ?? 0) >= 3 && (
        <View style={{ gap: 4 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <T size={12} weight="700" color={enc.team_goal ? 'success' : 'textSecondary'}>
              {enc.team_goal ? '✅ Team-Ziel geschafft: +20 Bonuspunkte für alle' : `🎯 Team-Ziel: ${enc.team_rated ?? 0}/${enc.team_total} haben bewertet → +20 für alle`}
            </T>
          </Row>
          <View style={{ height: 6, borderRadius: 3, backgroundColor: theme.backgroundSelected, overflow: 'hidden' }}>
            <View style={{ width: `${Math.min(100, ((enc.team_rated ?? 0) / Math.max(1, enc.team_total ?? 1)) * 100)}%`, height: 6, backgroundColor: enc.team_goal ? theme.success : theme.primary }} />
          </View>
          {!enc.team_goal && (enc.team_missing?.length ?? 0) > 0 && (
            <Row style={{ gap: 8, flexWrap: 'wrap' }}>
              <T size={12} color="textSecondary" style={{ flex: 1 }}>
                {raterPlayer ? `Es fehlen noch ${enc.team_missing!.length} aus deinem Team.` : `Es fehlen noch: ${enc.team_missing!.join(', ')}`}
              </T>
              {!!raterPlayer && <NudgeButton enc={enc} playerId={raterPlayer} />}
            </Row>
          )}
        </View>
      )}
      {quick ? (
        <QuickRate key={enc.id + raterPlayer} enc={enc} raterPlayer={raterPlayer} onRated={(t, p, b) => onDone(t, p, b)} />
      ) : (
        <>
      {[
        { title: 'Dein Team', list: own },
        { title: 'Gegner', list: opp },
      ]
        .filter((g) => g.list.length)
        .map((g) => (
          <View key={g.title} style={{ gap: 8 }}>
            {opp.length > 0 && <Label>{g.title}</Label>}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {g.list.map((t) => {
                const active = t.player_id === selected;
                return (
                  <Pressable
                    key={t.player_id}
                    accessibilityRole="button"
                    accessibilityLabel={`${t.nickname} ${t.done ? 'bewertet' : 'bewerten'}`}
                    onPress={() => onSelect(active ? null : t.player_id)}
                    style={({ pressed }) => ({
                      width: 76,
                      alignItems: 'center',
                      gap: 4,
                      paddingVertical: 8,
                      borderRadius: 14,
                      backgroundColor: active ? theme.primarySoft : theme.backgroundSelected,
                      borderWidth: 1.5,
                      borderColor: active ? theme.primary : 'transparent',
                      opacity: pressed ? 0.8 : t.done && !active ? 0.55 : 1,
                    })}>
                    <View>
                      <Avatar uri={t.avatar} name={t.nickname} size={44} />
                      {t.done && (
                        <View style={{ position: 'absolute', right: -4, bottom: -4, width: 20, height: 20, borderRadius: 10, backgroundColor: theme.success, alignItems: 'center', justifyContent: 'center' }}>
                          <Text style={{ color: '#fff', fontSize: 12, fontFamily: Font.black }}>✓</Text>
                        </View>
                      )}
                    </View>
                    <Text numberOfLines={1} style={{ color: theme.text, fontFamily: Font.bold, fontSize: 12, maxWidth: 70 }}>
                      {t.jersey ? `${t.jersey} ` : ''}
                      {t.nickname}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ))}

      {target &&
        (target.done ? (
          <T size={13} color="textSecondary">
            {target.nickname} hast du in dieser Begegnung schon bewertet.
          </T>
        ) : (
          <RateForm key={target.player_id} enc={enc} target={target} raterPlayer={raterPlayer} onDone={(p) => onDone(target, p)} />
        ))}
        </>
      )}
      {enc.kind !== 'einzelaktion' && <MvpVote enc={enc} raterPlayer={raterPlayer} myVote={vote} onVoted={onVoted} />}
    </Card>
  );
}

function RateForm({ enc, target, raterPlayer, onDone }: { enc: InboxEncounter; target: InboxTarget; raterPlayer: string | null; onDone: (points: number, bonus?: number) => void }) {
  const theme = useTheme();
  const [scores, setScores] = useState<Partial<Record<Category, number>>>({});
  const [opts, setOpts] = useState<{ kid: boolean; lob: Phrase[]; tipp: Phrase[] }>({ kid: false, lob: [], tipp: [] });
  const [praise, setPraise] = useState<string | null>(null);
  const [tip, setTip] = useState<string | null>(null);
  useEffect(() => {
    feedbackOptions(target.player_id).then(setOpts);
  }, [target.player_id]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const complete = useMemo(() => target.categories.every((c) => (scores[c] ?? 0) >= 1), [scores, target]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const box = useRef<any>(null);
  // Formular ins Bild holen (sonst liegt es unter dem Spieler-Raster außerhalb des Bildschirms)
  useEffect(() => {
    const el = box.current as unknown as { scrollIntoView?: (o: object) => void } | null;
    if (Platform.OS === 'web') setTimeout(() => el?.scrollIntoView?.({ behavior: 'smooth', block: 'start' }), 60);
  }, [target.player_id]);
  const missing = target.categories.filter((c) => !scores[c]).length;
  const vals = target.categories.map((c) => scores[c] ?? 0).filter(Boolean);
  const lowAvg = vals.length > 0 && vals.reduce((a, b) => a + b, 0) / vals.length < 3;

  const save = () => {
    if (target.categories.some((c) => (scores[c] ?? 0) <= 2))
      return confirmAction('Bist du sicher?', `Du gibst ${target.nickname} in einer Kategorie 1 oder 2 Sterne. Ein freundlicher Tipp hilft oft mehr. Zurückziehen geht 10 Minuten lang.`, doSave, 'Ja, abschicken');
    doSave();
  };
  const doSave = async () => {
    setBusy(true);
    setErr('');
    try {
      const r = await submitRating(enc.id, target.player_id, raterPlayer, scores, lowAvg ? null : praise, tip);
      onDone(r.points, r.team_bonus ?? 0);
    } catch (e) {
      setErr(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View ref={box} style={{ gap: 14, padding: 14, borderRadius: 16, backgroundColor: theme.background, scrollMarginTop: 12 } as object}>
      <Row style={{ gap: 12 }}>
        <Avatar uri={target.avatar} name={target.nickname} size={48} ring={theme.primary} />
        <View style={{ flex: 1 }}>
          <T weight="800" size={17}>
            {target.nickname}
          </T>
          <T size={12} color="textSecondary">
            Du bewertest als {ROLE[target.role]} · sichtbar mit deinem Namen
          </T>
        </View>
      </Row>
      {target.categories.map((c) => (
        <StarInput key={c} label={CATEGORY[c].label} hint={CATEGORY[c].hint} value={scores[c] ?? 0} min={opts.kid ? 3 : 1} onChange={(v) => setScores((s) => ({ ...s, [c]: v }))} />
      ))}
      {[
        ...(lowAvg ? [] : [{ title: 'Lob (wenn du willst)', list: opts.lob, val: praise, set: setPraise }]),
        { title: opts.kid ? 'Tipp (wenn du willst)' : 'Daran kannst du arbeiten (wenn du willst)', list: opts.tipp, val: tip, set: setTip },
      ].map((g) => (
        <View key={g.title} style={{ gap: 6 }}>
          <T size={13} weight="700">
            {g.title}
          </T>
          <Wrap>
            {g.list.map((p) => (
              <Chip key={p.code} label={p.text} selected={g.val === p.code} onPress={() => g.set(g.val === p.code ? null : p.code)} />
            ))}
          </Wrap>
        </View>
      ))}
      {opts.kid && <T size={11} color="textSecondary">🛡️ Unter 12: Sätze sind besonders freundlich formuliert.</T>}
      {!!err && <T size={13} style={{ color: theme.danger }}>{err}</T>}
      <T size={11} color="textSecondary">
        +10 Punkte pro Bewertung, bis zu 10 Bewertungen am Tag (100 Punkte).
      </T>
      <Button title={busy ? 'Speichere …' : complete ? 'Bewertung abschicken' : missing === 1 ? 'Noch 1 Kategorie' : `Noch ${missing} Kategorien`} disabled={!complete || busy} onPress={save} />
    </View>
  );
}

function NudgeButton({ enc, playerId }: { enc: InboxEncounter; playerId: string }) {
  const [state, setState] = useState<'idle' | 'sent' | 'err'>('idle');
  const [msg, setMsg] = useState('');
  const theme = useTheme();
  if (state === 'sent') return <T size={12} color="success">📣 Angestupst!</T>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Team anstupsen"
      onPress={async () => {
        const { data, error } = await supabase.rpc('nudge_team', { p_encounter: enc.id, p_player: playerId });
        if (error) {
          setState('err');
          setMsg(errorText(error));
          return;
        }
        supabase.functions.invoke('notify', { body: { type: 'nudge', id: enc.id, team: (data as { team: string }).team } }).catch(() => {});
        setState('sent');
      }}
      style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, borderWidth: 1.5, borderColor: theme.primary }}>
      <T size={12} weight="800" color="primary">
        {state === 'err' ? msg : '📣 Anstupsen'}
      </T>
    </Pressable>
  );
}
