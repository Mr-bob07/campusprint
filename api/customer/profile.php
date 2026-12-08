<?php
/**
 * CampusPrint - API: Customer Profile (GET & POST)
 * Strictly filters/updates by logged-in $_SESSION['user_id']
 */

declare(strict_types=1);

require_once __DIR__ . '/../../config/db.php';

header('Content-Type: application/json; charset=UTF-8');

$authUser = requireAuth('customer');
$userId = (int)$_SESSION['user_id'];

$pdo = getDBConnection();
if ($pdo === null) {
    jsonResponse(false, 'Database connection offline. Please start XAMPP MySQL.', null, 503);
}

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    try {
        $stmt = $pdo->prepare("
            SELECT u.id, u.email, u.phone,
                   c.full_name, c.university_name, c.department, c.delivery_address
            FROM users u
            LEFT JOIN customers c ON c.user_id = u.id
            WHERE u.id = :uid
            LIMIT 1
        ");
        $stmt->execute([':uid' => $userId]);
        $profile = $stmt->fetch();

        if (!$profile) {
            jsonResponse(false, 'Customer profile not found.', null, 404);
        }

        jsonResponse(true, 'Profile loaded.', $profile);
    } catch (PDOException $e) {
        jsonResponse(false, 'Failed to load profile: ' . $e->getMessage(), null, 500);
    }
}

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $input = json_decode(file_get_contents('php://input'), true) ?? $_POST;
    $fullName = trim($input['full_name'] ?? '');
    $phone    = trim($input['phone'] ?? '');
    $dept     = trim($input['department'] ?? '');
    $address  = trim($input['delivery_address'] ?? '');

    if ($fullName === '' || $phone === '') {
        jsonResponse(false, 'Full name and phone number are required.', null, 400);
    }

    try {
        $pdo->beginTransaction();

        $uStmt = $pdo->prepare("UPDATE users SET phone = :phone WHERE id = :uid");
        $uStmt->execute([':phone' => $phone, ':uid' => $userId]);

        $cStmt = $pdo->prepare("
            UPDATE customers
            SET full_name = :name, department = :dept, delivery_address = :addr
            WHERE user_id = :uid
        ");
        $cStmt->execute([
            ':name' => $fullName,
            ':dept' => $dept,
            ':addr' => $address,
            ':uid'  => $userId
        ]);

        $pdo->commit();

        $_SESSION['cp_user']['name'] = $fullName;
        $_SESSION['cp_user']['phone'] = $phone;
        $_SESSION['cp_user']['department'] = $dept;
        $_SESSION['cp_user']['delivery_address'] = $address;

        jsonResponse(true, 'Profile updated successfully.', $_SESSION['cp_user']);
    } catch (PDOException $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        jsonResponse(false, 'Failed to update profile: ' . $e->getMessage(), null, 500);
    }
}

jsonResponse(false, 'Method Not Allowed', null, 405);
