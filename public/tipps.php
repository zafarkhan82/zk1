<?php
require __DIR__ . '/inc/bootstrap.php';
$topics = eob_topics();
$seo = [
    'title'       => 'Tipps: Immobilie kaufen und verkaufen ohne Bankkredit',
    'description' => 'Praxis-Tipps zu Verkäuferdarlehen, Ratenkauf, Mietkauf, Bewertung, Grundbuch und Steuern – für Käufer und Verkäufer von Immobilien.',
    'path'        => '/tipps',
    'jsonld'      => [
        ld_breadcrumbs(['Startseite' => '/', 'Tipps' => '/tipps']),
        [
            '@context' => 'https://schema.org',
            '@type'    => 'ItemList',
            'itemListElement' => array_map(static fn($t, $i) => ['@type' => 'ListItem', 'position' => $i + 1, 'url' => url($t['url']), 'name' => $t['title']], $topics, array_keys($topics)),
        ],
    ],
];
render('head', ['seo' => $seo, 'bodyClass' => 'tipps-page']);
render('nav');
?>
<main id="main">
  <section class="band tipps">
    <div class="wrap">
      <nav class="crumbs" aria-label="Brotkrümelnavigation"><a href="/">Startseite</a> › <span>Tipps</span></nav>
      <h1>Tipps für Käufer und Verkäufer</h1>
      <p class="lead">Kurz erklärt: Wie Immobilienkauf und -verkauf ohne Bankkredit funktionieren – und worauf Sie achten sollten.</p>
      <?php if ($topics): ?>
        <div class="karteien"><?php foreach ($topics as $t) { render('card', ['t' => $t]); } ?></div>
      <?php else: ?>
        <p>Noch keine Tipps veröffentlicht.</p>
      <?php endif; ?>
    </div>
  </section>
</main>
<?php render('footer'); ?>
