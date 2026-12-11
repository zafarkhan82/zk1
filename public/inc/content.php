<?php
declare(strict_types=1);

/*
 * Liest die Tipps/Themen automatisch aus HTML-Dateien im Ordner inhalte/.
 *
 * Dateiname:  JJJJ-MM-TT-adresse-des-themas.html   (z. B. 2026-12-11-mietkauf-tilgungsanteil.html)
 *             -> URL: /tipps/mietkauf-tilgungsanteil
 * Reihenfolge: neuestes Datum zuerst. Gleiches Datum: <meta name="datum" content="2026-12-11 14:00">
 *             entscheidet, sonst der Dateiname.
 * Dateien, die mit "_" beginnen, sind Entwürfe und werden ignoriert.
 *
 * In der Datei werden ausgewertet:
 *   <title> oder <h1>                      -> Überschrift
 *   <meta name="description">              -> Teaser + SEO-Beschreibung (sonst erster Absatz)
 *   <meta name="kategorie">                -> kleine Überzeile (optional)
 *   <meta name="datum">                    -> Datum/Uhrzeit (optional, sonst aus Dateiname)
 *   <article> oder <body>                  -> Inhalt (Skripte und Styles werden entfernt)
 */

function eob_topics(): array
{
    static $cache = null;
    if ($cache !== null) {
        return $cache;
    }
    $dir = (string)cfg('content_dir');
    $topics = [];
    foreach (glob($dir . '/*.html') ?: [] as $file) {
        $base = basename($file);
        if ($base[0] === '_') {
            continue;
        }
        $t = eob_parse_topic($file);
        if ($t !== null) {
            $topics[$t['slug']] = $t;
        }
    }
    uasort($topics, static function (array $a, array $b): int {
        return [$b['ts'], $b['file']] <=> [$a['ts'], $a['file']];
    });
    return $cache = array_values($topics);
}

function eob_topic(string $slug): ?array
{
    foreach (eob_topics() as $t) {
        if ($t['slug'] === $slug) {
            return $t;
        }
    }
    return null;
}

function eob_parse_topic(string $file): ?array
{
    $raw = (string)file_get_contents($file);
    if (trim($raw) === '') {
        return null;
    }
    $base = basename($file, '.html');

    $date = null;
    if (preg_match('/^(\d{4}-\d{2}-\d{2})-(.+)$/', $base, $m)) {
        $date = $m[1];
        $slugSrc = $m[2];
    } else {
        $slugSrc = $base;
    }
    $slug = eob_slugify($slugSrc);

    $doc = new DOMDocument();
    libxml_use_internal_errors(true);
    $doc->loadHTML('<?xml encoding="UTF-8">' . $raw, LIBXML_NOERROR | LIBXML_NOWARNING);
    libxml_clear_errors();
    $xp = new DOMXPath($doc);

    $meta = static function (string $name) use ($xp): ?string {
        $n = $xp->query('//meta[@name="' . $name . '"]/@content')->item(0);
        return $n ? trim($n->nodeValue) : null;
    };

    // Datum
    $ts = null;
    if ($md = $meta('datum') ?? $meta('date')) {
        $ts = strtotime($md) ?: null;
    }
    if ($ts === null && $date) {
        $ts = strtotime($date . ' 12:00') ?: null;
    }
    $ts = $ts ?? filemtime($file);

    // Inhaltscontainer
    $root = $xp->query('//article')->item(0) ?? $xp->query('//body')->item(0);
    if (!$root) {
        return null;
    }
    // Skripte, Styles und Event-Handler entfernen (JS/CSS gehören in assets/)
    foreach (iterator_to_array($xp->query('.//script|.//style|.//link', $root)) as $n) {
        $n->parentNode->removeChild($n);
    }
    foreach (iterator_to_array($xp->query('.//@*[starts-with(name(),"on")]', $root)) as $a) {
        $a->ownerElement->removeAttributeNode($a);
    }

    // Überschrift
    $h1 = $xp->query('.//h1', $root)->item(0);
    $titleNode = $xp->query('//title')->item(0);
    $title = $h1 ? trim($h1->textContent) : ($titleNode ? trim($titleNode->textContent) : $slugSrc);
    if ($h1) {
        $h1->parentNode->removeChild($h1);
    }

    $html = '';
    foreach ($root->childNodes as $child) {
        $html .= $doc->saveHTML($child);
    }
    $html = trim($html);

    // Beschreibung
    $desc = $meta('description');
    if (!$desc) {
        $p = $xp->query('.//p', $root)->item(0);
        $desc = $p ? trim(preg_replace('/\s+/', ' ', $p->textContent)) : '';
    }
    $text = trim(preg_replace('/\s+/', ' ', $root->textContent));
    $words = $text === '' ? 0 : count(explode(' ', $text));

    return [
        'file'        => basename($file),
        'slug'        => $slug,
        'url'         => '/tipps/' . $slug,
        'title'       => $title,
        'description' => eob_truncate($desc, 165),
        'kategorie'   => $meta('kategorie') ?? 'Tipp',
        'ts'          => (int)$ts,
        'modified'    => (int)filemtime($file),
        'html'        => $html,
        'minutes'     => max(1, (int)ceil($words / 200)),
    ];
}

function eob_slugify(string $s): string
{
    $s = mb_strtolower($s);
    $s = strtr($s, ['ä' => 'ae', 'ö' => 'oe', 'ü' => 'ue', 'ß' => 'ss']);
    $s = preg_replace('/[^a-z0-9]+/', '-', $s);
    return trim((string)$s, '-');
}

function eob_truncate(string $s, int $max): string
{
    $s = trim(preg_replace('/\s+/', ' ', $s));
    if (mb_strlen($s) <= $max) {
        return $s;
    }
    $cut = mb_substr($s, 0, $max - 1);
    $cut = preg_replace('/\s+\S*$/u', '', $cut);
    return rtrim($cut, ' ,;:–-') . '…';
}
