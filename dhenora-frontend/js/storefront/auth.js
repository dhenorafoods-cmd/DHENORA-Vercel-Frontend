// DHENORA storefront feature functions. Loaded as classic scripts to preserve legacy inline-handler compatibility.

function openAuth(mode) {
  authMode = mode || 'login';
  updateAuthModeUI();
  const refFromUrl = new URLSearchParams(window.location.search).get('ref');
  const refField = document.getElementById('auth-ref');
  if (refField && authMode === 'signup' && refFromUrl && !refField.value) {
    refField.value = refFromUrl.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 15);
  }
  renderReturningCustomerBox();
  openModal('auth-modal');
  setTimeout(initGoogleSignInUI, 80);
}

function toggleAuthMode() {
  authMode = authMode === 'login' ? 'signup' : 'login';
  updateAuthModeUI();
}

function updateAuthModeUI() {
  const isSignup = authMode === 'signup';
  document.querySelectorAll('.auth-signup-only').forEach(el => {
    el.style.display = isSignup ? '' : 'none';
  });
  document.querySelectorAll('.auth-login-only').forEach(el => {
    el.style.display = isSignup ? 'none' : '';
  });
  document.getElementById('auth-title').textContent = isSignup ? 'Create Account' : 'Welcome Back';
  document.getElementById('auth-sub').textContent = isSignup
    ? 'Create your DHENORA account with a unique username and your details.'
    : 'Sign in using your username, mobile number or Gmail ID and password.';
  document.getElementById('auth-submit-btn').textContent = isSignup ? 'Create Account' : 'Sign In';
  document.getElementById('auth-switch-text').textContent = isSignup ? 'Already have an account?' : 'New here?';
  document.getElementById('auth-switch-link').textContent = isSignup ? 'Sign in' : 'Create account';
  const sf = document.getElementById('auth-step-form');
  if (sf) sf.style.display = '';
}

function togglePw(id, btn) {
  const el = document.getElementById(id);
  if (!el) return;
  const show = el.type === 'password';
  el.type = show ? 'text' : 'password';
  btn.innerHTML = `<i class="fas fa-eye${show ? '-slash' : ''}"></i>`;
}

function pwChecks(p) {
  return {
    len: p.length >= 8,
    upper: /[A-Z]/.test(p),
    lower: /[a-z]/.test(p),
    num: /\d/.test(p),
    sym: /[^A-Za-z0-9]/.test(p)
  };
}

function updatePwUI() {
  const pw = document.getElementById('auth-password').value;
  const pw2 = document.getElementById('auth-password2').value;
  const c = pwChecks(pw);
  const score = Object.values(c).filter(Boolean).length;
  const bar = document.getElementById('pw-meter-bar');
  const label = document.getElementById('pw-meter-label');
  if (bar) {
    const pct = (score / 5) * 100;
    bar.style.width = pct + '%';
    bar.style.background = score <= 2 ? '#c0392b' : score === 3 ? '#e67e22' : score === 4 ? '#f1c40f' : '#2e7d32';
  }
  if (label) label.textContent = ['', 'Very weak', 'Weak', 'Fair', 'Strong', 'Very strong'][score];
  document.querySelectorAll('#pw-rules li').forEach(li => {
    li.classList.toggle('ok', !!c[li.dataset.rule]);
  });
  const m = document.getElementById('pw-match-msg');
  if (m) {
    if (!pw2) { m.textContent = ''; m.className = 'pw-match'; }
    else if (pw === pw2) { m.textContent = '✓ Passwords match'; m.className = 'pw-match ok'; }
    else { m.textContent = '✗ Passwords do not match'; m.className = 'pw-match bad'; }
  }
}

function suggestPassword() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%';
  let pw = '';
  for (let i = 0; i < 14; i++) pw += chars[Math.floor(Math.random() * chars.length)];
  document.getElementById('auth-password').value = pw;
  document.getElementById('auth-password2').value = pw;
  updatePwUI();
  showToast('Strong password generated');
}

function getGoogleClientId() {
  try {
    const prefs = JSON.parse(localStorage.getItem('dhenora_preferences') || '{}') || {};
    if (prefs.googleClientId) return prefs.googleClientId.trim();
  } catch {}
  return window.__googleClientId || '';
}

function decodeJwtPayload(token) {
  const base64Url = token.split('.')[1];
  const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
  const jsonPayload = decodeURIComponent(atob(base64).split('').map(c => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2)).join(''));
  return JSON.parse(jsonPayload);
}

function handleGoogleCredentialResponse() {
  showToast('Google sign-in is not enabled on this deployment. Use your username, mobile number or email and password.', true);
}

function initGoogleSignInUI() {
  const clientId = getGoogleClientId();
  const btnWrap = document.getElementById('google-signin-btn');
  const fallbackBtn = document.getElementById('google-fallback-btn');
  if (!btnWrap || !fallbackBtn) return;

  if (clientId && window.google && google.accounts && google.accounts.id) {
    btnWrap.innerHTML = '';
    google.accounts.id.initialize({
      client_id: clientId,
      callback: handleGoogleCredentialResponse,
      auto_select: true
    });
    google.accounts.id.renderButton(btnWrap, {
      theme: 'outline',
      size: 'large',
      shape: 'pill',
      width: 340,
      text: 'continue_with'
    });
    btnWrap.style.display = 'flex';
    fallbackBtn.style.display = 'none';
    let autoPrompt = true;
    try { const p = JSON.parse(localStorage.getItem('dhenora_preferences') || '{}') || {}; if (p.googleAutoPrompt === false) autoPrompt = false; } catch {}
    if (autoPrompt) google.accounts.id.prompt();
  } else {
    btnWrap.style.display = 'none';
    fallbackBtn.style.display = 'flex';
  }
}

function getReturningCustomers() {
  // Saved addresses and old localStorage profiles are not proof of identity.
  return [];
}

function quickCustomerLogin() {
  showToast('For account security, sign in with your password.', true);
}

function triggerGoogleAccountSignIn() {
  const clientId = getGoogleClientId();
  if (!clientId) {
    return showToast('Add your Google OAuth Client ID in Admin → Preferences to enable Google Account sign-in', true);
  }
  if (window.google && google.accounts && google.accounts.id) {
    initGoogleSignInUI();
    google.accounts.id.prompt();
  } else {
    showToast('Google Sign-In is still loading — try again in a moment', true);
  }
}

async function refreshCustomerData() {
  try {
    const [me, orders, wallet, referrals] = await Promise.all([
      DhenoraAPI.request('/auth/me'),
      DhenoraAPI.request('/orders/mine'),
      DhenoraAPI.request('/wallet/me'),
      DhenoraAPI.request('/wallet/referrals').catch(() => ({ orders: [], monthly: { earned: 0, lifetimeEarned: 0, limit: 20000, remaining: 20000 } }))
    ]);
    state.user = me.user;
    state.isPlus = Boolean(me.user && me.user.isPlus);
    state.orders = orders.orders || [];
    state.wallet = Number(wallet.balance || 0);
    state.referralOrders = referrals.orders || [];
    state.referralMonthly = referrals.monthly || { earned: 0, lifetimeEarned: 0, limit: 20000, remaining: 20000 };
    state.walletEarned = Math.max(Number(state.walletEarned || 0), state.wallet);
  } catch (error) {
    console.warn('Could not refresh customer data:', error.message);
  }
}

async function doAuth() {
  const password = document.getElementById('auth-password')?.value || '';
  const isSignup = authMode === 'signup';
  const button = document.getElementById('auth-submit-btn');
  if (button) button.disabled = true;
  try {
    let result;
    if (isSignup) {
      const name = document.getElementById('auth-name').value.trim();
      const phone = document.getElementById('auth-phone').value.trim();
      const username = (document.getElementById('auth-username')?.value || '').trim().toLowerCase();
      const acceptedTerms = Boolean(document.getElementById('auth-terms')?.checked);
      const email = (document.getElementById('auth-email')?.value || '').trim().toLowerCase();
      const referralCode = document.getElementById('auth-ref')?.value.trim().toUpperCase() || null;
      if (name.length < 2) throw new Error('Enter your full name');
      if (!/^[a-z0-9._]{3,24}$/.test(username)) throw new Error('Username must be 3–24 characters using letters, numbers, dot or underscore');
      if (!/^[6-9]\d{9}$/.test(phone)) throw new Error('Enter a valid 10-digit Indian mobile number starting with 6, 7, 8 or 9');
      if (!/^[A-Z0-9._%+-]+@gmail\.com$/i.test(email)) throw new Error('Please enter a valid Gmail ID ending in @gmail.com');
      const checks = pwChecks(password);
      if (!checks.len || !checks.upper || !checks.lower || !checks.num || !checks.sym) throw new Error('Password must have 8+ characters, upper/lowercase, a number and a symbol');
      if (password !== document.getElementById('auth-password2').value) throw new Error('Passwords do not match');
      if (!acceptedTerms) throw new Error('Please accept the Terms & Conditions and Privacy Policy');
      result = await DhenoraAPI.request('/auth/register', { method: 'POST', body: { name, username, phone, email, password, referralCode, acceptedTerms } });
    } else {
      let identifier = (document.getElementById('auth-identifier')?.value || '').trim();
      if (!identifier || password.length < 8) throw new Error('Enter your username, mobile number or Gmail ID and password');
      // Normalize Indian mobile input so +91, 91 and 10-digit formats resolve consistently.
      const digits = identifier.replace(/\D/g, '');
      if (/^(?:\+?91)?[6-9]\d{9}$/.test(identifier.replace(/[\s()-]/g, '')) || /^(?:91)?[6-9]\d{9}$/.test(digits)) {
        identifier = digits.slice(-10);
      } else {
        identifier = identifier.toLowerCase();
      }
      result = await DhenoraAPI.request('/auth/login', { method: 'POST', body: { identifier, password } });
    }
    DhenoraAPI.setCustomerToken(result.token);
    state.user = result.user;
    state.referredBy = result.user.referredBy || state.referredBy || null;
    await refreshCustomerData();
    saveState();
    closeModal('auth-modal');
    showToast(isSignup ? 'Dhenora account created' : 'Welcome back, ' + result.user.name.split(' ')[0] + '!');
    renderAccount(); renderRefer(); updateHeaderBadges();
  } catch (error) {
    showToast(error.message || 'Could not sign in', true);
  } finally {
    if (button) button.disabled = false;
  }
}

async function requestPasswordReset() {
  const email = (window.prompt('Enter the Gmail address linked to your DHENORA account:') || '').trim().toLowerCase();
  if (!email) return;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return showToast('Enter a valid email address', true);
  try {
    const result = await DhenoraAPI.request('/auth/password/forgot', { method: 'POST', body: { email } });
    showToast(result.message || 'If the account exists, DHENORA support will share a secure reset link on WhatsApp.');
  } catch (error) { showToast(error.message || 'Could not request password reset', true); }
}


// Reset-password page controller (only activates on reset-password.html).
(function initPasswordResetPage() {
  const token = new URLSearchParams(location.search).get('token') || '';
  const form = document.getElementById('reset-form');
  if (!form) return;
  const message = document.getElementById('message');
  const button = document.getElementById('submit');
  if (!/^[a-f0-9]{64}$/i.test(token)) {
    form.hidden = true;
    message.textContent = 'This reset link is invalid. Request a new password reset from the sign-in page.';
    return;
  }
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const password = document.getElementById('password').value;
    const confirm = document.getElementById('confirm').value;
    if (password !== confirm) { message.textContent = 'Passwords do not match.'; return; }
    if (password.length < 8 || !/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9]/.test(password) || !/[^A-Za-z0-9]/.test(password)) {
      message.textContent = 'Please meet all password requirements.'; return;
    }
    button.disabled = true;
    message.textContent = 'Updating password…';
    try {
      const response = await fetch('/api/auth/password/reset', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token, password })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not reset password');
      form.hidden = true;
      message.textContent = 'Password updated successfully. You can now sign in.';
    } catch (error) {
      message.textContent = error.message;
    } finally {
      button.disabled = false;
    }
  });
})();
