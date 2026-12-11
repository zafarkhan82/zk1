<?php
declare(strict_types=1);

/**
 * Gibt alle SEO-relevanten Tags für den <head> aus.
 * $p: title, description, path, robots, type (website|article), published, modified, jsonld (array von Objekten)
 */
function seo_head(array $p): void
{
    $site  = (string)cfg('site_name');
    $title = $p['title'] ?? $site;
    $full  = (mb_strpos($title, $site) !== false) ? $title : $title . ' | ' . $site;
    $desc  = $p['description'] ?? (string)cfg('default_desc');
    $canon = url($p['path'] ?? '/');
    $img   = url((string)cfg('og_image'));
    $type  = $p['type'] ?? 'website';
    ?>
<title><?= e($full) ?></title>
<meta name="description" content="<?= e($desc) ?>">
<meta name="robots" content="<?= e($p['robots'] ?? 'index, follow, max-image-preview:large') ?>">
<link rel="canonical" href="<?= e($canon) ?>">
<meta property="og:site_name" content="<?= e($site) ?>">
<meta property="og:locale" content="de_DE">
<meta property="og:type" content="<?= e($type) ?>">
<meta property="og:title" content="<?= e($title) ?>">
<meta property="og:description" content="<?= e($desc) ?>">
<meta property="og:url" content="<?= e($canon) ?>">
<meta property="og:image" content="<?= e($img) ?>">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<?php if (!empty($p['published'])): ?>
<meta property="article:published_time" content="<?= e(date('c', (int)$p['published'])) ?>">
<meta property="article:modified_time" content="<?= e(date('c', (int)($p['modified'] ?? $p['published']))) ?>">
<?php endif; ?>
<?php foreach ($p['jsonld'] ?? [] as $obj): ?>
<script type="application/ld+json"><?= json_encode($obj, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG) ?></script>
<?php endforeach;
}

function ld_organization(): array
{
    return [
        '@context' => 'https://schema.org',
        '@type'    => 'WebSite',
        'name'     => cfg('site_name'),
        'url'      => url('/'),
        'inLanguage' => 'de-DE',
        'publisher' => ['@type' => 'Person', 'name' => cfg('author')],
    ];
}

function ld_book(): array
{
    return [
        '@context'    => 'https://schema.org',
        '@type'       => 'Book',
        'name'        => 'Eigentum ohne Bank',
        'alternateName' => 'Eigentum ohne Bank – Alternativen zum Bankkredit für Käufer und Verkäufer',
        'description' => cfg('default_desc'),
        'author'      => ['@type' => 'Person', 'name' => cfg('author')],
        'inLanguage'  => 'de',
        'bookFormat'  => 'https://schema.org/EBook',
        'numberOfPages' => 68,
        'image'       => url((string)cfg('og_image')),
        'url'         => url('/'),
        'offers'      => [
            '@type'         => 'Offer',
            'price'         => cfg('price'),
            'priceCurrency' => cfg('currency'),
            'availability'  => 'https://schema.org/InStock',
            'url'           => cfg('checkout_url'),
        ],
    ];
}

function ld_faq(array $qa): array
{
    return [
        '@context'   => 'https://schema.org',
        '@type'      => 'FAQPage',
        'mainEntity' => array_map(static fn($q, $a) => [
            '@type' => 'Question',
            'name'  => $q,
            'acceptedAnswer' => ['@type' => 'Answer', 'text' => $a],
        ], array_keys($qa), array_values($qa)),
    ];
}

function ld_article(array $t): array
{
    return [
        '@context'      => 'https://schema.org',
        '@type'         => 'Article',
        'headline'      => $t['title'],
        'description'   => $t['description'],
        'datePublished' => date('c', $t['ts']),
        'dateModified'  => date('c', max($t['ts'], $t['modified'])),
        'author'        => ['@type' => 'Person', 'name' => cfg('author')],
        'publisher'     => ['@type' => 'Person', 'name' => cfg('author')],
        'image'         => url((string)cfg('og_image')),
        'mainEntityOfPage' => url($t['url']),
        'inLanguage'    => 'de-DE',
    ];
}

function ld_breadcrumbs(array $items): array
{
    $list = [];
    $i = 1;
    foreach ($items as $name => $path) {
        $list[] = ['@type' => 'ListItem', 'position' => $i++, 'name' => $name, 'item' => url($path)];
    }
    return ['@context' => 'https://schema.org', '@type' => 'BreadcrumbList', 'itemListElement' => $list];
}
