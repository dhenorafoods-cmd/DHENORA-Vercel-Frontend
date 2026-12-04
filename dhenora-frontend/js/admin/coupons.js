// DHENORA admin feature functions. Loaded as classic scripts to preserve legacy inline-handler compatibility.

function renderDiscounts() {
  const keys = Object.keys(coupons), tbody = document.getElementById('discountsTable');
  if (!keys.length) { tbody.innerHTML = `<tr><td colspan="6"><div class="empty-state"><i class="fas fa-tag"></i><h3>No coupons</h3></div></td></tr>`; return; }
  tbody.innerHTML = keys.map(code => { const c = coupons[code]; return `<tr><td class="cell-mono" style="font-weight:700;color:var(--gold);">${code}</td><td>${c.type === 'flat' ? 'Flat Amount' : 'Percentage'}</td><td class="cell-price">${c.type === 'flat' ? fmtINR(c.value) : c.value + '%'}</td><td>${fmtINR(c.min)}</td><td><span class="badge-pill badge-instock">Active</span></td><td><button class="icon-action danger" onclick="deleteCoupon('${code}')"><i class="fas fa-trash"></i></button></td></tr>`; }).join('');
}

function openDiscountModal() { document.getElementById('dcCode').value = ''; document.getElementById('dcValue').value = ''; document.getElementById('dcMin').value = '0'; document.getElementById('dcLabel').value = ''; openModal('discountModal'); }

function saveDiscount() {
  const code = document.getElementById('dcCode').value.trim().toUpperCase(), type = document.getElementById('dcType').value, value = parseFloat(document.getElementById('dcValue').value), min = parseFloat(document.getElementById('dcMin').value) || 0, label = document.getElementById('dcLabel').value.trim() || `Save ${value}${type==='pct'?'%':' ₹'}`;
  if (!code || !value || value <= 0) return showToast('Invalid values', 'error');
  coupons[code] = { type, value, min, label }; saveCoupons(); closeModal('discountModal'); renderDiscounts(); showToast('Coupon created');
}

function deleteCoupon(code) { if (!confirm('Delete coupon ' + code + '?')) return; delete coupons[code]; saveCoupons(); renderDiscounts(); showToast('Coupon deleted', 'warn'); }
