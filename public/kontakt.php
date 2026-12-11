<?php
// Kontaktformular-Handler für all-inkl (PHP mail()).
// Empfängeradresse hier anpassen:
const EMPFAENGER = 'info@eigentumohnebank.de';
const ABSENDER   = 'noreply@eigentumohnebank.de'; // muss eine Adresse der eigenen Domain sein

function clean(string $key, int $max): string {
    $v = trim((string)($_POST[$key] ?? ''));
    $v = str_replace(["\r", "\0"], '', $v);
    return mb_substr($v, 0, $max);
}

function antwort(bool $ok, string $text): void {
    http_response_code($ok ? 200 : 400);
    $titel = $ok ? 'Vielen Dank!' : 'Das hat leider nicht geklappt';
    echo '<!DOCTYPE html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
       . '<title>' . $titel . '</title><link rel="stylesheet" href="assets/style.css"></head><body>'
       . '<div class="wrap" style="padding:80px 20px"><h1>' . $titel . '</h1><p>' . htmlspecialchars($text) . '</p>'
       . '<p><a class="btn" href="./">Zurück zur Startseite</a></p></div></body></html>';
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    header('Location: ./#kontakt');
    exit;
}

// Honeypot: Bots füllen das versteckte Feld aus.
if (!empty($_POST['website'])) {
    antwort(true, 'Ihre Anfrage ist eingegangen.');
}

$rolle     = clean('rolle', 20);
$name      = clean('name', 120);
$email     = clean('email', 200);
$telefon   = clean('telefon', 60);
$region    = clean('region', 120);
$nachricht = clean('nachricht', 4000);

if ($name === '' || !filter_var($email, FILTER_VALIDATE_EMAIL) || empty($_POST['dsgvo'])) {
    antwort(false, 'Bitte Name, eine gültige E-Mail-Adresse und die Zustimmung zur Datenschutzerklärung angeben.');
}
if (!in_array($rolle, ['kaufen', 'verkaufen', 'sonstiges'], true)) {
    $rolle = 'sonstiges';
}

$name = str_replace("\n", ' ', $name);
$betreff = '=?UTF-8?B?' . base64_encode("Neue Anfrage ($rolle): $name") . '?=';
$body = "Rolle: $rolle\nName: $name\nE-Mail: $email\nTelefon: $telefon\nRegion: $region\n\nNachricht:\n$nachricht\n\n"
      . "Zeit: " . date('Y-m-d H:i:s') . "\n";
$headers = "From: " . ABSENDER . "\r\nReply-To: $email\r\nContent-Type: text/plain; charset=UTF-8\r\n";

if (@mail(EMPFAENGER, $betreff, $body, $headers, '-f' . ABSENDER)) {
    antwort(true, 'Ihre Anfrage ist eingegangen. Wir melden uns innerhalb von zwei Werktagen.');
}
antwort(false, 'Die Nachricht konnte nicht gesendet werden. Bitte versuchen Sie es später erneut oder schreiben Sie direkt an ' . EMPFAENGER . '.');
