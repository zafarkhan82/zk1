<?php
// Interne Statistik-Auswertung. Passwort kommt aus inc/config.local.php
// (wird beim Deployment aus dem GitHub-Secret STATS_PASSWORD erzeugt).
require __DIR__ . '/inc/bootstrap.php';
header('X-Robots-Tag: noindex, nofollow');
header('Cache-Control: no-store');

$hash = (string)cfg('stats_password_hash', '');
if ($hash === '') {
    not_found();
}

if (isset($_GET['logout'])) {
    unset($_SESSION['stats_ok']);
    header('Location: /statistik', true, 303);
    exit;
}

$error = '';
if (empty($_SESSION['stats_ok'])) {
    if ($_SERVER['REQUEST_METHOD'] === 'POST') {
        $_SESSION['stats_tries'] = ($_SESSION['stats_tries'] ?? 0) + 1;
        if ($_SESSION['stats_tries'] > 10) {
            $error = 'Zu viele Versuche. Bitte später erneut versuchen.';
        } elseif (csrf_check($_POST['csrf'] ?? null) && password_verify((string)($_POST['pw'] ?? ''), $hash)) {
            session_regenerate_id(true);
            $_SESSION['stats_ok'] = true;
            $_SESSION['stats_tries'] = 0;
            header('Location: /statistik', true, 303);
            exit;
        } else {
            usleep(500000);
            $error = 'Passwort falsch.';
        }
    }
    render('head', ['seo' => ['title' => 'Statistik', 'path' => '/statistik', 'robots' => 'noindex, nofollow']]);
    ?>
    <main id="main" class="band"><div class="wrap" style="max-width:420px">
      <h1>Statistik</h1>
      <?php if ($error): ?><div class="alert err"><?= e($error) ?></div><?php endif; ?>
      <form method="post" class="kform">
        <input type="hidden" name="csrf" value="<?= e(csrf_token()) ?>">
        <label for="pw">Passwort</label>
        <input id="pw" type="password" name="pw" autocomplete="current-password" required autofocus>
        <button class="btn b-gold" type="submit">Anmelden</button>
      </form>
    </div></main>
    </body></html>
    <?php
    exit;
}

// ---- Auswertung --------------------------------------------------------------
$days  = in_array((int)($_GET['tage'] ?? 30), [7, 30, 90, 365], true) ? (int)($_GET['tage'] ?? 30) : 30;
$since = strtotime('-' . ($days - 1) . ' days 00:00');
$rows  = [];
foreach (glob(cfg('data_dir') . '/stats-*.csv') ?: [] as $f) {
    if (!preg_match('/stats-(\d{4}-\d{2})\.csv$/', $f, $m) || strtotime($m[1] . '-01 +1 month') < $since) {
        continue;
    }
    $fh = fopen($f, 'rb');
    while ($fh && ($r = fgetcsv($fh, 0, ';', '"', '\\')) !== false) {
        if (count($r) < count(STATS_COLUMNS)) {
            continue;
        }
        $r = array_combine(STATS_COLUMNS, array_slice($r, 0, count(STATS_COLUMNS)));
        $ts = strtotime($r['zeit']);
        if ($ts >= $since) {
            $r['ts'] = $ts;
            $rows[] = $r;
        }
    }
    if ($fh) {
        fclose($fh);
    }
}

$pv = array_filter($rows, static fn($r) => $r['typ'] === 'pageview');
$count = static function (array $rows, string $col, int $limit = 10): array {
    $c = [];
    foreach ($rows as $r) {
        $k = $r[$col] !== '' ? $r[$col] : '(direkt / unbekannt)';
        $c[$k] = ($c[$k] ?? 0) + 1;
    }
    arsort($c);
    return array_slice($c, 0, $limit, true);
};
$visitors = count(array_unique(array_column($pv, 'besucher')));
$sessions = count(array_unique(array_column($pv, 'sitzung')));
$events   = $count(array_filter($rows, static fn($r) => $r['typ'] !== 'pageview'), 'typ', 20);
$buy      = $events['kauf_digistore'] ?? 0;
$daily    = [];
for ($d = 0; $d < $days; $d++) {
    $daily[date('Y-m-d', $since + $d * 86400)] = 0;
}
foreach ($pv as $r) {
    $k = date('Y-m-d', $r['ts']);
    if (isset($daily[$k])) {
        $daily[$k]++;
    }
}
$max = max(1, ...array_values($daily));
$campaigns = $count(array_filter($rows, static fn($r) => $r['utm_source'] !== ''), 'utm_source');

render('head', ['seo' => ['title' => 'Statistik', 'path' => '/statistik', 'robots' => 'noindex, nofollow'], 'bodyClass' => 'stats-page']);
$table = static function (string $title, array $data): void { ?>
  <div class="stat-card"><h3><?= e($title) ?></h3>
  <?php if (!$data): ?><p class="small">Noch keine Daten.</p><?php else: ?>
  <table class="tbl"><?php foreach ($data as $k => $v): ?><tr><td><?= e((string)$k) ?></td><td class="num"><?= (int)$v ?></td></tr><?php endforeach; ?></table>
  <?php endif; ?></div>
<?php };
?>
<main id="main" class="band stats">
  <div class="wrap">
    <p><a href="/">← Zur Website</a> · <a href="/statistik?logout=1">Abmelden</a></p>
    <h1>Statistik</h1>
    <p class="small">Nur Besucher, die der Statistik zugestimmt haben. Zeitraum:
      <?php foreach ([7, 30, 90, 365] as $o): ?>
        <a href="?tage=<?= $o ?>"<?= $o === $days ? ' aria-current="true" class="cur"' : '' ?>><?= $o ?> Tage</a>
      <?php endforeach; ?>
    </p>
    <div class="kpis">
      <div><b><?= count($pv) ?></b>Seitenaufrufe</div>
      <div><b><?= $visitors ?></b>Besucher</div>
      <div><b><?= $sessions ?></b>Sitzungen</div>
      <div><b><?= $buy ?></b>Klicks „Kaufen“</div>
      <div><b><?= $visitors ? number_format($buy / $visitors * 100, 1, ',', '.') : '0' ?> %</b>Kauf-Klicks je Besucher</div>
      <div><b><?= (int)($events['kontakt_gesendet'] ?? 0) ?></b>Kontaktanfragen</div>
    </div>
    <div class="chart" aria-label="Seitenaufrufe pro Tag">
      <?php foreach ($daily as $d => $n): ?>
        <span style="height:<?= max(2, (int)round($n / $max * 100)) ?>%" title="<?= e(date('d.m.', strtotime($d))) ?>: <?= $n ?>"></span>
      <?php endforeach; ?>
    </div>
    <div class="stat-grid">
      <?php
      $table('Beliebteste Seiten', $count($pv, 'pfad'));
      $table('Herkunft', $count($pv, 'herkunft'));
      $table('Ereignisse (Klicks)', $events);
      $table('Kampagnen (utm_source)', $campaigns);
      $table('Geräte', $count($pv, 'geraet'));
      ?>
    </div>
  </div>
</main>
</body></html>
