<?php
/**
 * Two-Wheeler Insurance Management System (RideShield)
 * Database Connection & Helper Utilities (PHP 7.4+ / 8.x + MySQL PDO)
 */

declare(strict_types=1);

if (session_status() === PHP_SESSION_NONE) {
    session_start();
}

// ---- Database Configuration (Default XAMPP settings) ----
define('DB_HOST', '127.0.0.1');
define('DB_NAME', 'two_wheeler_insurance');
define('DB_USER', 'root');
define('DB_PASS', '');
define('DB_CHARSET', 'utf8mb4');

function get_pdo(): PDO {
    static $pdo = null;
    if ($pdo === null) {
        $dsn = 'mysql:host=' . DB_HOST . ';dbname=' . DB_NAME . ';charset=' . DB_CHARSET;
        $options = [
            PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES   => false,
        ];
        $pdo = new PDO($dsn, DB_USER, DB_PASS, $options);
    }
    return $pdo;
}

function send_json($payload, int $status = 200): void {
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('X-Content-Type-Options: nosniff');
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function read_json_body(): array {
    $raw = file_get_contents('php://input');
    if (!$raw) return [];
    $data = json_decode($raw, true);
    return is_array($data) ? $data : [];
}

function require_auth(): void {
    if (empty($_SESSION['admin_id'])) {
        send_json(['ok' => false, 'error' => 'Unauthorized. Please log in.'], 401);
    }
}

/**
 * Shared server-side premium calculation matching frontend calculator.
 */
function calculate_premium(array $input): array {
    $type = ($input['policy_type'] ?? 'Comprehensive') === 'Third-Party' ? 'Third-Party' : 'Comprehensive';
    $idv = max(0, (float)($input['idv'] ?? 0));
    $ncb = min(50, max(0, (int)($input['ncb_discount'] ?? 0)));
    $zeroDep = !empty($input['zero_dep']) && $type === 'Comprehensive';
    $rsa = !empty($input['rsa_addon']);
    $engineCover = !empty($input['engine_cover']) && $type === 'Comprehensive';
    $paCover = isset($input['pa_cover']) ? !empty($input['pa_cover']) : true;

    // Standard IRDAI-inspired base third-party rate for 2-wheelers
    $baseTp = 1366.00;
    if ($type === 'Third-Party') {
        $idv = 0;
        $ncb = 0;
        $ownDamage = 0.0;
    } else {
        $ownDamage = round($idv * 0.0195, 2);
    }

    $ncbAmount = $type === 'Comprehensive' ? round($ownDamage * ($ncb / 100), 2) : 0.0;
    $addons = 0.0;
    if ($zeroDep)     $addons += round($idv * 0.0065, 2);
    if ($rsa)         $addons += 299.00;
    if ($engineCover) $addons += round($idv * 0.0035, 2);
    if ($paCover)     $addons += 320.00;

    $subtotal = round($baseTp + ($ownDamage - $ncbAmount) + $addons, 2);
    $gst = round($subtotal * 0.18, 2);
    $total = round($subtotal + $gst);

    return [
        'base_tp'      => $baseTp,
        'own_damage'   => $ownDamage,
        'ncb_discount' => $ncb,
        'ncb_amount'   => $ncbAmount,
        'addons'       => $addons,
        'subtotal'     => $subtotal,
        'gst'          => $gst,
        'total'        => $total,
    ];
}
