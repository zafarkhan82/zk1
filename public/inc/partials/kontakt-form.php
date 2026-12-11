<?php
$old    = flash('kontakt_old') ?? [];
$errors = flash('kontakt_errors') ?? [];
$status = flash('kontakt_status');
$val = static fn(string $k): string => e((string)($old[$k] ?? ''));
$anliegen = (string)($old['anliegen'] ?? ($_GET['anliegen'] ?? 'frage'));
$opts = ['frage' => 'Frage zum E-Book', 'bewertung' => 'Bewertung meiner Immobilie anfragen', 'verkauf' => 'Ich möchte verkaufen (Verkäuferdarlehen, Ratenkauf …)', 'sonstiges' => 'Sonstiges'];
?>
<?php if ($status === 'ok'): ?>
  <div class="alert ok" role="status"><b>Vielen Dank!</b> Ihre Nachricht ist angekommen. Wir melden uns per E-Mail, meist innerhalb von zwei Werktagen.</div>
<?php elseif ($status === 'fail'): ?>
  <div class="alert err" role="alert"><b>Das hat leider nicht geklappt.</b> Bitte versuchen Sie es später noch einmal oder schreiben Sie direkt an <a href="mailto:<?= e(cfg('mail_to')) ?>"><?= e(cfg('mail_to')) ?></a>.</div>
<?php endif; ?>
<?php if ($errors): ?>
  <div class="alert err" role="alert"><b>Bitte prüfen Sie Ihre Angaben:</b><ul><?php foreach ($errors as $er): ?><li><?= e($er) ?></li><?php endforeach; ?></ul></div>
<?php endif; ?>
<form class="kform" method="post" action="/kontakt" novalidate>
  <input type="hidden" name="csrf" value="<?= e(csrf_token()) ?>">
  <input type="hidden" name="t" value="<?= time() ?>">
  <input type="hidden" name="zurueck" value="<?= e($return ?? '/') ?>">
  <div class="hp" aria-hidden="true"><label>Website <input type="text" name="website" tabindex="-1" autocomplete="off"></label></div>

  <label for="k-anliegen">Ihr Anliegen</label>
  <select id="k-anliegen" name="anliegen">
    <?php foreach ($opts as $k => $label): ?>
      <option value="<?= e($k) ?>"<?= $anliegen === $k ? ' selected' : '' ?>><?= e($label) ?></option>
    <?php endforeach; ?>
  </select>

  <div class="row2">
    <div><label for="k-name">Name *</label><input id="k-name" name="name" required maxlength="120" autocomplete="name" value="<?= $val('name') ?>"></div>
    <div><label for="k-email">E-Mail *</label><input id="k-email" name="email" type="email" required maxlength="200" autocomplete="email" value="<?= $val('email') ?>"></div>
  </div>
  <div class="row2">
    <div><label for="k-tel">Telefon (optional)</label><input id="k-tel" name="telefon" type="tel" maxlength="60" autocomplete="tel" value="<?= $val('telefon') ?>"></div>
    <div><label for="k-objekt">Immobilie (optional)</label><input id="k-objekt" name="objekt" maxlength="200" placeholder="z. B. Einfamilienhaus, Offenbach, 140 m²" value="<?= $val('objekt') ?>"></div>
  </div>
  <label for="k-msg">Nachricht *</label>
  <textarea id="k-msg" name="nachricht" rows="5" required maxlength="5000"><?= $val('nachricht') ?></textarea>

  <label class="check"><input type="checkbox" name="datenschutz" value="1" required<?= !empty($old['datenschutz']) ? ' checked' : '' ?>> <span>Ich bin einverstanden, dass meine Angaben zur Beantwortung meiner Anfrage verarbeitet werden. Details in der <a href="/datenschutz#kontakt">Datenschutzerklärung</a>. *</span></label>
  <button class="btn b-gold" type="submit">Nachricht senden</button>
  <p class="small">* Pflichtfelder. Unverbindlich und kostenlos.</p>
</form>
