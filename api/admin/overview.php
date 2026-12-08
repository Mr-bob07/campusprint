<?php
/**
 * CampusPrint - API: Admin Platform Overview
 * Method: GET
 */

declare(strict_types=1);

require_once __DIR__ . '/../../config/db.php';

header('Content-Type: application/json; charset=UTF-8');

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    jsonResponse(false, 'Method Not Allowed', null, 405);
}

requireAuth('admin');

$pdo = getDBConnection();
if ($pdo === null) {
    jsonResponse(false, 'Database connection offline. Please start XAMPP MySQL.', null, 503);
}

try {
    $shops = $pdo->query("
        SELECT s.id, s.name, s.address, s.phone, s.email, s.rating, s.total_reviews,
               s.is_open, s.verification_status, so.owner_name,
               p.bw_a4_single, p.color_a4_single
        FROM shops s
        LEFT JOIN shop_owners so ON so.user_id = s.owner_id
        LEFT JOIN shop_pricing p ON p.shop_id = s.id
        ORDER BY s.created_at DESC
    ")->fetchAll();

    $users = $pdo->query("
        SELECT u.id, u.email, u.phone, u.role, u.is_active, u.created_at,
               COALESCE(c.full_name, so.owner_name, 'Platform Admin') AS display_name
        FROM users u
        LEFT JOIN customers c ON c.user_id = u.id
        LEFT JOIN shop_owners so ON so.user_id = u.id
        ORDER BY u.created_at DESC
    ")->fetchAll();

    jsonResponse(true, 'Admin overview loaded.', [
        'shops' => $shops,
        'users' => $users
    ]);
} catch (PDOException $e) {
    jsonResponse(false, 'Failed to load admin overview: ' . $e->getMessage(), null, 500);
}
