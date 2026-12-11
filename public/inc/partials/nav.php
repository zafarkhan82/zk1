<?php
/** @var bool $home */
$h = !empty($home) ? '' : '/';
?>
<nav aria-label="Hauptnavigation">
  <a class="logo" href="/"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M4 15 16 5l12 10v13H4z" fill="#E07A5F"/><rect x="13" y="18" width="6" height="10" fill="#1F5F5B"/><circle cx="24" cy="23" r="3.5" fill="none" stroke="#F2B544" stroke-width="2.5"/></svg>Eigentum ohne Bank</a>
  <a class="l" href="/tipps">Tipps</a>
  <a class="l" href="<?= $h ?>#leseprobe">Leseprobe</a>
  <a class="l" href="<?= $h ?>#inhalt">Inhalt</a>
  <a class="l" href="<?= $h ?>#bewertung">Bewertung</a>
  <a class="l" href="<?= $h ?>#kontakt">Kontakt</a>
  <a class="btn b-gold" href="<?= $h ?>#kaufen" data-track="cta_kaufen_nav">E-Book sichern</a>
</nav>
