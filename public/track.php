<?php
// Empfängt Statistik-Ereignisse von assets/js/main.js (navigator.sendBeacon).
// Ohne Einwilligung (Cookie eob_consent=stats) wird nichts gespeichert.
require __DIR__ . '/inc/bootstrap.php';

header('Cache-Control: no-store');
if ($_SERVER['REQUEST_METHOD'] !== 'POST' || !consent_stats()) {
    http_response_code(204);
    exit;
}

$raw = (string)file_get_contents('php://input', false, null, 0, 4096);
$d = json_decode($raw, true);
if (!is_array($d)) {
    http_response_code(400);
    exit;
}

$type = preg_replace('/[^a-z0-9_]/', '', strtolower((string)($d['type'] ?? 'pageview')));
$path = (string)($d['path'] ?? '/');
if (!preg_match('~^/[^\s]*$~', $path)) {
    $path = '/';
}
$path = (string)strtok($path, '?#');

$ref = '';
if (!empty($d['ref'])) {
    $host = parse_url((string)$d['ref'], PHP_URL_HOST) ?: '';
    $own  = parse_url((string)cfg('base_url'), PHP_URL_HOST);
    $cur  = (string)($_SERVER['HTTP_HOST'] ?? '');
    if ($host && !in_array($host, [$own, 'www.' . $own, $cur], true)) {
        $ref = $host;
    }
}
$clip = static fn($v) => preg_replace('/[^\w .\-]/u', '', mb_substr((string)$v, 0, 60));

track_event($type ?: 'pageview', $path, [
    'ref'          => $ref,
    'utm_source'   => $clip($d['utm_source'] ?? ''),
    'utm_medium'   => $clip($d['utm_medium'] ?? ''),
    'utm_campaign' => $clip($d['utm_campaign'] ?? ''),
    'label'        => $clip($d['label'] ?? ''),
]);
http_response_code(204);
