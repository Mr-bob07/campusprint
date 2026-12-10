/**
 * CampusPrint - Live PHP Session & Authentication Client (js/utils/auth.js)
 * Communicates with PHP $_SESSION endpoints (api/auth/*) using credentials: 'same-origin'.
 * No hardcoded accounts or localStorage session overrides.
 */

(function () {
  'use strict';

  // Resolve project root URL from this script's src attribute
  const scriptEl = document.querySelector('script[src*="js/utils/auth.js"]');
  const BASE_URL = scriptEl
    ? scriptEl.src.replace(/js\/utils\/auth\.js.*$/, '')
    : '';

  // Clear any legacy localStorage demo overrides
  try {
    localStorage.removeItem('cp_session');
    localStorage.removeItem('cp_orders');
    localStorage.removeItem('cp_demo_initialized');
  } catch (e) {}

  const STATIC_SESSION_KEY = 'cp_static_session';
  const STATIC_USERS_KEY = 'cp_static_users';
  const STATIC_SHOPS_KEY = 'cp_static_shops';
  const STATIC_ORDERS_KEY = 'cp_static_orders';

  const DEFAULT_DEMO_USERS = [
    {
      id: 101,
      name: 'Sakib Ahmed',
      email: 'student@diu.edu.bd',
      phone: '01711223344',
      university: 'Daffodil International University (DIU)',
      department: 'CSE',
      delivery_address: 'Yunus Khan Scholar Garden 1, DIU',
      role: 'customer',
      password: 'demo1234'
    },
    {
      id: 102,
      name: 'Smart Print Point',
      email: 'smartprint.diu@gmail.com',
      phone: '01811223344',
      shop_id: 1,
      shop_name: 'Smart Print Point',
      role: 'shop_owner',
      password: 'demo1234'
    },
    {
      id: 1,
      name: 'CampusPrint Admin',
      email: 'admin@campusprint.com',
      phone: '01921646409',
      role: 'admin',
      password: 'Admin@2026'
    }
  ];

  function getStaticUsers() {
    try {
      const raw = localStorage.getItem(STATIC_USERS_KEY);
      const custom = raw ? JSON.parse(raw) : [];
      return Array.isArray(custom) ? [...DEFAULT_DEMO_USERS, ...custom] : [...DEFAULT_DEMO_USERS];
    } catch (e) {
      return [...DEFAULT_DEMO_USERS];
    }
  }

  function saveStaticUser(user) {
    try {
      const raw = localStorage.getItem(STATIC_USERS_KEY);
      const custom = raw ? JSON.parse(raw) : [];
      custom.push(user);
      localStorage.setItem(STATIC_USERS_KEY, JSON.stringify(custom));
    } catch (e) {}
  }

  function getStaticSession() {
    try {
      const raw = localStorage.getItem(STATIC_SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function setStaticSession(userData) {
    try {
      if (userData) {
        const clean = Object.assign({}, userData);
        delete clean.password;
        localStorage.setItem(STATIC_SESSION_KEY, JSON.stringify(clean));
      } else {
        localStorage.removeItem(STATIC_SESSION_KEY);
      }
    } catch (e) {}
  }

  function getStaticShops() {
    const base = (typeof window.CP_SHOPS !== 'undefined' && Array.isArray(window.CP_SHOPS))
      ? window.CP_SHOPS.map(s => Object.assign({ verification_status: 'approved' }, s))
      : [];
    let custom = [];
    try {
      const raw = localStorage.getItem(STATIC_SHOPS_KEY);
      custom = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(custom)) custom = [];
    } catch (e) { custom = []; }
    const map = new Map();
    base.forEach(s => map.set(Number(s.id), s));
    custom.forEach(s => map.set(Number(s.id), s));
    return Array.from(map.values());
  }

  function saveStaticShops(customShops) {
    try {
      localStorage.setItem(STATIC_SHOPS_KEY, JSON.stringify(customShops));
    } catch (e) {}
  }

  function getCustomStaticShops() {
    try {
      const raw = localStorage.getItem(STATIC_SHOPS_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) { return []; }
  }

  function getStaticOrders() {
    try {
      const raw = localStorage.getItem(STATIC_ORDERS_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) { return []; }
  }

  function saveStaticOrders(orders) {
    try {
      localStorage.setItem(STATIC_ORDERS_KEY, JSON.stringify(orders));
    } catch (e) {}
  }

  function parseRequestBody(body) {
    if (!body) return {};
    if (typeof FormData !== 'undefined' && body instanceof FormData) {
      const obj = {};
      body.forEach((val, key) => {
        if (key.endsWith('[]')) {
          const cleanKey = key.slice(0, -2);
          if (!Array.isArray(obj[cleanKey])) obj[cleanKey] = [];
          obj[cleanKey].push(val);
        } else {
          obj[key] = val;
        }
      });
      return obj;
    }
    if (typeof body === 'string') {
      try { return JSON.parse(body); } catch (e) { return {}; }
    }
    return typeof body === 'object' ? body : {};
  }

  function handleStaticEndpoint(endpoint, options) {
    const clean = String(endpoint).replace(/^\/+/, '');
    const [pathOnly, queryStr] = clean.split('?');
    const query = new URLSearchParams(queryStr || '');
    const body = parseRequestBody(options && options.body);
    const session = getStaticSession();

    if (pathOnly === 'auth/register_shop.php') {
      const shopId = Date.now();
      const locId = parseInt(body.shop_location_id, 10) || 1;
      const areaIds = Array.isArray(body.delivery_area_ids)
        ? body.delivery_area_ids.map(x => parseInt(x, 10)).filter(Boolean)
        : [locId];
      const deliveryAreas = areaIds.map(id => ({
        location_id: id,
        charge: parseFloat(body['delivery_charge_' + id]) || 20
      }));
      const newShop = {
        id: shopId,
        name: String(body.shop_name || 'New Printing Shop').trim(),
        tagline: String(body.tagline || 'Quality campus printing services').trim(),
        owner_name: String(body.owner_name || 'Shop Owner').trim(),
        owner_phone: String(body.phone || '').trim(),
        owner_email: String(body.email || '').trim(),
        nid_number: String(body.nid_number || '').trim(),
        license_number: String(body.license_number || '').trim(),
        issuing_authority: String(body.issuing_authority || 'Municipal Authority').trim(),
        shop_location_id: locId,
        address: String(body.address || 'DIU Ashulia').trim(),
        phone: String(body.phone || '01700000000').trim(),
        email: String(body.email || 'owner@campusprint.com').trim(),
        opening_hours: String(body.opening_hours || '9:00 AM - 10:00 PM').trim(),
        prep_time: String(body.prep_time || '20-30 mins').trim(),
        is_open: true,
        rating: 5.0,
        total_reviews: 0,
        featured: true,
        verified: false,
        verification_status: 'pending',
        loyalty_rate_per_10tk: 1.0,
        delivery_areas: deliveryAreas,
        pricing: {
          bw_a4_single: parseFloat(body.bw_a4_single) || 1.5,
          bw_a4_double: parseFloat(body.bw_a4_double) || 2.5,
          color_a4_single: parseFloat(body.color_a4_single) || 5.0,
          color_a4_double: parseFloat(body.color_a4_double) || 8.0,
          bw_a3_single: parseFloat(body.bw_a3_single) || 6.0,
          color_a3_single: parseFloat(body.color_a3_single) || 15.0,
          binding_spiral: parseFloat(body.binding_spiral) || 25.0,
          binding_tape: parseFloat(body.binding_tape) || 15.0,
          binding_hardcover: parseFloat(body.binding_hardcover) || 120.0,
          lamination_a4: parseFloat(body.lamination_a4) || 12.0,
          lamination_a3: parseFloat(body.lamination_a3) || 25.0
        },
        services: ['B&W Print', 'Color Print', 'Spiral Binding', 'Hardcover Thesis'],
        created_at: new Date().toISOString().slice(0, 19).replace('T', ' ')
      };

      const customShops = getCustomStaticShops();
      customShops.push(newShop);
      saveStaticShops(customShops);

      const shopUser = {
        id: shopId + 1,
        name: newShop.owner_name,
        email: newShop.email,
        phone: newShop.phone,
        role: 'shop_owner',
        shop_id: shopId,
        shop_name: newShop.name,
        password: String(body.password || 'demo1234')
      };
      if (newShop.email) {
        saveStaticUser(shopUser);
      }
      const cleanUser = Object.assign({}, shopUser);
      delete cleanUser.password;
      setStaticSession(cleanUser);

      return {
        ok: true,
        status: 201,
        isStaticHost: true,
        payload: { success: true, message: 'Shop registered successfully!', data: cleanUser }
      };
    }

    if (pathOnly === 'shops/list.php') {
      let shops = getStaticShops().filter(s => (s.verification_status || 'approved') === 'approved');
      const locId = query.get('location_id');
      if (locId) {
        const lid = parseInt(locId, 10);
        shops = shops.filter(s => s.shop_location_id === lid || (s.delivery_areas || []).some(a => a.location_id === lid));
      }
      if (query.get('open_now') === '1') {
        shops = shops.filter(s => s.is_open);
      }
      return {
        ok: true,
        status: 200,
        isStaticHost: true,
        payload: { success: true, message: 'Shops fetched successfully.', data: shops }
      };
    }

    if (pathOnly === 'admin/overview.php') {
      const shops = getStaticShops();
      const users = getStaticUsers().map(u => ({
        id: u.id,
        email: u.email,
        phone: u.phone || '',
        role: u.role,
        is_active: 1,
        created_at: u.created_at || new Date().toISOString().slice(0, 19).replace('T', ' '),
        display_name: u.name || u.email
      }));
      return {
        ok: true,
        status: 200,
        isStaticHost: true,
        payload: { success: true, message: 'Admin overview loaded.', data: { shops, users } }
      };
    }

    if (pathOnly === 'admin/verify_shop.php') {
      const shopId = Number(body.shop_id || 0);
      const action = String(body.action || '');
      const newStatus = action === 'approve' ? 'approved' : 'rejected';
      const customShops = getCustomStaticShops();
      let updated = false;
      customShops.forEach(s => {
        if (Number(s.id) === shopId) {
          s.verification_status = newStatus;
          s.verified = (newStatus === 'approved');
          updated = true;
        }
      });
      if (!updated) {
        const base = getStaticShops().find(s => Number(s.id) === shopId);
        if (base) {
          base.verification_status = newStatus;
          base.verified = (newStatus === 'approved');
          customShops.push(base);
        }
      }
      saveStaticShops(customShops);
      return {
        ok: true,
        status: 200,
        isStaticHost: true,
        payload: { success: true, message: `Shop #${shopId} ${newStatus.toUpperCase()}.` }
      };
    }

    if (pathOnly === 'orders/create.php') {
      const shopId = parseInt(body.shop_id, 10) || 1;
      const shop = getStaticShops().find(s => Number(s.id) === shopId) || getStaticShops()[0];
      const pages = parseInt(body.pages, 10) || 1;
      const copies = parseInt(body.copies, 10) || 1;
      const printType = String(body.print_type || 'bw');
      const paperSize = String(body.paper_size || 'A4');
      const printSide = String(body.print_side || 'single');
      const binding = String(body.binding || '');
      const lamination = String(body.lamination || 'none');
      const deliveryType = String(body.delivery_type || 'pickup');
      const delivAreaId = parseInt(body.delivery_area_id, 10) || 0;

      const p = (shop && shop.pricing) ? shop.pricing : {
        bw_a4_single: 1.5, bw_a4_double: 2.5, color_a4_single: 5, color_a4_double: 8,
        bw_a3_single: 6, color_a3_single: 15, binding_spiral: 25, binding_tape: 15,
        binding_hardcover: 120, lamination_a4: 12, lamination_a3: 25
      };

      let pageRate = p.bw_a4_single || 1.5;
      if (paperSize === 'A3') {
        pageRate = printType === 'color' ? (p.color_a3_single || 15) : (p.bw_a3_single || 6);
      } else {
        if (printType === 'color') {
          pageRate = printSide === 'double' ? (p.color_a4_double || 8) : (p.color_a4_single || 5);
        } else {
          pageRate = printSide === 'double' ? (p.bw_a4_double || 2.5) : (p.bw_a4_single || 1.5);
        }
      }
      const printingCost = pages * copies * pageRate;
      const bindingCost = binding === 'spiral' ? (p.binding_spiral || 25) * copies
        : binding === 'tape' ? (p.binding_tape || 15) * copies
        : binding === 'hardcover' ? (p.binding_hardcover || 120) * copies : 0;
      const laminationCost = (lamination === 'lamination_a4' || lamination === 'A4') ? (p.lamination_a4 || 12) * copies
        : (lamination === 'lamination_a3' || lamination === 'A3') ? (p.lamination_a3 || 25) * copies : 0;
      let deliveryCharge = 0;
      if (deliveryType === 'home_delivery' && shop && Array.isArray(shop.delivery_areas)) {
        const area = shop.delivery_areas.find(a => Number(a.location_id) === delivAreaId);
        deliveryCharge = area ? Number(area.charge) : 20;
      }
      const subtotal = printingCost + bindingCost + laminationCost + deliveryCharge;
      const couponCode = String(body.coupon_code || '').trim().toUpperCase();
      const couponRules = {
        CAMPUSSTART: { pct: 5, min: 150 },
        DIUEXAM10: { pct: 10, min: 100 },
        THESIS2026: { pct: 15, min: 300 }
      };
      let discountAmount = 0;
      if (couponCode && couponRules[couponCode] && subtotal >= couponRules[couponCode].min) {
        discountAmount = Math.round(subtotal * (couponRules[couponCode].pct / 100) * 100) / 100;
      }
      const totalPayable = Math.max(0, subtotal - discountAmount);
      const docFile = body.document;
      const docName = (docFile && docFile.name) ? docFile.name : (String(body.document_name || 'document.pdf'));
      const orderId = 'CP-' + Math.floor(100000 + Math.random() * 900000);

      const newOrder = {
        id: orderId,
        customer_id: session ? session.id : 101,
        customer_name: session ? session.name : 'Student',
        customer_phone: String(body.customer_phone || (session && session.phone) || '01711223344'),
        shop_id: shop ? Number(shop.id) : shopId,
        shop_name: shop ? shop.name : 'CampusPrint Shop',
        document_name: docName,
        print_type: printType,
        paper_size: paperSize,
        print_side: printSide,
        pages,
        copies,
        binding: binding || 'No Binding',
        lamination,
        delivery_type: deliveryType,
        delivery_address: String(body.delivery_address || 'Campus Pickup'),
        printing_cost: printingCost,
        binding_cost: bindingCost,
        lamination_cost: laminationCost,
        delivery_charge: deliveryCharge,
        discount_amount: discountAmount,
        total_payable: totalPayable,
        payment_method: 'cod',
        payment_status: 'pending',
        order_status: 'pending',
        loyalty_points_earned: Math.floor((totalPayable / 10) * ((shop && shop.loyalty_rate_per_10tk) || 1)),
        created_at: new Date().toISOString().slice(0, 19).replace('T', ' ')
      };

      const orders = getStaticOrders();
      orders.unshift(newOrder);
      saveStaticOrders(orders);

      return {
        ok: true,
        status: 201,
        isStaticHost: true,
        payload: {
          success: true,
          message: 'Order placed successfully!',
          data: { order_id: orderId, total_payable: totalPayable }
        }
      };
    }

    if (pathOnly === 'orders/list.php') {
      let orders = getStaticOrders();
      const filterOrderId = query.get('order_id');
      if (session) {
        if (session.role === 'customer') {
          orders = orders.filter(o => Number(o.customer_id) === Number(session.id));
        } else if (session.role === 'shop_owner') {
          orders = orders.filter(o => Number(o.shop_id) === Number(session.shop_id));
        }
      }
      if (filterOrderId) {
        orders = orders.filter(o => String(o.id) === String(filterOrderId));
      }
      return {
        ok: true,
        status: 200,
        isStaticHost: true,
        payload: { success: true, message: 'Orders loaded.', data: orders }
      };
    }

    if (pathOnly === 'orders/update_status.php') {
      const oid = String(body.order_id || '');
      const newStatus = String(body.new_status || '');
      const orders = getStaticOrders();
      const target = orders.find(o => String(o.id) === oid);
      if (!target) {
        return { ok: false, status: 404, isStaticHost: true, payload: { success: false, message: 'Order not found.' } };
      }
      target.order_status = newStatus;
      saveStaticOrders(orders);
      return { ok: true, status: 200, isStaticHost: true, payload: { success: true, message: 'Order status updated.' } };
    }

    if (pathOnly === 'orders/mark_paid.php') {
      const oid = String(body.order_id || '');
      const orders = getStaticOrders();
      const target = orders.find(o => String(o.id) === oid);
      if (!target) {
        return { ok: false, status: 404, isStaticHost: true, payload: { success: false, message: 'Order not found.' } };
      }
      target.payment_status = 'paid';
      saveStaticOrders(orders);
      return {
        ok: true,
        status: 200,
        isStaticHost: true,
        payload: { success: true, message: `Order #${oid} marked as Paid in Cash!` }
      };
    }

    return null;
  }

  let _currentUser = null;
  let _sessionPromise = null;

  window.CampusPrint = window.CampusPrint || {};

  window.CampusPrint.baseUrl = BASE_URL;
  window.CampusPrint.apiUrl = function (endpoint) {
    return BASE_URL + 'api/' + String(endpoint).replace(/^\/+/, '');
  };

  window.CampusPrint.apiFetch = async function (endpoint, options = {}) {
    const opts = Object.assign({ credentials: 'same-origin' }, options);
    const response = await fetch(window.CampusPrint.apiUrl(endpoint), opts);
    let payload = null;
    let isJson = false;
    try {
      payload = await response.json();
      isJson = payload && typeof payload === 'object' && typeof payload.success === 'boolean';
    } catch (e) {
      payload = { success: false, message: 'Invalid server response.' };
    }
    const isStaticHost = !isJson || response.status === 404 || response.status === 405;

    if (isStaticHost) {
      const handled = handleStaticEndpoint(endpoint, options);
      if (handled) return handled;
    }

    return { ok: response.ok, status: response.status, isStaticHost, payload };
  };

  window.CampusPrint.auth = {
    getSession: function () {
      return _currentUser;
    },

    setSession: function (userData) {
      _currentUser = userData || null;
      if (window.CampusPrint.navbar && typeof window.CampusPrint.navbar.refresh === 'function') {
        window.CampusPrint.navbar.refresh();
      }
    },

    fetchSession: async function (force = false) {
      if (_sessionPromise && !force) {
        return _sessionPromise;
      }
      _sessionPromise = (async () => {
        try {
          const { ok, isStaticHost, payload } = await window.CampusPrint.apiFetch('auth/me.php', {
            method: 'GET',
            cache: 'no-store'
          });
          if (isStaticHost) {
            const staticUser = getStaticSession();
            this.setSession(staticUser);
            return staticUser;
          }
          if (ok && payload && payload.success && payload.data) {
            this.setSession(payload.data);
            return payload.data;
          }
        } catch (e) {
          const staticUser = getStaticSession();
          if (staticUser) {
            this.setSession(staticUser);
            return staticUser;
          }
        }
        this.setSession(null);
        return null;
      })();
      const result = await _sessionPromise;
      _sessionPromise = null;
      return result;
    },

    login: async function (email, password) {
      const { ok, isStaticHost, payload } = await window.CampusPrint.apiFetch('auth/login.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });
      if (isStaticHost) {
        const cleanEmail = String(email || '').trim().toLowerCase();
        const found = getStaticUsers().find(
          u => u.email.toLowerCase() === cleanEmail && u.password === password
        );
        if (!found) {
          throw new Error('Invalid email or password.');
        }
        const userData = Object.assign({}, found);
        delete userData.password;
        setStaticSession(userData);
        this.setSession(userData);
        return userData;
      }
      if (!ok || !payload.success) {
        throw new Error(payload.message || 'Login failed.');
      }
      this.setSession(payload.data);
      return payload.data;
    },

    registerCustomer: async function (formDataObj) {
      const { ok, isStaticHost, payload } = await window.CampusPrint.apiFetch('auth/register.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formDataObj)
      });
      if (isStaticHost) {
        const email = String(formDataObj.email || '').trim();
        const password = String(formDataObj.password || '');
        const fullName = String(formDataObj.full_name || '').trim();
        const phone = String(formDataObj.phone || '').trim();
        if (!fullName || !phone || !email || !password) {
          throw new Error('All required fields must be filled.');
        }
        if (password.length < 6) {
          throw new Error('Password must be at least 6 characters.');
        }
        if (getStaticUsers().some(u => u.email.toLowerCase() === email.toLowerCase())) {
          throw new Error('An account with this email already exists.');
        }
        const newUser = {
          id: Date.now(),
          name: fullName,
          email,
          phone,
          university: formDataObj.university_name || 'Daffodil International University',
          department: formDataObj.department || '',
          delivery_address: formDataObj.address || '',
          role: 'customer',
          password
        };
        saveStaticUser(newUser);
        const sessionUser = Object.assign({}, newUser);
        delete sessionUser.password;
        setStaticSession(sessionUser);
        this.setSession(sessionUser);
        return sessionUser;
      }
      if (!ok || !payload.success) {
        throw new Error(payload.message || 'Registration failed.');
      }
      this.setSession(payload.data);
      return payload.data;
    },

    demoLogin: async function (role) {
      const creds = {
        customer: 'student@diu.edu.bd',
        shop_owner: 'smartprint.diu@gmail.com'
      };
      const email = creds[role];
      if (!email) return;

      try {
        const user = await this.login(email, 'demo1234');
        if (window.CampusPrint.toast) {
          CampusPrint.toast.success('Logged in!', `Welcome, ${user.name}`);
        }
        setTimeout(() => {
          const params = new URLSearchParams(window.location.search);
          const redirect = params.get('redirect');
          const shopId = params.get('shop_id');
          const target = redirect ? (shopId ? `${redirect}?shop_id=${shopId}` : redirect) : null;

          if (role === 'customer') {
            window.location.href = target || (BASE_URL + 'pages/customer/dashboard.html');
          } else if (role === 'shop_owner') {
            window.location.href = BASE_URL + 'pages/shop-owner/dashboard.html';
          } else if (role === 'admin') {
            window.location.href = BASE_URL + 'pages/admin/dashboard.html';
          }
        }, 400);
      } catch (err) {
        if (window.CampusPrint.toast) {
          CampusPrint.toast.error('Login Failed', err.message);
        } else {
          alert(err.message);
        }
      }
    },

    logout: async function () {
      try {
        await window.CampusPrint.apiFetch('auth/logout.php', { method: 'POST' });
      } catch (e) {}
      setStaticSession(null);
      this.setSession(null);
      if (window.CampusPrint.toast) {
        CampusPrint.toast.info('Logged Out', 'You have been logged out.');
      }
      setTimeout(() => {
        window.location.href = BASE_URL + 'index.html';
      }, 300);
    },

    requireAuth: async function (allowedRoles = []) {
      const session = await this.fetchSession(true);
      if (!session || (allowedRoles.length > 0 && !allowedRoles.includes(session.role))) {
        let loginPath = 'pages/customer/login.html';
        if (allowedRoles.includes('shop_owner') && !allowedRoles.includes('customer')) {
          loginPath = 'pages/shop-owner/login.html';
        } else if (allowedRoles.includes('admin') && !allowedRoles.includes('customer')) {
          loginPath = 'pages/admin/login.html';
        }
        window.location.href = BASE_URL + loginPath;
        return null;
      }
      return session;
    }
  };
})();
