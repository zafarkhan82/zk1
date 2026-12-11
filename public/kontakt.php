<?php
// Verarbeitet das Kontaktformular (Post/Redirect/Get).
require __DIR__ . '/inc/bootstrap.php';

$back = (string)($_POST['zurueck'] ?? '/');
if (!preg_match('~^/[a-z0-9/_-]*$~i', $back)) {
    $back = '/';
}
$redirect = static function () use ($back): void {
    header('Location: ' . $back . '#kontakt', true, 303);
    exit;
};

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    $redirect();
}

$clean = static function (string $k, int $max): string {
    $v = (string)($_POST[$k] ?? '');
    $v = str_replace(["\r\n", "\r", "\0"], ["\n", "\n", ''], $v);
    return trim(mb_substr($v, 0, $max));
};

$in = [
    'anliegen'    => $clean('anliegen', 20),
    'name'        => str_replace("\n", ' ', $clean('name', 120)),
    'email'       => str_replace("\n", '', $clean('email', 200)),
    'telefon'     => str_replace("\n", ' ', $clean('telefon', 60)),
    'objekt'      => str_replace("\n", ' ', $clean('objekt', 200)),
    'nachricht'   => $clean('nachricht', 5000),
    'datenschutz' => !empty($_POST['datenschutz']),
];
$labels = ['frage' => 'Frage zum E-Book', 'bewertung' => 'Bewertung anfragen', 'verkauf' => 'Verkauf in Raten', 'sonstiges' => 'Sonstiges'];
if (!isset($labels[$in['anliegen']])) {
    $in['anliegen'] = 'sonstiges';
}

// Spam-Schutz: Honeypot, Mindest-Ausfüllzeit, Sicherheits-Token, Frequenz
$tooFast = (time() - (int)($_POST['t'] ?? 0)) < 3;
if (!empty($_POST['website']) || $tooFast) {
    flash('kontakt_status', 'ok'); // Bots erhalten keine Hinweise
    $redirect();
}
$errors = [];
if (!csrf_check($_POST['csrf'] ?? null)) {
    $errors[] = 'Die Sitzung ist abgelaufen. Bitte senden Sie das Formular noch einmal.';
}
$_SESSION['kontakt_times'] = array_filter($_SESSION['kontakt_times'] ?? [], static fn($t) => $t > time() - 600);
if (count($_SESSION['kontakt_times']) >= 3) {
    $errors[] = 'Sie haben in kurzer Zeit mehrere Nachrichten gesendet. Bitte warten Sie ein paar Minuten.';
}
if ($in['name'] === '') {
    $errors[] = 'Bitte geben Sie Ihren Namen an.';
}
if (!filter_var($in['email'], FILTER_VALIDATE_EMAIL)) {
    $errors[] = 'Bitte geben Sie eine gültige E-Mail-Adresse an.';
}
if (mb_strlen($in['nachricht']) < 10) {
    $errors[] = 'Bitte schreiben Sie uns eine kurze Nachricht (mindestens 10 Zeichen).';
}
if (!$in['datenschutz']) {
    $errors[] = 'Bitte bestätigen Sie den Hinweis zum Datenschutz.';
}
if ($errors) {
    flash('kontakt_errors', $errors);
    flash('kontakt_old', $in);
    $redirect();
}

$subject = cfg('mail_subject') . ': ' . $labels[$in['anliegen']] . ' – ' . $in['name'];
$body = "Neue Anfrage über eigentumohnebank.de\n"
      . str_repeat('-', 40) . "\n"
      . 'Anliegen:  ' . $labels[$in['anliegen']] . "\n"
      . 'Name:      ' . $in['name'] . "\n"
      . 'E-Mail:    ' . $in['email'] . "\n"
      . 'Telefon:   ' . ($in['telefon'] ?: '–') . "\n"
      . 'Immobilie: ' . ($in['objekt'] ?: '–') . "\n"
      . "\nNachricht:\n" . $in['nachricht'] . "\n\n"
      . str_repeat('-', 40) . "\n"
      . 'Gesendet: ' . date('d.m.Y H:i') . " Uhr\n";

$headers = implode("\r\n", [
    'From: ' . mb_encode_mimeheader((string)cfg('site_name'), 'UTF-8') . ' <' . cfg('mail_from') . '>',
    'Reply-To: ' . $in['email'],
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: 8bit',
    'X-Mailer: eigentumohnebank.de',
]);

$ok = @mail((string)cfg('mail_to'), mb_encode_mimeheader($subject, 'UTF-8'), $body, $headers);

if ($ok) {
    $_SESSION['kontakt_times'][] = time();
    track_event('kontakt_gesendet', $back, ['label' => $in['anliegen']]);
    flash('kontakt_status', 'ok');
} else {
    flash('kontakt_status', 'fail');
    flash('kontakt_old', $in);
}
$redirect();
