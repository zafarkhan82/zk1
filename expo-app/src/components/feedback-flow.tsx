/**
 * „Feedback nach dem Spiel“ – ein Thema pro Bildschirm, große Kacheln, unter 60 Sekunden.
 * Wird mit Login (/feedback/[id]) und mit persönlichem Link (/f/[token]) genutzt.
 */
import { useEffect, useMemo, useState } from 'react';
import { Platform, Pressable, Text, TextInput, View } from 'react-native';

import { Card, H, Label, Progress, Row, T } from '@/components/ui';
import { Font } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { loadMyPraise, submitFeedback, type FbForm, type FbPraise } from '@/lib/feedback';
import {
  blockReason,
  deadlineText,
  draftFrom,
  FEELINGS,
  MAX_MATES,
  MAX_SELF,
  MAX_STRENGTHS,
  mateList,
  NOTE_MAX,
  progress,
  screens,
  toggleLimited,
  toggleMate,
  validate,
  type FbDraft,
} from '@/lib/feedback-logic';

export const PRIVACY_LINE = 'Nur dein Trainerteam sieht deine Antworten. Lob geht ohne deinen Namen an die Mitspieler*innen.';

/** Datenschutz-Hinweis – auf jedem Schritt */
export function PrivacyLine({ text = PRIVACY_LINE }: { text?: string }) {
  const theme = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start', padding: 12, borderRadius: 12, backgroundColor: theme.backgroundSelected }}>
      <Text aria-hidden style={{ fontSize: 14 }}>
        🔒
      </Text>
      <T size={13} color="textSecondary" style={{ flex: 1 }}>
        {text}
      </T>
    </View>
  );
}

/** Große Auswahl-Kachel (Mehrfach- oder Einfachauswahl) */
function Tile({
  icon,
  label,
  sub,
  selected,
  order,
  onPress,
  single,
  wide,
}: {
  icon?: string;
  label: string;
  sub?: string;
  selected: boolean;
  order?: number;
  onPress: () => void;
  single?: boolean;
  wide?: boolean;
}) {
  const theme = useTheme();
  return (
    <Pressable
      role={single ? 'radio' : 'checkbox'}
      aria-checked={selected}
      accessibilityLabel={`${label}${sub ? `, ${sub}` : ''}${order ? `, gewählt als ${order}.` : ''}`}
      onPress={onPress}
      style={({ pressed }) => ({
        width: wide ? '100%' : '48%',
        flexGrow: wide ? 0 : 1,
        minHeight: wide ? 60 : 92,
        flexDirection: wide ? 'row' : 'column',
        alignItems: wide ? 'center' : 'flex-start',
        justifyContent: wide ? 'flex-start' : 'space-between',
        gap: wide ? 10 : 6,
        paddingHorizontal: 14,
        paddingVertical: 12,
        borderRadius: 14,
        borderWidth: 2,
        borderColor: selected ? theme.primary : theme.border,
        backgroundColor: selected ? theme.primarySoft : theme.backgroundElement,
        opacity: pressed ? 0.85 : 1,
      })}>
      {!!icon && (
        <Text aria-hidden style={{ fontSize: 26 }}>
          {icon}
        </Text>
      )}
      <View style={{ flex: wide ? 1 : undefined, paddingRight: wide ? 0 : 28 }}>
        <Text style={{ fontFamily: Font.bold, fontSize: 15, color: theme.text }}>{label}</Text>
        {!!sub && <Text style={{ fontFamily: Font.medium, fontSize: 12, color: theme.textSecondary }}>{sub}</Text>}
      </View>
      <View
        aria-hidden
        style={[
          {
            width: 26,
            height: 26,
            borderRadius: single ? 13 : 8,
            borderWidth: 2,
            borderColor: selected ? theme.primary : theme.border,
            backgroundColor: selected ? theme.primary : 'transparent',
            alignItems: 'center',
            justifyContent: 'center',
          },
          !wide && { position: 'absolute', top: 10, right: 10 },
        ]}>
        {selected && <Text style={{ color: '#fff', fontFamily: Font.black, fontSize: 13 }}>{order ?? '✓'}</Text>}
      </View>
    </Pressable>
  );
}

/** Weiter-Knopf: gesperrt in gut lesbarem Grau (Kontrast ≥ 4,5:1) und mit Grund darunter */
function NextButton({ title, reason, onPress, busy }: { title: string; reason: string | null; onPress: () => void; busy?: boolean }) {
  const theme = useTheme();
  const disabled = !!reason || !!busy;
  return (
    <View style={{ gap: 6 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={title}
        accessibilityState={{ disabled }}
        aria-describedby={reason ? 'fb-block-reason' : undefined}
        disabled={disabled}
        onPress={onPress}
        style={({ pressed }) => ({
          minHeight: 52,
          borderRadius: 14,
          alignItems: 'center',
          justifyContent: 'center',
          paddingHorizontal: 16,
          backgroundColor: disabled ? theme.backgroundSelected : theme.primary,
          borderWidth: 2,
          borderColor: disabled ? theme.border : theme.primary,
          opacity: pressed ? 0.85 : 1,
        })}>
        <Text style={{ fontFamily: Font.black, fontSize: 16, color: disabled ? theme.textSecondary : theme.primaryText }}>{busy ? 'Sende …' : title}</Text>
      </Pressable>
      {!!reason && (
        <Text nativeID="fb-block-reason" id="fb-block-reason" aria-live="polite" style={{ fontFamily: Font.semibold, fontSize: 13, color: theme.textSecondary, textAlign: 'center' }}>
          {reason}
        </Text>
      )}
    </View>
  );
}

function LinkButton({ title, onPress }: { title: string; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={title} onPress={onPress} hitSlop={6} style={{ minHeight: 44, justifyContent: 'center', alignItems: 'center' }}>
      <Text style={{ fontFamily: Font.bold, fontSize: 15, color: theme.primary, textDecorationLine: 'underline' }}>{title}</Text>
    </Pressable>
  );
}

function Hint({ text }: { text: string }) {
  return (
    <T size={14} color="textSecondary" weight="600">
      {text}
    </T>
  );
}

export function FeedbackFlow({ form, token, onSaved }: { form: FbForm; token?: string; onSaved?: () => void }) {
  const theme = useTheme();
  const me = form.me.player_id;
  const [draft, setDraft] = useState<FbDraft>(() => draftFrom(form.mine));
  const [idx, setIdx] = useState(0);
  const [query, setQuery] = useState('');
  const [limitMsg, setLimitMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState<{ points: number } | null>(form.mine ? { points: 0 } : null);
  const [praise, setPraise] = useState<FbPraise[]>([]);

  const list = screens(draft);
  const s = list[Math.min(idx, list.length - 1)];
  const p = progress(draft, s);
  const strong = useMemo(() => form.categories.filter((c) => c.kind === 'staerke'), [form.categories]);
  const dev = useMemo(() => form.categories.filter((c) => c.kind === 'entwicklung'), [form.categories]);
  const mates = useMemo(() => mateList(form.mates, me, query), [form.mates, me, query]);
  const nameOf = (id: string) => form.mates.find((m) => m.player_id === id)?.nickname ?? '';

  useEffect(() => setLimitMsg(''), [idx]);
  useEffect(() => {
    if (done && form.request.show_praise) loadMyPraise(me, token).then(setPraise);
  }, [done, form.request.show_praise, me, token]);

  const go = (to: number) => {
    setIdx(to);
    if (typeof window !== 'undefined') window.scrollTo?.({ top: 0 });
  };
  const next = () => go(idx + 1);
  const back = () => go(Math.max(0, idx - 1));
  const skipMates = () => {
    setDraft((d) => ({ ...d, mates: [], strengths: {} }));
    go(screens({ ...draft, mates: [] }).findIndex((x) => x.step === 'gut'));
  };

  const send = async () => {
    const squad = form.mates.map((m) => m.player_id);
    const err = validate(draft, me, squad);
    if (err) return setError(err);
    setBusy(true);
    setError('');
    try {
      const r = await submitFeedback(form, draft, token);
      setDone({ points: r.points });
      onSaved?.();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  /* ---------- Abgeschlossen / Frist ---------- */
  if (done || !form.request.open) {
    const closed = !form.request.open;
    return (
      <View style={{ gap: 16 }}>
        <Card style={{ gap: 12, alignItems: 'center', paddingVertical: 28 }}>
          <View aria-hidden style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: closed && !form.mine ? theme.backgroundSelected : theme.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ fontSize: 36 }}>{closed && !form.mine ? '⏰' : '🙌'}</Text>
          </View>
          <H size={26} style={{ textAlign: 'center' }}>
            {closed && !form.mine ? 'Frist abgelaufen' : `Danke, ${form.me.nickname}!`}
          </H>
          <T size={15} color="textSecondary" style={{ textAlign: 'center' }}>
            {closed && !form.mine
              ? 'Für dieses Spiel kann kein Feedback mehr abgegeben werden. Beim nächsten Spiel bist du wieder dabei.'
              : 'Dein Feedback hilft deinem Trainerteam, das nächste Training besser zu planen. Und dein Lob macht deine Mitspieler*innen stärker.'}
          </T>
          {!!done?.points && (
            <View style={{ paddingHorizontal: 14, paddingVertical: 6, borderRadius: 999, backgroundColor: theme.gold }}>
              <Text style={{ fontFamily: Font.black, color: theme.onGold }}>+{done.points} Punkte</Text>
            </View>
          )}
          {!closed && (
            <T size={13} color="textSecondary" style={{ textAlign: 'center' }}>
              Du kannst deine Antworten bis {new Date(form.request.deadline).toLocaleString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })} Uhr ändern ({deadlineText(form.request.deadline)}).
            </T>
          )}
          {!closed && (
            <LinkButton
              title="Antworten ändern"
              onPress={() => {
                setDone(null);
                go(0);
              }}
            />
          )}
        </Card>
        {form.request.show_praise && (
          <Card style={{ gap: 10 }}>
            <Label color="text">Dein Team sagt</Label>
            {praise.length ? (
              <Row style={{ flexWrap: 'wrap', gap: 8 }}>
                {praise.map((x) => (
                  <View key={x.code} style={{ flexDirection: 'row', gap: 6, alignItems: 'center', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, backgroundColor: theme.primarySoft }}>
                    <Text aria-hidden>{x.icon}</Text>
                    <Text style={{ fontFamily: Font.bold, color: theme.text }}>{x.label}</Text>
                    <Text style={{ fontFamily: Font.black, color: theme.primary }}>×{x.n}</Text>
                  </View>
                ))}
              </Row>
            ) : (
              <T size={14} color="textSecondary">
                Noch kein Lob sichtbar. Es erscheint zusammengefasst und ohne Namen, sobald andere ihr Feedback abgegeben haben.
              </T>
            )}
          </Card>
        )}
        <PrivacyLine />
      </View>
    );
  }

  /* ---------- Schritte ---------- */
  const reason = blockReason(draft, s);
  const isLast = s.step === 'nachricht';
  const mateId = s.step === 'staerken' ? draft.mates[s.sub] : null;

  return (
    <View style={{ gap: 16 }}>
      <View style={{ gap: 8 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Text style={{ fontFamily: Font.label, fontSize: 13, letterSpacing: 1.5, color: theme.textSecondary }}>
            SCHRITT {p.step} VON {p.of}
            {p.sub ? ` · ${p.sub.at}/${p.sub.of}` : ''}
          </Text>
          <T size={12} color="textSecondary">
            {deadlineText(form.request.deadline)}
          </T>
        </Row>
        <View role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(p.value * 100)} accessibilityLabel={`Schritt ${p.step} von ${p.of}`}>
          <Progress value={p.value} />
        </View>
      </View>

      {s.step === 'gefuehl' && (
        <View style={{ gap: 12 }}>
          <H size={28}>Wie war das Spiel für dich?</H>
          <View role="radiogroup" accessibilityLabel="Wie war das Spiel für dich?" style={{ flexDirection: 'row', gap: 6 }}>
            {FEELINGS.map((f) => {
              const sel = draft.feeling === f.v;
              return (
                <Pressable
                  key={f.v}
                  role="radio"
                  aria-checked={sel}
                  accessibilityLabel={`${f.v} von 5: ${f.label}`}
                  onPress={() => setDraft((d) => ({ ...d, feeling: f.v }))}
                  style={{ flex: 1, alignItems: 'center', gap: 6, paddingVertical: 14, borderRadius: 14, borderWidth: 2, borderColor: sel ? theme.primary : theme.border, backgroundColor: sel ? theme.primarySoft : theme.backgroundElement }}>
                  <Text aria-hidden style={{ fontSize: 30 }}>
                    {f.emoji}
                  </Text>
                  <Text style={{ fontFamily: Font.bold, fontSize: 11, color: theme.text, textAlign: 'center' }} numberOfLines={1}>
                    {f.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <Hint text="Ehrlich ist gut – es gibt keine falsche Antwort." />
        </View>
      )}

      {s.step === 'wer' && (
        <View style={{ gap: 12 }}>
          <H size={28}>Wer hat dir heute geholfen?</H>
          <Hint text={`Wähle 1 bis ${MAX_MATES} Mitspieler*innen. ${draft.mates.length ? `${draft.mates.length} gewählt.` : ''}`} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Suchen: Name oder #Nummer"
            placeholderTextColor={theme.textSecondary}
            accessibilityLabel="Mitspieler*in suchen"
            style={{ minHeight: 48, borderWidth: 1, borderColor: theme.border, borderRadius: 12, paddingHorizontal: 14, fontFamily: Font.medium, fontSize: 15, color: theme.text, backgroundColor: theme.backgroundElement }}
          />
          <View accessibilityLabel="Mitspieler*innen" style={{ gap: 8 }}>
            {mates.map((m) => {
              const order = draft.mates.indexOf(m.player_id) + 1;
              return (
                <Tile
                  key={m.player_id}
                  wide
                  label={m.nickname}
                  sub={[m.jersey != null ? `#${m.jersey}` : null, m.position].filter(Boolean).join(' · ') || undefined}
                  selected={order > 0}
                  order={order || undefined}
                  onPress={() => {
                    const r = toggleMate(draft, m.player_id, me);
                    setDraft(r.draft);
                    setLimitMsg(r.reached ? `Höchstens ${MAX_MATES} – tippe jemanden an, um abzuwählen.` : '');
                  }}
                />
              );
            })}
            {!mates.length && <T color="textSecondary">Niemand gefunden.</T>}
          </View>
        </View>
      )}

      {s.step === 'staerken' && mateId && (
        <View style={{ gap: 12 }}>
          <H size={28}>Was war stark an {nameOf(mateId)}?</H>
          <Hint text={`Wähle 1 oder ${MAX_STRENGTHS}.`} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {strong.map((c) => {
              const cur = draft.strengths[mateId] ?? [];
              return (
                <Tile
                  key={c.code}
                  icon={c.icon}
                  label={c.label}
                  selected={cur.includes(c.code)}
                  onPress={() => {
                    const r = toggleLimited(cur, c.code, MAX_STRENGTHS);
                    setDraft((d) => ({ ...d, strengths: { ...d.strengths, [mateId]: r.list } }));
                    setLimitMsg(r.reached ? `Höchstens ${MAX_STRENGTHS} – tippe eine an, um sie abzuwählen.` : '');
                  }}
                />
              );
            })}
          </View>
        </View>
      )}

      {(s.step === 'gut' || s.step === 'arbeit') && (
        <View style={{ gap: 12 }}>
          <H size={28}>{s.step === 'gut' ? 'Was lief bei dir gut?' : 'Woran willst du arbeiten?'}</H>
          <Hint text={`Wähle 1 oder ${MAX_SELF}.`} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {(s.step === 'gut' ? strong : dev).map((c) => {
              const key = s.step === 'gut' ? 'good' : 'work';
              const cur = draft[key];
              return (
                <Tile
                  key={c.code}
                  icon={c.icon}
                  label={c.label}
                  selected={cur.includes(c.code)}
                  onPress={() => {
                    const r = toggleLimited(cur, c.code, MAX_SELF);
                    setDraft((d) => ({ ...d, [key]: r.list }));
                    setLimitMsg(r.reached ? `Höchstens ${MAX_SELF} – tippe einen an, um ihn abzuwählen.` : '');
                  }}
                />
              );
            })}
          </View>
        </View>
      )}

      {s.step === 'nachricht' && (
        <View style={{ gap: 12 }}>
          <H size={28}>Möchtest du dem Trainerteam noch etwas sagen?</H>
          <Hint text="Freiwillig. Nur das Trainerteam liest das." />
          <TextInput
            value={draft.note}
            onChangeText={(t) => setDraft((d) => ({ ...d, note: t.slice(0, NOTE_MAX) }))}
            maxLength={NOTE_MAX}
            multiline
            placeholder="z. B. Ich möchte mal im Mittelfeld spielen."
            placeholderTextColor={theme.textSecondary}
            accessibilityLabel="Nachricht an das Trainerteam, freiwillig"
            style={{ minHeight: 120, borderWidth: 1, borderColor: theme.border, borderRadius: 12, padding: 14, fontFamily: Font.medium, fontSize: 15, color: theme.text, backgroundColor: theme.backgroundElement, textAlignVertical: 'top' }}
          />
          <T size={12} color="textSecondary" style={{ textAlign: 'right' }}>
            {draft.note.length}/{NOTE_MAX}
          </T>
        </View>
      )}

      {/* Fußleiste bleibt beim Scrollen sichtbar (lange Kaderliste) */}
      <View
        style={{
          position: (Platform.OS === 'web' ? 'sticky' : 'relative') as 'relative',
          bottom: 0,
          zIndex: 5,
          gap: 4,
          paddingTop: 10,
          paddingBottom: 6,
          marginHorizontal: -4,
          paddingHorizontal: 4,
          backgroundColor: theme.background,
        }}>
        {!!limitMsg && (
          <Text aria-live="polite" style={{ fontFamily: Font.semibold, fontSize: 13, color: theme.goldText }}>
            {limitMsg}
          </Text>
        )}
        {!!error && (
          <Text role="alert" style={{ fontFamily: Font.semibold, fontSize: 14, color: theme.danger }}>
            {error}
          </Text>
        )}

        <NextButton title={isLast ? (form.mine ? 'Änderungen speichern' : 'Absenden') : 'Weiter'} reason={reason} busy={busy} onPress={isLast ? send : next} />
        <Row style={{ justifyContent: idx > 0 ? 'space-between' : 'center' }}>
          {idx > 0 && <LinkButton title="Zurück" onPress={back} />}
          {s.step === 'wer' && <LinkButton title="Überspringen" onPress={skipMates} />}
        </Row>
      </View>
      <PrivacyLine />
    </View>
  );
}
