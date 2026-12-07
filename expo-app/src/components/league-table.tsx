import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';

import { Label, Row, T } from '@/components/ui';
import { Font } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { supabase } from '@/lib/supabase';

interface TableData {
  staffel: { name: string; art: string; age_group: string; updated: string | null } | null;
  rows: { platz: number; team: string; spiele: number; tore: string; diff: number; punkte: number; mine: boolean }[];
}

/** Tabelle der Staffel (aus den offiziellen DFB-Daten) */
export function LeagueTable({ teamId }: { teamId: string }) {
  const theme = useTheme();
  const [data, setData] = useState<TableData | null>(null);
  useEffect(() => {
    supabase.rpc('team_table', { p_team: teamId }).then(({ data: d }) => setData((d as TableData) ?? null));
  }, [teamId]);
  if (!data?.staffel || data.rows.length === 0) return null;
  const head = { fontFamily: Font.semibold, fontSize: 13, color: theme.textSecondary } as const;
  return (
    <View style={{ borderRadius: 20, backgroundColor: theme.backgroundElement, overflow: 'hidden' }}>
      <View style={{ padding: 18, paddingBottom: 10, gap: 4 }}>
        <Label color="accentText">{data.staffel.name}</Label>
        <T size={14} color="textSecondary">
          {data.staffel.age_group}-Junioren{data.staffel.updated ? ` · Stand ${new Date(data.staffel.updated).toLocaleDateString('de-DE')}` : ''}
        </T>
      </View>
      <Row style={{ paddingVertical: 8, paddingHorizontal: 18, borderBottomWidth: 1, borderBottomColor: theme.border }}>
        <Text style={[head, { width: 34 }]}>Pl.</Text>
        <Text style={[head, { flex: 1 }]}>Verein</Text>
        <Text style={[head, { width: 30, textAlign: 'right' }]}>Sp</Text>
        <Text style={[head, { width: 44, textAlign: 'right' }]}>TD</Text>
        <Text style={[head, { width: 40, textAlign: 'right' }]}>Pkt</Text>
      </Row>
      {data.rows.map((r) => (
        <View
          key={r.platz + r.team}
          style={{ flexDirection: 'row', alignItems: 'center', minHeight: 48, paddingHorizontal: 18, borderBottomWidth: 1, borderBottomColor: theme.border, backgroundColor: r.mine ? theme.background : 'transparent' }}>
          <Text style={{ width: 34, fontFamily: Font.bold, fontSize: 15, color: theme.accentText }}>{r.platz}</Text>
          <Text numberOfLines={1} style={{ flex: 1, fontFamily: r.mine ? Font.black : Font.medium, fontSize: 15, color: theme.text }}>
            {r.team}
          </Text>
          <Text style={{ width: 30, textAlign: 'right', fontFamily: r.mine ? Font.bold : Font.medium, fontSize: 14, color: theme.textSecondary }}>{r.spiele}</Text>
          <Text style={{ width: 44, textAlign: 'right', fontFamily: r.mine ? Font.bold : Font.medium, fontSize: 14, color: theme.textSecondary }}>
            {r.diff > 0 ? `+${r.diff}` : r.diff}
          </Text>
          <Text style={{ width: 40, textAlign: 'right', fontFamily: Font.black, fontSize: 15, color: theme.text }}>{r.punkte}</Text>
        </View>
      ))}
      <T size={11} color="textSecondary" style={{ padding: 12, paddingHorizontal: 18 }}>
        Quelle: offizielle DFB-Daten
      </T>
    </View>
  );
}
