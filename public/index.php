<?php
require __DIR__ . '/inc/bootstrap.php';

$topics    = eob_topics();
$featured  = $topics[0] ?? null;
$older     = array_slice($topics, 1, (int)cfg('home_cards', 4));
$moreCount = max(0, count($topics) - 1 - count($older));

$faq = [
  'Sind diese Wege legal?' => 'Ja. Alle beschriebenen Modelle beruhen auf dem geltenden Recht und werden über einen Notar beurkundet. Das Buch zeigt, wie Sie sich dabei absichern.',
  'Für wen ist das Buch geschrieben?' => 'Für Käufer ohne großes Eigenkapital oder ohne Bankzusage, für Menschen, die keine Zinsen zahlen möchten, und für Verkäufer, die mehr Interessenten erreichen und sicher verkaufen wollen.',
  'Ersetzt das Buch eine Beratung?' => 'Nein. Es vermittelt allgemeines Wissen. Jeder Vertrag gehört zum Notar, steuerliche Fragen zum Steuerberater. Mit dem Buch gehen Sie aber gut vorbereitet in diese Gespräche.',
  'In welchem Format bekomme ich das Buch?' => 'Als PDF, direkt nach dem Kauf zum Download. Es lässt sich auf Computer, Tablet und Smartphone lesen und ausdrucken.',
  'Wie bezahle ich?' => 'Über Digistore24 mit den dort angebotenen Zahlungsarten. Sie erhalten automatisch eine Rechnung.'
];

$seo = [
    'title'       => 'Eigentum ohne Bank – Immobilie kaufen und verkaufen ohne Bankkredit',
    'description' => cfg('default_desc'),
    'path'        => '/',
    'jsonld'      => [ld_organization(), ld_book(), ld_faq($faq)],
];
render('head', ['seo' => $seo, 'bodyClass' => 'home']);
render('nav', ['home' => true]);
?>
<main id="main">
<header class="band hero" id="top">
  <div class="wrap">
    <div class="txt">
      <h1>Eigentum ohne&nbsp;Bank</h1>
      <p class="sub">Wege ins eigene Zuhause ohne Bankkredit – zinsfrei möglich. Für Käufer und für Verkäufer, die mehr aus ihrer Immobilie machen wollen.</p>
      <p class="q">Was wäre, wenn Sie Ihr Haus kaufen könnten, ohne dass eine Bank Ja sagen muss?</p>
      <div class="row">
        <a class="btn b-gold" href="#kaufen" data-track="cta_kaufen_hero">Jetzt E-Book sichern</a>
        <a class="btn b-ghost" href="#leseprobe">Kostenlos reinlesen</a>
      </div>
      <div class="facts"><div><b>11</b>Alternativen zum Bankkredit</div><div><b>68</b>Seiten</div><div><b>PDF</b>sofort zum Download</div></div>
    </div>
    <div class="pic">
      <svg class="scene" viewBox="0 0 640 440" role="img" aria-label="Illustration: Haus mit goldenem Schlüssel und gestempeltem Grundbuchblatt">
        <defs>
          <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#CFE6E2"/><stop offset="1" stop-color="#F6F0E7"/></linearGradient>
          <linearGradient id="gnd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8DBBA8"/><stop offset="1" stop-color="#6FA591"/></linearGradient>
          <linearGradient id="wf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#F1EBE2"/></linearGradient>
          <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F8CF6A"/><stop offset="1" stop-color="#DE9C2A"/></linearGradient>
          <linearGradient id="glass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#E6F3F1"/><stop offset="1" stop-color="#A9CFC8"/></linearGradient>
        </defs>
        <rect width="640" height="440" fill="url(#sky)"/>
        <circle cx="510" cy="104" r="48" fill="#F6C9B9" opacity=".85"/>
        <path d="M0 292 Q150 236 320 280 T640 252 V440 H0Z" fill="#BFD9CF"/>
        <path d="M0 346 Q210 304 410 332 T640 322 V440 H0Z" fill="url(#gnd)"/>
        <ellipse cx="335" cy="374" rx="168" ry="12" fill="#5F927F" opacity=".45"/>
        <g><rect x="112" y="292" width="9" height="62" rx="3" fill="#7A5C44"/><circle cx="116" cy="270" r="40" fill="#5E9C84"/><path d="M116 230a40 40 0 0 1 0 80z" fill="#4E8A73"/><circle cx="150" cy="304" r="22" fill="#6FAA92"/><path d="M150 282a22 22 0 0 1 0 44z" fill="#5E9C84"/></g>
        <g><rect x="551" y="300" width="7" height="44" rx="3" fill="#7A5C44"/><circle cx="555" cy="284" r="28" fill="#5E9C84"/><path d="M555 256a28 28 0 0 1 0 56z" fill="#4E8A73"/></g>
        <polygon points="268,374 300,374 334,440 232,440" fill="#EFE6D6"/>
        <polygon points="340,252 452,232 452,356 340,374" fill="#E6DDCF"/>
        <rect x="200" y="252" width="140" height="122" fill="url(#wf)"/>
        <polygon points="200,252 270,186 340,252" fill="#FBF8F3"/>
        <polygon points="270,182 382,162 464,232 346,256" fill="#C8654C"/>
        <polygon points="270,182 382,162 386,170 278,190" fill="#D9735A"/>
        <polygon points="398,192 418,188 418,148 398,152" fill="#B85A44"/><polygon points="394,152 422,146 422,140 394,146" fill="#9E4C39"/>
        <polyline points="192,258 270,180 348,258" fill="none" stroke="#E07A5F" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/>
        <circle cx="270" cy="226" r="11" fill="url(#glass)" stroke="#fff" stroke-width="3"/>
        <rect x="212" y="276" width="30" height="28" rx="3" fill="url(#glass)" stroke="#fff" stroke-width="3"/>
        <rect x="298" y="276" width="30" height="28" rx="3" fill="url(#glass)" stroke="#fff" stroke-width="3"/>
        <line x1="227" y1="276" x2="227" y2="304" stroke="#fff" stroke-width="2"/><line x1="313" y1="276" x2="313" y2="304" stroke="#fff" stroke-width="2"/>
        <rect x="252" y="304" width="36" height="70" rx="4" fill="#1F5F5B"/><rect x="256" y="308" width="28" height="30" rx="2" fill="#2E7470"/><circle cx="280" cy="344" r="3" fill="#F2B544"/>
        <polygon points="364,272 394,267 394,295 364,300" fill="#B9D6D0" stroke="#F3EEE7" stroke-width="3"/>
        <polygon points="414,263 440,258 440,286 414,291" fill="#B9D6D0" stroke="#F3EEE7" stroke-width="3"/>
        <ellipse cx="215" cy="372" rx="22" ry="10" fill="#6FAA92"/><ellipse cx="325" cy="372" rx="20" ry="9" fill="#6FAA92"/>
        <g transform="translate(46 316) rotate(-7)">
          <rect x="4" y="8" width="168" height="104" rx="12" fill="#3f6e60" opacity=".25"/>
          <rect width="168" height="104" rx="12" fill="#fff"/>
          <path d="M0 12a12 12 0 0 1 12-12h144a12 12 0 0 1 12 12v16H0z" fill="#1F5F5B"/>
          <text x="14" y="19" font-family="Inter,sans-serif" font-size="12" font-weight="700" fill="#fff">Grundbuch</text>
          <text x="14" y="48" font-family="Inter,sans-serif" font-size="10.5" fill="#5E6B6A">Eigentümer</text>
          <rect x="14" y="54" width="84" height="7" rx="3" fill="#DCEBE8"/>
          <rect x="14" y="70" width="104" height="6" rx="3" fill="#EFE6D6"/>
          <rect x="14" y="83" width="70" height="6" rx="3" fill="#EFE6D6"/>
          <circle cx="138" cy="74" r="19" fill="#E3F1E7" stroke="#3E8E5A" stroke-width="3"/>
          <path d="M129 74l6 6 12-13" fill="none" stroke="#3E8E5A" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
        </g>
        <ellipse cx="520" cy="414" rx="88" ry="9" fill="#4E7E6C" opacity=".35"/>
        <g transform="translate(452 386) rotate(-24)">
          <circle r="31" fill="none" stroke="url(#gold)" stroke-width="15"/>
          <circle r="31" fill="none" stroke="#FFE3A3" stroke-width="3" stroke-dasharray="40 160"/>
          <rect x="28" y="-8" width="118" height="16" rx="7" fill="url(#gold)"/>
          <rect x="108" y="5" width="11" height="20" rx="3" fill="#DE9C2A"/>
          <rect x="125" y="5" width="11" height="14" rx="3" fill="#DE9C2A"/>
          <rect x="32" y="-6" width="100" height="4" rx="2" fill="#FFE3A3" opacity=".7"/>
        </g>
      </svg>
    </div>
  </div>
</header>

<?php if ($featured): ?>
<section class="band tipps" id="tipps" aria-labelledby="tipps-h">
  <div class="wrap">
    <p class="kicker">Aktueller Tipp</p>
    <article class="tipp-main">
      <header>
        <span class="kartei-tab"><?= e($featured['kategorie']) ?></span>
        <h2 id="tipps-h"><a href="<?= e($featured['url']) ?>"><?= e($featured['title']) ?></a></h2>
        <p class="meta"><time datetime="<?= e(date('Y-m-d', $featured['ts'])) ?>"><?= e(date_de($featured['ts'])) ?></time> · <?= (int)$featured['minutes'] ?> Min. Lesezeit</p>
      </header>
      <div class="prose"><?= $featured['html'] ?></div>
      <p><a class="btn b-teal" href="<?= e($featured['url']) ?>">Tipp teilen &amp; als eigene Seite öffnen</a></p>
    </article>
    <?php if ($older): ?>
    <h2 class="kartei-h">Frühere Tipps</h2>
    <div class="karteien">
      <?php foreach ($older as $t) { render('card', ['t' => $t]); } ?>
    </div>
    <?php endif; ?>
    <?php if ($moreCount > 0): ?><p class="all"><a href="/tipps">Alle <?= (int)$moreCount + count($older) + 1 ?> Tipps ansehen →</a></p><?php endif; ?>
  </div>
</section>
<?php endif; ?>

<section class="band sides">
  <div class="wrap">
    <div class="side buy"><h3>Sie wollen kaufen und …</h3><ul>
      <li>verdienen gut, haben aber wenig Eigenkapital,</li>
      <li>sind selbstständig oder passen nicht ins Raster einer Bank,</li>
      <li>möchten aus Überzeugung keine Zinsen zahlen,</li>
      <li>wollen nicht jahrzehntelang von einer Bank abhängen.</li></ul></div>
    <div class="side sell"><h3>Sie wollen verkaufen und …</h3><ul>
      <li>Ihre Immobilie begeistert Käufer, aber Banken zögern,</li>
      <li>Sie hätten lieber verlässliche monatliche Einnahmen,</li>
      <li>Sie möchten an jemanden verkaufen, dem Sie vertrauen,</li>
      <li>Sie möchten im eigenen Haus wohnen bleiben.</li></ul></div>
  </div>
</section>

<section class="band learn">
  <div class="wrap">
    <h2>Fragen, die Ihnen Ihre Bank nicht beantwortet</h2>
    <p style="max-width:62ch;color:var(--muted)">Das Buch erklärt jedes Modell so, dass Sie es mit Notar und Steuerberater sicher umsetzen können – ehrlich, mit Rechenbeispielen und Checklisten.</p>
    <div class="grid">
      <div class="qc"><div class="n">11</div><h3><a href="/tipps/elf-alternativen-zum-bankkredit">Welche Alternativen zum Bankkredit gibt es?</a></h3><p>Elf Modelle auf Grundlage des geltenden Rechts, von denen die meisten noch nie gehört haben.</p></div>
      <div class="qc"><div class="n">1.</div><h3><a href="/tipps/sofortverkauf-oder-raten">Wie verdienen Verkäufer langfristig mehr?</a></h3><p>Warum ein Verkauf in Raten am Ende deutlich mehr bringen kann als ein schneller Abschluss.</p></div>
      <div class="qc"><div class="n">€</div><h3><a href="/tipps/immobilie-bewerten-vor-verkauf">Was ist meine Immobilie wirklich wert?</a></h3><p>Warum jede Alternative mit einer ehrlichen Bewertung beginnt – und welche Sie brauchen.</p></div>
      <div class="qc"><div class="n">0 %</div><h3><a href="/tipps/grunderwerbsteuer-zinslose-stundung">Wie rechnet das Finanzamt?</a></h3><p>Warum die Grunderwerbsteuer bei manchen Modellen sinkt – und was Verkäufer versteuern.</p></div>
      <div class="qc"><div class="n">!</div><h3><a href="/tipps/zehn-teure-fehler">Wo lauern die Fallen?</a></h3><p>Die häufigsten Fehler, besonders beim Mietkauf, und wie Sie Ihr Geld schützen.</p></div>
      <div class="qc"><div class="n">✓</div><h3><a href="/tipps/vertrags-checkliste-notartermin">Was muss in den Vertrag?</a></h3><p>Die komplette Checkliste für den Notartermin, für beide Seiten.</p></div>
    </div>
  </div>
</section>

<section class="band read" id="leseprobe">
  <div class="wrap">
    <div class="story">
      <h2>Leseprobe: Reinhardt und das Schild im Vorgarten</h2>
      <p>Reinhardt ist neunundsechzig Jahre alt, ehemaliger Schreinermeister und Besitzer eines Einfamilienhauses mit Garten, Apfelbaum und einem Dackel namens Hugo, der jeden Postboten persönlich für den Untergang des Abendlandes verantwortlich macht.</p>
      <p>Seit seine Frau gestorben ist, ist das Haus zu groß geworden. Also hat Reinhardt im Frühjahr ein Schild in den Vorgarten gestellt. „Zu verkaufen“, in Schreibschrift, auf einem Brett aus Eiche. Er war sich sicher: Das würde schnell gehen.</p>
      <p>Es ging nicht schnell. Von elf Interessenten scheiterten acht an der Finanzierung. Dann kam ein Makler und bot einen schnellen Verkauf an – 40.000 Euro unter dem, was Reinhardt sich vorgestellt hatte.</p>
      <p>Ein paar Kilometer weiter bekommt Noah, Elektroingenieur, seit achtzehn Monaten selbstständig, seine dritte Absage von der Bank. Seine Zahlen sind gut. Nur sein Lebenslauf passt nicht in die Formel.</p>
      <div class="cliff"><b>Ein Verkäufer ohne Käufer. Ein Käufer ohne Bank. Und ein Gartenzaun, an dem sich alles ändert.</b><p>Wie die beiden ohne Bankkredit zusammenkommen – und warum Reinhardt am Ende deutlich mehr verdient als mit dem Maklerangebot –, lesen Sie im vollständigen Buch.</p><p style="margin-top:16px"><a class="btn b-gold" href="/leseprobe.pdf" target="_blank" rel="noopener" data-track="leseprobe_pdf">Leseprobe als PDF</a></p></div>
    </div>
    <div class="teasers">
      <div class="tz" style="background:var(--sand)"><small>Aus Kapitel 10</small><b>Rund 85.000 € mehr für den Verkäufer – im Rechenbeispiel.</b><p>Warum ein Verkauf in Raten nach 15 Jahren mehr bringen kann als ein schneller Abschluss.</p></div>
      <div class="tz" style="background:var(--coral-l)"><small>Aus Kapitel 11</small><b>45.000 € fast verschenkt.</b><p>Warum ein Gutachten für unter 1.000 € die beste Investition vor jedem Verkauf ist.</p></div>
    </div>
  </div>
</section>

<section class="band toc" id="inhalt">
  <div class="wrap">
    <h2>Was im Buch steckt</h2>
    <ol>
      <li><span class="k">I</span>Ein Haus, zwei Probleme: Reinhardt, Noah und elf Alternativen zum Bankkredit</li>
      <li><span class="k">II</span>Die Wege im Detail: Verkäuferdarlehen, Ratenkauf, Mietkauf, Leibrente, Familie, zinsfreie Modelle</li>
      <li><span class="k">III</span>Für Verkäufer: mehr verdienen, richtig bewerten, Steuern, Sicherheit, Risiken</li>
      <li><span class="k">IV</span>Umsetzen: Fahrplan, Checklisten, Käuferprüfung, Ratentabellen, Vorlagen, Epilog</li>
    </ol>
  </div>
</section>

<section class="band buyband" id="kaufen">
  <div class="wrap">
    <div class="book" aria-hidden="true">
      <div class="t"><small>Praxisbuch</small><b>Eigentum ohne Bank</b><span>Wege ins eigene Zuhause ohne Bankkredit</span></div>
      <svg viewBox="0 0 200 120"><rect x="50" y="48" width="90" height="66" fill="#fff"/><path d="M40 54 95 12 150 54Z" fill="#E07A5F"/><rect x="83" y="78" width="22" height="36" rx="2" fill="#1F5F5B"/><g transform="translate(160 92) rotate(-24)"><circle r="12" fill="none" stroke="#F2B544" stroke-width="6"/><rect x="11" y="-3" width="34" height="6" rx="3" fill="#F2B544"/></g></svg>
    </div>
    <div>
      <h2>Das vollständige E-Book</h2>
      <ul>
        <li>24 Kapitel auf 68 gestalteten Seiten als PDF</li>
        <li>11 Alternativen zum Bankkredit im direkten Vergleich</li>
        <li>Rechenbeispiele, Ratentabellen, Tilgungsplan und Steuertipps</li>
        <li>Checklisten, Vorlagen und Arbeitsblatt für den Notartermin</li>
      </ul>
      <div class="price"><b>27 €</b><span>einmalig, inkl. MwSt.</span></div>
      <a class="btn b-gold" id="buy" href="<?= e(cfg('checkout_url')) ?>" data-track="kauf_digistore" target="_blank" rel="noopener">Jetzt sicher bei Digistore24 kaufen</a>
      <p class="fine">Bezahlung, Rechnung und Download laufen über Digistore24 als Händler.</p>
    </div>
  </div>
</section>

<section class="band bew" id="bewertung">
  <div class="wrap">
    <div>
      <h2>Sie möchten Ihre Immobilie anders verkaufen?</h2>
      <p>Verkäuferdarlehen, Ratenkauf oder Leibrente können Verkäufern langfristig mehr einbringen als ein schneller Verkauf. Die Grundlage ist immer eine ehrliche Bewertung.</p>
      <ul>
        <li>Ersteinschätzung, welches Modell zu Ihrer Situation passt</li>
        <li>Vermittlung einer unabhängigen Bewertung durch qualifizierte Sachverständige</li>
        <li>Überblick über die nächsten Schritte mit Notar und Steuerberatung</li>
      </ul>
    </div>
    <div class="box">
      <h3 class="box-title">Bewertung anfragen</h3>
      <p>Schreiben Sie uns kurz, um welche Immobilie es geht (Art, Ort, ungefähre Größe) und was Sie sich wünschen. Wir melden uns per E-Mail.</p>
      <a class="btn b-gold js-anliegen" href="/?anliegen=bewertung#kontakt" data-anliegen="bewertung" data-track="cta_bewertung">Bewertung anfragen</a>
      <p class="small" style="margin-top:14px">Unverbindlich und kostenlos. Ihre Angaben nutzen wir nur zur Beantwortung Ihrer Anfrage (siehe <a href="/datenschutz#kontakt">Datenschutz</a>).</p>
    </div>
  </div>
</section>

<section class="band kontakt" id="kontakt" aria-labelledby="kontakt-h">
  <div class="wrap">
    <div>
      <h2 id="kontakt-h">Kontakt</h2>
      <p>Sie haben eine Frage zum Buch, möchten Ihre Immobilie bewerten lassen oder über einen Verkauf in Raten sprechen? Schreiben Sie uns – unverbindlich und kostenlos.</p>
      <p class="small">Wir geben keine Rechts- oder Steuerberatung im Einzelfall, helfen Ihnen aber, die richtigen Fragen an Notar und Steuerberatung zu stellen.</p>
    </div>
    <div class="box"><?php render('kontakt-form', ['return' => '/']); ?></div>
  </div>
</section>

<section class="band faq" id="fragen">
  <div class="wrap">
    <h2>Häufige Fragen</h2>
    <?php $first = true; foreach ($faq as $q => $a): ?>
    <details<?= $first ? ' open' : '' ?>><summary><?= e($q) ?></summary><p><?= e($a) ?></p></details>
    <?php $first = false; endforeach; ?>
  </div>
</section>
</main>
<?php render('footer'); ?>
