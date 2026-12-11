<?php
declare(strict_types=1);

// Wird von jeder öffentlichen Seite als Erstes eingebunden.

if (!defined('EOB')) {
    define('EOB', true);
}

$CFG = require __DIR__ . '/config.php';
if (is_file(__DIR__ . '/config.local.php')) {
    $CFG = array_merge($CFG, (array)require __DIR__ . '/config.local.php');
}

mb_internal_encoding('UTF-8');
date_default_timezone_set('Europe/Berlin');
ini_set('display_errors', '0');

require __DIR__ . '/helpers.php';
require __DIR__ . '/content.php';
require __DIR__ . '/seo.php';
require __DIR__ . '/tracking.php';

// --- Sicherheits-Header ---------------------------------------------------
if (!headers_sent()) {
    header('X-Content-Type-Options: nosniff');
    header('Referrer-Policy: strict-origin-when-cross-origin');
    header('X-Frame-Options: SAMEORIGIN');
    header('Permissions-Policy: camera=(), microphone=(), geolocation=()');
    header("Content-Security-Policy: default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; form-action 'self'; frame-ancestors 'self'; base-uri 'self'");
}

// --- Session (technisch notwendig: Formularschutz, Rückmeldungen) ----------
function eob_session_start(): void
{
    if (session_status() === PHP_SESSION_ACTIVE) {
        return;
    }
    $https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
          || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');
    ini_set('session.use_strict_mode', '1');
    ini_set('session.use_only_cookies', '1');
    ini_set('session.gc_maxlifetime', '7200');
    session_name('EOBSESS');
    session_set_cookie_params([
        'lifetime' => 0,
        'path'     => '/',
        'secure'   => $https,
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
    session_start();
    if (empty($_SESSION['created'])) {
        session_regenerate_id(true);
        $_SESSION['created'] = time();
    }
    $_SESSION['pages'] = ($_SESSION['pages'] ?? 0) + 1;
}

eob_session_start();
consent_enforce();
