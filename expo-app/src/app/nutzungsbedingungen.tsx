import { LegalPage } from '@/components/legal';

export default function Nutzungsbedingungen() {
  return (
    <LegalPage
      title="Nutzungsbedingungen"
      stand="Dezember 2026"
      sections={[
        { title: '1. Anbieter', body: ['Go4Pro wird angeboten von [Name / Firma, Anschrift] („wir“).'] },
        {
          title: '2. Wer Go4Pro nutzen darf',
          body: [
            'Erwachsene legen ein eigenes Konto an. Kinder unter 16 Jahren nutzen Go4Pro nur über ein Elternkonto bzw. mit einem Zugang, den die Eltern einrichten. Rollen als Trainer*in oder Admin erhalten nur Erwachsene, und nur nach Freigabe durch Verein bzw. Verband.',
          ],
        },
        {
          title: '3. Fair bewerten',
          body: [
            'Bewertungen sollen ehrlich, fair und respektvoll sein. Beleidigungen, Absprachen zum gegenseitigen Hochbewerten und Racheaktionen sind nicht erlaubt. Wir und die Trainer*innen können Bewertungen ausblenden und Konten bei Verstößen sperren.',
          ],
        },
        {
          title: '4. Punkte und Gutscheine',
          body: [
            'Punkte gibt es fürs Bewerten (10 Punkte, höchstens 10 Bewertungen pro Tag). Punkte haben keinen Geldwert, sind nicht übertragbar und verfallen 12 Monate nach dem Sammeln. Gutscheine stellen unsere Partner bereit; für Einlösung und Leistung ist allein der Partner verantwortlich. Kinder unter 16 mit eigenem Zugang lösen nur mit Freigabe der Eltern ein.',
          ],
        },
        {
          title: '5. Partner und Sponsoring',
          body: [
            'Partner registrieren sich und werden von uns geprüft. Nicht zugelassen sind Angebote zu Alkohol, Tabak, Glücksspiel, Energy-Drinks oder sonst für Kinder ungeeigneten Produkten. Sponsoring-Vereinbarungen schließen die Beteiligten direkt miteinander; Go4Pro vermittelt nur den Kontakt. [Regelungen für Sponsoring Minderjähriger prüfen]',
          ],
        },
        {
          title: '6. Premium',
          body: ['Premium-Funktionen sind kostenpflichtig: [Preis, Laufzeit, Kündigung, Widerrufsrecht und Zahlungsweise ergänzen].'],
        },
        {
          title: '7. Haftung',
          body: ['Wir haften unbeschränkt bei Vorsatz und grober Fahrlässigkeit sowie nach dem Produkthaftungsgesetz; im Übrigen [Haftungsregelung prüfen].'],
        },
        { title: '8. Änderungen', body: ['Wir können diese Bedingungen mit angemessener Ankündigung anpassen. [Verfahren prüfen]'] },
      ]}
    />
  );
}
