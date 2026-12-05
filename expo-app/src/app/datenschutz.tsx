import { LegalPage } from '@/components/legal';

export default function Datenschutz() {
  return (
    <LegalPage
      title="Datenschutz"
      stand="Dezember 2026"
      sections={[
        {
          title: '1. Verantwortlich',
          body: ['[Name / Firma], [Anschrift], E-Mail: [E-Mail-Adresse]. Datenschutzkontakt: [E-Mail-Adresse für Datenschutz].'],
        },
        {
          title: '2. Worum es geht',
          body: [
            'Go4Pro ist eine App für Fußball-Jugendteams (E- bis A-Jugend). Spieler*innen halten Training fest, bewerten sich nach Begegnungen gegenseitig mit 1 bis 6 Sternen, sammeln dafür Punkte und lösen sie bei Partnern ein. Trainer*innen und Admins verwalten Teams, Vereine und Staffeln.',
            'Wir verwenden keine Werbe-Tracker und keine Cookies zur Analyse. Im Browser speichern wir nur, was für die Anmeldung und Einstellungen nötig ist (Local Storage).',
          ],
        },
        {
          title: '3. Welche Daten wir verarbeiten',
          body: [
            'Konto: E-Mail-Adresse, Anzeigename, gewählte Rolle, optional Profilbild (stark verkleinert, 160 × 160 Pixel).',
            'Spieler*innen: Spitzname (kein voller Name), Jahrgang, Position, optional Profilbild, Team und Rückennummer, Trainingseinträge, Spiele, Zustimmungen der Eltern.',
            'Bewertungen: wer wen in welcher Begegnung mit wie vielen Sternen in welchen Kategorien bewertet hat. Bewertete sehen Namen und Bild der Bewertenden.',
            'Spiel-Feedback: Gefühl nach dem Spiel (1–5), bis zu 3 gelobte Mitspieler*innen mit 1–2 Stärken, 1–2 eigene Stärken und Entwicklungswünsche, optional eine Nachricht (max. 280 Zeichen). Sichtbar nur für das Trainerteam; Mitspieler*innen sehen Lob höchstens zusammengefasst und ohne Namen. Persönliche Links ohne Passwort gelten nur für ein Kind und ein Spiel bis zur Frist. Automatische Löschung zum Saisonende (31.07.) oder früher, Export und Löschung pro Kind über das Trainerteam.',
            'Punkte und Gutscheine: Punktestand, Verlauf, eingelöste Gutscheine mit Prüfcode. Partner sehen beim Prüfen nur den Gutschein, keine Personendaten.',
            'Sponsoring: Gesuche (Text, Team bzw. Spitzname), Angebote von Partnern. Erst wenn ein Angebot angenommen wird, erhält der Partner die E-Mail-Adresse der Person, die das Gesuch eingestellt hat.',
            'Mitteilungen: Wenn du Mitteilungen einschaltest, speichern wir die technische Adresse deines Geräts beim Mitteilungsdienst deines Browsers.',
            'Technik: Fehlermeldungen der App (Meldung, Seite, Browser – keine Inhalte), Zugriffsprotokolle unserer Dienstleister.',
          ],
        },
        {
          title: '4. Zwecke und Rechtsgrundlagen',
          body: [
            'Bereitstellung der App und ihrer Funktionen: Art. 6 Abs. 1 lit. b DSGVO (Nutzungsvertrag).',
            'Kinder unter 16 Jahren: Die Nutzung erfolgt mit Einwilligung der Eltern (Art. 6 Abs. 1 lit. a, Art. 8 DSGVO). Eltern legen das Kind an, erteilen die Zustimmungen und können sie jederzeit widerrufen. Veröffentlichungen (Ranglisten, öffentliche Webseite, Sponsoring-Börse) nur mit gesonderter Zustimmung.',
            'Öffentliche Spieler- und Trainer-Seiten: Einwilligung (Art. 6 Abs. 1 lit. a DSGVO), bei Kindern durch die Eltern. Unter der U14 zeigen wir nur den Anfangsbuchstaben und keinen Verein. Die Seiten werden nicht für Suchmaschinen freigegeben.',
            'Sicherheit, Missbrauchsschutz, Fehlerbehebung: berechtigtes Interesse (Art. 6 Abs. 1 lit. f DSGVO).',
          ],
        },
        {
          title: '5. Wer die Daten sieht',
          body: [
            'Eltern sehen alle Daten ihrer Kinder. Trainer*innen sehen die Daten der Spieler*innen ihrer Teams. Mitspieler*innen und Gegner sehen Spitzname, Rückennummer und – nur mit Zustimmung – das Profilbild. Admins von Verein, Kreis und Verband sehen die Daten, die sie für ihre Aufgabe brauchen.',
          ],
        },
        {
          title: '6. Dienstleister (Auftragsverarbeitung)',
          body: [
            'Supabase Inc. (Datenbank, Anmeldung, Server-Funktionen) – Speicherort: Rechenzentrum in Irland (EU). [Auftragsverarbeitungsvertrag abschließen und hier vermerken]',
            'GitHub Inc. (Auslieferung der Web-App über GitHub Pages), USA – verarbeitet beim Aufruf technische Daten wie die IP-Adresse. Übermittlung auf Grundlage des EU-US Data Privacy Framework bzw. von Standardvertragsklauseln. [prüfen]',
            'E-Mail-Versand: [Anbieter des SMTP-Dienstes, Sitz].',
            'Mitteilungsdienste der Browser-Hersteller (z. B. Apple, Google, Mozilla) – nur wenn du Mitteilungen einschaltest; sie erhalten die verschlüsselte Mitteilung.',
            'Anthropic (KI-Auslesen von Vereinslisten aus Bildern/PDFs) – nur für Admins, nur Vereinsnamen, keine Daten von Spieler*innen.',
          ],
        },
        {
          title: '7. Speicherdauer',
          body: [
            'Wir speichern die Daten, solange das Konto besteht. Einträge werden zur Nachvollziehbarkeit nicht einzeln gelöscht; auf Wunsch anonymisieren wir ein Spielerprofil vollständig (Spitzname, Bild und Zuordnung werden entfernt). Punkte verfallen 12 Monate nach dem Sammeln. Fehlermeldungen löschen wir nach [90 Tagen]. [Speicherfristen prüfen]',
          ],
        },
        {
          title: '8. Deine Rechte',
          body: [
            'Du hast das Recht auf Auskunft, Berichtigung, Löschung bzw. Anonymisierung, Einschränkung, Datenübertragbarkeit und Widerspruch sowie auf Widerruf erteilter Einwilligungen für die Zukunft. Schreib uns an [E-Mail-Adresse für Datenschutz]. Du kannst dich bei einer Datenschutz-Aufsichtsbehörde beschweren, z. B. beim Hessischen Beauftragten für Datenschutz und Informationsfreiheit.',
          ],
        },
        {
          title: '9. Bewertungen und Kinderschutz',
          body: [
            'Bewertungen sind nur innerhalb von 7 Tagen nach einer Begegnung und nur durch Beteiligte möglich. Unfaire Bewertungen können gemeldet und von Trainer*innen ausgeblendet werden. Ausreißer und gegenseitiges Hochbewerten zählen in der Gesamtwertung nur halb. Trainer*innen werden auf Häufungen schlechter Bewertungen hingewiesen.',
          ],
        },
      ]}
    />
  );
}
