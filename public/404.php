<?php
if (!defined('EOB')) {
    require __DIR__ . '/inc/bootstrap.php';
    http_response_code(404);
}
$seo = ['title' => 'Seite nicht gefunden', 'path' => '/404', 'robots' => 'noindex, follow'];
render('head', ['seo' => $seo]);
render('nav');
$latest = array_slice(eob_topics(), 0, 4);
?>
<main id="main" class="band">
  <div class="wrap">
    <h1>Diese Seite gibt es nicht (mehr)</h1>
    <p>Vielleicht hilft Ihnen einer dieser Links weiter:</p>
    <p><a class="btn b-gold" href="/">Zur Startseite</a> <a class="btn b-teal" href="/tipps">Alle Tipps</a></p>
    <?php if ($latest): ?><div class="karteien" style="margin-top:32px"><?php foreach ($latest as $t) { render('card', ['t' => $t]); } ?></div><?php endif; ?>
  </div>
</main>
<?php render('footer'); ?>
