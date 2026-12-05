# Verzeichnis von Verarbeitungstätigkeiten (Art. 30 DSGVO) – ENTWURF

> Entwurf, Stand Dezember 2026. Vor Betriebsstart rechtlich prüfen lassen. Platzhalter in [eckigen Klammern] ausfüllen.

**Verantwortlicher:** [Name / Firma, Anschrift, E-Mail]  
**Datenschutzkontakt:** [E-Mail]

| Nr. | Verarbeitung | Betroffene | Datenkategorien | Zweck | Rechtsgrundlage | Empfänger | Löschung |
|---|---|---|---|---|---|---|---|
| 1 | Konto und Anmeldung | Eltern, Spieler*innen ab 16, Trainer*innen, Admins, Partner | E-Mail, Anzeigename, Rolle, Profilbild | Nutzung der App | Art. 6 (1) b | Supabase (EU, Irland) | mit Kontolöschung |
| 2 | Spielerprofil | Kinder und Jugendliche (E- bis A-Jugend) | Spitzname, Jahrgang, Position, Bild, Team, Rückennummer, Zustimmungen | Training, Bewertungen, Wertung | Art. 6 (1) a, Art. 8 (Eltern) | Eltern, Trainer*innen des Teams, Mitspieler*innen | Anonymisierung auf Wunsch |
| 3 | Bewertungen | Spieler*innen, Bewertende | Sterne je Kategorie, Bewerter*in, Begegnung, Zeitpunkt | Feedback, Gesamtwertung | Art. 6 (1) a/b | Bewertete (inkl. Eltern), Trainer*innen | 180 Tage in Wertung; Speicherung [Frist festlegen] |
| 4 | Training und Spiele | Spieler*innen | Übungen, Leistungen, Einsätze | Entwicklung, Wertung | Art. 6 (1) a/b | Eltern, Trainer*innen | [Frist festlegen] |
| 5 | Punkte und Gutscheine | Spieler*innen, Trainer*innen | Punktestand, Einlösungen, Prüfcode | Belohnung | Art. 6 (1) b | Partner (nur Gutschein/Prüfcode, keine Person) | Punkte verfallen nach 12 Monaten |
| 6 | Sponsoring-Börse | Teams, Spieler*innen (mit Zustimmung) | Gesuchstext, Spitzname/Team, Wertung; E-Mail nach Annahme | Vermittlung von Sponsoren | Art. 6 (1) a | freigegebene Partner | Gesuch beenden |
| 7 | Öffentliche Seiten | Spieler*innen (mit Zustimmung der Eltern), Trainer*innen | Spitzname (U14 gekürzt), Bild, Texte, Werte | Selbstdarstellung | Art. 6 (1) a | Öffentlichkeit (noindex) | bei Widerruf offline |
| 8 | Partnerverwaltung | Ansprechpartner der Partner | Firmenname, Kontakt-E-Mail, Logo | Gutscheine, Sponsoring | Art. 6 (1) b | Go4Pro-Admins | mit Vertragsende |
| 9 | Admin-Einladungen | eingeladene Personen | Name, E-Mail | Double-Opt-In für Rollen | Art. 6 (1) b/f | E-Mail-Dienst [Anbieter] | nach Ablauf/Annahme [Frist] |
| 10 | Mitteilungen (Push) | Nutzer*innen mit Einwilligung | Geräte-Endpunkt | Benachrichtigungen | Art. 6 (1) a | Push-Dienste der Browser | bei Abmeldung |
| 11 | Fehlerprotokoll | alle Nutzer*innen | Fehlermeldung, Seite, Browser, ggf. Konto-ID | Fehlerbehebung | Art. 6 (1) f | Go4Pro-Admins | [90 Tage] |
| 12 | KI-Import von Vereinslisten | Admins | Bilder/PDFs von Vereinslisten (keine Kinderdaten) | Vereine anlegen | Art. 6 (1) f | Anthropic | keine Speicherung beim Anbieter [prüfen] |

## Technische und organisatorische Maßnahmen (Auszug)
- Zeilenbasierte Zugriffsrechte (Row Level Security) auf allen Tabellen, Zugriff nur über geprüfte Datenbankfunktionen
- Eltern-Zustimmungen für Kinder unter 16; Kinder können Jahrgang und Zustimmungen nicht selbst ändern
- Admin-Rollen nur per Double-Opt-In-Einladung; Protokollierung (audit_log)
- Profilbilder stark verkleinert; keine vollen Namen von Kindern
- Verschlüsselte Übertragung (HTTPS), Datenbank in der EU
- [Backups und Wiederherstellung: Supabase-Tarif mit Point-in-Time-Recovery prüfen]

## Offene Punkte
- [ ] Auftragsverarbeitungsverträge: Supabase, E-Mail-Anbieter, GitHub
- [ ] Datenschutz-Folgenabschätzung (Art. 35) – wegen Bewertungen von Kindern voraussichtlich erforderlich
- [ ] Speicherfristen festlegen
- [ ] Lizenz für Spielplan- und Tabellendaten (DFB/Sportmedia)
