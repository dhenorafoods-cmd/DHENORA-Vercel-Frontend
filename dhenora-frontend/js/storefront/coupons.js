// DHENORA storefront feature functions. Loaded as classic scripts to preserve legacy inline-handler compatibility.

function applyCouponCode(code) {
  code = (code || '').trim().toUpperCase();
  const msg = document.getElementById('coupon-msg');
  if (!code) { if (msg) { msg.textContent = 'Enter a code'; msg.className = 'coupon-msg err'; } return; }
  const cp = COUPONS[code];
  if (!cp) { if (msg) { msg.textContent = 'Invalid code'; msg.className = 'coupon-msg err'; } return; }
  const t = computeTotals();
  if (t.subtotal < cp.min) {
    if (msg) { msg.textContent = `Minimum order ${fmtINR(cp.min)} required`; msg.className = 'coupon-msg err'; }
    return;
  }
  state.coupon = code;
  saveState();
  showToast('Coupon applied');
  renderCart();
}

function removeCoupon() {
  state.coupon = null;
  saveState();
  renderCart();
}
