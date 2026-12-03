import { useEffect, useState } from 'react';

import { Card, Chip, Label, T, Wrap } from '@/components/ui';
import { useTheme } from '@/hooks/use-theme';
import { useStore } from '@/lib/store';
import { errorText, supabase } from '@/lib/supabase';

/** Kartendesign wählen – weitere Designs schaltet man mit gesammelten Punkten frei */
export function CardStylePicker({ playerId }: { playerId: string }) {
  const theme = useTheme();
  const { refresh } = useStore();
  const [d, setD] = useState<{ current: string; earned: number; styles: { id: string; label: string; min: number }[] } | null>(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    supabase.rpc('card_styles', { p_player: playerId }).then(({ data }) => setD((data as typeof d) ?? null));
  }, [playerId]);
  if (!d) return null;
  const pick = async (id: string) => {
    setErr('');
    const { error } = await supabase.rpc('set_card_style', { p_player: playerId, p_style: id });
    if (error) return setErr(errorText(error));
    setD({ ...d, current: id });
    refresh();
  };
  return (
    <Card style={{ gap: 8 }}>
      <Label>🎨 Kartendesign</Label>
      <Wrap>
        {d.styles.map((s) => {
          const locked = d.earned < s.min;
          return <Chip key={s.id} label={locked ? `🔒 ${s.label} · ${s.min} P` : s.label} selected={d.current === s.id} onPress={() => (locked ? setErr(`${s.label} schaltest du ab ${s.min} gesammelten Punkten frei – du hast ${d.earned}.`) : pick(s.id))} />;
        })}
      </Wrap>
      {!!err && <T size={12} style={{ color: theme.goldText }}>{err}</T>}
    </Card>
  );
}
