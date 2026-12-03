import { useEffect, useState } from 'react';

import { Card, Label, T } from '@/components/ui';
import { timeAgo } from '@/lib/ratings';
import { supabase } from '@/lib/supabase';

/** Notizen, die Trainer*innen für Eltern und Kind freigegeben haben */
export function FamilyNotes({ playerId }: { playerId: string }) {
  const [list, setList] = useState<{ id: string; body: string; author: string; at: string }[]>([]);
  useEffect(() => {
    supabase.rpc('player_notes_for', { p_player: playerId }).then(({ data }) => setList((data as typeof list) ?? []));
  }, [playerId]);
  if (!list.length) return null;
  return (
    <Card style={{ gap: 8 }}>
      <Label color="primary">💬 Vom Trainer</Label>
      {list.slice(0, 5).map((n) => (
        <T key={n.id} size={14}>
          {n.body}
          <T size={11} color="textSecondary">
            {'  '}– {n.author}, {timeAgo(n.at)}
          </T>
        </T>
      ))}
    </Card>
  );
}
