<?php
require __DIR__ . '/inc/bootstrap.php';
$seo = [
    'title'       => 'Impressum',
    'description' => 'Impressum von eigentumohnebank.de – Angaben gemäß § 5 DDG.',
    'path'        => '/impressum',
    'robots'      => 'noindex, follow',
];
render('head', ['seo' => $seo, 'bodyClass' => 'legal-page']);
render('nav');
?>
<main id="main" class="legal">
<h1>Impressum</h1>
<h2>Angaben gemäß § 5 DDG</h2>
<p>Zafar Ullah Khan<br>Oberfeldstraße 16<br>63075 Offenbach am Main<br>Deutschland</p>

<h2>Kontakt</h2>
<p>E-Mail: <a href="mailto:khan.zafrullah@gmail.com">khan.zafrullah@gmail.com</a></p>

<h2>Verantwortlich für den Inhalt</h2>
<p>Zafar Ullah Khan, Anschrift wie oben</p>

<h2>Verkauf und Vertragspartner</h2>
<p>Der Verkauf des E-Books erfolgt über die Digistore24 GmbH als Händler (Reseller). Vertragspartner beim Kauf ist die Digistore24 GmbH; für Bestellung, Zahlung, Rechnung und Widerruf gelten deren Bedingungen.</p>

<h2>Verbraucherstreitbeilegung</h2>
<p>Ich bin nicht bereit oder verpflichtet, an Streitbeilegungsverfahren vor einer Verbraucherschlichtungsstelle teilzunehmen.</p>

<h2>Haftung für Inhalte</h2>
<p>Die Inhalte dieser Website und des E-Books wurden mit Sorgfalt erstellt. Sie vermitteln allgemeines Wissen und ersetzen keine Rechts-, Steuer- oder Finanzberatung im Einzelfall. Für die Richtigkeit, Vollständigkeit und Aktualität kann keine Gewähr übernommen werden.</p>

<h2>Haftung für Links</h2>
<p>Diese Website enthält Links zu externen Websites Dritter, auf deren Inhalte ich keinen Einfluss habe. Für diese fremden Inhalte ist stets der jeweilige Anbieter oder Betreiber verantwortlich. Bei Bekanntwerden von Rechtsverletzungen werden solche Links umgehend entfernt.</p>

<h2>Urheberrecht</h2>
<p>Texte, Grafiken und das E-Book „Eigentum ohne Bank“ sind urheberrechtlich geschützt. Vervielfältigung, Bearbeitung und Verbreitung außerhalb der Grenzen des Urheberrechts bedürfen der schriftlichen Zustimmung.</p>
</main>
<?php render('footer'); ?>
