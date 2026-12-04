/* Dhenora API client. All provider credentials stay on Render. */
(function () {
  'use strict';
  const API_PREFIX = (window.DHENORA_CONFIG && window.DHENORA_CONFIG.apiBase) || '/api';
  const nativeFetch = window.fetch.bind(window);
  const customerTokenKey = 'dhenora_customer_token';
  const adminTokenKey = 'dhenora_admin_token';

  function tokenFor(url) {
    const path = typeof url === 'string' ? url : url && url.url ? url.url : '';
    if (path.includes('/api/admin/')) return sessionStorage.getItem(adminTokenKey);
    return sessionStorage.getItem(customerTokenKey);
  }

  // Automatically attach the correct session token to same-origin API requests.
  window.fetch = function (input, init) {
    const opts = init ? { ...init } : {};
    const rawUrl = typeof input === 'string' ? input : (input && input.url) || '';
    if (rawUrl.startsWith(API_PREFIX)) {
      const headers = new Headers(opts.headers || (input instanceof Request ? input.headers : undefined));
      const token = tokenFor(rawUrl);
      if (token && !headers.has('Authorization')) headers.set('Authorization', `Bearer ${token}`);
      opts.headers = headers;
    }
    return nativeFetch(input, opts);
  };

  async function request(path, options = {}) {
    const opts = { ...options };
    const headers = new Headers(opts.headers || {});
    if (opts.body && typeof opts.body !== 'string') {
      headers.set('Content-Type', 'application/json');
      opts.body = JSON.stringify(opts.body);
    }
    opts.headers = headers;
    const response = await window.fetch(`${API_PREFIX}${path}`, opts);
    const type = response.headers.get('content-type') || '';
    const data = type.includes('application/json') ? await response.json() : await response.text();
    if (!response.ok) {
      const err = new Error(data && data.error ? data.error : `Request failed (${response.status})`);
      err.status = response.status;
      err.details = data && data.details;
      throw err;
    }
    return data;
  }

  window.DhenoraAPI = {
    request,
    setCustomerToken(token) { if (token) sessionStorage.setItem(customerTokenKey, token); else sessionStorage.removeItem(customerTokenKey); },
    getCustomerToken() { return sessionStorage.getItem(customerTokenKey); },
    setAdminToken(token) { if (token) sessionStorage.setItem(adminTokenKey, token); else sessionStorage.removeItem(adminTokenKey); },
    getAdminToken() { return sessionStorage.getItem(adminTokenKey); },
    clearCustomerToken() { sessionStorage.removeItem(customerTokenKey); },
    clearAdminToken() { sessionStorage.removeItem(adminTokenKey); }
  };
})();


/* Shared safe browser helpers. */
window.DhenoraUtils = Object.freeze({
  escapeHtml(value) { return String(value ?? '').replace(/[&<>\"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;',"'":'&#39;'}[c])); },
  normalizeIndianPhone(value) { const digits = String(value || '').replace(/\D/g, ''); return digits.length >= 10 ? digits.slice(-10) : digits; },
  formatINR(value) { return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(Number(value || 0)); }
});
