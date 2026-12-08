<?php
/**
 * CampusPrint - API: Current Authenticated User
 * Method: GET
 */

declare(strict_types=1);

require_once __DIR__ . '/../../config/db.php';

header('Content-Type: application/json; charset=UTF-8');

$sessionUser = requireAuth();
$userId = (int)$_SESSION['user_id'];

$pdo = getDBConnection();
if ($pdo === null) {
    jsonResponse(false, 'Database connection offline.', null, 503);
}

try {
    $stmt = $pdo->prepare("SELECT id, email, phone, role, is_active FROM users WHERE id = :uid LIMIT 1");
    $stmt->execute([':uid' => $userId]);
    $user = $stmt->fetch();

    if (!$user || (int)$user['is_active'] !== 1) {
        $_SESSION = [];
        session_destroy();
        jsonResponse(false, 'Session expired or account inactive.', null, 401);
    }

    $userData = [
        'id'    => (int)$user['id'],
        'email' => $user['email'],
        'phone' => $user['phone'],
        'role'  => $user['role'],
        'name'  => $user['email']
    ];

    if ($user['role'] === 'customer') {
        $custStmt = $pdo->prepare("SELECT full_name, university_name, department, delivery_address FROM customers WHERE user_id = :uid LIMIT 1");
        $custStmt->execute([':uid' => $userId]);
        $cust = $custStmt->fetch();
        if ($cust) {
            $userData['name']             = $cust['full_name'];
            $userData['university']       = $cust['university_name'];
            $userData['department']       = $cust['department'];
            $userData['delivery_address'] = $cust['delivery_address'];
        }
    } elseif ($user['role'] === 'shop_owner') {
        $shopStmt = $pdo->prepare("SELECT s.id AS shop_id, s.name AS shop_name, s.verification_status, so.owner_name FROM shop_owners so LEFT JOIN shops s ON s.owner_id = so.user_id WHERE so.user_id = :uid LIMIT 1");
        $shopStmt->execute([':uid' => $userId]);
        $shopInfo = $shopStmt->fetch();
        if ($shopInfo) {
            $userData['name']      = $shopInfo['owner_name'];
            $userData['shop_id']   = $shopInfo['shop_id'] ? (int)$shopInfo['shop_id'] : null;
            $userData['shop_name'] = $shopInfo['shop_name'];
            $userData['status']    = $shopInfo['verification_status'];
        }
    } elseif ($user['role'] === 'admin') {
        $userData['name'] = 'Platform Administrator';
    }

    $_SESSION['cp_user'] = $userData;
    jsonResponse(true, 'Authenticated user loaded.', $userData);
} catch (PDOException $e) {
    jsonResponse(false, 'Failed to load user session: ' . $e->getMessage(), null, 500);
}
