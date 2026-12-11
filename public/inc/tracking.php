<?php
declare(strict_types=1);

/*
 * Eigene, datensparsame Reichweitenmessung – ohne Drittanbieter.
 * Es wird NUR gemessen, wenn der Besucher im Cookie-Banner "Statistik" erlaubt hat
 * (Cookie eob_consent=stats). Gespeichert werden keine IP-Adressen.
 *
 * Cookies:
 *   EOBSESS      Session (technisch notwendig: Formularschutz, Rückmeldungen)
 *   eob_consent  Ihre Cookie-Entscheidung (technisch notwendig)
 *   eob_vid      Zufällige Besucher-ID für die Statistik (nur mit Einwilligung)
 */

function consent_stats(): bool
{
    return ($_COOKIE['eob_consent'] ?? '') === 'stats';
}

function is_https(): bool
{
    return (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
        || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');
}

function visitor_id(): ?string
{
    if (!consent_stats()) {
        return null;
    }
    $vid = $_COOKIE['eob_vid'] ?? '';
    if (!preg_match('/^[a-f0-9]{24}$/', $vid)) {
        $vid = bin2hex(random_bytes(12));
        if (!headers_sent()) {
            setcookie('eob_vid', $vid, [
                'expires'  => time() + 86400 * (int)cfg('visitor_days', 365),
                'path'     => '/',
                'secure'   => is_https(),
                'httponly' => true,
                'samesite' => 'Lax',
            ]);
        }
        $_COOKIE['eob_vid'] = $vid;
    }
    return $vid;
}

function device_class(string $ua): string
{
    if ($ua === '') {
        return 'unbekannt';
    }
    if (preg_match('/bot|crawl|spider|slurp|preview|headless|lighthouse/i', $ua)) {
        return 'bot';
    }
    if (preg_match('/iPad|Tablet/i', $ua)) {
        return 'tablet';
    }
    return preg_match('/Mobi|Android|iPhone/i', $ua) ? 'mobil' : 'desktop';
}

/** Schreibt ein Ereignis in data/stats-JJJJ-MM.csv – nur mit Einwilligung. */
function track_event(string $type, string $path, array $extra = []): bool
{
    $vid = visitor_id();
    if ($vid === null) {
        return false;
    }
    $dir = (string)cfg('data_dir');
    if (!is_dir($dir) && !@mkdir($dir, 0750, true)) {
        return false;
    }
    if (!is_file($dir . '/.htaccess')) {
        @file_put_contents($dir . '/.htaccess', "Require all denied\n");
    }
    $device = device_class((string)($_SERVER['HTTP_USER_AGENT'] ?? ''));
    if ($device === 'bot') {
        return false;
    }
    $row = [
        date('c'),
        mb_substr($type, 0, 40),
        mb_substr($path, 0, 200),
        mb_substr((string)($extra['ref'] ?? ''), 0, 100),
        mb_substr((string)($extra['utm_source'] ?? ''), 0, 60),
        mb_substr((string)($extra['utm_medium'] ?? ''), 0, 60),
        mb_substr((string)($extra['utm_campaign'] ?? ''), 0, 60),
        mb_substr((string)($extra['label'] ?? ''), 0, 80),
        $vid,
        substr(hash('sha256', session_id() . 'eob'), 0, 16),
        $device,
    ];
    $file = $dir . '/stats-' . date('Y-m') . '.csv';
    $fh = @fopen($file, 'ab');
    if (!$fh) {
        return false;
    }
    flock($fh, LOCK_EX);
    fputcsv($fh, $row, ';', '"', '\\');
    flock($fh, LOCK_UN);
    fclose($fh);
    stats_cleanup($dir);
    return true;
}

/** Löscht Statistik-Dateien, die älter als die Aufbewahrungsfrist sind (max. einmal pro Tag). */
function stats_cleanup(string $dir): void
{
    $marker = $dir . '/.cleanup';
    if (is_file($marker) && filemtime($marker) > time() - 86400) {
        return;
    }
    @touch($marker);
    $limit = date('Y-m', strtotime('-' . (int)cfg('stats_keep_months', 14) . ' months'));
    foreach (glob($dir . '/stats-*.csv') ?: [] as $f) {
        if (preg_match('/stats-(\d{4}-\d{2})\.csv$/', $f, $m) && $m[1] < $limit) {
            @unlink($f);
        }
    }
}

/** Widerruf: Statistik-Cookie serverseitig löschen, wenn keine Einwilligung (mehr) besteht. */
function consent_enforce(): void
{
    if (!consent_stats() && isset($_COOKIE['eob_vid']) && !headers_sent()) {
        setcookie('eob_vid', '', ['expires' => time() - 3600, 'path' => '/', 'secure' => is_https(), 'httponly' => true, 'samesite' => 'Lax']);
        unset($_COOKIE['eob_vid']);
    }
}

const STATS_COLUMNS = ['zeit', 'typ', 'pfad', 'herkunft', 'utm_source', 'utm_medium', 'utm_campaign', 'label', 'besucher', 'sitzung', 'geraet'];
