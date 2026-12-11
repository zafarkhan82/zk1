# EigentumohneBank.de

Website zum E-Book „Eigentum ohne Bank“ (Verkauf über Digistore24), PHP, ohne Datenbank, gehostet bei all-inkl.

## Neuen Tipp veröffentlichen
1. `public/inhalte/_vorlage.html` kopieren und umbenennen in `JJJJ-MM-TT-kurzer-titel.html`
   (z. B. `2027-01-15-leibrente-erklaert.html` → erscheint unter `/tipps/leibrente-erklaert`).
2. Titel, `description`, `kategorie` und den Text im `<article>` ausfüllen.
3. Auf `main` committen. Der Upload läuft automatisch.

Der **neueste** Tipp steht automatisch als „Aktueller Tipp“ auf der Startseite, die **vier nächstälteren**
erscheinen als Karteikarten darunter. Alle Tipps stehen unter `/tipps`, in der Sitemap und im RSS-Feed.
Dateien, die mit `_` beginnen, sind Entwürfe und werden nicht veröffentlicht.
Mehrere Tipps am selben Tag? Mit `<meta name="datum" content="2027-01-15 14:00">` die Reihenfolge festlegen.

## Aufbau
```
public/                      → wird per FTPS nach /eob/ hochgeladen
  index.php                  Startseite (Verkaufsseite + aktueller Tipp + Karteikarten)
  tipps.php, thema.php       Tipp-Übersicht und einzelner Tipp (/tipps, /tipps/<adresse>)
  impressum.php, datenschutz.php
  kontakt.php                Kontaktformular (Versand per mail(), CSRF, Honeypot, Zeitsperre)
  track.php, statistik.php   eigene Statistik (nur mit Einwilligung) und Auswertung
  sitemap.php, feed.php      /sitemap.xml und /tipps/feed.xml
  inhalte/                   Tipps als HTML-Dateien (vom Web aus gesperrt)
  inc/                       Konfiguration, Logik, Layout-Bausteine (vom Web aus gesperrt)
  assets/css, assets/js      Styles und Skripte, getrennt vom Inhalt
  data/                      entsteht auf dem Server: Statistik-Rohdaten (gesperrt, nicht im Git)
dev/router.php               lokale Vorschau: php -S localhost:8080 -t public dev/router.php
```

Einstellungen wie E-Mail-Empfänger, Preis und Checkout-Link stehen in `public/inc/config.php`.

## Cookies, Sitzungen, Statistik
- `EOBSESS` (Sitzung) und `eob_consent` (Cookie-Entscheidung) sind technisch notwendig.
- `eob_vid` und jede Messung gibt es **nur nach Einwilligung** im Cookie-Banner. Keine Drittanbieter, keine IP-Adressen,
  Rohdaten werden nach 14 Monaten gelöscht.
- Gemessen werden Seitenaufrufe, Herkunft, utm-Parameter und Klicks auf Elemente mit `data-track="…"`
  (Kaufen, Leseprobe, Bewertung) sowie gesendete Kontaktanfragen.
- Auswertung unter `/statistik`. Dafür das GitHub-Secret `STATS_PASSWORD` anlegen. Ohne dieses Secret ist die Seite deaktiviert.

## Deployment (einmalig eingerichtet)
GitHub-Secrets: `FTP_SERVER`, `FTP_USERNAME`, `FTP_PASSWORD`, optional `STATS_PASSWORD`.
Jeder Push auf `main` prüft die PHP-Syntax und spiegelt `public/` per FTPS nach `/eob/`. Dabei werden alte Dateien
auf dem Server gelöscht, außer `data/`.
Zugangsdaten gehören **niemals** ins Repository.
