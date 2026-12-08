<?php
/**
 * CampusPrint - API: List Shops with Strict Location Matching
 * Method: GET
 * Query Params: ?location_id=1&sort=price_asc&open_now=1
 */

declare(strict_types=1);

require_once __DIR__ . '/../../config/db.php';

header('Content-Type: application/json; charset=UTF-8');

$locationId = !empty($_GET['location_id']) ? (int)$_GET['location_id'] : null;
$sortBy     = $_GET['sort'] ?? 'recommended';
$openNow    = isset($_GET['open_now']) && $_GET['open_now'] === '1';

$pdo = getDBConnection();

if ($pdo === null) {
    jsonResponse(false, 'Database connection offline. Please start XAMPP MySQL.', null, 503);
}

try {
    $sql = "
        SELECT DISTINCT s.id, s.name, s.tagline, s.shop_location_id, s.address, s.phone, s.email, 
               s.opening_hours, s.prep_time, s.rating, s.total_reviews, s.loyalty_rate_per_10tk, s.is_open,
               p.bw_a4_single, p.bw_a4_double, p.color_a4_single, p.color_a4_double,
               p.bw_a3_single, p.color_a3_single,
               p.binding_spiral, p.binding_tape, p.binding_hardcover,
               p.lamination_a4, p.lamination_a3
        FROM shops s
        JOIN shop_pricing p ON p.shop_id = s.id
        LEFT JOIN shop_delivery_areas da ON da.shop_id = s.id
        WHERE s.verification_status = 'approved'
    ";

    $params = [];

    // Predefined Location Matching Rule:
    // Matches if shop is physically located in the area OR shop has configured home delivery to that area
    if ($locationId !== null) {
        $sql .= " AND (s.shop_location_id = :locId OR da.location_id = :locIdDeliv)";
        $params[':locId'] = $locationId;
        $params[':locIdDeliv'] = $locationId;
    }

    if ($openNow) {
        $sql .= " AND s.is_open = 1";
    }

    // Sorting
    if ($sortBy === 'price_asc') {
        $sql .= " ORDER BY p.bw_a4_single ASC";
    } elseif ($sortBy === 'rating_desc') {
        $sql .= " ORDER BY s.rating DESC";
    } else {
        $sql .= " ORDER BY s.rating DESC, s.total_reviews DESC";
    }

    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    $shops = $stmt->fetchAll();

    // Attach delivery areas and structured pricing per shop
    $areaStmt = $pdo->prepare("SELECT location_id, delivery_charge AS charge FROM shop_delivery_areas WHERE shop_id = :sid");
    foreach ($shops as &$shop) {
        $shop['id'] = (int)$shop['id'];
        $shop['shop_location_id'] = (int)$shop['shop_location_id'];
        $shop['is_open'] = (bool)$shop['is_open'];
        $shop['rating'] = (float)$shop['rating'];
        $shop['total_reviews'] = (int)$shop['total_reviews'];
        $shop['loyalty_rate_per_10tk'] = (float)$shop['loyalty_rate_per_10tk'];
        $shop['pricing'] = [
            'bw_a4_single'      => (float)$shop['bw_a4_single'],
            'bw_a4_double'      => (float)$shop['bw_a4_double'],
            'color_a4_single'   => (float)$shop['color_a4_single'],
            'color_a4_double'   => (float)$shop['color_a4_double'],
            'bw_a3_single'      => (float)$shop['bw_a3_single'],
            'color_a3_single'   => (float)$shop['color_a3_single'],
            'binding_spiral'    => (float)$shop['binding_spiral'],
            'binding_tape'      => (float)$shop['binding_tape'],
            'binding_hardcover' => (float)$shop['binding_hardcover'],
            'lamination_a4'     => (float)$shop['lamination_a4'],
            'lamination_a3'     => (float)$shop['lamination_a3'],
        ];
        $areaStmt->execute([':sid' => $shop['id']]);
        $areas = $areaStmt->fetchAll();
        foreach ($areas as &$a) {
            $a['location_id'] = (int)$a['location_id'];
            $a['charge'] = (float)$a['charge'];
        }
        unset($a);
        $shop['delivery_areas'] = $areas;
    }
    unset($shop);

    jsonResponse(true, 'Shops fetched successfully.', $shops);

} catch (PDOException $e) {
    jsonResponse(false, 'Failed to fetch shops: ' . $e->getMessage(), null, 500);
}
