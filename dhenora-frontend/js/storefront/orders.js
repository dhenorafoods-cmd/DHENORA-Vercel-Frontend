// DHENORA storefront feature functions. Loaded as classic scripts to preserve legacy inline-handler compatibility.

async function finalizeOrder(payload) {
  const ship = getShippingMode(payload.address.lat, payload.address.lng);
  const totals = computeTotals();
  const order = {
    id: payload.orderId,
    date: new Date().toISOString(),
    items: state.cart.map(c => {
      const p = PRODUCTS.find(x => x.id === c.id);
      if (!p) throw new Error('A product in your cart is no longer available. Refresh and try again.');
      return { id: c.id, name: p.name, size: p.size, price: p.price, qty: c.qty };
    }),
    subtotal: totals.subtotal,
    discount: totals.discount,
    walletUsed: totals.walletUsed,
    shipping: totals.shipping,
    total: payload.total,
    address: payload.address,
    payment: payload.payment,
    paid: payload.paid,
    paymentRef: payload.paymentRef || null,
    status: 'Confirmed',
    statusHistory: [{ status: 'Confirmed', date: new Date().toISOString() }],
    shippingMode: ship.mode,
    distanceKm: ship.distanceKm,
    couponCode: state.coupon || null
  };

  // Do not show order success until the backend has committed the order.
  const saved = await DhenoraAPI.request('/orders/create', {
    method: 'POST',
    body: { ...order, walletUsed: totals.walletUsed, couponCode: state.coupon || null }
  });
  if (!saved || !saved.ok || !saved.order) throw new Error('The order could not be confirmed. Please contact support before retrying.');
  Object.assign(order, saved.order);

  // Shadowfax is booked by the merchant from Admin only after the order is packed.
  // The customer order is confirmed first; no courier request is sent from checkout.

  state.wallet = Math.max(0, state.wallet - Number(order.walletUsed || 0));
  state.useWallet = false;
  state.cart = [];
  state.coupon = null;
  state.orders = state.orders || [];
  state.orders.unshift(order);
  saveState();
  updateHeaderBadges();

  // Refresh stock/catalogue so the browser does not rely on its previous copy.
  try {
    const remote = await DhenoraAPI.request('/public/storefront');
    if (remote.cashfreeMode === 'production' || remote.cashfreeMode === 'sandbox') window.__cashfreeMode = remote.cashfreeMode;
    PRODUCTS = Array.isArray(remote.products) ? remote.products : [];
    localStorage.setItem(PRODUCTS_KEY, JSON.stringify(PRODUCTS));
  } catch (refreshError) {
    console.warn('Could not refresh product stock:', refreshError.message);
  }

  closeModal('checkout-modal');
  document.getElementById('success-order-id').textContent = '#' + order.id;
  openModal('success-modal');
  renderCart();
  renderOrders();
  renderAccount();
}

function renderOrders() {
  const el = document.getElementById('orders-content');
  if (!el) return;
  if (!state.orders.length) {
    el.innerHTML = `<div class="empty-state">
      <i class="fas fa-box-open"></i>
      <h3>No orders yet</h3>
      <p>Your first jar of Dhenora ghee is one tap away.</p>
      <button class="btn-outline" onclick="showPage('shop')">Start Shopping</button>
    </div>`;
    return;
  }
  el.innerHTML = state.orders.map(o => {
    const items = o.items.map(it => `
      <div class="order-detail-item">
        <div>
          <div class="odi-name">${esc(it.name)}</div>
          <div class="odi-meta">${esc(it.size)} × ${it.qty}</div>
        </div>
        <div class="odi-price">${fmtINR(it.price * it.qty)}</div>
      </div>
    `).join('');
    const date = new Date(o.date).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
    return `
      <div class="order-detail-card">
        <div class="order-detail-head">
          <div>
            <div class="odh-id">#${esc(o.id)}</div>
            <div class="odh-date">${esc(date)}</div>
          </div>
          <div class="order-status ${o.status === 'Delivered' ? 'delivered' : ''}">${esc(o.status)}</div>
        </div>
        <div class="order-detail-grid">
          <div class="order-detail-section">
            <h4><i class="fas fa-box"></i> Items</h4>
            ${items}
            <div class="order-detail-totals">
              <div class="sum-row"><span>Subtotal</span><b>${fmtINR(o.subtotal)}</b></div>
              ${o.discount ? `<div class="sum-row discount"><span>Discount</span><b>− ${fmtINR(o.discount)}</b></div>` : ''}
              ${o.walletUsed ? `<div class="sum-row discount"><span>Wallet</span><b>− ${fmtINR(o.walletUsed)}</b></div>` : ''}
              <div class="sum-row"><span>Shipping</span><b>${o.shipping === 0 ? 'FREE' : fmtINR(o.shipping)}</b></div>
              <div class="total-row"><span>Total</span><b>${fmtINR(o.total)}</b></div>
            </div>
          </div>
          <div class="order-detail-section">
            <h4><i class="fas fa-location-dot"></i> Shipping</h4>
            <div class="shipping-info">
              <div class="si-row"><span>Name</span><b>${esc(o.address.name)}</b></div>
              <div class="si-row"><span>Phone</span><b>${esc(o.address.phone)}</b></div>
              <div class="si-row"><span>Address</span><b>${esc(o.address.address)}${o.address.city ? ', ' + esc(o.address.city) : ''}${o.address.pincode ? ' — ' + esc(o.address.pincode) : ''}</b></div>
              <div class="si-row"><span>Method</span><b>${o.shippingMode === 'SELF_DELIVERY' ? 'Self-delivery' : 'Shadowfax courier'}</b></div>
              <div class="si-row"><span>Payment</span><b>${esc(o.payment)}${o.paid ? ' · Paid' : ' · Pay on delivery'}</b></div>
            </div>
            <div class="order-actions">
              <button class="btn-outline" onclick="copyText('${esc(o.id)}')"><i class="fas fa-copy"></i> Copy ID</button>
              <a class="btn-outline" href="https://wa.me/message/2B2AH7JDPJPPF1" target="_blank" rel="noopener noreferrer" style="text-decoration:none;display:inline-flex;align-items:center;justify-content:center;gap:6px;"><i class="fab fa-whatsapp"></i> Support</a>
            </div>
          </div>
        </div>
      </div>
    `;
  }).join('');
}

function renderAccount() {
  const el = document.getElementById('account-content');
  if (!el) return;
  if (!state.user) {
    el.innerHTML = `<div class="empty-state">
      <i class="far fa-user"></i>
      <h3>Welcome to Dhenora</h3>
      <p>Sign in with your WhatsApp number to sync your wallet, orders and saved addresses.</p>
      <div style="display:flex;flex-direction:column;gap:10px;max-width:300px;margin:0 auto;">
        ${getReturningCustomers().slice(0, 1).map((c, i) => `<button class="btn-primary" style="width:100%;text-transform:none;letter-spacing:0;" onclick="quickCustomerLogin(${i})"><i class="fas fa-bolt"></i> Continue as ${esc(c.name || 'Customer')}</button>`).join('')}
        <button type="button" class="btn-google-pill" onclick="openAuth('login');setTimeout(triggerGoogleAccountSignIn,150);">
          <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"/></svg>
          <span>Continue with Google</span>
        </button>
        <button class="btn-primary" style="width:100%;" onclick="openAuth('login')">
          <i class="fas fa-sign-in-alt"></i> Sign In / Create Account
        </button>
      </div>
    </div>`;
    return;
  }

  const initials = (state.user.name || 'D').trim().charAt(0).toUpperCase();
  const savedHtml = state.savedAddress ? `
    <div class="saved-addr-card">
      <div class="sac-head">
        <span class="sac-title"><i class="fas fa-location-dot"></i> Saved Address</span>
        <button class="sa-edit" onclick="openAddressModal()">Edit</button>
      </div>
      <div class="sac-body">
        <b>${esc(state.savedAddress.name)}</b><br>
        ${esc(state.savedAddress.address)}, ${esc(state.savedAddress.city)} — ${esc(state.savedAddress.pincode)}
        <div class="sac-phone">+91 ${esc(state.savedAddress.phone)}</div>
      </div>
    </div>` : '';

  const wEarned = state.walletEarned || 0;
  const wUsed = state.walletUsed || 0;
  const wWithdrawn = state.walletWithdrawn || 0;
  const wBalance = state.wallet || 0;
  const canWithdraw = wBalance >= 200;

  el.innerHTML = `<div class="account-grid">
    <div class="profile-card">
      <div class="profile-avatar">${esc(initials)}</div>
      <h3>${esc(state.user.name || 'Dhenora Customer')}</h3>
      <div class="pc-email">${state.user.username ? '@' + esc(state.user.username) + '<br>' : ''}${state.user.phone ? '+91 ' + esc(state.user.phone) : ''}${state.user.phone && state.user.email ? ' · ' : ''}${state.user.email ? esc(state.user.email) : ''}</div>
      <button class="btn-outline" style="width:100%;" onclick="signOut()"><i class="fas fa-sign-out-alt"></i> Sign Out</button>
      <div class="wallet-card">
        <div class="wc-label">Wallet Balance</div>
        <div class="wc-amt">${fmtINR(wBalance)}</div>
        <div class="wc-breakdown">
          <div><span>Earned</span><b>${fmtINR(wEarned)}</b></div>
          <div><span>Used</span><b>${fmtINR(wUsed)}</b></div>
          <div><span>Withdrawn</span><b>${fmtINR(wWithdrawn)}</b></div>
        </div>
        ${canWithdraw
          ? `<button class="wc-withdraw" onclick="openWithdrawModal()"><i class="fas fa-arrow-up-from-bracket"></i> Withdraw</button>`
          : `<div class="wc-hint">Withdrawal available at ₹200+</div>`}
      </div>
      ${savedHtml}
    </div>
    <div>
      <h3 class="section-title" style="text-align:left;margin-bottom:16px;">Recent Orders</h3>
      ${state.orders.length ? state.orders.slice(0, 5).map(o => `
        <div class="order-card">
          <div class="order-head">
            <div class="oh-id">#${esc(o.id)}</div>
            <div class="order-status ${o.status === 'Delivered' ? 'delivered' : ''}">${esc(o.status)}</div>
          </div>
          <div class="order-items">${o.items.map(i => `${esc(i.name)} ${esc(i.size)} × ${i.qty}`).join('<br>')}</div>
          <div class="order-foot">
            <span style="color:var(--muted);">${new Date(o.date).toLocaleDateString('en-IN')}</span>
            <b>${fmtINR(o.total)}</b>
          </div>
        </div>
      `).join('') : `<div class="empty-state"><i class="fas fa-box-open"></i><h3>No orders yet</h3><button class="btn-outline" onclick="showPage('shop')">Shop Now</button></div>`}
    </div>
  </div>`;
}

function signOut() {
  if (window.DhenoraAPI) DhenoraAPI.clearCustomerToken();
  state.user = null;
  state.orders = [];
  state.wallet = 0;
  state.isPlus = false;
  saveState();
  showToast('Signed out');
  renderAccount();
}

function toggleWithdrawMethod() {
  const m = document.getElementById('withdraw-method')?.value || 'UPI';
  const upiG = document.getElementById('withdraw-upi-group');
  const bankG = document.getElementById('withdraw-bank-group');
  if (upiG) upiG.style.display = m === 'UPI' ? '' : 'none';
  if (bankG) bankG.style.display = m === 'BANK' ? '' : 'none';
}

function openWithdrawModal() {
  const balance = state.wallet || 0;
  if (balance < 200) return showToast('Minimum withdrawal is ₹200', true);
  const note = document.getElementById('withdraw-available-note');
  if (note) note.innerHTML = `<b>${fmtINR(balance)}</b> available in your wallet. Minimum withdrawal: ₹200.`;
  document.getElementById('withdraw-amount').value = '';
  document.getElementById('withdraw-upi').value = '';
  if (document.getElementById('withdraw-holder')) document.getElementById('withdraw-holder').value = '';
  if (document.getElementById('withdraw-acc')) document.getElementById('withdraw-acc').value = '';
  if (document.getElementById('withdraw-ifsc')) document.getElementById('withdraw-ifsc').value = '';
  toggleWithdrawMethod();
  openModal('withdraw-modal');
}

async function submitWithdraw() {
  const amount = parseFloat(document.getElementById('withdraw-amount').value);
  const method = document.getElementById('withdraw-method')?.value || 'UPI';
  if (!state.user || !DhenoraAPI.getCustomerToken()) return showToast('Sign in to request a wallet withdrawal', true);
  if (!amount || amount < 200) return showToast('Minimum withdrawal is ₹200', true);
  if (amount > (state.wallet || 0)) return showToast('Amount exceeds wallet balance', true);
  const request = { amount, method };
  if (method === 'UPI') {
    request.upiId = document.getElementById('withdraw-upi').value.trim();
    if (!request.upiId || !request.upiId.includes('@') || request.upiId.length < 5) return showToast('Enter a valid UPI ID', true);
  } else {
    request.accountHolder = document.getElementById('withdraw-holder').value.trim();
    request.accountNumber = document.getElementById('withdraw-acc').value.trim();
    request.ifsc = document.getElementById('withdraw-ifsc').value.trim().toUpperCase();
    if (!request.accountHolder || request.accountNumber.length < 6 || request.ifsc.length < 8) return showToast('Complete all bank details', true);
  }
  try {
    const result = await DhenoraAPI.request('/wallet/withdraw', { method: 'POST', body: request });
    state.withdrawRequests = state.withdrawRequests || [];
    state.withdrawRequests.unshift({ id: result.withdrawal.id, date: result.withdrawal.created_at, amount, method, status: 'Pending' });
    state.wallet = Math.max(0, Number(state.wallet || 0) - amount);
    saveState();
    closeModal('withdraw-modal');
    showToast('Withdrawal request submitted for review. This amount is reserved from checkout use; the wallet is debited only after the actual payout is recorded.');
    renderAccount(); renderRefer();
  } catch (error) {
    showToast(error.message || 'Could not submit withdrawal request', true);
  }
}
