import { useCallback, useEffect, useState } from 'react';
import { Image, Linking, Pressable, View } from 'react-native';

const CAT: Record<string, string> = { sport: 'Sport', freizeit: 'Freizeit', essen: 'Essen', bildung: 'Bildung', mode: 'Mode', sonstiges: 'Sonstiges' };

import { StatusTag } from '@/components/org-ui';
import { Button, Card, Label, Row, T, confirmAction } from '@/components/ui';
import { errorText } from '@/lib/supabase';
import { useTheme } from '@/hooks/use-theme';
import { ROLE, stars, type RaterRole } from '@/lib/ratings';
import { supabase } from '@/lib/supabase';

/** Gemeldete Bewertungen: Trainer*innen und Admins blenden unfaire Bewertungen aus */
export function ReportedRatings() {
  const theme = useTheme();
  const [list, setList] = useState<{ id: string; rated: string; avg: number; role: RaterRole; rater: string | null; at: string; encounter?: string; date?: string }[]>([]);
  const [err, setErr] = useState('');
  const load = useCallback(async () => {
    const { data } = await supabase.rpc('reported_ratings');
    setList((data as typeof list) ?? []);
  }, []);
  useEffect(() => {
    load();
  }, [load]);
  if (!list.length) return null;
  return (
    <Card style={{ gap: 10, borderColor: theme.danger, borderWidth: 1 }}>
      <Label style={{ color: theme.danger }}>Gemeldete Bewertungen ({list.length})</Label>
      {list.map((r) => (
        <Row key={r.id} style={{ gap: 8 }}>
          <View style={{ flex: 1 }}>
            <T size={14} weight="700">
              {r.rater ?? ROLE[r.role]} → {r.rated}
            </T>
            <T size={12} color="textSecondary">
              {ROLE[r.role]} · {stars(r.avg)} {r.avg === 1 ? 'Stern' : 'Sterne'}
              {r.encounter ? ` · ${r.encounter}` : ''}
              {r.date ? ` · ${new Date(r.date + 'T12:00:00').toLocaleDateString('de-DE')}` : ''}
            </T>
          </View>
          <Button
            title="Ausblenden"
            variant="danger"
            style={{ minHeight: 34, paddingHorizontal: 12 }}
            onPress={() =>
              confirmAction('Bewertung ausblenden?', `Die Bewertung von ${r.rater ?? ROLE[r.role]} für ${r.rated} zählt dann nicht mehr.`, async () => {
                const { error } = await supabase.rpc('hide_rating', { p_rating: r.id });
                setErr(error ? errorText(error) : '');
                load();
              }, 'Ausblenden')
            }
          />
        </Row>
      ))}
      {!!err && <T size={12} style={{ color: theme.danger }}>{err}</T>}
    </Card>
  );
}

/** Partner-Anmeldungen freigeben (Super-Admin) */
export function PartnerReview() {
  const theme = useTheme();
  const [list, setList] = useState<
    { id: string; name: string; category: string; description: string; website: string | null; logo: string | null; email: string; owner: string; status: string; note: string | null; vouchers: number; voucher_list?: { id: string; title: string; description: string; points_cost: number; active: boolean }[] }[]
  >([]);
  const [err, setErr] = useState('');
  const review = (id: string, name: string, accept: boolean, block?: boolean) => {
    const run = async () => {
      const note = !accept && typeof window !== 'undefined' && window.prompt ? window.prompt('Grund (optional, sieht der Partner):') : null;
      const { error } = await supabase.rpc('review_partner', { p_partner: id, p_accept: accept, p_note: note ?? null });
      setErr(error ? errorText(error) : '');
      load();
    };
    if (accept) run();
    else confirmAction(block ? 'Partner sperren?' : 'Anmeldung ablehnen?', `${name}: Alle Gutscheine verschwinden aus dem Shop, offene Sponsoring-Angebote werden abgelehnt.`, run, block ? 'Sperren' : 'Ablehnen');
  };
  const load = useCallback(async () => {
    const { data } = await supabase.rpc('admin_partners');
    setList((data as typeof list) ?? []);
  }, []);
  useEffect(() => {
    load();
  }, [load]);
  return (
    <Card style={{ gap: 10 }}>
      <Label>Partner ({list.filter((p) => p.status === 'pending').length} warten)</Label>
      {list.length === 0 && <T size={13} color="textSecondary">Noch keine Partner-Anmeldungen.</T>}
      {list.map((p) => (
        <View key={p.id} style={{ gap: 6, padding: 10, borderRadius: 12, backgroundColor: theme.backgroundSelected }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <T weight="700" style={{ flex: 1 }}>
              {p.name}
            </T>
            <StatusTag text={p.status === 'approved' ? 'frei' : p.status === 'pending' ? 'wartet' : 'abgelehnt'} tone={p.status === 'approved' ? 'ok' : p.status === 'pending' ? 'warn' : 'off'} />
          </Row>
          <Row style={{ gap: 10 }}>
            {!!p.logo && <Image source={{ uri: p.logo }} style={{ width: 40, height: 40, borderRadius: 8 }} />}
            <T size={12} color="textSecondary" style={{ flex: 1 }}>
              {CAT[p.category] ?? p.category} · {p.email} · Konto {p.owner} · {p.vouchers} Gutscheine
            </T>
          </Row>
          {!!p.description && <T size={13}>{p.description}</T>}
          {!!p.website && (
            <Pressable accessibilityRole="link" onPress={() => Linking.openURL(p.website!)}>
              <T size={12} color="primary">
                {p.website}
              </T>
            </Pressable>
          )}
          {!!p.note && <T size={12} color="textSecondary">Grund: {p.note}</T>}
          {(p.voucher_list ?? []).map((v) => (
            <Row key={v.id} style={{ gap: 8 }}>
              <T size={12} style={{ flex: 1 }}>
                🎁 {v.title} · {v.points_cost} P{v.description ? ` – ${v.description}` : ''}
              </T>
              <Button
                title={v.active ? 'Pausieren' : 'Aktivieren'}
                variant="secondary"
                style={{ minHeight: 30, paddingHorizontal: 10 }}
                onPress={async () => {
                  const { error } = await supabase.rpc('admin_set_voucher_active', { p_voucher: v.id, p_active: !v.active });
                  setErr(error ? errorText(error) : '');
                  load();
                }}
              />
            </Row>
          ))}
          {p.status !== 'approved' && (
            <Row style={{ gap: 8 }}>
              <Button title="Freigeben" style={{ flex: 1, minHeight: 36 }} onPress={() => review(p.id, p.name, true)} />
              {p.status === 'pending' && <Button title="Ablehnen" variant="danger" style={{ flex: 1, minHeight: 36 }} onPress={() => review(p.id, p.name, false)} />}
            </Row>
          )}
          {p.status === 'approved' && (
            <Button title="Sperren" variant="secondary" style={{ minHeight: 34 }} onPress={() => review(p.id, p.name, false, true)} />
          )}
        </View>
      ))}
      {!!err && <T size={12} style={{ color: theme.danger }}>{err}</T>}
    </Card>
  );
}

/** Auffälligkeiten der letzten 14 Tage: Häufung schlechter Bewertungen, auffällig strenge Bewerter*innen */
export function RatingAlerts() {
  const theme = useTheme();
  const [a, setA] = useState<{ low: { player: string; count: number; avg: number }[]; harsh: { rater: string | null; role: RaterRole; count: number; avg: number }[] } | null>(null);
  useEffect(() => {
    supabase.rpc('rating_alerts').then(({ data }) => setA((data as typeof a) ?? null));
  }, []);
  if (!a || (!a.low.length && !a.harsh.length)) return null;
  return (
    <Card style={{ gap: 8, borderColor: theme.gold, borderWidth: 1 }}>
      <Label color="goldText">Auffälligkeiten (14 Tage)</Label>
      {a.low.map((l) => (
        <T key={'l' + l.player} size={14}>
          ⚠️ <T weight="800" size={14}>{l.player}</T> hat {l.count} Bewertungen mit höchstens 2 Sternen bekommen (Ø {stars(l.avg)}). Lohnt sich ein Gespräch?
        </T>
      ))}
      {a.harsh.map((h) => (
        <T key={'h' + h.rater + h.role} size={14}>
          🔎 <T weight="800" size={14}>{h.rater ?? ROLE[h.role]}</T> ({ROLE[h.role]}) bewertet auffällig streng: {h.count} Bewertungen, Ø {stars(h.avg)}.
        </T>
      ))}
      <T size={11} color="textSecondary">
        Zum Schutz zählen Ausreißer (mehr als 2 Sterne vom Rest der Begegnung entfernt) und gegenseitiges Hochbewerten nur halb in der Gesamtwertung.
      </T>
    </Card>
  );
}
