# EigentumohneBank.de

Verkaufsseite für das E-Book „Eigentum ohne Bank“ (Verkauf über Digistore24).

## Aufbau
- `public/`: alles, was auf den Webserver kommt (statisches HTML, Leseprobe-PDF, Favicon)
- `.github/workflows/deploy.yml`: bei jedem Push auf `main` per FTPS zu all-inkl hochladen

## Deployment einrichten (einmalig)
1. In KAS die Domain `eigentumohnebank.de` auf das Verzeichnis `/eob/` zeigen lassen und SSL (Let's Encrypt) aktivieren.
2. Im GitHub-Repo unter *Settings → Secrets and variables → Actions* drei Secrets anlegen:
   - `FTP_SERVER`: der FTP-Server aus dem KAS-Info-Button (z. B. `w0xxxxxx.kasserver.com`)
   - `FTP_USERNAME`: der FTP-Nutzer für `/eob/`
   - `FTP_PASSWORD`: das Passwort dieses Nutzers

Zugangsdaten gehören **niemals** ins Repository.

## Leseprobe neu erzeugen
Text in `quellen/leseprobe.html` ändern, dann `node quellen/pdf-erzeugen.js` ausführen. Das Skript schreibt `public/leseprobe.pdf` (benötigt Playwright).
