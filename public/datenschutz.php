<?php
require __DIR__ . '/inc/bootstrap.php';
$seo = [
    'title'       => 'Datenschutzerklärung',
    'description' => 'Datenschutzerklärung von eigentumohnebank.de: Hosting, Cookies, Statistik, Kontaktformular und Ihre Rechte.',
    'path'        => '/datenschutz',
    'robots'      => 'noindex, follow',
];
render('head', ['seo' => $seo, 'bodyClass' => 'legal-page']);
render('nav');
?>
<main id="main" class="legal">
<h1>Datenschutzerklärung</h1>

<h2>1. Verantwortlicher</h2>
<p>Zafar Ullah Khan<br>Oberfeldstraße 16<br>63075 Offenbach am Main<br>E-Mail: <a href="mailto:<?= e(cfg('mail_to')) ?>"><?= e(cfg('mail_to')) ?></a></p>

<h2>2. Überblick</h2>
<p>Diese Website ist eine Informations- und Verkaufsseite. Sie lädt keine Schriften, Skripte oder Inhalte von Drittanbietern nach. Technisch notwendige Cookies setzen wir immer. Eine Reichweitenmessung findet nur statt, wenn Sie ausdrücklich einwilligen. Die Messung läuft vollständig auf unserem eigenen Server, ohne externe Dienste und ohne Speicherung Ihrer IP-Adresse.</p>

<h2>3. Hosting und Server-Logfiles</h2>
<p>Diese Website wird bei <strong>ALL-INKL.COM – Neue Medien Münnich, Hauptstraße 68, 02742 Friedersdorf</strong> gehostet. Beim Aufruf der Seiten speichert der Server automatisch Informationen, die Ihr Browser übermittelt: IP-Adresse, Datum und Uhrzeit des Abrufs, aufgerufene Seite, Browsertyp und Betriebssystem sowie die zuvor besuchte Seite.</p>
<p>Die Verarbeitung erfolgt auf Grundlage von Art. 6 Abs. 1 lit. f DSGVO. Mein berechtigtes Interesse liegt in einem sicheren und stabilen Betrieb der Website. Mit dem Hoster besteht ein Vertrag zur Auftragsverarbeitung nach Art. 28 DSGVO. Die Logfiles werden nach kurzer Zeit gelöscht, sofern sie nicht zur Aufklärung eines Sicherheitsvorfalls benötigt werden.</p>

<h2 id="cookies">4. Cookies und Sitzungen</h2>
<p>Cookies sind kleine Textdateien, die Ihr Browser speichert. Wir verwenden ausschließlich eigene Cookies:</p>
<table class="tbl">
  <thead><tr><th>Name</th><th>Zweck</th><th>Speicherdauer</th><th>Art</th></tr></thead>
  <tbody>
    <tr><td><code>EOBSESS</code></td><td>Sitzung: schützt das Kontaktformular vor Missbrauch (Sicherheits-Token) und zeigt Ihnen nach dem Absenden eine Rückmeldung an.</td><td>bis zum Schließen des Browsers</td><td>technisch notwendig</td></tr>
    <tr><td><code>eob_consent</code></td><td>Speichert Ihre Entscheidung im Cookie-Banner.</td><td><?= (int)cfg('consent_days') ?> Tage</td><td>technisch notwendig</td></tr>
    <tr><td><code>eob_vid</code></td><td>Zufällige, anonyme Besucherkennung für die Statistik (Abschnitt 5). Wird nur mit Ihrer Einwilligung gesetzt.</td><td><?= (int)cfg('visitor_days') ?> Tage</td><td>Statistik, nur mit Einwilligung</td></tr>
  </tbody>
</table>
<p>Rechtsgrundlage für die technisch notwendigen Cookies ist § 25 Abs. 2 Nr. 2 TDDDG in Verbindung mit Art. 6 Abs. 1 lit. f DSGVO; unser berechtigtes Interesse ist ein sicherer Betrieb der Website. Rechtsgrundlage für das Statistik-Cookie ist Ihre Einwilligung nach § 25 Abs. 1 TDDDG und Art. 6 Abs. 1 lit. a DSGVO.</p>

<h2 id="statistik">5. Reichweitenmessung (nur mit Einwilligung)</h2>
<p>Wenn Sie im Cookie-Banner „Statistik erlauben“ wählen, erfassen wir, welche Seiten aufgerufen werden und welche Schaltflächen angeklickt werden (z. B. „Leseprobe“ oder „Kaufen“). Gespeichert werden: Zeitpunkt, aufgerufene Seite, die Domain der Seite, von der Sie kamen, ggf. Kampagnen-Parameter aus dem Link (utm_source, utm_medium, utm_campaign), die zufällige Besucherkennung, eine gekürzte, nicht rückrechenbare Kennung der Sitzung und die Geräteklasse (mobil, Tablet oder Desktop).</p>
<p>Ihre <strong>IP-Adresse wird dabei nicht gespeichert</strong>. Die Daten werden nicht an Dritte weitergegeben, liegen ausschließlich auf unserem Webserver bei ALL-INKL.COM und werden nach spätestens <?= (int)cfg('stats_keep_months') ?> Monaten automatisch gelöscht. Wir nutzen sie nur in zusammengefasster Form, um die Website und unsere Inhalte zu verbessern.</p>
<p><strong>Widerruf:</strong> Sie können Ihre Einwilligung jederzeit mit Wirkung für die Zukunft widerrufen – über den Link <button type="button" class="linkbtn js-consent-open">Cookie-Einstellungen</button> (auch im Fußbereich jeder Seite). Das Statistik-Cookie wird dann gelöscht.</p>

<h2 id="kontakt">6. Kontaktformular und E-Mail</h2>
<p>Wenn Sie uns über das Kontaktformular oder per E-Mail schreiben, verarbeiten wir Ihre Angaben (Anliegen, Name, E-Mail-Adresse, optional Telefonnummer und Angaben zur Immobilie, Ihre Nachricht), um Ihre Anfrage zu beantworten. Die Angaben aus dem Formular werden per E-Mail an uns übermittelt und nicht zusätzlich auf dem Webserver gespeichert.</p>
<p>Rechtsgrundlage ist Art. 6 Abs. 1 lit. b DSGVO, soweit Ihre Anfrage auf einen Vertrag oder vorvertragliche Maßnahmen zielt, im Übrigen Art. 6 Abs. 1 lit. f DSGVO (unser berechtigtes Interesse an der Beantwortung von Anfragen). Die Daten werden gelöscht, sobald die Anfrage erledigt ist und keine gesetzlichen Aufbewahrungspflichten bestehen. Zum Schutz vor Spam nutzen wir ein unsichtbares Prüffeld und den Sitzungs-Cookie; Dienste von Drittanbietern (z. B. reCAPTCHA) setzen wir nicht ein.</p>

<h2>7. Kauf über Digistore24</h2>
<p>Beim Klick auf einen Kaufbutton werden Sie zum Bestellformular der Digistore24 GmbH weitergeleitet. Digistore24 verkauft das E-Book als Händler und verarbeitet Ihre Bestell- und Zahlungsdaten in eigener Verantwortung. Es gilt die Datenschutzerklärung von Digistore24, die Sie auf deren Website finden. Ich erhalte von Digistore24 die Angaben, die zur Abwicklung und Betreuung Ihres Kaufs nötig sind (Art. 6 Abs. 1 lit. b DSGVO).</p>

<h2>8. Ihre Rechte</h2>
<p>Sie haben nach der DSGVO das Recht auf:</p>
<ul>
<li>Auskunft über Ihre gespeicherten Daten (Art. 15),</li>
<li>Berichtigung unrichtiger Daten (Art. 16),</li>
<li>Löschung (Art. 17) und Einschränkung der Verarbeitung (Art. 18),</li>
<li>Datenübertragbarkeit (Art. 20),</li>
<li>Widerspruch gegen Verarbeitungen auf Grundlage berechtigter Interessen (Art. 21),</li>
<li>Widerruf einer erteilten Einwilligung mit Wirkung für die Zukunft (Art. 7 Abs. 3).</li>
</ul>
<p>Wenden Sie sich dafür formlos an die oben genannte E-Mail-Adresse.</p>
<p>Sie haben außerdem das Recht, sich bei einer Datenschutz-Aufsichtsbehörde zu beschweren. Zuständig ist der Hessische Beauftragte für Datenschutz und Informationsfreiheit in Wiesbaden.</p>

<h2>9. Änderungen</h2>
<p>Diese Datenschutzerklärung wird angepasst, wenn sich die Website oder die Rechtslage ändert. Stand: Dezember 2026.</p>
</main>
<?php render('footer'); ?>
