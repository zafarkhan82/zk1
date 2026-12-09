# zk1

Go4Pro – App für Fußball-Jugendteams (Expo/React Native Web, Supabase). Code in `expo-app/`.

## Feature: Feedback nach dem Spiel

Kurzes Feedback der Spieler*innen nach jedem Spiel – in unter 60 Sekunden, ein Thema pro Bildschirm.

**Ablauf (Spieler*in)** – Fortschritt „Schritt X von 6“, steigt immer:
1. Wie war das Spiel für dich? (1–5 mit Emoji)
2. Wer hat dir geholfen? 1–3 Mitspieler*innen aus dem Kader (eigener Name fehlt, sortiert nach Position, Suche nach Name/#Nummer) – oder „Überspringen“
3. Pro gewählter Person (in Auswahl-Reihenfolge): 1–2 von 10 Stärken
4. Was lief bei dir gut? 1–2 aus derselben Stärken-Liste
5. Woran willst du arbeiten? 1–2 von 6 Themen
6. Optional: Nachricht ans Trainerteam (max. 280 Zeichen)
→ Bestätigung (+10 Punkte beim ersten Mal), Änderungen bis zur Frist möglich; optional zusammengefasstes Lob ohne Namen.

Gesperrte Knöpfe sind gut lesbar (Kontrast ≥ 4,5:1) und nennen den Grund; jeder Schritt zeigt den Datenschutz-Hinweis.

**Zugang:** mit Login (`/feedback/<anfrage>`, Kind oder Eltern für das gewählte Kind) oder persönlicher Link ohne Passwort (`/f/<token>`) – gilt nur für ein Kind und ein Spiel bis zur Frist. Startseite zeigt offene Anfragen. Nach Spielen ersetzt das Feedback das Sterne-Bewerten für Spieler*innen; Trainings werden weiter bewertet.

**Trainer*in** (`/trainer/feedback`, auch über Team-Seite und Trainer-Bereich):
- Anfrage pro Spiel aus dem Kalender (letzte 10 Tage) oder frei anlegen; Frist 24/48/72 Std. (Standard 48)
- Kader automatisch: Aufstellung → anwesend/zugesagt beim Termin → ganzes Team; Position/Nummer anpassbar
- Teilen per WhatsApp, QR-Code, Link; persönliche Links pro Kind
- Rücklauf (wer hat abgegeben, wer nicht), Auswertung (Ø-Gefühl, Top-Stärken, Lob pro Spieler*in, Selbstsicht, Wünsche, Nachrichten)
- Saison je Spieler*in (Team- vs. Selbstsicht, Entwicklungswünsche), Export (JSON) und Löschen
- Intern: Hinweis „noch nie gelobt“; mehrere Teams; Einstellungen für Lob-Anzeige, Frist, Aufbewahrung
- Elterninfo mit Einwilligungstext zum Teilen
- Vereins-Admins bearbeiten Stärken/Themen unter Verein → „Feedback“

**Datenmodell** (`expo-app/supabase/migrations/0044_spiel_feedback.sql`, RLS ohne Policies – Zugriff nur über Server-Funktionen mit Rollenprüfung):
- `feedback_categories` (Standard + pro Verein), `feedback_requests` (Team, Spiel/Termin, Frist, `show_praise`, `retain_until`)
- `feedback_squad`, `feedback_tokens` (persönliche Links), `match_feedback` (ein Eintrag je Spieler*in und Spiel), `match_feedback_praise`
- Aufbewahrung: täglicher Job `feedback_retention()` löscht nach `retain_until` (Standard Saisonende 31.07.)

**Auslösen / Ausprobieren:** In der Demo (`/demo`) gibt es eine feste, immer offene Test-Anfrage für D1 (`0045_feedback_demo.sql`); „Trainer: Coach Marco“ → Trainer-Bereich → „Feedback nach dem Spiel“. Antworten und persönliche Links überstehen den nächtlichen Demo-Reset.

**Tests:**
- `cd expo-app && npm test` – Ablauf-Logik (Fortschritt, Limits, keine Selbstwahl, Reihenfolge, Validierung)
- `expo-app/supabase/tests/spiel_feedback.test.sql` – Server-Regeln und Rollenrechte (läuft in einer Transaktion mit Rollback)

## Emojis

Emojis erscheinen in der Web-App einfarbig, flach und fett (in Textfarbe) statt bunt. Dafür liefert die App eine eigene
kleine Schrift aus: `expo-app/public/fonts/go4pro-emoji.woff2` (Noto Emoji Bold, SIL OFL, verdickt). Sie enthält nur die
Emojis, die im Code und in den Migrationen vorkommen. Wer neue Emojis einbaut, erzeugt sie neu:

    cd expo-app && pip install fonttools brotli skia-pathops && python3 scripts/emoji-font.py

Emojis ohne das Zeichen U+FE0F schreiben (sonst zeigt Chrome die bunte Variante).
