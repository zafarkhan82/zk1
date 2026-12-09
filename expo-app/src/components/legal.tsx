import { Text, View } from 'react-native';

import { Card, H, Screen, T } from '@/components/ui';
import { Font } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export interface LegalSection {
  title: string;
  body: string[];
}

/** Rechtstext-Seite. Platzhalter in [eckigen Klammern] sind farbig markiert. */
export function LegalPage({ title, stand, sections }: { title: string; stand: string; sections: LegalSection[] }) {
  const theme = useTheme();
  const render = (s: string) =>
    s.split(/(\[[^\]]+\])/g).map((part, i) =>
      part.startsWith('[') ? (
        <Text key={i} style={{ color: theme.goldText, fontFamily: Font.bold }}>
          {part}
        </Text>
      ) : (
        part
      ),
    );
  return (
    <Screen>
      <H size={38}>{title}</H>
      <Card style={{ borderColor: theme.gold, borderWidth: 1 }}>
        <T size={13}>
          Entwurf, Stand {stand}. Vor dem echten Betrieb bitte rechtlich prüfen lassen und alle gelb markierten Angaben ausfüllen.
        </T>
      </Card>
      {sections.map((s) => (
        <View key={s.title} style={{ gap: 6 }}>
          <T weight="800" size={17}>
            {s.title}
          </T>
          {s.body.map((p, i) => (
            <Text key={i} style={{ color: theme.text, fontFamily: Font.body, fontSize: 14, lineHeight: 21 }}>
              {render(p)}
            </Text>
          ))}
        </View>
      ))}
    </Screen>
  );
}
