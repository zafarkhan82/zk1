import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Image, Pressable, View } from 'react-native';

import { StatusTag } from '@/components/org-ui';
import { Button, Card, Checkbox, Chip, Field, H, Label, Row, Screen, T, Wrap } from '@/components/ui';
import { useTheme } from '@/hooks/use-theme';
import { pickSquareImage } from '@/lib/image';
import { errorText, supabase } from '@/lib/supabase';

const CATS = ['sport', 'freizeit', 'essen', 'bildung', 'mode', 'sonstiges'] as const;
const CAT_LABEL: Record<string, string> = { sport: 'Sport', freizeit: 'Freizeit', essen: 'Essen', bildung: 'Bildung', mode: 'Mode', sonstiges: 'Sonstiges' };

interface Voucher {
  id: string;
  title: string;
  description: string;
  points_cost: number;
  shared_code: string | null;
  uses_pool: boolean;
  stock: number | null;
  valid_until: string | null;
  active: boolean;
  redeemed: number;
  used?: number;
  codes_left: number;
}
interface Partner {
  id: string;
  name: string;
  category: string;
  description: string;
  website: string | null;
  logo: string | null;
  email: string;
  status: 'pending' | 'approved' | 'rejected';
  note: string | null;
  vouchers: Voucher[];
}

/** Partner-Bereich: registrieren, nach Freigabe Gutscheine anbieten und Sponsoring-Angebote machen */
export default function PartnerScreen() {
  const theme = useTheme();
  const [list, setList] = useState<Partner[] | null>(null);
  const [showNew, setShowNew] = useState(false);
  const load = useCallback(async () => {
    const { data } = await supabase.rpc('my_partners');
    setList((data as Partner[]) ?? []);
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  return (
    <Screen>
      <H size={44}>Partner</H>
      <T size={14} color="textSecondary">
        Sportgeschäfte, Camps, Vereine und Firmen stellen Gutscheine bereit, die Kinder und Trainer*innen mit Punkten fürs Bewerten einlösen. Und ihr könnt starke Teams und Talente sponsern.
      </T>
      {!!list?.some((p) => p.status === 'approved') && <RedeemCheck />}
      {list === null ? null : list.length === 0 || showNew ? (
        <>
          <RegisterForm
            onDone={() => {
              setShowNew(false);
              load();
            }}
          />
          {showNew && <Button title="Abbrechen" variant="secondary" onPress={() => setShowNew(false)} />}
        </>
      ) : (
        <>
          {list.map((p) => (
            <PartnerCard key={p.id} p={p} onChange={load} />
          ))}
          <Button title="Weiteren Partner anlegen" variant="secondary" onPress={() => setShowNew(true)} />
        </>
      )}
      <Button title="Zur Sponsoring-Börse" variant="secondary" onPress={() => router.push('/sponsoring')} />
      <View style={{ height: 8 }} />
      <T size={11} color="textSecondary" style={{ color: theme.textSecondary }}>
        Go4Pro prüft jede Anmeldung. Keine Werbung für Alkohol, Glücksspiel, Energy-Drinks oder Ungesundes für Kinder.
      </T>
    </Screen>
  );
}

function RegisterForm({ onDone }: { onDone: () => void }) {
  const theme = useTheme();
  const [name, setName] = useState('');
  const [cat, setCat] = useState<string>('sport');
  const [desc, setDesc] = useState('');
  const [web, setWeb] = useState('https://');
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const valid = name.trim().length >= 2 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) && (web.trim() === 'https://' || /^https:\/\/\S+\.\S+/.test(web.trim()));
  const save = async () => {
    setBusy(true);
    setErr('');
    const { error } = await supabase.rpc('register_partner', {
      p_name: name,
      p_category: cat,
      p_description: desc,
      p_website: web.trim() === 'https://' ? '' : web,
      p_email: email,
    });
    setBusy(false);
    if (error) return setErr(errorText(error));
    onDone();
  };
  return (
    <Card style={{ gap: 10 }}>
      <Label color="primary">Als Partner registrieren</Label>
      <Field label="Name des Unternehmens" value={name} onChangeText={setName} maxLength={80} />
      <Label>Branche</Label>
      <Wrap>
        {CATS.map((c) => (
          <Chip key={c} label={CAT_LABEL[c]} selected={cat === c} onPress={() => setCat(c)} />
        ))}
      </Wrap>
      <Field label="Kurzbeschreibung" value={desc} onChangeText={setDesc} multiline maxLength={600} style={{ minHeight: 80 }} />
      <Field label="Website" value={web} onChangeText={setWeb} autoCapitalize="none" keyboardType="url" />
      <Field label="Kontakt-E-Mail" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" />
      {!!err && <T style={{ color: theme.danger }}>{err}</T>}
      <Button title={busy ? 'Sende …' : 'Registrieren'} disabled={!valid || busy} onPress={save} />
    </Card>
  );
}

function PartnerCard({ p, onChange }: { p: Partner; onChange: () => void }) {
  const theme = useTheme();
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Voucher | null>(null);
  const [logoErr, setLogoErr] = useState('');
  const [offers, setOffers] = useState<{ id: string; listing: string; status: string; amount: number | null; contact: string | null }[]>([]);
  useEffect(() => {
    if (p.status === 'approved') supabase.rpc('partner_offers', { p_partner: p.id }).then(({ data }) => setOffers((data as typeof offers) ?? []));
  }, [p.id, p.status]);

  const logo = async () => {
    setLogoErr('');
    const d = await pickSquareImage(200, 0.8);
    if (!d) return;
    if (d === 'error') return setLogoErr('Das Bild konnte nicht verarbeitet werden. Bitte ein anderes (PNG/JPG) wählen.');
    const { error } = await supabase.rpc('set_partner_logo', { p_partner: p.id, p_data: d });
    if (error) return setLogoErr(errorText(error));
    onChange();
  };

  return (
    <Card style={{ gap: 12 }}>
      <Row style={{ gap: 12 }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Logo hochladen" onPress={logo}>
          {p.logo ? (
            <Image source={{ uri: p.logo }} style={{ width: 56, height: 56, borderRadius: 14 }} />
          ) : (
            <View style={{ width: 56, height: 56, borderRadius: 14, backgroundColor: theme.backgroundSelected, alignItems: 'center', justifyContent: 'center' }}>
              <T size={11} color="textSecondary">
                Logo +
              </T>
            </View>
          )}
        </Pressable>
        <View style={{ flex: 1, minWidth: 0 }}>
          <T weight="800" size={17}>
            {p.name}
          </T>
          <T size={12} color="textSecondary">
            {CAT_LABEL[p.category]} · {p.email}
          </T>
        </View>
        <StatusTag text={p.status === 'approved' ? 'freigegeben' : p.status === 'pending' ? 'wird geprüft' : 'abgelehnt'} tone={p.status === 'approved' ? 'ok' : p.status === 'pending' ? 'warn' : 'off'} />
      </Row>

      {!!logoErr && <T size={12} style={{ color: theme.danger }}>{logoErr}</T>}
      {p.status === 'pending' && <T size={13}>Danke! Go4Pro prüft deine Anmeldung. Danach kannst du Gutscheine einstellen.</T>}
      {p.status === 'rejected' && (
        <T size={13}>
          Dieser Partner ist nicht (mehr) freigegeben{p.note ? `: ${p.note}` : '.'} Fragen? Schreib uns über die Kontaktadresse in der App.
        </T>
      )}

      {p.status === 'approved' && (
        <>
          <Label>Gutscheine</Label>
          {p.vouchers.length === 0 && <T size={13} color="textSecondary">Noch keine Gutscheine.</T>}
          {p.vouchers.map((v) => (
            <View key={v.id} style={{ padding: 10, borderRadius: 12, backgroundColor: theme.backgroundSelected, gap: 2 }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <T weight="700" style={{ flex: 1 }}>
                  {v.title}
                </T>
                <T weight="800" color="goldText">
                  {v.points_cost} P
                </T>
              </Row>
              <T size={12} color="textSecondary">
                {v.redeemed}× eingelöst{v.used ? ` · ${v.used}× im Geschäft benutzt` : ''} · {v.uses_pool ? `${v.codes_left} Codes übrig` : `Code ${v.shared_code}${v.stock != null ? ` · max. ${v.stock}` : ''}`}
                {v.active ? '' : ' · pausiert'}
              </T>
              {editing?.id !== v.id && (
                <Row style={{ gap: 8, marginTop: 6 }}>
                  <Button title="Bearbeiten" variant="secondary" style={{ flex: 1, minHeight: 34 }} onPress={() => (setAdding(false), setEditing(v))} />
                  <Button
                    title={v.active ? 'Pausieren' : 'Aktivieren'}
                    variant="secondary"
                    style={{ flex: 1, minHeight: 34 }}
                    onPress={async () => {
                      const { error } = await supabase.rpc('save_voucher', {
                        p_id: v.id, p_partner: p.id, p_title: v.title, p_description: v.description, p_points: v.points_cost,
                        p_shared_code: v.shared_code, p_uses_pool: v.uses_pool, p_stock: v.stock, p_valid_until: v.valid_until, p_active: !v.active, p_codes: null,
                      });
                      if (error) setLogoErr(errorText(error));
                      onChange();
                    }}
                  />
                </Row>
              )}
              {editing?.id === v.id && <VoucherForm partner={p.id} voucher={v} onDone={() => (setEditing(null), onChange())} onCancel={() => setEditing(null)} />}
            </View>
          ))}
          {adding ? (
            <VoucherForm partner={p.id} onDone={() => (setAdding(false), onChange())} onCancel={() => setAdding(false)} />
          ) : (
            <Button title="+ Gutschein anlegen" variant="secondary" onPress={() => setAdding(true)} />
          )}
          {offers.length > 0 && (
            <>
              <Label>Deine Sponsoring-Angebote</Label>
              {offers.map((o) => (
                <T key={o.id} size={13}>
                  {o.listing} · {o.status === 'offen' ? 'wartet auf Antwort' : o.status === 'angenommen' ? 'angenommen ✓' : 'abgelehnt'}
                  {o.contact ? ` · Kontakt: ${o.contact}` : ''}
                </T>
              ))}
            </>
          )}
        </>
      )}
    </Card>
  );
}

function VoucherForm({ partner, voucher, onDone, onCancel }: { partner: string; voucher?: Voucher; onDone: () => void; onCancel: () => void }) {
  const theme = useTheme();
  const [title, setTitle] = useState(voucher?.title ?? '');
  const [desc, setDesc] = useState(voucher?.description ?? '');
  const [points, setPoints] = useState(String(voucher?.points_cost ?? 300));
  const [pool, setPool] = useState(voucher?.uses_pool ?? false);
  const [code, setCode] = useState(voucher?.shared_code ?? '');
  const [codes, setCodes] = useState('');
  const [stock, setStock] = useState(voucher?.stock != null ? String(voucher.stock) : '');
  const [until, setUntil] = useState(voucher?.valid_until ?? '');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const pts = /^\d+$/.test(points) ? parseInt(points, 10) : NaN;
  const codeList = [...new Set(codes.split(/[\s,;]+/).map((c) => c.trim()).filter((c) => c.length >= 3 && c.length <= 60))];
  const stockOk = stock === '' || /^\d+$/.test(stock);
  const today = new Date().toISOString().slice(0, 10);
  const dateOk = !until || (/^\d{4}-\d{2}-\d{2}$/.test(until) && !Number.isNaN(Date.parse(until + 'T12:00:00')) && new Date(until + 'T12:00:00').toISOString().slice(0, 10) === until && until >= today);
  const valid =
    title.trim().length >= 2 && pts >= 50 && pts <= 100000 && stockOk && dateOk &&
    (pool ? codeList.length > 0 || (!!voucher && voucher.uses_pool) : code.trim().length >= 3 && code.trim().length <= 60);

  const save = async () => {
    setBusy(true);
    setErr('');
    const { error } = await supabase.rpc('save_voucher', {
      p_id: voucher?.id ?? null,
      p_partner: partner,
      p_title: title,
      p_description: desc,
      p_points: pts,
      p_shared_code: pool ? null : code,
      p_uses_pool: pool,
      p_stock: pool || !stock ? null : parseInt(stock, 10),
      p_valid_until: until || null,
      p_active: voucher?.active ?? true,
      p_codes: pool && codeList.length ? codeList : null,
    });
    setBusy(false);
    if (error) return setErr(errorText(error));
    onDone();
  };

  return (
    <View style={{ gap: 10, padding: 12, borderRadius: 14, backgroundColor: theme.background }}>
      <Field label="Titel" value={title} onChangeText={setTitle} placeholder="z. B. 10 € auf Fußballschuhe" maxLength={80} />
      <Field label="Beschreibung / Bedingungen" value={desc} onChangeText={setDesc} multiline maxLength={400} />
      <Field label="Preis in Punkten (50–100.000)" value={points} onChangeText={setPoints} keyboardType="number-pad" />
      <Checkbox checked={pool} onChange={setPool} label="Einzel-Codes (jeder Code nur einmal)" />
      {pool ? (
        <>
          <Field
            label={voucher ? 'Weitere Codes hinzufügen (Leerzeichen, Komma oder Zeile)' : 'Codes (durch Leerzeichen, Komma oder Zeile getrennt)'}
            value={codes}
            onChangeText={setCodes}
            multiline
            autoCapitalize="characters"
          />
          <T size={12} color="textSecondary">
            {codeList.length} gültige Codes (3–60 Zeichen, doppelte nur einmal)
          </T>
        </>
      ) : (
        <>
          <Field label="Gutschein-Code für alle (3–60 Zeichen)" value={code} onChangeText={setCode} autoCapitalize="characters" maxLength={60} />
          <Field label="Maximale Anzahl (leer = unbegrenzt)" value={stock} onChangeText={setStock} keyboardType="number-pad" />
          {!stockOk && <T size={12} style={{ color: theme.danger }}>Bitte nur eine ganze Zahl eingeben.</T>}
        </>
      )}
      <Field label="Gültig bis (JJJJ-MM-TT, optional)" value={until} onChangeText={setUntil} placeholder="2027-06-30" maxLength={10} />
      {!dateOk && <T size={12} style={{ color: theme.danger }}>Bitte ein gültiges Datum ab heute im Format JJJJ-MM-TT.</T>}
      {!!err && <T style={{ color: theme.danger }}>{err}</T>}
      <Button title={busy ? 'Speichere …' : voucher ? 'Änderungen speichern' : 'Gutschein veröffentlichen'} disabled={!valid || busy} onPress={save} />
      <Button title="Abbrechen" variant="secondary" onPress={onCancel} />
    </View>
  );
}

/** Im Geschäft: Prüfcode des Kunden eingeben, Gültigkeit sehen und als benutzt markieren */
function RedeemCheck() {
  const theme = useTheme();
  const [code, setCode] = useState('');
  const [res, setRes] = useState<{ found: boolean; title?: string; code?: string; expires_on?: string; used_at?: string | null; status?: string } | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const norm = code.trim().toUpperCase();
  const check = async () => {
    setErr('');
    const { data, error } = await supabase.rpc('check_redemption', { p_code: norm });
    if (error) return setErr(errorText(error));
    setRes(data as typeof res);
  };
  const use = async () => {
    setBusy(true);
    setErr('');
    const { data, error } = await supabase.rpc('use_redemption', { p_code: norm });
    setBusy(false);
    if (error) return setErr(errorText(error));
    setRes(data as typeof res);
  };
  const tone = res?.status === 'gültig' ? theme.success : res?.status ? theme.danger : theme.border;
  return (
    <Card style={{ gap: 10, borderColor: theme.primary, borderWidth: 1 }}>
      <Label color="primary">Gutschein im Geschäft prüfen</Label>
      <T size={13} color="textSecondary">
        Kund*innen zeigen in der App einen Prüfcode (z. B. G4P-ABC123). Code eingeben, prüfen und nach dem Einkauf als benutzt markieren – so kann ihn niemand zweimal verwenden.
      </T>
      <Field label="Prüfcode" value={code} onChangeText={(v) => (setCode(v), setRes(null))} autoCapitalize="characters" placeholder="G4P-ABC123" maxLength={12} />
      <Button title="Prüfen" variant="secondary" disabled={norm.length < 8} onPress={check} />
      {res && !res.found && <T size={14} style={{ color: theme.danger }}>Code nicht gefunden – es lassen sich nur Gutscheine deines Geschäfts prüfen.</T>}
      {res?.found && (
        <View style={{ gap: 6, padding: 12, borderRadius: 12, borderWidth: 1.5, borderColor: tone }}>
          <T weight="800" size={16} style={{ color: tone }}>
            {res.status === 'gültig' ? '✓ GÜLTIG' : res.status === 'benutzt' ? '✕ SCHON BENUTZT' : '✕ ABGELAUFEN'}
          </T>
          <T weight="700">{res.title}</T>
          <T size={13}>Gutschein-Code: {res.code}</T>
          <T size={12} color="textSecondary">
            {res.status === 'benutzt' && res.used_at
              ? `Benutzt am ${new Date(res.used_at).toLocaleString('de-DE')}`
              : res.expires_on
                ? `Gültig bis ${new Date(res.expires_on + 'T12:00:00').toLocaleDateString('de-DE')}`
                : ''}
          </T>
          {res.status === 'gültig' && <Button title={busy ? 'Markiere …' : 'Als benutzt markieren'} disabled={busy} onPress={use} />}
        </View>
      )}
      {!!err && <T size={13} style={{ color: theme.danger }}>{err}</T>}
    </Card>
  );
}
