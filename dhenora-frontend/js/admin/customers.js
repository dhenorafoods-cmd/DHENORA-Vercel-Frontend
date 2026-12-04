// DHENORA admin feature functions. Loaded as classic scripts to preserve legacy inline-handler compatibility.

function getCustomers() {
  const map = {};
  (store.orders || []).forEach(o => {
    const phone = String(o.address?.phone || '').replace(/\D/g, '').slice(-10);
    if (!phone || o.status === 'Draft') return;
    if (!map[phone]) map[phone] = { phone, name: o.address.name || '—', orders: 0, totalSpent: 0, lastOrder: o.date, firstOrder: o.date, cities: new Set(), referredBy: o.referredBy || '' };
    const c = map[phone]; c.orders++; if (o.paid && o.status !== 'Cancelled') c.totalSpent += Number(o.total || 0);
    if (new Date(o.date) > new Date(c.lastOrder)) c.lastOrder = o.date;
    if (new Date(o.date) < new Date(c.firstOrder)) c.firstOrder = o.date;
    if (o.address.city) c.cities.add(o.address.city);
  });
  (cloudCustomers || []).forEach(db => {
    const phone = String(db.phone || '').replace(/\D/g, '').slice(-10);
    if (!phone) return;
    const existing = map[phone] || { phone, orders: 0, totalSpent: 0, lastOrder: null, firstOrder: null, cities: new Set(), referredBy: db.referred_by || '' };
    map[phone] = { ...existing, name: db.name || existing.name || 'Customer', email: db.email || '', username: db.username || '', walletBalance: Number(db.wallet_balance || 0), joinedAt: db.created_at || null, referredBy: db.referred_by || existing.referredBy || '' };
  });
  return Object.values(map).map(c => ({ ...c, cities: c.cities instanceof Set ? Array.from(c.cities).join(', ') : String(c.cities || '') }));
}

function renderCustomers() {
  const q = (document.getElementById('customerSearch')?.value || '').toLowerCase();
  const customers = getCustomers().filter(c => !q || String(c.name || '').toLowerCase().includes(q) || String(c.phone || '').includes(q) || String(c.username || '').toLowerCase().includes(q) || String(c.email || '').toLowerCase().includes(q));
  const tbody = document.getElementById('customersTable');
  if (!customers.length) { tbody.innerHTML = `<tr><td colspan="7"><div class="empty-state"><i class="fas fa-users"></i><h3>No customers yet</h3></div></td></tr>`; return; }
  tbody.innerHTML = customers.map(c => {
    const wallet = Number(c.walletBalance ?? (store.user?.phone === c.phone ? (store.wallet || 0) : 0));
    return `<tr onclick="openCustomerModal('${esc(c.phone)}')"><td><div style="display:flex;align-items:center;gap:10px;"><div class="sb-user-avatar" style="width:32px;height:32px;font-size:.75rem;">${esc((c.name || 'D')[0].toUpperCase())}</div><div><div style="font-weight:500;">${esc(c.name)}</div><div class="cell-muted">${esc(c.cities || '—')}</div></div></div></td><td class="cell-muted">${esc(c.phone)}</td><td>${c.orders}</td><td class="cell-price">${fmtINR(c.totalSpent)}</td><td class="cell-price">${fmtINR(wallet)}</td><td class="cell-muted">${fmtDate(c.lastOrder)}</td><td><button class="icon-action" onclick="event.stopPropagation();openCustomerModal('${esc(c.phone)}')"><i class="fas fa-eye"></i></button></td></tr>`;
  }).join('');
}

function adminApi(path, options = {}) {
  const token = sessionStorage.getItem('dhenora_admin_token');
  return fetch(ADMIN_API_BASE + path, { ...options, headers: { ...(options.headers || {}), Authorization: 'Bearer ' + token, ...(options.body ? { 'Content-Type': 'application/json' } : {}) } }).then(async response => {
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || 'Admin request failed');
    return data;
  });
}

function resetStatusBadge(status) {
  const cls = status === 'Completed' || status === 'WhatsApp sent' ? 'badge-paid' : status === 'Expired' || status === 'Superseded' ? 'badge-draft' : 'badge-pending';
  return `<span class="badge-pill ${cls}">${esc(status)}</span>`;
}

async function renderPasswordResets() {
  const tbody = document.getElementById('passwordResetTable');
  if (!tbody) return;
  tbody.innerHTML = '<tr><td colspan="6">Loading requests…</td></tr>';
  try {
    const result = await adminApi('/admin/password-resets');
    passwordResetRequests = result.requests || [];
    if (!passwordResetRequests.length) { tbody.innerHTML = '<tr><td colspan="6"><div class="empty-state"><i class="fas fa-key"></i><h3>No password reset requests</h3><p>New customer requests will appear here.</p></div></td></tr>'; return; }
    tbody.innerHTML = passwordResetRequests.map(r => {
      const phone = String(r.phone || '').replace(/\D/g, '');
      const canSend = Boolean(r.resetUrl && phone && !r.completedAt && !r.invalidatedAt && new Date(r.expiresAt).getTime() > Date.now());
      return `<tr><td><div style="font-weight:600;">${esc(r.name)}</div><div class="cell-muted">${esc(r.email)}</div></td><td>${esc(r.phone || '—')}</td><td class="cell-muted">${fmtDate(r.createdAt)}</td><td class="cell-muted">${fmtDate(r.expiresAt)}</td><td>${resetStatusBadge(r.status)}</td><td style="white-space:nowrap;">${canSend ? `<button class="btn btn-sm" onclick="openResetWhatsApp('${esc(r.id)}')"><i class="fab fa-whatsapp"></i> Send reset link on WhatsApp</button> ${r.sentAt ? '' : `<button class="btn btn-outline btn-sm" onclick="markResetSent('${esc(r.id)}')">Mark sent</button>`}` : '<span class="cell-muted">No action available</span>'}</td></tr>`;
    }).join('');
  } catch (error) {
    tbody.innerHTML = `<tr><td colspan="6" style="color:var(--danger);">${esc(error.message)} <button class="btn btn-outline btn-sm" onclick="renderPasswordResets()">Retry</button></td></tr>`;
  }
}

function openResetWhatsApp(id) {
  const r = passwordResetRequests.find(x => x.id === id);
  if (!r || !r.resetUrl || !r.phone) return showToast('Reset link or customer WhatsApp number is unavailable', 'warn');
  const phone = String(r.phone).replace(/\D/g, '');
  const waPhone = phone.length === 10 ? '91' + phone : phone;
  const message = `Hello ${r.name},\n\nAs requested, here is your secure DHENORA password reset link:\n${r.resetUrl}\n\nThis link expires at ${new Date(r.expiresAt).toLocaleString('en-IN')} and can be used only once. If you did not request this, please ignore this message.\n\nDHENORA Support`;
  const url = 'https://wa.me/' + waPhone + '?text=' + encodeURIComponent(message);
  window.open(url, '_blank', 'noopener');
  adminApi('/admin/password-resets/' + encodeURIComponent(id) + '/opened', { method: 'POST' }).then(() => renderPasswordResets()).catch(() => {});
}

async function markResetSent(id) {
  try { await adminApi('/admin/password-resets/' + encodeURIComponent(id) + '/sent', { method: 'POST' }); showToast('Marked as sent'); await renderPasswordResets(); }
  catch (error) { showToast(error.message, 'warn'); }
}

function openCustomerModal(phone) {
  const c = getCustomers().find(x => x.phone === phone); if (!c) return;
  const orders = (store.orders || []).filter(o => o.address?.phone === phone && o.status !== 'Draft');
  const wallet = Number(c.walletBalance ?? (store.user?.phone === phone ? (store.wallet || 0) : 0));
  const orderList = orders.map(o => `<div class="od-item"><div><div class="od-name">#${esc(o.id)}</div><div class="od-meta">${fmtDate(o.date)} · ${esc(o.status)}</div></div><div class="od-price">${fmtINR(o.total)}</div></div>`).join('');
  document.getElementById('customerModalBody').innerHTML = `<div style="text-align:center;margin-bottom:20px;"><div class="sb-user-avatar" style="width:60px;height:60px;font-size:1.4rem;margin:0 auto 10px;">${esc((c.name || 'D')[0].toUpperCase())}</div><div class="modal-title" style="font-size:1.2rem;">${esc(c.name)}</div><div class="modal-sub" style="margin-bottom:0;">${esc(c.phone)} · ${esc(c.username || 'No username')} · ${esc(c.email || 'No email')}</div></div><div class="kpi-grid" style="grid-template-columns:repeat(3,1fr);margin-bottom:16px;">${kpiCard('Orders', c.orders, 'fa-shopping-bag', '#3498DB', 'rgba(52,152,219,0.15)', '')}${kpiCard('Spent', fmtINR(c.totalSpent), 'fa-indian-rupee-sign', '#C5A059', 'rgba(197,160,89,0.15)', '')}${kpiCard('Wallet', fmtINR(wallet), 'fa-wallet', '#2ECC71', 'rgba(46,204,113,0.15)', '')}</div><div class="od-section"><h4><i class="fas fa-receipt"></i> Order History</h4>${orderList || '<div style="color:var(--dim);font-size:.8rem;">No orders</div>'}</div><div class="modal-actions"><button class="btn btn-outline" onclick="closeModal('customerModal')">Close</button></div>`;
  openModal('customerModal');
}

function exportCustomers() {
  const rows = [['Name', 'Phone', 'Orders', 'Total Spent', 'Last Order', 'City']];
  getCustomers().forEach(c => rows.push([c.name, c.phone, c.orders, c.totalSpent, fmtDate(c.lastOrder), c.cities]));
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([rows.map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n')], { type: 'text/csv' })); a.download = 'dhenora-customers.csv'; a.click();
}

function renderSegments() {
  const customers = getCustomers();
  const buildList = (arr, meta) => arr.length ? arr.map(c => `<div class="mini-item"><div class="mini-item-body"><b>${esc(c.name)}</b><span>${esc(c.phone)}</span></div><div class="mini-item-meta">${meta(c)}</div></div>`).join('') : `<div class="mini-empty">No customers</div>`;
  document.getElementById('segHighValue').innerHTML = buildList(customers.filter(c => c.totalSpent >= 5000).slice(0, 5), c => fmtINR(c.totalSpent));
  document.getElementById('segReturning').innerHTML = buildList(customers.filter(c => c.orders >= 2).slice(0, 5), c => c.orders + ' orders');
  document.getElementById('segNew').innerHTML = buildList(customers.filter(c => c.orders === 1).slice(0, 5), c => fmtDate(c.firstOrder));
}

function renderCampaigns() {
  document.getElementById('campaignsTable').innerHTML = `<tr><td colspan="6"><div class="empty-state" style="padding:24px;"><i class="fas fa-bullhorn"></i><h3>No campaigns recorded</h3><p>Campaign sending, delivery tracking and revenue attribution are not connected yet.</p></div></td></tr>`;
}

function renderReferrals() {
  const refOrders = (store.orders || []).filter(o => o.referredBy && o.status !== 'Draft');
  const activeOrders = refOrders.filter(o => o.status !== 'Cancelled');
  const deliveredOrders = activeOrders.filter(o => o.referralCredited || o.status === 'Delivered');
  const totalRewards = deliveredOrders.reduce((s, o) => s + Number(o.referrerRewardCreditedAmount ?? o.referrerRewardAmount ?? Math.round((o.total || 0) * 0.05)), 0);
  const withdrawals = store.withdrawRequests || [];
  const pendingPayoutAmt = withdrawals.filter(w => w.status !== 'Transferred').reduce((s, w) => s + (w.amount || 0), 0);

  document.getElementById('refTotal').textContent = refOrders.length;
  document.getElementById('refSuccess').textContent = deliveredOrders.length;
  document.getElementById('refPaid').textContent = fmtINR(totalRewards);
  document.getElementById('refPendingPayout').textContent = fmtINR(pendingPayoutAmt);

  // Group by Customer A (referrerCode) -> Referred Customers B, C, D...
  const network = {};
  activeOrders.forEach(o => {
    const code = o.referredBy;
    if (!network[code]) network[code] = { code, buyers: new Set(), orders: 0, credited: 0, pending: 0 };
    const n = network[code];
    n.orders++;
    n.buyers.add((o.address?.name || 'Customer') + (o.address?.phone ? ' (' + o.address.phone + ')' : ''));
    const rew = Number(o.referralCredited ? (o.referrerRewardCreditedAmount ?? o.referrerRewardAmount ?? Math.round((o.total || 0) * 0.05)) : (o.referrerRewardAmount ?? Math.round((o.total || 0) * 0.05)));
    if (o.referralCredited || o.status === 'Delivered') n.credited += rew;
    else n.pending += rew;
  });

  const netTbody = document.getElementById('referrerNetworkTable');
  const netRows = Object.values(network);
  netTbody.innerHTML = netRows.length ? netRows.map(n => `
    <tr>
      <td><span class="cell-mono">${esc(n.code)}</span></td>
      <td>${Array.from(n.buyers).map(b => esc(b)).join(', ')}</td>
      <td>${n.orders}</td>
      <td class="cell-price" style="color:var(--success);">${fmtINR(n.credited)}</td>
      <td class="cell-price" style="color:var(--warning);">${fmtINR(n.pending)}</td>
    </tr>
  `).join('') : `<tr><td colspan="5"><div class="empty-state" style="padding:24px;"><i class="fas fa-sitemap"></i><h3>No referral network activity yet</h3></div></td></tr>`;

  const tbody = document.getElementById('referralsTable');
  tbody.innerHTML = refOrders.length ? refOrders.map(o => {
    const rew = Number(o.referralCredited ? (o.referrerRewardCreditedAmount ?? o.referrerRewardAmount ?? Math.round((o.total || 0) * 0.05)) : (o.referrerRewardAmount ?? Math.round((o.total || 0) * 0.05)));
    const isCredited = o.status !== 'Cancelled' && (o.referralCredited || o.status === 'Delivered');
    const badge = o.status === 'Cancelled' ? '<span class="badge-pill badge-cancelled">Cancelled</span>' : isCredited ? '<span class="badge-pill badge-paid">Credited</span>' : '<span class="badge-pill badge-pending">Pending Delivery</span>';
    return `<tr onclick="openOrderModal('${esc(o.id)}')"><td>${fmtDate(o.date)}</td><td><span class="cell-mono">#${esc(o.id)}</span></td><td><span class="cell-mono">${esc(o.referredBy)}</span></td><td>${esc(o.address?.name || '—')}</td><td class="cell-price">${fmtINR(o.total)}</td><td class="cell-price" style="color:var(--success);">${fmtINR(rew)}</td><td>${badge}</td></tr>`;
  }).join('') : `<tr><td colspan="7"><div class="empty-state" style="padding:24px;"><i class="fas fa-gift"></i><h3>No referral orders yet</h3></div></td></tr>`;

  const wTbody = document.getElementById('withdrawRequestsTable');
  wTbody.innerHTML = withdrawals.length ? withdrawals.map((w, idx) => {
    const details = w.method === 'BANK' ? `${esc(w.accountHolder || '')} · A/C ${esc(w.accountNumber || '')} · IFSC ${esc(w.ifsc || '')}` : `UPI: ${esc(w.upiId || '')}`;
    return `<tr>
      <td class="cell-muted">${fmtDateTime(w.date)}</td>
      <td><div><b>${esc(w.customerName || 'Customer')}</b></div><div class="cell-muted">${esc(w.phone || '')}</div></td>
      <td><span class="badge-pill badge-confirmed">${esc(w.method || 'UPI')}</span></td>
      <td class="cell-muted">${details}${w.utr ? '<br>Ref: ' + esc(w.utr) : ''}</td>
      <td class="cell-price">${fmtINR(w.amount)}</td>
      <td><span class="badge-pill ${w.status === 'Transferred' ? 'badge-paid' : 'badge-pending'}">${esc(w.status || 'Pending')}</span></td>
      <td>${w.status === 'Transferred' ? '<span class="cell-muted">Done</span>' : `<button class="btn btn-sm btn-success" onclick="markWithdrawalTransferred(${idx})"><i class="fas fa-check"></i> Mark Transferred</button>`}</td>
    </tr>`;
  }).join('') : `<tr><td colspan="7"><div class="empty-state" style="padding:24px;"><i class="fas fa-money-bill-transfer"></i><h3>No withdrawal requests yet</h3><p>Minimum ₹200 withdrawals via UPI or Bank Account appear here.</p></div></td></tr>`;
}

function togglePayoutFields() {
  const m = document.getElementById('poMethod').value;
  document.getElementById('poUpiGroup').style.display = m === 'UPI' ? 'flex' : 'none';
  document.getElementById('poBankGroup').style.display = m === 'BANK' ? 'flex' : 'none';
}

function openPayoutModal() {
  document.getElementById('poCustomer').value = ''; document.getElementById('poAmount').value = '';
  document.getElementById('poUpi').value = ''; document.getElementById('poHolder').value = '';
  document.getElementById('poAccNo').value = ''; document.getElementById('poIfsc').value = '';
  document.getElementById('poRef').value = '';
  togglePayoutFields(); openModal('payoutModal');
}

function submitPayoutTransfer() {
  const customerName = document.getElementById('poCustomer').value.trim();
  const amount = parseFloat(document.getElementById('poAmount').value);
  const method = document.getElementById('poMethod').value;
  const utr = document.getElementById('poRef').value.trim();
  if (!customerName || !amount || amount < 200) return showToast('Enter customer and amount (min ₹200)', 'error');
  const req = { id: 'WD-' + Date.now().toString().slice(-6), date: new Date().toISOString(), customerName, amount, method, status: 'Transferred', utr };
  if (method === 'UPI') {
    req.upiId = document.getElementById('poUpi').value.trim();
    if (!req.upiId || !req.upiId.includes('@')) return showToast('Enter valid UPI ID', 'error');
  } else {
    req.accountHolder = document.getElementById('poHolder').value.trim();
    req.accountNumber = document.getElementById('poAccNo').value.trim();
    req.ifsc = document.getElementById('poIfsc').value.trim().toUpperCase();
    if (!req.accountHolder || !req.accountNumber || !req.ifsc) return showToast('Complete all bank details', 'error');
  }
  store.withdrawRequests = store.withdrawRequests || [];
  store.withdrawRequests.unshift(req);
  if ((store.wallet || 0) >= amount) {
    store.wallet -= amount;
    store.walletWithdrawn = (store.walletWithdrawn || 0) + amount;
  }
  admin.walletLog = admin.walletLog || [];
  admin.walletLog.push({ date: req.date, type: 'debit', amount, reason: `Payout via ${method} to ${customerName}${utr ? ' (' + utr + ')' : ''}` });
  saveStore(); saveAdmin(); closeModal('payoutModal'); renderReferrals(); showToast('Payout recorded');
}

function markWithdrawalTransferred(idx) {
  const list = store.withdrawRequests || [];
  if (!list[idx]) return;
  const utr = prompt('Enter UPI / Bank UTR Reference (optional):', '') || '';
  list[idx].status = 'Transferred';
  list[idx].utr = utr;
  admin.walletLog = admin.walletLog || [];
  admin.walletLog.push({ date: new Date().toISOString(), type: 'debit', amount: list[idx].amount, reason: `Transferred (${list[idx].method}) to ${list[idx].customerName || 'Customer'}${utr ? ' Ref: ' + utr : ''}` });
  saveStore(); saveAdmin(); renderReferrals(); showToast('Marked as Transferred');
}
