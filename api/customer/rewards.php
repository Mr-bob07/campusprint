<?php
/**
 * CampusPrint - API: Customer Loyalty Rewards
 * Method: GET
 * Strictly filters by logged-in $_SESSION['user_id']
 */

declare(strict_types=1);

require_once __DIR__ . '/../../config/db.php';

header('Content-Type: application/json; charset=UTF-8');

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    jsonResponse(false, 'Method Not Allowed', null, 405);
}

requireAuth('customer');
$userId = (int)$_SESSION['user_id'];

$pdo = getDBConnection();
if ($pdo === null) {
    jsonResponse(false, 'Database connection offline. Please start XAMPP MySQL.', null, 503);
}

try {
    $stmt = $pdo->prepare("
        SELECT lb.shop_id, lb.points_balance, lb.updated_at,
               s.name AS shop_name, s.loyalty_rate_per_10tk
        FROM loyalty_balances lb
        JOIN shops s ON s.id = lb.shop_id
        WHERE lb.customer_id = :uid
        ORDER BY lb.points_balance DESC
    ");
    $stmt->execute([':uid' => $userId]);
    $balances = $stmt->fetchAll();

    $totalPoints = 0;
    foreach ($balances as &$row) {
        $row['shop_id'] = (int)$row['shop_id'];
        $row['points_balance'] = (int)$row['points_balance'];
        $row['loyalty_rate_per_10tk'] = (float)$row['loyalty_rate_per_10tk'];
        $totalPoints += $row['points_balance'];
    }
    unset($row);

    jsonResponse(true, 'Loyalty balances loaded.', [
        'total_points' => $totalPoints,
        'balances'     => $balances
    ]);
} catch (PDOException $e) {
    jsonResponse(false, 'Failed to load rewards: ' . $e->getMessage(), null, 500);
}
