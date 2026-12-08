<?php
/**
 * CampusPrint - API: List Orders (Strictly Filtered by Logged-In User)
 * Method: GET
 * Optional Query: ?order_id=CP-XXXX
 */

declare(strict_types=1);

require_once __DIR__ . '/../../config/db.php';

header('Content-Type: application/json; charset=UTF-8');

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    jsonResponse(false, 'Method Not Allowed', null, 405);
}

$user = requireAuth();
$userId = (int)$_SESSION['user_id'];
$orderId = trim($_GET['order_id'] ?? '');

$pdo = getDBConnection();
if ($pdo === null) {
    jsonResponse(false, 'Database connection offline. Please start XAMPP MySQL.', null, 503);
}

try {
    $params = [];
    $where = [];

    if ($user['role'] === 'customer') {
        $where[] = 'o.customer_id = :uid';
        $params[':uid'] = $userId;
    } elseif ($user['role'] === 'shop_owner') {
        $where[] = 's.owner_id = :uid';
        $params[':uid'] = $userId;
    } elseif ($user['role'] !== 'admin') {
        jsonResponse(false, 'Forbidden.', null, 403);
    }

    if ($orderId !== '') {
        $where[] = 'o.id = :oid';
        $params[':oid'] = $orderId;
    }

    $whereSql = count($where) > 0 ? ('WHERE ' . implode(' AND ', $where)) : '';

    $sql = "
        SELECT o.id, o.customer_id, o.shop_id, o.document_name, o.document_path,
               o.print_type, o.paper_size, o.print_side, o.pages, o.copies,
               o.binding, o.lamination, o.delivery_type, o.delivery_area_id, o.delivery_address,
               o.customer_phone, o.preferred_time, o.printing_cost, o.binding_cost,
               o.lamination_cost, o.delivery_charge, o.discount_amount, o.total_payable,
               o.payment_method, o.payment_status, o.order_status, o.loyalty_points_earned,
               o.created_at, o.updated_at,
               s.name AS shop_name,
               COALESCE(c.full_name, u.email) AS customer_name
        FROM orders o
        JOIN shops s ON s.id = o.shop_id
        JOIN users u ON u.id = o.customer_id
        LEFT JOIN customers c ON c.user_id = o.customer_id
        {$whereSql}
        ORDER BY o.created_at DESC
    ";

    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    $orders = $stmt->fetchAll();

    foreach ($orders as &$row) {
        $row['customer_id'] = (int)$row['customer_id'];
        $row['shop_id'] = (int)$row['shop_id'];
        $row['pages'] = (int)$row['pages'];
        $row['copies'] = (int)$row['copies'];
        $row['printing_cost'] = (float)$row['printing_cost'];
        $row['binding_cost'] = (float)$row['binding_cost'];
        $row['lamination_cost'] = (float)$row['lamination_cost'];
        $row['delivery_charge'] = (float)$row['delivery_charge'];
        $row['discount_amount'] = (float)$row['discount_amount'];
        $row['total_payable'] = (float)$row['total_payable'];
        $row['loyalty_points_earned'] = (int)$row['loyalty_points_earned'];
    }
    unset($row);

    jsonResponse(true, 'Orders loaded.', $orders);
} catch (PDOException $e) {
    jsonResponse(false, 'Failed to fetch orders: ' . $e->getMessage(), null, 500);
}
