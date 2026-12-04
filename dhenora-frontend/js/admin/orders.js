// DHENORA admin feature functions. Loaded as classic scripts to preserve legacy inline-handler compatibility.

function filterOrders(status, btn) { orderFilter = status; document.querySelectorAll('#sec-orders .tab').forEach(t => t.classList.remove('active')); if (btn) btn.classList.add('active'); renderOrders(); }

function renderOrders() {
  const orders = (store.orders || []).filter(o => o.status !== 'Draft');
  const q = (document.getElementById('orderSearch')?.value || '').toLowerCase();
  const filtered = orders.filter(o => (orderFilter === 'all' || o.status === orderFilter) && (!q || (o.id || '').toLowerCase().includes(q) || (o.address?.name || '').toLowerCase().includes(q) || (o.address?.phone || '').toLowerCase().includes(q) || (o.address?.city || '').toLowerCase().includes(q)));
  const tbody = document.getElementById('ordersTable');
  if (!filtered.length) { tbody.innerHTML = `<tr><td colspan="9"><div class="empty-state"><i class="fas fa-inbox"></i><h3>No orders found</h3><p>Orders will appear here once customers place them.</p></div></td></tr>`; return; }
  tbody.innerHTML = filtered.map(o => {
    const statusClass = 'badge-' + (o.status || 'Confirmed').toLowerCase(), payClass = o.paid ? 'badge-paid' : 'badge-pending', shipMode = o.shippingMode === 'SELF_DELIVERY' ? 'Self' : 'Shadowfax', itemCount = (o.items || []).reduce((s, i) => s + i.qty, 0);
    return `<tr onclick="openOrderModal('${esc(o.id)}')"><td><span class="cell-mono">#${esc(o.id)}</span></td><td class="cell-muted">${fmtDate(o.date)}</td><td><div style="font-weight:500;">${esc(o.address?.name || '—')}</div><div class="cell-muted">${esc(o.address?.phone || '')}</div></td><td class="cell-muted">${itemCount} item${itemCount > 1 ? 's' : ''}</td><td class="cell-price">${fmtINR(o.total)}</td><td><span class="badge-pill ${payClass}">${o.paid ? 'Paid' : 'Pending'}</span></td><td class="cell-muted">${shipMode}</td><td><span class="badge-pill ${statusClass}">${esc(o.status || 'Confirmed')}</span></td><td><div class="row-actions"><button class="icon-action" onclick="event.stopPropagation();openOrderModal('${esc(o.id)}')" title="View"><i class="fas fa-eye"></i></button></div></td></tr>`;
  }).join('');
}

function openOrderModal(id) {
  const order = (store.orders || []).find(o => o.id === id);
  if (!order) return;
  const statusSteps = ['Confirmed', 'Packed', 'Dispatched', 'Delivered'], currentIdx = statusSteps.indexOf(order.status), isCancelled = order.status === 'Cancelled';
  const timeline = statusSteps.map((step, i) => {
    const cls = isCancelled ? '' : (i < currentIdx ? 'done' : i === currentIdx ? 'active' : '');
    const ts = order.statusHistory?.find(h => h.status === step)?.date;
    return `<div class="tl-item ${cls}"><div class="tl-dot"></div><div class="tl-body"><b>${step}</b><span>${ts ? fmtDateTime(ts) : '—'}</span></div></div>`;
  }).join('');
  const items = (order.items || []).map(it => `<div class="od-item"><div><div class="od-name">${esc(it.name)}</div><div class="od-meta">${esc(it.size)} × ${it.qty}</div></div><div class="od-price">${fmtINR(it.price * it.qty)}</div></div>`).join('');
  const addr = order.address || {}, tracking = order.tracking || {};
  document.getElementById('orderModalBody').innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:12px;margin-bottom:20px;">
      <div><div class="modal-title">#${esc(order.id)}</div><div class="modal-sub">Placed ${fmtDateTime(order.date)}</div></div>
      <span class="badge-pill badge-${(order.status || 'Confirmed').toLowerCase()}" style="font-size:.75rem;padding:6px 14px;">${esc(order.status || 'Confirmed')}</span>
    </div>
    <div class="order-detail-grid">
      <div class="od-section"><h4><i class="fas fa-box"></i> Items</h4>${items || '<div style="color:var(--dim);font-size:.8rem;">No items</div>'}
        <div class="od-totals">
          <div class="row"><span>Subtotal</span><span>${fmtINR(order.subtotal)}</span></div>
          ${order.discount ? `<div class="row"><span>Discount</span><span style="color:var(--success);">− ${fmtINR(order.discount)}</span></div>` : ''}
          ${order.walletUsed ? `<div class="row"><span>Wallet</span><span style="color:var(--success);">− ${fmtINR(order.walletUsed)}</span></div>` : ''}
          <div class="row"><span>Shipping</span><span>${order.shipping === 0 ? 'FREE' : fmtINR(order.shipping)}</span></div>
          <div class="row grand"><span>Total</span><span>${fmtINR(order.total)}</span></div>
        </div>
      </div>
      <div>
        <div class="od-section" style="margin-bottom:12px;"><h4><i class="fas fa-user"></i> Customer</h4>
          <div class="od-info-row"><span>Name</span><b>${esc(addr.name || '—')}</b></div>
          <div class="od-info-row"><span>Phone</span><b>${esc(addr.phone || '—')}</b></div>
          <div class="od-info-row"><span>Address</span><b>${esc(addr.address || '')}${addr.city ? ', ' + esc(addr.city) : ''}${addr.pincode ? ' — ' + esc(addr.pincode) : ''}</b></div>
        </div>
        <div class="od-section"><h4><i class="fas fa-truck"></i> Shipping &amp; Payment</h4>
          <div class="od-info-row"><span>Method</span><b>${order.shippingMode === 'SELF_DELIVERY' ? 'Self-delivery' : 'Shadowfax courier'}</b></div>
          <div class="od-info-row"><span>Distance</span><b>${order.distanceKm != null ? order.distanceKm.toFixed(1) + ' km' : '—'}</b></div>
          <div class="od-info-row"><span>Payment</span><b>${esc(order.payment || 'COD')} · ${order.paid ? 'Paid' : 'Pending'}</b></div>
          ${order.paymentRef ? `<div class="od-info-row"><span>Ref</span><b style="font-family:monospace;font-size:.7rem;">${esc(order.paymentRef)}</b></div>` : ''}
          ${order.referredBy ? `<div class="od-info-row"><span>Referred By</span><b style="color:var(--gold);font-family:monospace;">${esc(order.referredBy)}</b></div>` : ''}
          ${order.referredBy ? `<div class="od-info-row"><span>5% Referrer Reward</span><b style="color:var(--success);">${fmtINR(order.referralCredited ? Number(order.referrerRewardCreditedAmount ?? order.referrerRewardAmount ?? Math.round((order.total || 0) * 0.05)) : Number(order.referrerRewardAmount ?? Math.round((order.total || 0) * 0.05)))} (${order.referralCredited || order.status === 'Delivered' ? 'Credited' : 'Pending'}${order.referralMonthlyCapReached ? ' · monthly cap applied' : ''})</b></div>` : ''}
          ${tracking.courier ? `<div class="od-info-row"><span>Courier</span><b>${esc(tracking.courier)}</b></div>` : ''}
          ${tracking.trackingId ? `<div class="od-info-row"><span>Tracking ID</span><b style="font-family:monospace;">${esc(tracking.trackingId)}</b></div>` : ''}
        </div>
      </div>
    </div>
    <div class="od-section" style="margin-top:16px;"><h4><i class="fas fa-stream"></i> Timeline</h4><div class="timeline">${timeline}</div></div>
    <div class="modal-actions" style="flex-wrap:wrap;">
      ${order.status === 'Confirmed' ? `<button class="btn btn-success" onclick="updateOrderStatus('${esc(order.id)}','Packed')"><i class="fas fa-box-open"></i> Mark Packed</button>` : ''}
      ${order.status === 'Packed' && order.shippingMode !== 'SELF_DELIVERY' && !tracking.awbNumber && !tracking.trackingId ? `<button class="btn btn-primary" onclick="bookShadowfaxOrder('${esc(order.id)}')"><i class="fas fa-truck"></i> Book Shadowfax</button>` : ''}
      ${tracking.awbNumber || tracking.trackingId ? `<button class="btn btn-outline" onclick="trackShadowfaxOrder('${esc(order.id)}')"><i class="fas fa-sync"></i> Refresh Courier Tracking</button>` : ''}
      ${tracking.awbNumber && !['Delivered','Cancelled'].includes(order.status) ? `<button class="btn btn-danger" onclick="cancelShadowfaxShipment('${esc(order.id)}')"><i class="fas fa-ban"></i> Cancel Courier Booking</button>` : ''}
      ${order.status === 'Packed' && order.shippingMode === 'SELF_DELIVERY' ? `<button class="btn btn-primary" onclick="promptDispatch('${esc(order.id)}')"><i class="fas fa-truck"></i> Dispatch with Tracking</button>` : ''}
      ${order.status === 'Dispatched' ? `<button class="btn btn-success" onclick="updateOrderStatus('${esc(order.id)}','Delivered')"><i class="fas fa-check-circle"></i> Mark Delivered</button>` : ''}
      ${order.status !== 'Delivered' && order.status !== 'Cancelled' ? `<button class="btn btn-danger" onclick="cancelOrder('${esc(order.id)}')"><i class="fas fa-times"></i> Cancel Order</button>` : ''}
      <button class="btn btn-outline" onclick="closeModal('orderModal')">Close</button>
    </div>
  `;
  openModal('orderModal');
}

function updateOrderStatus(id, newStatus) {
  const idx = (store.orders || []).findIndex(o => o.id === id);
  if (idx < 0) return;
  const order = store.orders[idx];
  order.status = newStatus;
  order.statusHistory = order.statusHistory || [{ status: 'Confirmed', date: order.date }];
  order.statusHistory.push({ status: newStatus, date: new Date().toISOString() });
  if (newStatus === 'Delivered' && !order.paid && String(order.payment || '').toUpperCase() === 'COD') order.paid = true;
  // Referral wallets are credited by the database delivery trigger exactly once.
  store.orders[idx] = order;
  saveStore();
  showToast(`Order marked ${newStatus}`);
  renderOrders();
  openOrderModal(id);
}

function promptDispatch(id) {
  const courier = prompt('Courier name (e.g. Shadowfax, Delhivery):', 'Shadowfax'); if (!courier) return;
  const trackingId = prompt('Tracking ID / AWB number:', ''); if (trackingId === null) return;
  const idx = (store.orders || []).findIndex(o => o.id === id); if (idx < 0) return;
  const order = store.orders[idx];
  order.status = 'Dispatched'; order.tracking = { courier, trackingId, dispatchedAt: new Date().toISOString() };
  order.statusHistory = order.statusHistory || []; order.statusHistory.push({ status: 'Dispatched', date: new Date().toISOString() });
  store.orders[idx] = order; saveStore(); showToast('Order dispatched'); renderOrders(); openOrderModal(id);
}

async function cancelOrder(id) {
  const idx = (store.orders || []).findIndex(o => o.id === id); if (idx < 0) return;
  const order = store.orders[idx];
  if (order.tracking?.awbNumber || order.tracking?.trackingId) return cancelShadowfaxShipment(id);
  const refundNote = order.paid ? ' The prepaid payment must be refunded separately in Cashfree and reconciled.' : '';
  if (!confirm('Cancel this order? This cannot be undone.' + refundNote)) return;
  order.status = 'Cancelled';
  order.statusHistory = order.statusHistory || []; order.statusHistory.push({ status: 'Cancelled', date: new Date().toISOString() });
  store.orders[idx] = order; await saveStore(); showToast('Order cancelled. Any prepaid refund must be processed separately.', 'warn'); renderOrders(); openOrderModal(id);
}

function renderDraftOrders() {
  const drafts = (store.orders || []).filter(o => o.status === 'Draft');
  const tbody = document.getElementById('draftOrdersTable');
  if (!drafts.length) { tbody.innerHTML = `<tr><td colspan="6"><div class="empty-state"><i class="fas fa-file-alt"></i><h3>No draft orders</h3><p>Create a draft order for manual entry.</p></div></td></tr>`; return; }
  tbody.innerHTML = drafts.map(o => `<tr><td><span class="cell-mono">#${esc(o.id)}</span></td><td class="cell-muted">${fmtDate(o.date)}</td><td>${esc(o.address?.name || '—')}</td><td class="cell-price">${fmtINR(o.total)}</td><td><span class="badge-pill badge-draft">Draft</span></td><td><button class="icon-action danger" onclick="deleteDraftOrder('${esc(o.id)}')"><i class="fas fa-trash"></i></button></td></tr>`).join('');
}

function openDraftOrderModal() {
  document.getElementById('doProduct').innerHTML = products.map(p => `<option value="${p.id}">${esc(p.name)} ${esc(p.size)} - ${fmtINR(p.price)}</option>`).join('');
  document.getElementById('doName').value = ''; document.getElementById('doPhone').value = ''; document.getElementById('doAddress').value = ''; document.getElementById('doQty').value = 1;
  openModal('draftOrderModal');
}

function saveDraftOrder() {
  const name = document.getElementById('doName').value.trim(), phone = document.getElementById('doPhone').value.trim(), address = document.getElementById('doAddress').value.trim(), prodId = document.getElementById('doProduct').value, qty = parseInt(document.getElementById('doQty').value) || 1, payment = document.getElementById('doPayment').value;
  if (!name || !phone || !address) return showToast('Please fill all fields', 'error');
  const prod = products.find(p => p.id === prodId); if (!prod) return showToast('Product not found', 'error');
  const newOrder = { id: 'DRAFT-' + Date.now().toString().slice(-6), date: new Date().toISOString(), status: 'Draft', items: [{ id: prod.id, name: prod.name, size: prod.size, price: prod.price, qty }], subtotal: prod.price * qty, discount: 0, walletUsed: 0, shipping: 0, total: prod.price * qty, address: { name, phone, address, city: 'Manual Entry', pincode: '' }, payment, paid: false, statusHistory: [{ status: 'Draft', date: new Date().toISOString() }] };
  store.orders = store.orders || []; store.orders.unshift(newOrder); saveStore(); closeModal('draftOrderModal'); renderDraftOrders(); showToast('Draft order created');
}

async function deleteDraftOrder(id) { if (!confirm('Delete this draft?')) return; try { await adminApi('/admin/orders/' + encodeURIComponent(id), { method: 'DELETE' }); store.orders = store.orders.filter(o => o.id !== id); adminCacheWrite('store', store); renderDraftOrders(); showToast('Draft deleted', 'warn'); } catch (error) { showToast(error.message, 'error'); } }

function renderAbandoned() {
  let ab = []; try { ab = JSON.parse(localStorage.getItem('dhenora_abandoned') || '[]'); } catch {}
  const tbody = document.getElementById('abandonedTable');
  if (!ab.length) { tbody.innerHTML = `<tr><td colspan="6"><div class="empty-state"><i class="fas fa-cart-arrow-down"></i><h3>No abandoned checkouts</h3><p>Customers who abandon their cart will appear here.</p></div></td></tr>`; return; }
  tbody.innerHTML = ab.reverse().map(a => `<tr><td class="cell-muted">${fmtDate(a.date)}</td><td>${esc(a.name || 'Unknown')}</td><td class="cell-muted">${esc(a.phone || '—')}</td><td class="cell-price">${fmtINR(a.total)}</td><td class="cell-muted">${a.items} items</td><td><button class="btn btn-sm btn-outline" onclick="showToast('Recovery link sent')">Recover</button></td></tr>`).join('');
}
