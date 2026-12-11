<?php
// Zentrale Einstellungen der Website. Geheimnisse (Statistik-Passwort) stehen NICHT hier,
// sondern in inc/config.local.php, die beim Deployment aus GitHub-Secrets erzeugt wird.

return [
    'site_name'     => 'Eigentum ohne Bank',
    'base_url'      => 'https://eigentumohnebank.de',
    'lang'          => 'de',
    'default_desc'  => 'E-Book: 11 Alternativen zum Bankkredit – Wege ins eigene Zuhause, zinsfrei möglich. Für Käufer und Verkäufer von Immobilien. Mit kostenloser Leseprobe.',
    'og_image'      => '/assets/img/og.png',

    // Produkt
    'checkout_url'  => 'https://www.checkout-ds24.com/product/788895',
    'price'         => '27.00',
    'currency'      => 'EUR',
    'author'        => 'Zafar Ullah Khan',

    // Kontaktformular
    'mail_to'       => 'khan.zafrullah@gmail.com',
    'mail_from'     => 'noreply@eigentumohnebank.de',
    'mail_subject'  => 'Anfrage über eigentumohnebank.de',

    // Inhalte (Tipps/Themen): HTML-Dateien in diesem Ordner
    'content_dir'   => __DIR__ . '/../inhalte',
    'home_cards'    => 4,          // max. ältere Themen als Karteikarten auf der Startseite

    // Statistik (nur nach Einwilligung)
    'data_dir'      => __DIR__ . '/../data',
    'stats_keep_months' => 14,     // Rohdaten werden danach gelöscht
    'consent_days'  => 180,        // Gültigkeit der Cookie-Entscheidung
    'visitor_days'  => 365,        // Gültigkeit der anonymen Besucher-ID
];
