// DHENORA admin feature functions. Loaded as classic scripts to preserve legacy inline-handler compatibility.

function renderPayments() {
  const p = integrationStatus?.payments || {};
  const status = p.configured ? (p.environment === 'production' ? 'Credentials set · Live' : 'Credentials set · Sandbox') : 'Not configured';
  const el = document.getElementById('cfStatus');
  if (el) { el.textContent = status; el.className = 'int-status' + (p.configured ? '' : ' inactive'); }
  const details = document.getElementById('cfDetails');
  if (details) details.innerHTML = `Environment: <b>${esc(p.environment || 'unknown')}</b><br>Server credentials: <b>${p.configured ? 'Present' : 'Missing'}</b><br>Webhook signing secret: <b>${p.webhookConfigured ? 'Present' : 'Missing'}</b><br><span style="color:var(--dim)">Configuration presence is not proof of a successful payment. Register https://api.dhenora.in/api/payments/webhook in Cashfree and complete sandbox payment + webhook tests before enabling production.</span>`;
}

function renderDashboard() {
  const orders = store.orders || [], validOrders = orders.filter(o => o.status !== 'Cancelled' && o.status !== 'Draft'), paidOrders = validOrders.filter(o => Boolean(o.paid));
  const revenue = paidOrders.reduce((s, o) => s + (o.total || 0), 0), today = new Date().toDateString();
  const todayOrders = validOrders.filter(o => new Date(o.date).toDateString() === today), todayPaidOrders = paidOrders.filter(o => new Date(o.date).toDateString() === today);
  const todayRevenue = todayOrders.reduce((s, o) => s + (o.total || 0), 0);
  const totalCustomers = cloudCustomers.length || new Set(orders.map(o => o.address?.phone).filter(Boolean)).size;
  const aov = paidOrders.length ? Math.round(revenue / paidOrders.length) : 0;

  document.getElementById('kpiGrid').innerHTML = `
    ${kpiCard('Revenue', fmtINR(revenue), 'fa-indian-rupee-sign', '#C5A059', 'rgba(197,160,89,0.15)', `${paidOrders.length} paid orders`)}
    ${kpiCard('Orders', validOrders.length, 'fa-shopping-bag', '#3498DB', 'rgba(52,152,219,0.15)', `Today: ${todayOrders.length} · paid: ${todayPaidOrders.length}`)}
    ${kpiCard('Customers', totalCustomers, 'fa-users', '#9B59B6', 'rgba(155,89,182,0.15)', 'Unique phones')}
    ${kpiCard('Avg Order', fmtINR(aov), 'fa-chart-line', '#2ECC71', 'rgba(46,204,113,0.15)', `Today: ${fmtINR(todayRevenue)}`)}
  `;

  const days = [], revData = [];
  for (let i = 13; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i);
    days.push(d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }));
    revData.push(paidOrders.filter(o => new Date(o.date).toDateString() === d.toDateString()).reduce((s, o) => s + (o.total || 0), 0));
  }
  if (revChartInstance) revChartInstance.destroy();
  revChartInstance = new Chart(document.getElementById('revChart'), {
    type: 'line', data: { labels: days, datasets: [{ label: 'Revenue', data: revData, borderColor: '#C5A059', backgroundColor: 'rgba(197,160,89,0.15)', fill: true, tension: 0.35, borderWidth: 2, pointRadius: 3, pointBackgroundColor: '#C5A059', pointHoverRadius: 6 }] },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, grid: { color: 'rgba(255,255,255,0.05)' }, ticks: { color: '#8A8F8C', font: { size: 10 } } }, x: { grid: { display: false }, ticks: { color: '#8A8F8C', font: { size: 10 } } } } }
  });

  const statusCounts = { Confirmed: 0, Packed: 0, Dispatched: 0, Delivered: 0, Cancelled: 0 };
  orders.forEach(o => { if (statusCounts[o.status] !== undefined) statusCounts[o.status]++; });
  if (statusChartInstance) statusChartInstance.destroy();
  statusChartInstance = new Chart(document.getElementById('statusChart'), {
    type: 'doughnut', data: { labels: Object.keys(statusCounts), datasets: [{ data: Object.values(statusCounts), backgroundColor: ['#3498DB', '#9B59B6', '#F39C12', '#2ECC71', '#E74C3C'], borderColor: '#131C18', borderWidth: 3 }] },
    options: { responsive: true, maintainAspectRatio: false, cutout: '65%', plugins: { legend: { position: 'bottom', labels: { color: '#8A8F8C', font: { size: 10 }, padding: 10, usePointStyle: true, pointStyle: 'circle' } } } }
  });

  const recent = orders.filter(o => o.status !== 'Draft').slice(0, 5);
  document.getElementById('recentOrdersList').innerHTML = recent.length ? recent.map(o => `<div class="mini-item" onclick="openOrderModal('${esc(o.id)}')" style="cursor:pointer;"><div style="width:34px;height:34px;border-radius:6px;background:var(--surface-2);display:flex;align-items:center;justify-content:center;color:var(--gold);flex-shrink:0;"><i class="fas fa-receipt"></i></div><div class="mini-item-body"><b>#${esc(o.id)}</b><span>${esc(o.address?.name || '—')} · ${new Date(o.date).toLocaleDateString('en-IN')}</span></div><div class="mini-item-meta">${fmtINR(o.total)}</div></div>`).join('') : `<div class="mini-empty">No orders yet</div>`;

  const prodSales = {};
  paidOrders.forEach(o => (o.items || []).forEach(it => { prodSales[it.id] = prodSales[it.id] || { name: it.name, size: it.size, qty: 0, rev: 0 }; prodSales[it.id].qty += it.qty; prodSales[it.id].rev += it.price * it.qty; }));
  const top = Object.entries(prodSales).sort((a, b) => b[1].rev - a[1].rev).slice(0, 5);
  document.getElementById('topProductsList').innerHTML = top.length ? top.map(([id, p]) => { const prod = products.find(x => x.id === id), img = prod?.img || ''; return `<div class="mini-item">${img ? `<img src="${esc(img)}" alt="">` : `<div style="width:34px;height:34px;border-radius:6px;background:var(--surface-2);display:flex;align-items:center;justify-content:center;color:var(--dim);"><i class="fas fa-box"></i></div>`}<div class="mini-item-body"><b>${esc(p.name)}</b><span>${esc(p.size)} · ${p.qty} sold</span></div><div class="mini-item-meta">${fmtINR(p.rev)}</div></div>`; }).join('') : `<div class="mini-empty">No sales yet</div>`;

  const low = products.filter(p => p.stock <= 10 && p.stock > 0).sort((a, b) => a.stock - b.stock).slice(0, 5);
  document.getElementById('lowStockList').innerHTML = low.length ? low.map(p => `<div class="mini-item">${p.img ? `<img src="${esc(p.img)}" alt="">` : ''}<div class="mini-item-body"><b>${esc(p.name)}</b><span>${esc(p.size)}</span></div><div class="mini-item-meta" style="color:${p.stock <= 5 ? 'var(--danger)' : 'var(--warning)'};">${p.stock} left</div></div>`).join('') : `<div class="mini-empty">All products well stocked</div>`;
}

function kpiCard(label, value, icon, color, glow, delta) { return `<div class="kpi" style="--kpi-color:${color};--kpi-glow:${glow};"><div class="kpi-icon"><i class="fas ${icon}"></i></div><div class="kpi-label">${label}</div><div class="kpi-value">${value}</div><div class="kpi-delta">${delta}</div></div>`; }

function renderReports() {
  const orders = (store.orders || []).filter(o => Boolean(o.paid) && o.status !== 'Cancelled' && o.status !== 'Draft'), grouped = {};
  orders.forEach(o => { const d = new Date(o.date).toDateString(); if (!grouped[d]) grouped[d] = { orders: 0, gross: 0, discount: 0 }; grouped[d].orders++; grouped[d].gross += (o.subtotal || 0); grouped[d].discount += (o.discount || 0); });
  const rows = Object.entries(grouped).sort((a, b) => new Date(b[0]) - new Date(a[0])), tbody = document.getElementById('reportsTable');
  tbody.innerHTML = rows.length ? rows.map(([date, d]) => `<tr><td>${fmtDate(date)}</td><td>${d.orders}</td><td class="cell-price">${fmtINR(d.gross)}</td><td class="cell-price" style="color:var(--danger);">-${fmtINR(d.discount)}</td><td class="cell-price" style="color:var(--success);">${fmtINR(d.gross - d.discount)}</td></tr>`).join('') : `<tr><td colspan="5"><div class="empty-state"><i class="fas fa-chart-line"></i><h3>No sales data</h3></div></td></tr>`;
}

function renderLiveView() {
  clearInterval(liveInterval); document.getElementById('liveUsers').textContent = '—';
  const orders = (store.orders || []).filter(o => o.status !== 'Draft');
  document.getElementById('liveFeed').innerHTML = orders.length ? orders.slice(0, 5).map(o => `<div class="mini-item"><div style="width:34px;height:34px;border-radius:50%;background:var(--success);color:#fff;display:flex;align-items:center;justify-content:center;flex-shrink:0;"><i class="fas fa-shopping-bag"></i></div><div class="mini-item-body"><b>${esc(o.address?.name || 'Someone')} placed an order</b><span>${fmtINR(o.total)} · ${fmtDateTime(o.date)}</span></div></div>`).join('') : `<div class="mini-empty">Waiting for orders...</div>`;
}

async function refreshAll() {
  const local = { store: loadStore(), products: loadProducts(), admin: loadAdmin(), content: loadContent(), coupons: loadCoupons(), collections: loadCollections(), giftcards: loadGiftCards(), preferences: loadPreferences() };
  try {
    const remote = await adminApi('/admin/state');
    const configured = new Set(remote._configuredKeys || []);
    const keys = ['store', 'products', 'admin', 'content', 'coupons', 'collections', 'giftcards', 'preferences'];
    for (const key of keys) {
      let value;
      if (configured.has(key)) value = remote[key];
      else value = local[key];
      if (key === 'store') {
        const serverStore = remote.store || {};
        value = configured.has('store')
          ? { ...serverStore, orders: Array.isArray(serverStore.orders) ? serverStore.orders : [], withdrawRequests: serverStore.withdrawRequests || [] }
          : { ...(local.store || {}), ...serverStore, orders: Array.isArray(serverStore.orders) && serverStore.orders.length ? serverStore.orders : (local.store.orders || []), withdrawRequests: serverStore.withdrawRequests || [] };
      }
      if (value == null) value = local[key];
      adminCacheWrite(key, value);
      if (!configured.has(key)) await adminApi('/admin/state/' + key, { method: 'PUT', body: JSON.stringify({ value }) });
      if (key === 'store') store = value;
      if (key === 'products') products = value;
      if (key === 'admin') admin = value;
      if (key === 'content') content = value;
      if (key === 'coupons') coupons = value;
      if (key === 'collections') collections = value;
      if (key === 'giftcards') giftcards = value;
      if (key === 'preferences') preferences = value;
    }
    try { const customerData = await adminApi('/admin/customers'); cloudCustomers = Array.isArray(customerData.customers) ? customerData.customers : []; }
    catch (customerError) { cloudCustomers = []; console.warn('Admin customer directory is unavailable:', customerError.message); }
    try { const transactionData = await adminApi('/admin/wallet/transactions'); walletTransactions = Array.isArray(transactionData.transactions) ? transactionData.transactions : []; }
    catch (walletError) { walletTransactions = []; console.warn('Wallet transaction history is unavailable:', walletError.message); }
    integrations = {};
    renderAll();
    await refreshIntegrationStatus();
    showToast('Data loaded from DHENORA cloud');
  } catch (error) {
    store = local.store; products = local.products; admin = local.admin; content = local.content; coupons = local.coupons; collections = local.collections; giftcards = local.giftcards; preferences = local.preferences; integrations = {};
    renderAll();
    showToast('Cloud data is unavailable. Changes may not sync: ' + error.message, 'error');
  }
}

function initApp() {
  refreshAll();
  if (window._dhenoraResetPoll) clearInterval(window._dhenoraResetPoll);
  window._dhenoraResetPoll = setInterval(() => { if (document.getElementById('sec-password-resets')?.classList.contains('active')) renderPasswordResets(); }, 30000);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { const open = document.querySelector('.modal.show'); if (open) closeModal(open.id); } });
  document.querySelectorAll('.modal').forEach(m => m.addEventListener('click', (e) => { if (e.target === m) closeModal(m.id); }));
}

function renderAll() { const current = document.querySelector('.section.active')?.id?.replace('sec-', '') || 'dashboard'; switchSection(current); }
