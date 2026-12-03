import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';

import { Button, Card, Chip, Field, H, Label, Screen, T, Wrap } from '@/components/ui';
import { useTheme } from '@/hooks/use-theme';
import { useStore } from '@/lib/store';
import { errorText, supabase } from '@/lib/supabase';
import { EVENT_KIND, type EventKind } from '@/lib/termine';

const pad = (n: number) => String(n).padStart(2, '0');
const isoDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const toIso = (date: string, time: string) => (time.match(/^\d{1,2}:\d{2}$/) ? new Date(`${date}T${time.padStart(5, '0')}:00`).toISOString() : null);

/** Termin anlegen oder bearbeiten (Trainer*in) */
export default function TerminNeu() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { staff } = useStore();
  const theme = useTheme();
  const teams = useMemo(
    () => Array.from(new Map(staff.filter((s) => s.teamId && s.membershipStatus === 'approved').map((s) => [s.teamId!, s])).values()),
    [staff],
  );
  const days = useMemo(
    () =>
      Array.from({ length: 28 }, (_, i) => {
        const d = new Date();
        d.setDate(d.getDate() + i);
        return { iso: isoDate(d), label: i === 0 ? 'Heute' : i === 1 ? 'Morgen' : d.toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit' }) };
      }),
    [],
  );
  const [team, setTeam] = useState<string | null>(teams[0]?.teamId ?? null);
  const [kind, setKind] = useState<EventKind>('training');
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(days[1].iso);
  const [start, setStart] = useState('17:30');
  const [end, setEnd] = useState('19:00');
  const [meet, setMeet] = useState('');
  const [loc, setLoc] = useState('');
  const [addr, setAddr] = useState('');
  const [notes, setNotes] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!id) return;
    supabase.rpc('event_detail', { p_event: id }).then(({ data }) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const e = (data as any)?.event;
      if (!e) return;
      const s = new Date(e.starts_at);
      setTeam(e.team_id);
      setKind(e.kind);
      setTitle(e.title);
      setDate(isoDate(s));
      setStart(`${pad(s.getHours())}:${pad(s.getMinutes())}`);
      if (e.ends_at) setEnd(`${pad(new Date(e.ends_at).getHours())}:${pad(new Date(e.ends_at).getMinutes())}`);
      if (e.meet_at) setMeet(`${pad(new Date(e.meet_at).getHours())}:${pad(new Date(e.meet_at).getMinutes())}`);
      setLoc(e.location_name ?? '');
      setAddr(e.address ?? '');
      setNotes(e.notes ?? '');
    });
  }, [id]);

  const startsAt = toIso(date, start);
  const valid = !!team && !!startsAt && (end === '' || !!toIso(date, end)) && (meet === '' || !!toIso(date, meet));
  const defTitle = kind === 'training' ? 'Training' : kind === 'spiel' ? 'Spiel' : kind === 'turnier' ? 'Turnier' : 'Termin';

  const save = async () => {
    setBusy(true);
    setErr('');
    const { data, error } = await supabase.rpc('save_event', {
      p_id: id ?? null,
      p_team: team,
      p_kind: kind,
      p_title: title.trim().length >= 2 ? title : defTitle,
      p_starts: startsAt,
      p_ends: end ? toIso(date, end) : null,
      p_meet: meet ? toIso(date, meet) : null,
      p_location: loc,
      p_address: addr,
      p_notes: notes,
    });
    setBusy(false);
    if (error) return setErr(errorText(error));
    router.replace({ pathname: '/termin/[id]', params: { id: data as string } });
  };

  return (
    <Screen>
      <H size={36}>{id ? 'Termin bearbeiten' : 'Neuer Termin'}</H>
      {teams.length > 1 && !id && (
        <Card style={{ gap: 8 }}>
          <Label>Team</Label>
          <Wrap>
            {teams.map((t) => (
              <Chip key={t.teamId} label={`${t.clubName} ${t.teamName}`} selected={team === t.teamId} onPress={() => setTeam(t.teamId)} />
            ))}
          </Wrap>
        </Card>
      )}
      <Card style={{ gap: 8 }}>
        <Label>Art</Label>
        <Wrap>
          {(Object.keys(EVENT_KIND) as EventKind[]).map((k) => (
            <Chip key={k} label={`${EVENT_KIND[k].emoji} ${EVENT_KIND[k].label}`} selected={kind === k} onPress={() => setKind(k)} />
          ))}
        </Wrap>
        <Field label="Titel" value={title} onChangeText={setTitle} placeholder={defTitle} maxLength={120} />
      </Card>
      <Card style={{ gap: 8 }}>
        <Label>Wann</Label>
        <Wrap>
          {days.slice(0, 14).map((d) => (
            <Chip key={d.iso} label={d.label} selected={date === d.iso} onPress={() => setDate(d.iso)} />
          ))}
        </Wrap>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <View style={{ flex: 1 }}>
            <Field label="Beginn" value={start} onChangeText={setStart} placeholder="17:30" maxLength={5} />
          </View>
          <View style={{ flex: 1 }}>
            <Field label="Ende" value={end} onChangeText={setEnd} placeholder="19:00" maxLength={5} />
          </View>
          <View style={{ flex: 1 }}>
            <Field label="Treffpunkt" value={meet} onChangeText={setMeet} placeholder="17:15" maxLength={5} />
          </View>
        </View>
        <T size={11} color="textSecondary">
          Uhrzeiten als SS:MM. Ein anderes Datum? Die Liste zeigt die nächsten 14 Tage.
        </T>
      </Card>
      <Card style={{ gap: 8 }}>
        <Label>Spielort</Label>
        <Field label="Ort" value={loc} onChangeText={setLoc} placeholder="Sportplatz Mühlheim, Kunstrasen" maxLength={120} />
        <Field label="Adresse (für die Karte)" value={addr} onChangeText={setAddr} placeholder="Straße, PLZ Ort" maxLength={200} />
        <Field label="Hinweise" value={notes} onChangeText={setNotes} multiline maxLength={1000} placeholder="Schienbeinschoner, Trinkflasche …" />
      </Card>
      {!!err && <T style={{ color: theme.danger }}>{err}</T>}
      <Button title={busy ? 'Speichere …' : 'Speichern'} disabled={!valid || busy} onPress={save} />
    </Screen>
  );
}
