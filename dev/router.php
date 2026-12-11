<?php
// Nur für lokale Tests:  php -S localhost:8080 -t public dev/router.php
// Bildet die Rewrite-Regeln aus public/.htaccess nach.
$root = __DIR__ . '/../public';
$path = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
if (preg_match('~^/(inc|inhalte|data)(/|$)~', $path)) { http_response_code(403); exit('403'); }
$map = [
    '~^/$~' => 'index.php',
    '~^/(impressum|datenschutz|statistik)/?$~' => '$1.php',
    '~^/kontakt/?$~' => 'kontakt.php',
    '~^/tipps/?$~' => 'tipps.php',
    '~^/tipps/feed\.xml$~' => 'feed.php',
    '~^/sitemap\.xml$~' => 'sitemap.php',
];
foreach ($map as $re => $target) {
    if (preg_match($re, $path, $m)) {
        $file = preg_replace($re, $target, $path);
        $_SERVER['SCRIPT_NAME'] = '/' . $file;
        require $root . '/' . $file;
        return true;
    }
}
if (preg_match('~^/tipps/([a-z0-9-]+)/?$~', $path, $m)) { $_GET['slug'] = $m[1]; require $root . '/thema.php'; return true; }
if (is_file($root . $path)) { return false; }
http_response_code(404); require $root . '/404.php'; return true;
