<?php /** @var array $t */ ?>
<article class="kartei">
  <span class="kartei-tab"><?= e($t['kategorie']) ?></span>
  <h3><a href="<?= e($t['url']) ?>"><?= e($t['title']) ?></a></h3>
  <p><?= e($t['description']) ?></p>
  <p class="meta"><time datetime="<?= e(date('Y-m-d', $t['ts'])) ?>"><?= e(date_de($t['ts'])) ?></time> · <?= (int)$t['minutes'] ?> Min. Lesezeit</p>
  <a class="more" href="<?= e($t['url']) ?>" aria-label="Weiterlesen: <?= e($t['title']) ?>">Weiterlesen →</a>
</article>
