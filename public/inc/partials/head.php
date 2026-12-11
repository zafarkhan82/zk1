<?php /** @var array $seo */ ?>
<!DOCTYPE html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#1F5F5B">
<?php seo_head($seo); ?>
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="alternate" type="application/rss+xml" title="Tipps – Eigentum ohne Bank" href="/tipps/feed.xml">
<link rel="stylesheet" href="<?= e(asset('assets/css/main.css')) ?>">
<script src="<?= e(asset('assets/js/main.js')) ?>" defer></script>
</head>
<body class="<?= e($bodyClass ?? '') ?>">
<a class="skip" href="#main">Zum Inhalt springen</a>
