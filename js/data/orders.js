/**
 * CampusPrint - Orders Data Placeholder (js/data/orders.js)
 * Orders are loaded live from MySQL via api/orders/list.php.
 * Static dummy orders and localStorage overrides have been removed.
 */

if (typeof window !== 'undefined') {
  try {
    localStorage.removeItem('cp_orders');
  } catch (e) {}
  window.CP_ORDERS = [];
}
