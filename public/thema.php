<?php
require __DIR__ . '/inc/bootstrap.php';

$slug  = (string)($_GET['slug'] ?? '');
$topic = eob_topic($slug);
if (!$topic) {
    not_found();
}
$others = array_values(array_filter(eob_topics(), static fn($t) => $t['slug'] !== $topic['slug']));
$others = array_slice($others, 0, (int)cfg('home_cards', 4));

$seo = [
    'title'       => $topic['title'],
    'description' => $topic['description'],
    'path'        => $topic['url'],
    'type'        => 'article',
    'published'   => $topic['ts'],
    'modified'    => max($topic['ts'], $topic['modified']),
    'jsonld'      => [
        ld_article($topic),
        ld_breadcrumbs(['Startseite' => '/', 'Tipps' => '/tipps', $topic['title'] => $topic['url']]),
    ],
];
render('head', ['seo' => $seo, 'bodyClass' => 'topic-page']);
render('nav');
?>
<main id="main">
  <div class="band topic">
    <div class="wrap topic-grid">
      <article class="topic-article">
        <nav class="crumbs" aria-label="Brotkrümelnavigation"><a href="/">Startseite</a> › <a href="/tipps">Tipps</a> › <span><?= e($topic['title']) ?></span></nav>
        <span class="kartei-tab"><?= e($topic['kategorie']) ?></span>
        <h1><?= e($topic['title']) ?></h1>
        <p class="meta"><time datetime="<?= e(date('Y-m-d', $topic['ts'])) ?>"><?= e(date_de($topic['ts'])) ?></time> · <?= (int)$topic['minutes'] ?> Min. Lesezeit</p>
        <div class="prose"><?= $topic['html'] ?></div>
        <p class="disclaimer">Allgemeine Information, keine Rechts-, Steuer- oder Finanzberatung im Einzelfall.</p>
      </article>
      <aside class="topic-aside">
        <div class="aside-box">
          <p class="kicker">Das Praxisbuch</p>
          <p class="aside-title">Eigentum ohne Bank</p>
          <p>11 Alternativen zum Bankkredit, Rechenbeispiele, Steuertipps und Checklisten – auf 68 Seiten.</p>
          <a class="btn b-gold" href="/#kaufen" data-track="cta_kaufen_tipp">E-Book für 27 € ansehen</a>
          <p><a href="/leseprobe.pdf" target="_blank" rel="noopener" data-track="leseprobe_pdf">Kostenlose Leseprobe (PDF)</a></p>
        </div>
      </aside>
    </div>
  </div>

  <?php if ($others): ?>
  <section class="band tipps tipps-more" aria-labelledby="more-h">
    <div class="wrap">
      <h2 id="more-h" class="kartei-h">Weitere Tipps</h2>
      <div class="karteien"><?php foreach ($others as $t) { render('card', ['t' => $t]); } ?></div>
    </div>
  </section>
  <?php endif; ?>

  <section class="band kontakt" id="kontakt" aria-labelledby="kontakt-h">
    <div class="wrap">
      <div>
        <h2 id="kontakt-h">Fragen zu diesem Tipp?</h2>
        <p>Schreiben Sie uns – unverbindlich und kostenlos. Wir helfen Ihnen, die richtigen Fragen an Notar und Steuerberatung zu stellen.</p>
      </div>
      <div class="box"><?php render('kontakt-form', ['return' => $topic['url']]); ?></div>
    </div>
  </section>
</main>
<?php render('footer'); ?>
