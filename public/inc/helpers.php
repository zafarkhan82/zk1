<?php
declare(strict_types=1);

function e(?string $s): string
{
    return htmlspecialchars((string)$s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

function cfg(string $key, $default = null)
{
    global $CFG;
    return $CFG[$key] ?? $default;
}

function url(string $path = '/'): string
{
    return rtrim((string)cfg('base_url'), '/') . '/' . ltrim($path, '/');
}

/** Asset-URL mit Cache-Busting über das Änderungsdatum. */
function asset(string $path): string
{
    $file = __DIR__ . '/../' . ltrim($path, '/');
    $v = is_file($file) ? (string)filemtime($file) : '1';
    return '/' . ltrim($path, '/') . '?v=' . $v;
}

function csrf_token(): string
{
    if (empty($_SESSION['csrf'])) {
        $_SESSION['csrf'] = bin2hex(random_bytes(32));
    }
    return $_SESSION['csrf'];
}

function csrf_check(?string $token): bool
{
    return is_string($token) && !empty($_SESSION['csrf']) && hash_equals($_SESSION['csrf'], $token);
}

function flash(string $key, $value = null)
{
    if (func_num_args() === 2) {
        $_SESSION['flash'][$key] = $value;
        return null;
    }
    $v = $_SESSION['flash'][$key] ?? null;
    unset($_SESSION['flash'][$key]);
    return $v;
}

function date_de(int $ts): string
{
    $m = ['Januar','Februar','März','April','Mai','Juni','Juli','August','September','Oktober','November','Dezember'];
    return date('j', $ts) . '. ' . $m[(int)date('n', $ts) - 1] . ' ' . date('Y', $ts);
}

function render(string $partial, array $vars = []): void
{
    extract($vars, EXTR_SKIP);
    include __DIR__ . '/partials/' . $partial . '.php';
}

function not_found(): void
{
    http_response_code(404);
    include __DIR__ . '/../404.php';
    exit;
}
