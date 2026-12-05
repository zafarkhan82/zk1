import { useCallback, useEffect, useState } from 'react';
import { Linking, Pressable, View } from 'react-native';

import { Button, Card, Field, Label, Row, T } from '@/components/ui';
import { useTheme } from '@/hooks/use-theme';
import { errorText, supabase } from '@/lib/supabase';

interface Video {
  id: string;
  url: string;
  title: string;
  approved: boolean;
  can_approve: boolean;
  can_remove?: boolean;
}

/** Highlight-Videos: nur Links (YouTube, Vimeo, Instagram, TikTok), bei Kindern erst nach Freigabe der Eltern sichtbar */
export function HighlightVideos({ playerId }: { playerId: string }) {
  const theme = useTheme();
  const [list, setList] = useState<Video[]>([]);
  const [adding, setAdding] = useState(false);
  const [url, setUrl] = useState('');
  const [title, setTitle] = useState('');
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const load = useCallback(async () => {
    const { data } = await supabase.rpc('player_videos_for', { p_player: playerId });
    setList((data as Video[]) ?? []);
  }, [playerId]);
  useEffect(() => {
    load();
  }, [load]);
  const add = async () => {
    setMsg(null);
    const { data, error } = await supabase.rpc('add_video', { p_player: playerId, p_url: url, p_title: title });
    if (error) return setMsg({ text: errorText(error), ok: false });
    setMsg({ text: (data as { needs_parent: boolean }).needs_parent ? 'Gespeichert! Sichtbar wird das Video, sobald deine Eltern zustimmen.' : 'Video hinzugefügt.', ok: true });
    setUrl('');
    setTitle('');
    setAdding(false);
    load();
  };
  const review = async (id: string, accept: boolean) => {
    await supabase.rpc('review_video', { p_video: id, p_accept: accept });
    load();
  };
  return (
    <Card style={{ gap: 8 }}>
      <Label>🎬 Highlight-Videos</Label>
      {list.length === 0 && !adding && <T size={13} color="textSecondary">Deine besten Szenen als Link – zum Beispiel von YouTube. Wir speichern nur den Link.</T>}
      {list.map((v) => (
        <View key={v.id} style={{ gap: 6, padding: 10, borderRadius: 12, backgroundColor: theme.backgroundSelected }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Pressable accessibilityRole="link" onPress={() => Linking.openURL(v.url)} style={{ flex: 1 }}>
              <T weight="700" color="primary">
                ▶ {v.title}
              </T>
            </Pressable>
            <T size={11} weight="800" color={v.approved ? 'success' : 'goldText'}>
              {v.approved ? 'FREIGEGEBEN' : 'WARTET AUF ELTERN'}
            </T>
          </Row>
          {!v.approved && v.can_approve && (
            <Row style={{ gap: 8 }}>
              <Button title="Freigeben" style={{ flex: 1, minHeight: 34 }} onPress={() => review(v.id, true)} />
              <Button title="Ablehnen" variant="secondary" style={{ flex: 1, minHeight: 34 }} onPress={() => review(v.id, false)} />
            </Row>
          )}
          {!v.can_approve && v.can_remove && (
            <Pressable accessibilityRole="button" onPress={async () => (await supabase.rpc('remove_video', { p_video: v.id }), load())} style={{ minHeight: 36, justifyContent: 'center' }}>
              <T size={12} color="textSecondary">
                Entfernen
              </T>
            </Pressable>
          )}
          {v.approved && v.can_approve && (
            <Pressable accessibilityRole="button" onPress={() => review(v.id, false)}>
              <T size={12} color="textSecondary">
                Entfernen
              </T>
            </Pressable>
          )}
        </View>
      ))}
      {adding ? (
        <>
          <Field label="Link (YouTube, Vimeo, Instagram, TikTok)" value={url} onChangeText={setUrl} autoCapitalize="none" keyboardType="url" placeholder="https://youtu.be/…" />
          <Field label="Titel" value={title} onChangeText={setTitle} maxLength={80} placeholder="Mein Tor gegen Bürgel" />
          <T size={11} color="textSecondary">Bitte keine Videos, auf denen andere Kinder ohne deren Erlaubnis gut zu erkennen sind. Bei Kindern werden Videos erst sichtbar, wenn die Eltern zustimmen.</T>
          {!!url.trim() && !/^https:\/\/(www\.|m\.)?(youtube\.com|youtu\.be|vimeo\.com|instagram\.com|tiktok\.com)\//.test(url.trim()) && (
            <T size={12} style={{ color: theme.danger }}>Bitte einen Link von YouTube, Vimeo, Instagram oder TikTok einfügen (beginnt mit https://).</T>
          )}
          {!!url.trim() && title.trim().length < 2 && <T size={12} style={{ color: theme.goldText }}>Gib dem Video noch einen Titel.</T>}
          <Row style={{ gap: 8 }}>
            <Button title="Speichern" disabled={!/^https:\/\//.test(url.trim()) || title.trim().length < 2} onPress={add} style={{ flex: 1 }} />
            <Button title="Abbrechen" variant="secondary" onPress={() => setAdding(false)} />
          </Row>
        </>
      ) : (
        <Button title="+ Video-Link" variant="secondary" onPress={() => setAdding(true)} />
      )}
      {msg && <T size={12} style={{ color: msg.ok ? theme.success : theme.danger }}>{msg.text}</T>}
    </Card>
  );
}
