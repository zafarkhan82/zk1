import { LegalPage } from '@/components/legal';

export default function Impressum() {
  return (
    <LegalPage
      title="Impressum"
      stand="Dezember 2026"
      sections={[
        {
          title: 'Angaben gemäß § 5 DDG',
          body: ['[Vor- und Nachname bzw. Firma, Rechtsform]', '[Straße Hausnummer]', '[PLZ Ort]', 'Deutschland'],
        },
        { title: 'Kontakt', body: ['E-Mail: [E-Mail-Adresse]', 'Telefon: [Telefonnummer]'] },
        { title: 'Vertretungsberechtigt', body: ['[Name der vertretungsberechtigten Person – bei Firma oder Verein]'] },
        { title: 'Register und Umsatzsteuer', body: ['[Registergericht und Registernummer, falls vorhanden]', '[Umsatzsteuer-ID nach § 27a UStG, falls vorhanden]'] },
        { title: 'Verantwortlich für den Inhalt nach § 18 Abs. 2 MStV', body: ['[Name, Anschrift wie oben]'] },
        {
          title: 'Verbraucherstreitbeilegung',
          body: ['Wir sind nicht bereit und nicht verpflichtet, an Streitbeilegungsverfahren vor einer Verbraucherschlichtungsstelle teilzunehmen. [prüfen]'],
        },
        {
          title: 'Hinweis zu Vereins- und Wettbewerbsdaten',
          body: [
            'Vereinsnamen, Staffeln und Tabellen werden von Vereins- und Kreis-Admins eingetragen. Go4Pro steht in keiner Verbindung zum DFB oder zu fussball.de. Vereinslogos sind Eigentum der jeweiligen Vereine bzw. Verbände.',
          ],
        },
      ]}
    />
  );
}
