import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';

import { Button, Card, H, Label, Row, Screen, T } from '@/components/ui';
import { Font } from '@/constants/theme';
import { useLayout } from '@/hooks/use-layout';
import { useTheme } from '@/hooks/use-theme';
import { errorText, supabase } from '@/lib/supabase';

/* eslint-disable @typescript-eslint/no-explicit-any */

/** Kennzahlen für Go4Pro-Admins: Nutzung, Bewertungsquote, Bindung, Gutscheine, Sponsoring, Fehler */
export default function Kennzahlen() {
  const theme = useTheme();
  const { gridColumns } = useLayout();
  const [k, setK] = useState<any>(null);
  const [err, setErr] = useState('');
  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc('admin_kpis');
    if (error) return setErr(errorText(error));
    setK(data);
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  if (err)
    return (
      <Screen>
        <T>{err}</T>
      </Screen>
    );
  if (!k) return <ActivityIndicator color={theme.primary} style={{ marginTop: 60 }} />;

  const pct = (v: number | null) => (v == null ? '–' : `${v} %`);
  const tiles: { label: string; value: string; hint?: string; good?: boolean }[] = [
    { label: 'Bewertungsquote 7 Tage', value: pct(k.rating_rate_7d), hint: 'Anteil der Beteiligten, die nach Begegnungen bewertet haben', good: (k.rating_rate_7d ?? 0) >= 50 },
    { label: 'Aktive Bewertende 7 Tage', value: String(k.active_raters_7d), hint: `${k.active_raters_30d} in 30 Tagen` },
    { label: 'Bindung nach 4 Wochen', value: pct(k.retention_4w), hint: 'Wer vor 4 Wochen bewertet hat und es diese Woche wieder tut', good: (k.retention_4w ?? 0) >= 40 },
    { label: 'Bewertungen 7 Tage', value: String(k.ratings_7d) },
    { label: 'Konten', value: String(k.users), hint: `+${k.users_new_7d} in 7 Tagen` },
    { label: 'Spieler*innen', value: String(k.players), hint: `${k.teams} Teams · ${k.clubs} Vereine` },
    { label: 'Punkte gesammelt 30 Tage', value: String(k.points_30d) },
    { label: 'Gutscheine 30 Tage', value: `${k.redeemed_30d} / ${k.used_30d}`, hint: 'eingelöst / im Geschäft benutzt' },
    { label: 'Partner', value: String(k.partners), hint: k.partners_pending ? `${k.partners_pending} warten auf Freigabe` : undefined },
    { label: 'Sponsoring', value: `${k.listings} / ${k.offers_30d}`, hint: 'aktive Gesuche / Angebote 30 Tage' },
    { label: 'Geräte mit Mitteilungen', value: String(k.push_devices) },
    { label: 'Offene Meldungen', value: String(k.reported_open), good: k.reported_open === 0 },
  ];
  const max = Math.max(1, ...k.per_day.map((d: any) => d.ratings));

  return (
    <Screen wide>
      <Row style={{ justifyContent: 'space-between' }}>
        <H size={40}>Kennzahlen</H>
        <Button title="↻" variant="secondary" onPress={load} style={{ minHeight: 36, paddingHorizontal: 14 }} />
      </Row>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -5 }}>
        {tiles.map((t) => (
          <View key={t.label} style={{ width: `${100 / Math.max(2, gridColumns + 1)}%`, padding: 5 }}>
            <Card style={{ gap: 2, flexGrow: 1, padding: 14 }}>
              <Text style={{ color: theme.textSecondary, fontFamily: Font.label, fontSize: 11, letterSpacing: 1, textTransform: 'uppercase' }}>{t.label}</Text>
              <Text style={{ color: t.good === false ? theme.gold : t.good ? theme.success : theme.text, fontFamily: Font.number, fontSize: 32 }}>{t.value}</Text>
              {!!t.hint && <T size={11} color="textSecondary">{t.hint}</T>}
            </Card>
          </View>
        ))}
      </View>

      <Card style={{ gap: 10 }}>
        <Label>Bewertungen pro Tag (14 Tage)</Label>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 4, height: 120 }} accessibilityLabel="Balkendiagramm Bewertungen pro Tag">
          {k.per_day.map((d: any) => (
            <View key={d.day} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
              <Text style={{ color: theme.textSecondary, fontFamily: Font.medium, fontSize: 9 }}>{d.ratings || ''}</Text>
              <View style={{ width: '100%', height: Math.max(2, (d.ratings / max) * 90), borderRadius: 4, backgroundColor: theme.primary }} />
            </View>
          ))}
        </View>
        <Row style={{ justifyContent: 'space-between' }}>
          <T size={11} color="textSecondary">
            {new Date(k.per_day[0].day).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' })}
          </T>
          <T size={11} color="textSecondary">
            heute
          </T>
        </Row>
      </Card>

      <Card style={{ gap: 6 }}>
        <Label>App-Fehler ({k.errors_7d} in 7 Tagen)</Label>
        {k.last_errors.length === 0 ? (
          <T size={13} color="textSecondary">
            Keine Fehler gemeldet.
          </T>
        ) : (
          k.last_errors.map((e: any, i: number) => (
            <T key={i} size={12}>
              {new Date(e.at).toLocaleString('de-DE')} · {e.path ?? ''} · {e.message}
            </T>
          ))
        )}
      </Card>
      <T size={11} color="textSecondary">
        Zielwerte für ein erfolgreiches Team: Bewertungsquote ab 50 %, Bindung nach 4 Wochen ab 40 %.
      </T>
    </Screen>
  );
}
