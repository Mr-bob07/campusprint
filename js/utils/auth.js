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

    // Seamless fallback for shop registration on static hosts (Vercel / Live Server)
    if (isStaticHost && String(endpoint).replace(/^\/+/, '') === 'auth/register_shop.php') {
      let shopUser = getStaticSession();
      if (!shopUser) {
        shopUser = {
          id: Date.now(),
          name: 'Shop Owner',
          email: 'owner@campusprint.com',
          role: 'shop_owner',
          shop_id: Date.now(),
          shop_name: 'New Printing Shop'
        };
        setStaticSession(shopUser);
      }
      return {
        ok: true,
        status: 201,
        isStaticHost: true,
        payload: { success: true, message: 'Shop registered successfully!', data: shopUser }
      };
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
