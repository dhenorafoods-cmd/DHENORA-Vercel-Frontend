// DHENORA storefront feature functions. Loaded as classic scripts to preserve legacy inline-handler compatibility.

function openCheckout() {
  if (!state.cart.length) { showToast('Your cart is empty', true); return; }
  const saved = state.savedAddress;
  const box = document.getElementById('co-saved-address');
  const form = document.getElementById('co-address-form');
  const quick = document.getElementById('co-quick-note');

  if (saved && saved.name && saved.phone && saved.address) {
    box.classList.add('show');
    form.style.display = 'none';
    quick.style.display = 'flex';
    document.getElementById('sa-name').textContent = saved.name;
    document.getElementById('sa-line').textContent = `${saved.address}, ${saved.city} — ${saved.pincode}`;
    document.getElementById('sa-phone').textContent = '+91 ' + saved.phone;
  } else {
    box.classList.remove('show');
    form.style.display = '';
    quick.style.display = 'none';
    if (state.user) {
      document.getElementById('co-name').value = state.user.name || '';
      document.getElementById('co-phone').value = state.user.phone || '';
    }
  }
  setCheckoutStep(2);
  updateCheckoutSummary();
  // Auto-open Login / Create Account popup after 10 seconds if not signed in
  setTimeout(() => {
    const adminOpen = document.getElementById('dhenora-admin-root')?.classList.contains('active');
    const modalOpen = document.querySelector('.modal-overlay.show');
    if (!state.user && !adminOpen && !modalOpen && !sessionStorage.getItem('dhenora_auth_prompted')) {
      sessionStorage.setItem('dhenora_auth_prompted', '1');
      openAuth('login');
    }
  }, 10000);

  openModal('checkout-modal');
}

function setCheckoutStep(step) {
  document.getElementById('co-step-2').style.display = step === 2 ? '' : 'none';
  document.getElementById('co-step-3').style.display = step === 3 ? '' : 'none';
  const stepsEl = document.getElementById('co-steps');
  const steps = [
    { n: 1, lbl: 'Place Order' },
    { n: 2, lbl: 'Checkout' },
    { n: 3, lbl: 'Payment' }
  ];
  stepsEl.innerHTML = steps.map((s, i) => {
    const cls = step === s.n ? 'step active' : step > s.n ? 'step done' : 'step';
    return `
      <div class="${cls}"><span class="dot">${step > s.n ? '✓' : s.n}</span><span class="lbl">${s.lbl}</span></div>
      ${i < steps.length - 1 ? `<div class="step-line ${step > s.n ? 'done' : ''}"></div>` : ''}
    `;
  }).join('');
  if (step === 3) updatePayTotals();
}

function updateCheckoutSummary() {
  const t = computeTotals();
  const rows = document.getElementById('checkout-summary-rows');
  rows.innerHTML = `
    <div class="sum-row"><span>Subtotal (${state.cart.reduce((s,c)=>s+c.qty,0)} items)</span><b>${fmtINR(t.subtotal)}</b></div>
    ${t.discount ? `<div class="sum-row discount"><span>Discount</span><b>− ${fmtINR(t.discount)}</b></div>` : ''}
    ${t.walletUsed ? `<div class="sum-row discount"><span>Wallet</span><b>− ${fmtINR(t.walletUsed)}</b></div>` : ''}
    <div class="sum-row"><span>Shipping</span><b>${t.shipping === 0 ? 'FREE' : fmtINR(t.shipping)}</b></div>
  `;
  document.getElementById('checkout-total').textContent = fmtINR(t.total);
  const s = document.getElementById('checkout-savings');
  const saved = t.mrpTotal - t.subtotal + t.discount + t.walletUsed;
  s.innerHTML = saved > 0 ? `<div class="savings-note">You save ${fmtINR(saved)}</div>` : '';
}

function editCheckoutAddress() {
  const box = document.getElementById('co-saved-address');
  const form = document.getElementById('co-address-form');
  const quick = document.getElementById('co-quick-note');
  box.classList.remove('show');
  form.style.display = '';
  quick.style.display = 'none';
  const s = state.savedAddress || {};
  document.getElementById('co-name').value = s.name || '';
  document.getElementById('co-phone').value = s.phone || '';
  document.getElementById('co-address').value = s.address || '';
  document.getElementById('co-city').value = s.city || '';
  document.getElementById('co-pincode').value = s.pincode || '';
  document.getElementById('co-use-saved-link').style.display = 'block';
}

function useSavedCheckoutAddress() {
  if (!state.savedAddress) return;
  openCheckout();
}

function detectLocation() {
  if (!navigator.geolocation) return showToast('Geolocation not supported', true);
  const status = document.getElementById('location-status');
  if (status) status.textContent = 'Detecting...';
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      const lat = pos.coords.latitude, lng = pos.coords.longitude;
      const result = getShippingMode(lat, lng);
      window.__customerCoords = { lat, lng };
      const distTxt = result.distanceKm != null ? result.distanceKm.toFixed(1) + ' km from store' : 'Location captured';
      const modeTxt = result.mode === 'SELF_DELIVERY' ? 'Self-delivery (within 15 km)' : 'Shadowfax courier (beyond 15 km)';
      if (status) status.innerHTML = `✓ ${distTxt} — <b>${modeTxt}</b>`;
    },
    () => { if (status) status.textContent = 'Location permission denied'; },
    { enableHighAccuracy: false, timeout: 8000 }
  );
}

function goToPayment() {
  const saved = state.savedAddress;
  const boxShown = document.getElementById('co-saved-address').classList.contains('show');
  let address;

  if (boxShown && saved) {
    address = { ...saved };
  } else {
    const name = document.getElementById('co-name').value.trim();
    const phone = document.getElementById('co-phone').value.trim();
    const addr = document.getElementById('co-address').value.trim();
    const city = document.getElementById('co-city').value.trim();
    const pincode = document.getElementById('co-pincode').value.trim();
    if (!name || name.length < 2) return showToast('Enter your full name', true);
    if (!/^\d{10}$/.test(phone)) return showToast('Enter a valid 10-digit phone', true);
    if (!addr || addr.length < 5) return showToast('Enter your address', true);
    if (!city) return showToast('Enter your city', true);
    if (!/^\d{6}$/.test(pincode)) return showToast('Enter a valid 6-digit pincode', true);

    address = { name, phone, address: addr, city, pincode };
    if (window.__customerCoords) {
      address.lat = window.__customerCoords.lat;
      address.lng = window.__customerCoords.lng;
    }

    if (document.getElementById('co-save-address').checked) {
      state.savedAddress = address;
      saveState();
    }
  }

  state.pendingAddress = address;
  setCheckoutStep(3);
  updatePayTotals();
}

function updatePayTotals() {
  const t = computeTotals();
  const addr = state.pendingAddress || state.savedAddress || {};
  const ship = getShippingMode(addr.lat, addr.lng);
  const shipLabel = ship.mode === 'SELF_DELIVERY'
    ? `Self-delivery (${ship.distanceKm ? ship.distanceKm.toFixed(1) + ' km' : 'local'})`
    : 'Shadowfax courier';

  document.getElementById('pay-recap').innerHTML = `
    <div style="display:flex;justify-content:space-between;margin-bottom:6px;">
      <span style="color:var(--muted);">Deliver to</span>
      <b>${esc(addr.name || '')}</b>
    </div>
    <div style="font-size:0.75rem;color:var(--muted);line-height:1.5;">
      ${esc(addr.address || '')}${addr.city ? ', ' + esc(addr.city) : ''}${addr.pincode ? ' — ' + esc(addr.pincode) : ''}<br>
      Phone: ${esc(addr.phone || '')}<br>
      <b>${esc(shipLabel)}</b>
    </div>
  `;
  document.getElementById('pay-total').textContent = fmtINR(t.total);
  const label = document.getElementById('pay-btn-label');
  if (label) label.textContent = state.payMethod === 'COD' ? 'Place Order' : 'Pay ' + fmtINR(t.total);
}

function selectPayment(el) {
  document.querySelectorAll('.pay-opt').forEach(p => p.classList.remove('active'));
  el.classList.add('active');
  state.payMethod = el.dataset.pay;
  document.getElementById('pay-cod-note').classList.toggle('show', state.payMethod === 'COD');
  document.getElementById('pay-upi-box').classList.toggle('show', state.payMethod === 'UPI');
  document.getElementById('pay-card-note').classList.toggle('show', state.payMethod === 'CARD');
  updatePayTotals();
}

async function payNow() {
  const btn = document.getElementById('place-order-btn');
  const label = document.getElementById('pay-btn-label');
  const total = computeTotals().total;
  const addr = state.pendingAddress || state.savedAddress;
  if (!addr) return showToast('Address missing', true);

  btn.disabled = true;
  const orig = label ? label.textContent : 'Place Order';
  if (label) label.textContent = 'Processing…';

  const orderId = 'DHN' + Date.now().toString().slice(-8);

  try {
    if (state.payMethod === 'COD') {
      await finalizeOrder({ orderId, total, address: addr, payment: 'COD', paid: false });
      btn.disabled = false;
      if (label) label.textContent = orig;
      return;
    }

    const res = await fetch('/api/payments/create-order', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        orderId,
        amount: total,
        items: state.cart.map(item => ({ id: item.id, qty: item.qty })),
        address: addr,
        couponCode: state.coupon || null,
        walletUsed: computeTotals().walletUsed,
        customerName: addr.name,
        customerPhone: '91' + addr.phone,
        customerEmail: (state.user && state.user.email) || ''
      })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || data.message || 'Cashfree order create failed');
    if (!data.paymentSessionId) throw new Error('Missing payment session');

    if (typeof Cashfree !== 'function') throw new Error('Cashfree SDK not loaded');
    const cf = Cashfree({ mode: window.__cashfreeMode || 'sandbox' });
    const result = await cf.checkout({ paymentSessionId: data.paymentSessionId, redirectTarget: '_modal' });
    if (result && result.error) throw new Error('Payment was cancelled or failed');
    const verification = await DhenoraAPI.request('/payments/verify', { method: 'POST', body: { orderId } });
    if (!verification.verified || verification.status !== 'PAID') throw new Error('Payment is not confirmed yet. Please contact support before retrying.');
    await finalizeOrder({ orderId, total, address: addr, payment: state.payMethod, paid: true, paymentRef: result?.paymentDetails?.paymentId });
  } catch (err) {
    console.error(err);
    showToast(err.message || 'Payment could not be completed. No order has been marked paid.', true);
  } finally {
    btn.disabled = false;
    if (label) label.textContent = orig;
  }
}
