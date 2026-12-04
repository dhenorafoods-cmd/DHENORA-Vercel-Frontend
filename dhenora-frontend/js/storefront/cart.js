// DHENORA storefront feature functions. Loaded as classic scripts to preserve legacy inline-handler compatibility.

function addToCart(id, qty) {
  const p = PRODUCTS.find(x => x.id === id);
  if (!p) return;
  const existing = state.cart.find(c => c.id === id);
  if (existing) existing.qty = Math.min(p.stock, existing.qty + qty);
  else state.cart.push({ id, qty });
  saveState();
  updateHeaderBadges();
  showToast(`${p.name} ${p.size} added to cart`);
}

function changeQty(id, delta) {
  const c = state.cart.find(x => x.id === id);
  if (!c) return;
  const p = PRODUCTS.find(x => x.id === id);
  c.qty = Math.min(p.stock, Math.max(1, c.qty + delta));
  saveState();
  updateHeaderBadges();
  renderCart();
}

function removeFromCart(id) {
  state.cart = state.cart.filter(c => c.id !== id);
  saveState();
  updateHeaderBadges();
  renderCart();
  showToast('Item removed');
}

function computeTotals() {
  let subtotal = 0, mrpTotal = 0;
  state.cart.forEach(c => {
    const p = PRODUCTS.find(x => x.id === c.id);
    if (p) { subtotal += p.price * c.qty; mrpTotal += p.mrp * c.qty; }
  });
  let discount = 0;
  if (state.coupon && COUPONS[state.coupon]) {
    const cp = COUPONS[state.coupon];
    if (subtotal >= cp.min) {
      discount = cp.type === 'flat' ? cp.value : Math.round(subtotal * cp.value / 100);
    }
  }
  const walletUsed = state.useWallet ? Math.min(state.wallet, subtotal - discount) : 0;
  const freeShip = subtotal - discount >= 999 || Boolean(state.user && state.user.isPlus);
  const shipping = state.cart.length && !freeShip ? 49 : 0;
  const total = Math.max(0, subtotal - discount - walletUsed + shipping);
  return { subtotal, mrpTotal, discount, walletUsed, shipping, total };
}

function renderCart() {
  const el = document.getElementById('cart-content');
  if (!el) return;
  if (!state.cart.length) {
    el.innerHTML = `<div class="empty-state">
      <i class="fas fa-shopping-bag"></i>
      <h3>Your cart is empty</h3>
      <p>Add some pure ghee to your cart and come back.</p>
      <button class="btn-outline" onclick="showPage('shop')">Shop Now</button>
    </div>`;
    return;
  }
  const itemsHTML = state.cart.map(c => {
    const p = PRODUCTS.find(x => x.id === c.id);
    if (!p) return '';
    return `
      <div class="cart-item">
        <img src="${esc(p.img)}" alt="${esc(p.name)}">
        <div class="cart-item-info">
          <h4>${esc(p.name)}</h4>
          <div class="ci-meta">${esc(p.size)}</div>
          <div class="ci-price">${fmtINR(p.price * c.qty)}</div>
        </div>
        <div class="qty-selector">
          <button onclick="changeQty('${p.id}', -1)">−</button>
          <input value="${c.qty}" readonly aria-label="Quantity">
          <button onclick="changeQty('${p.id}', 1)">+</button>
        </div>
        <button class="ci-remove" onclick="removeFromCart('${p.id}')" aria-label="Remove"><i class="fas fa-times"></i></button>
      </div>`;
  }).join('');

  const t = computeTotals();
  const availCoupons = Object.entries(COUPONS).filter(([k]) => k !== state.coupon)
    .map(([k, v]) => `<div class="avail-coupon">
        <div><span class="ac-code">${k}</span><span class="ac-desc">${esc(v.label)}</span></div>
        <button onclick="applyCouponCode('${k}')">Apply</button>
      </div>`).join('');

  el.innerHTML = `<div class="cart-layout">
    <div class="cart-items-wrap">${itemsHTML}</div>
    <div class="cart-summary">
      <h3>Order Summary</h3>
      <div class="sum-row"><span>Subtotal</span><b>${fmtINR(t.subtotal)}</b></div>
      ${t.discount ? `<div class="sum-row discount"><span>Discount${state.coupon ? ` <a onclick="removeCoupon()">remove</a>` : ''}</span><b>− ${fmtINR(t.discount)}</b></div>` : ''}
      ${t.walletUsed ? `<div class="sum-row discount"><span>Wallet</span><b>− ${fmtINR(t.walletUsed)}</b></div>` : ''}
      <div class="sum-row"><span>Shipping</span><b>${t.shipping === 0 ? 'FREE' : fmtINR(t.shipping)}</b></div>
      <div class="total-row"><span>Total</span><b>${fmtINR(t.total)}</b></div>
      ${t.mrpTotal > t.subtotal ? `<div class="savings-note">You save ${fmtINR(t.mrpTotal - t.subtotal + t.discount + t.walletUsed)}</div>` : ''}

      <div class="discount-box">
        <h4><i class="fas fa-tag"></i> Coupons</h4>
        ${state.coupon ? `
          <div class="applied-chip">
            <span><i class="fas fa-check-circle"></i> ${state.coupon} applied</span>
            <button onclick="removeCoupon()"><i class="fas fa-times"></i></button>
          </div>` : `
          <div class="coupon-row">
            <input id="coupon-input" placeholder="Coupon code" oninput="this.value=this.value.toUpperCase()">
            <button onclick="applyCouponCode(document.getElementById('coupon-input').value)">Apply</button>
          </div>
          <div class="coupon-msg" id="coupon-msg"></div>
        `}
        ${state.wallet > 0 ? `
          <label class="wallet-toggle">
            <input type="checkbox" ${state.useWallet ? 'checked' : ''} onchange="toggleWallet(this.checked)">
            <span>Use wallet balance</span>
            <b>${fmtINR(state.wallet)}</b>
          </label>` : ''}
        ${availCoupons ? `<div class="avail-coupons-label">Available coupons</div>${availCoupons}` : ''}
      </div>

      <button class="btn-primary" style="margin-top:18px;" onclick="openCheckout()">
        <i class="fas fa-lock"></i> Proceed to Checkout
      </button>
    </div>
  </div>`;
}

function toggleWallet(on) {
  state.useWallet = !!on;
  saveState();
  renderCart();
}

function updateHeaderBadges() {
  const cartCount = state.cart.reduce((s, c) => s + c.qty, 0);
  const wishCount = state.wishlist.length;
  const cb = document.getElementById('cart-badge');
  const wb = document.getElementById('wishlist-badge');
  const fcb = document.getElementById('floating-cart-badge');
  if (cb) {
    cb.textContent = cartCount;
    cb.style.display = cartCount ? '' : 'none';
    cb.classList.remove('pop'); void cb.offsetWidth; cb.classList.add('pop');
  }
  if (fcb) {
    fcb.textContent = cartCount;
    fcb.style.display = cartCount ? '' : 'none';
    fcb.classList.remove('pop'); void fcb.offsetWidth; fcb.classList.add('pop');
  }
  if (wb) {
    wb.textContent = wishCount;
    wb.style.display = wishCount ? '' : 'none';
  }
}
