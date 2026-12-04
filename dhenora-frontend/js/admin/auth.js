// DHENORA admin feature functions. Loaded as classic scripts to preserve legacy inline-handler compatibility.

async function adminAuthRequest(path, body) {
  const response = await fetch(ADMIN_API_BASE + path, { method: body ? 'POST' : 'GET', headers: body ? { 'Content-Type':'application/json' } : {}, body: body ? JSON.stringify(body) : undefined, credentials:'omit' });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'Authentication request failed');
  return data;
}

async function adminLogin() {
  const email = document.getElementById('adminEmailInput').value.trim();
  const password = document.getElementById('adminPasswordInput').value;
  const code = document.getElementById('adminTotpInput').value.trim();
  const err = document.getElementById('gateErr'); err.textContent = '';
  if (!email || !password) { err.textContent = 'Enter your admin email and password.'; return; }
  const button = document.getElementById('adminLoginButton'); button.disabled = true; button.textContent = 'Verifying…';
  try {
    const status = await adminAuthRequest('/admin/mfa/status');
    if (!status.configured) {
      const setup = await adminAuthRequest('/admin/mfa/setup', { email, password });
      document.getElementById('mfaQrImage').src = setup.qrCodeDataUrl;
      document.getElementById('mfaManualKey').textContent = 'Manual setup key: ' + setup.secret;
      document.getElementById('mfaSetupPanel').style.display = 'block';
      document.getElementById('totpLoginGroup').style.display = 'none';
      document.getElementById('adminLoginForm').style.display = 'none';
      document.getElementById('authDescription').textContent = 'Set up Google Authenticator to secure this admin account.';
      document.getElementById('authHint').textContent = 'Keep the setup key private. It will not be shown again after activation.';
      pendingMfaSetup = true;
      return;
    }
    if (!/^\d{6}$/.test(code)) throw new Error('Enter the current 6-digit Google Authenticator code.');
    const result = await adminAuthRequest('/admin/login', { email, password, token: code });
    sessionStorage.setItem('dhenora_admin_token', result.token);
    document.getElementById('loginGate').style.display = 'none';
    document.getElementById('app').style.display = 'grid';
    initApp();
  } catch (e) { err.textContent = e.message; document.getElementById('adminTotpInput').value = ''; }
  finally { button.disabled = false; button.textContent = 'Unlock Dashboard'; }
}

async function verifyAdminMfaSetup() {
  const code = document.getElementById('mfaSetupCode').value.trim();
  const err = document.getElementById('gateErr'); err.textContent = '';
  if (!/^\d{6}$/.test(code)) { err.textContent = 'Enter the 6-digit code from Google Authenticator.'; return; }
  try {
    await adminAuthRequest('/admin/mfa/verify-setup', { code, email: document.getElementById('adminEmailInput').value.trim(), password: document.getElementById('adminPasswordInput').value });
    document.getElementById('mfaSetupPanel').style.display = 'none';
    document.getElementById('adminLoginForm').style.display = 'block';
    document.getElementById('totpLoginGroup').style.display = 'block';
    document.getElementById('authDescription').textContent = 'Authenticator activated. Sign in again using your password and current code.';
    document.getElementById('authHint').textContent = 'Google Authenticator is now required at every admin sign-in.';
    document.getElementById('adminPasswordInput').value = '';
    document.getElementById('mfaSetupCode').value = '';
    document.getElementById('adminEmailInput').focus();
    err.textContent = 'Authenticator activated. Sign in with your password and a fresh code.';
  } catch (e) { err.textContent = e.message; }
}

function doLogout() { sessionStorage.removeItem('dhenora_admin_token'); location.reload(); }
