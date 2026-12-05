import { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';

import { Button, Card, Label, Row, T } from '@/components/ui';
import { useTheme } from '@/hooks/use-theme';

const read = (k: string) => {
  try {
    return Platform.OS === 'web' && typeof localStorage !== 'undefined' ? localStorage.getItem(k) : null;
  } catch {
    return null;
  }
};
const write = (k: string) => {
  try {
    if (Platform.OS === 'web' && typeof localStorage !== 'undefined') localStorage.setItem(k, '1');
  } catch {
    /* privater Modus */
  }
};

/** Einmaliger Hinweis beim ersten Start: die drei wichtigsten Schritte und die Hauptaktion */
export function FirstRun({ id, title, steps, action, onAction }: { id: string; title: string; steps: string[]; action: string; onAction: () => void }) {
  const theme = useTheme();
  const key = 'g4p-firstrun-' + id;
  const [show, setShow] = useState(false);
  useEffect(() => setShow(!read(key)), [key]);
  if (!show) return null;
  const close = () => (write(key), setShow(false));
  return (
    <Card style={{ gap: 10, borderColor: theme.primary, borderWidth: 1.5, backgroundColor: theme.primarySoft }}>
      <Label color="primary">Willkommen bei Go4Pro</Label>
      <T weight="800" size={18}>
        {title}
      </T>
      <View style={{ gap: 6 }}>
        {steps.map((s, i) => (
          <Row key={s} style={{ gap: 10, alignItems: 'flex-start' }}>
            <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: theme.primary, alignItems: 'center', justifyContent: 'center' }}>
              <T size={12} weight="800" style={{ color: theme.primaryText }}>
                {i + 1}
              </T>
            </View>
            <T size={14} style={{ flex: 1 }}>
              {s}
            </T>
          </Row>
        ))}
      </View>
      <Row style={{ gap: 8 }}>
        <Button title={action} onPress={() => (close(), onAction())} style={{ flex: 1 }} />
        <Button title="Verstanden" variant="secondary" onPress={close} />
      </Row>
    </Card>
  );
}
