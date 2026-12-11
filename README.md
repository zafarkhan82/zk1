# EigentumohneBank.de

Website von eigentumohnebank.de, einer Vermittlungsplattform für Immobilienkauf per Mietkauf, Ratenkauf und Verkäuferdarlehen.

## Aufbau
- `public/`: alles, was auf den Webserver kommt (statisches HTML/CSS und `kontakt.php`)
- `.github/workflows/deploy.yml`: bei jedem Push auf `main` per FTPS zu all-inkl hochladen

## Deployment einrichten (einmalig)
1. In KAS die Domain `eigentumohnebank.de` auf das Verzeichnis `/eob/` zeigen lassen und SSL (Let's Encrypt) aktivieren.
2. Im GitHub-Repo unter *Settings → Secrets and variables → Actions* drei Secrets anlegen:
   - `FTP_SERVER`: der FTP-Server aus dem KAS-Info-Button (z. B. `w0xxxxxx.kasserver.com`)
   - `FTP_USERNAME`: der FTP-Nutzer für `/eob/`
   - `FTP_PASSWORD`: das Passwort dieses Nutzers
3. In `public/kontakt.php` die Empfängeradresse prüfen und das Postfach `info@eigentumohnebank.de` in KAS anlegen.
4. Die Platzhalter in `public/impressum.html` und `public/datenschutz.html` ausfüllen (gelb markiert).

Zugangsdaten gehören **niemals** ins Repository.
