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
    try {
      payload = await response.json();
    } catch (e) {
      payload = { success: false, message: 'Invalid server response.' };
    }
    return { ok: response.ok, status: response.status, payload };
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
          const { ok, payload } = await window.CampusPrint.apiFetch('auth/me.php', {
            method: 'GET',
            cache: 'no-store'
          });
          if (ok && payload && payload.success && payload.data) {
            this.setSession(payload.data);
            return payload.data;
          }
        } catch (e) {}
        this.setSession(null);
        return null;
      })();
      const result = await _sessionPromise;
      _sessionPromise = null;
      return result;
    },

    login: async function (email, password) {
      const { ok, payload } = await window.CampusPrint.apiFetch('auth/login.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });
      if (!ok || !payload.success) {
        throw new Error(payload.message || 'Login failed.');
      }
      this.setSession(payload.data);
      return payload.data;
    },

    registerCustomer: async function (formDataObj) {
      const { ok, payload } = await window.CampusPrint.apiFetch('auth/register.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formDataObj)
      });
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
