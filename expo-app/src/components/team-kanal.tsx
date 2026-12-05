import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';

import { Icon } from '@/components/icons';
import { TIER_STYLE } from '@/components/player-card';
import { Card, Label, Row, T } from '@/components/ui';
import { Font } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { playerLink, TIERS, type Tier } from '@/lib/rating';
import { timeAgo } from '@/lib/ratings';
import { errorText, supabase } from '@/lib/supabase';

export interface Channel {
  team: { name: string; members: number; trainer: string | null } | null;
  way: { minutes: number; week: number; goal: number };
  posts: { id: string; title: string; body: string; author: string; pinned: boolean; at: string; team_only: boolean }[];
  rises: { id: string; nickname: string; tier: Tier; overall: number; at: string; mine: boolean; cheers: number; cheered: boolean }[];
  can_cheer: boolean;
}

export function useTeamChannel(teamId: string | undefined, playerId: string | undefined) {
  const [data, setData] = useState<Channel | null>(null);
  const load = useCallback(async () => {
    if (!teamId) return;
    const { data } = await supabase.rpc('team_channel', { p_team: teamId, p_player: playerId ?? null });
    setData((data as Channel) ?? null);
  }, [teamId, playerId]);
  useEffect(() => {
    load();
  }, [load]);
  return { data, reload: load };
}

const fmt = (n: number) => n.toLocaleString('de-DE');

/** Gemeinsamer Team-Weg: alle Minuten zählen zusammen – keine Einzelwertung */
export function TeamWay({ way }: { way: Channel['way'] }) {
  const theme = useTheme();
  const pct = Math.min(1, way.minutes / Math.max(1, way.goal));
  const marks = [0.25, 0.5, 0.75, 1].map((f) => Math.round((way.goal * f) / 50) * 50);
  return (
    <Card style={{ gap: 12, padding: 20 }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Label>Team-Weg · 4 Wochen</Label>
        {way.week > 0 && (
          <View style={{ paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999, backgroundColor: theme.primarySoft }}>
            <Text style={{ fontFamily: Font.black, fontSize: 12, color: theme.primary }}>+{fmt(way.week)} diese Woche</Text>
          </View>
        )}
      </Row>
      <Row style={{ alignItems: 'baseline', gap: 8 }}>
        <Text style={{ fontFamily: Font.display, fontSize: 48, lineHeight: 50, color: theme.text }}>{fmt(way.minutes)}</Text>
        <T size={15} color="textSecondary">
          von {fmt(way.goal)} Team-Minuten
        </T>
      </Row>
      <View role="img" accessibilityLabel={`${Math.round(pct * 100)} Prozent geschafft`}>
        <View style={{ height: 12, borderRadius: 6, backgroundColor: theme.backgroundSelected, justifyContent: 'center' }}>
          <View style={{ width: `${pct * 100}%`, height: 12, borderRadius: 6, backgroundColor: theme.primary }} />
          <View style={{ position: 'absolute', left: `${pct * 100}%`, marginLeft: -11, width: 22, height: 22, borderRadius: 11, borderWidth: 3, borderColor: theme.primary, backgroundColor: theme.backgroundElement }} />
        </View>
        <Row style={{ justifyContent: 'space-between', marginTop: 6 }}>
          {marks.map((m) => (
            <Text key={m} style={{ fontFamily: Font.bold, fontSize: 11, color: theme.textSecondary }}>
              {fmt(m)}
            </Text>
          ))}
        </Row>
      </View>
      <T size={13} color="textSecondary">
        Alle Trainings-Minuten zählen zusammen – es gibt keine Einzelwertung.
      </T>
      <Pressable
        accessibilityRole="button"
        onPress={() => router.navigate('/training')}
        style={({ pressed }) => ({ minHeight: 52, borderRadius: 16, backgroundColor: theme.primary, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.88 : 1 })}>
        <Text style={{ color: theme.primaryText, fontFamily: Font.black, fontSize: 17 }}>Minuten beitragen</Text>
      </Pressable>
    </Card>
  );
}

/** Team-Kanal: Beiträge von Trainer und Verein, Karten-Aufstiege mit „Stark“ */
export function TeamChannel({ data, playerId, onChange }: { data: Channel; playerId?: string; onChange: () => void }) {
  const theme = useTheme();
  const [err, setErr] = useState('');
  const cheer = async (id: string) => {
    const { error } = await supabase.rpc('cheer_rise', { p_rise: id, p_player: playerId ?? null });
    setErr(error ? errorText(error) : '');
    onChange();
  };
  return (
    <View style={{ gap: 10 }}>
      <Label>Team-Kanal</Label>
      {data.posts.map((p) => (
        <Card key={p.id} style={{ gap: 10 }}>
          <Row style={{ gap: 12 }}>
            <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: theme.primary, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: theme.primaryText, fontFamily: Font.black, fontSize: 16 }}>{p.author.replace(/^(Coach|Trainer(in)?)\s+/i, '').slice(0, 1).toUpperCase()}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <T weight="700">{p.author}</T>
              <T size={12} color="textSecondary">
                {timeAgo(p.at)} · {p.team_only ? 'fürs Team' : 'vom Verein'}
              </T>
            </View>
            {p.pinned && (
              <View style={{ paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, backgroundColor: theme.primarySoft }}>
                <Text style={{ fontFamily: Font.label, fontSize: 11, letterSpacing: 1.5, color: theme.primary }}>ANGEHEFTET</Text>
              </View>
            )}
          </Row>
          <T weight="700">{p.title}</T>
          <T size={15}>{p.body}</T>
        </Card>
      ))}
      {data.rises.map((r) => {
        const ts = TIER_STYLE[r.tier] ?? TIER_STYLE.weiss;
        const label = TIERS.find((t) => t.id === r.tier)?.label ?? r.tier;
        const can = data.can_cheer && !r.mine && !r.cheered;
        return (
          <Card key={r.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={{ width: 44, height: 56, borderRadius: 6, backgroundColor: ts.chip, borderWidth: 1.5, borderColor: ts.edge, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ fontFamily: Font.display, fontSize: 18, color: ts.chipText }}>{r.overall}</Text>
              <Text style={{ fontFamily: Font.label, fontSize: 8, letterSpacing: 1, color: ts.chipText }}>{label.toUpperCase().slice(0, 7)}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <T weight="700">{r.mine ? 'Deine Karte' : `${r.nickname}s Karte`} stieg auf {r.overall}</T>
              <T size={12} color="textSecondary">
                Neue Stufe: {label} · {timeAgo(r.at)}
              </T>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={r.cheered ? `Stark gegeben, ${r.cheers}` : `Stark geben, bisher ${r.cheers}`}
              disabled={!can}
              onPress={() => cheer(r.id)}
              style={{ minHeight: 40, paddingHorizontal: 14, borderRadius: 999, justifyContent: 'center', borderWidth: 1.5, borderColor: r.cheered ? theme.primarySoft : theme.border, backgroundColor: r.cheered ? theme.primarySoft : 'transparent' }}>
              <Text style={{ fontFamily: Font.black, fontSize: 14, color: r.cheered ? theme.primary : theme.text }}>
                {r.cheered ? '✓ ' : ''}Stark{r.cheers ? ` · ${r.cheers}` : ''}
              </Text>
            </Pressable>
          </Card>
        );
      })}
      {!data.posts.length && !data.rises.length && (
        <Card>
          <T size={14} color="textSecondary">
            Noch ruhig hier. Dein Trainer und der Verein schreiben hier – und wenn eine Karte im Team steigt, siehst du es sofort.
          </T>
        </Card>
      )}
      {!!err && (
        <T size={13} color="danger">
          {err}
        </T>
      )}
      <Row style={{ gap: 6 }}>
        <Icon.Lock size={14} color={theme.textSecondary} />
        <T size={12} color="textSecondary" style={{ flex: 1 }}>
          Nur der Verein und deine Trainer schreiben hier.
        </T>
      </Row>
    </View>
  );
}

/** Karten-Rückseite: Code und QR zum Zeigen */
export function CardBack({ go4proId }: { go4proId: string }) {
  const theme = useTheme();
  return (
    <Card style={{ gap: 14, padding: 20 }}>
      <Label>Deine Karten-Rückseite</Label>
      <Row style={{ gap: 16 }}>
        <View style={{ padding: 8, borderRadius: 12, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: theme.border }}>
          <QRCode value={playerLink(go4proId)} size={84} backgroundColor="#FFFFFF" color="#10231A" />
        </View>
        <View style={{ flex: 1, gap: 4 }}>
          <Text selectable style={{ fontFamily: Font.display, fontSize: 26, letterSpacing: 1, color: theme.text }}>
            {go4proId}
          </Text>
          <T size={13} color="textSecondary">
            Zeig ihn deinem Trainer – damit findet er deine Karte.
          </T>
        </View>
      </Row>
      <Pressable
        accessibilityRole="button"
        onPress={() => router.push('/karte')}
        style={({ pressed }) => ({ minHeight: 52, borderRadius: 16, backgroundColor: theme.primary, flexDirection: 'row', gap: 10, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.88 : 1 })}>
        <Icon.Qr size={20} color={theme.primaryText} />
        <Text style={{ color: theme.primaryText, fontFamily: Font.black, fontSize: 17 }}>Code zeigen</Text>
      </Pressable>
    </Card>
  );
}

/** Hinweis für Kinder: wer was sieht */
export function SafeNote() {
  const theme = useTheme();
  return (
    <Row style={{ gap: 10, alignItems: 'flex-start', paddingHorizontal: 4 }}>
      <Icon.Shield size={18} color={theme.primary} />
      <T size={13} color="textSecondary" style={{ flex: 1 }}>
        Sicher für dich: Deine Eltern sehen deine Karte und deine Bewertungen. Kein Chat mit Fremden – im Team-Kanal schreiben nur
        Trainer und Verein.
      </T>
    </Row>
  );
}
