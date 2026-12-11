<?php
require __DIR__ . '/inc/bootstrap.php';
header('Content-Type: application/xml; charset=utf-8');
$topics = eob_topics();
$newest = $topics ? max(array_map(static fn($t) => max($t['ts'], $t['modified']), $topics)) : filemtime(__DIR__ . '/index.php');
$urls = [
    ['/', max($newest, filemtime(__DIR__ . '/index.php')), '1.0'],
    ['/tipps', $newest, '0.8'],
];
foreach ($topics as $t) {
    $urls[] = [$t['url'], max($t['ts'], $t['modified']), '0.7'];
}
echo '<?xml version="1.0" encoding="UTF-8"?>', "\n";
echo '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">', "\n";
foreach ($urls as [$path, $ts, $prio]) {
    echo '  <url><loc>', e(url($path)), '</loc><lastmod>', date('Y-m-d', (int)$ts), '</lastmod><priority>', $prio, "</priority></url>\n";
}
echo "</urlset>\n";
