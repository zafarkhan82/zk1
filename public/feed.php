<?php
require __DIR__ . '/inc/bootstrap.php';
header('Content-Type: application/rss+xml; charset=utf-8');
$topics = array_slice(eob_topics(), 0, 20);
echo '<?xml version="1.0" encoding="UTF-8"?>', "\n";
?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
  <title>Tipps – <?= e(cfg('site_name')) ?></title>
  <link><?= e(url('/tipps')) ?></link>
  <atom:link href="<?= e(url('/tipps/feed.xml')) ?>" rel="self" type="application/rss+xml"/>
  <description>Praxis-Tipps zu Immobilienkauf und -verkauf ohne Bankkredit.</description>
  <language>de-de</language>
<?php foreach ($topics as $t): ?>
  <item>
    <title><?= e($t['title']) ?></title>
    <link><?= e(url($t['url'])) ?></link>
    <guid><?= e(url($t['url'])) ?></guid>
    <pubDate><?= e(date(DATE_RSS, $t['ts'])) ?></pubDate>
    <description><?= e($t['description']) ?></description>
  </item>
<?php endforeach; ?>
</channel>
</rss>
