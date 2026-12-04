// DHENORA admin feature functions. Loaded as classic scripts to preserve legacy inline-handler compatibility.

async function refreshIntegrationStatus() {
  const cfEl = document.getElementById('cfStatus');
  const sfEl = document.getElementById('sfStatus');
  if (cfEl) cfEl.textContent = 'Checking…';
  if (sfEl) sfEl.textContent = 'Checking…';
  try {
    integrationStatus = await adminApi('/admin/integrations/status');
    renderPayments();
    renderShipping();
  } catch (error) {
    if (cfEl) { cfEl.textContent = 'Unavailable'; cfEl.className = 'int-status inactive'; }
    if (sfEl) { sfEl.textContent = 'Unavailable'; sfEl.className = 'int-status inactive'; }
    const cfDetails = document.getElementById('cfDetails');
    const sfDetails = document.getElementById('sfDetails');
    if (cfDetails) cfDetails.textContent = 'Could not retrieve server configuration. Check the API connection and admin session.';
    if (sfDetails) sfDetails.textContent = 'Could not retrieve server configuration. Check the API connection and admin session.';
  }
}

function renderContentHero() {
  const slides = content.heroSlides || [], grid = document.getElementById('heroGrid');
  grid.innerHTML = slides.length ? slides.map((s, i) => `<div class="hero-card"><div class="hero-card-order">Slide ${i + 1}</div><div class="hero-card-img" style="background-image:url('${esc(s.bgImage)}');"></div><div class="hero-card-body"><div class="hero-card-tag">${esc(s.tag || 'No tag')}</div><div class="hero-card-title">${s.title || 'No title'}</div><div class="hero-card-sub">${esc(s.subtitle || 'No subtitle')}</div><div class="hero-card-actions"><button class="btn btn-sm btn-outline" onclick="editHeroSlide('${esc(s.id)}')"><i class="fas fa-edit"></i> Edit</button><button class="btn btn-sm btn-danger" onclick="deleteHeroSlide('${esc(s.id)}')"><i class="fas fa-trash"></i></button></div></div></div>`).join('') : `<div style="grid-column:1/-1;"><div class="empty-state"><i class="fas fa-image"></i><h3>No hero slides</h3></div></div>`;
}

function addHeroSlide() { editingHeroId = null; heroTempImage = ''; document.getElementById('heroSlideTitle').textContent = 'Add Hero Slide'; document.getElementById('hsTag').value = ''; document.getElementById('hsTitle').value = ''; document.getElementById('hsSubtitle').value = ''; renderHeroImageSlot(); openModal('heroSlideModal'); }

function editHeroSlide(id) { const s = (content.heroSlides || []).find(x => x.id === id); if (!s) return; editingHeroId = id; heroTempImage = s.bgImage || ''; document.getElementById('heroSlideTitle').textContent = 'Edit Hero Slide'; document.getElementById('hsTag').value = s.tag || ''; document.getElementById('hsTitle').value = s.title || ''; document.getElementById('hsSubtitle').value = s.subtitle || ''; renderHeroImageSlot(); openModal('heroSlideModal'); }

function renderHeroImageSlot() { const slot = document.getElementById('heroImageSlot'); slot.innerHTML = heroTempImage ? `<div class="media-slot" style="aspect-ratio:16/9;"><img src="${esc(heroTempImage)}" alt=""><button class="media-remove" onclick="removeHeroImage()"><i class="fas fa-times"></i></button></div>` : `<div class="media-slot" style="aspect-ratio:16/9;" onclick="document.getElementById('heroImageFile').click()"><div class="media-empty"><i class="fas fa-plus"></i><span>Upload Image</span></div></div>`; }

function removeHeroImage() { heroTempImage = ''; renderHeroImageSlot(); }

async function handleHeroImage(e) { const f = e.target.files?.[0]; if (!f || !f.type.startsWith('image/')) return; try { heroTempImage = await compressImage(f, 1600, 0.75); renderHeroImageSlot(); } catch {} e.target.value = ''; }

function saveHeroSlide() { if (!heroTempImage) return showToast('Upload image', 'error'); const tag = document.getElementById('hsTag').value.trim(), title = document.getElementById('hsTitle').value.trim(), subtitle = document.getElementById('hsSubtitle').value.trim(); if (!title) return showToast('Title required', 'error'); if (editingHeroId) { const idx = content.heroSlides.findIndex(s => s.id === editingHeroId); if (idx >= 0) content.heroSlides[idx] = { ...content.heroSlides[idx], bgImage: heroTempImage, tag, title, subtitle }; } else content.heroSlides.push({ id: 'h' + Date.now(), bgImage: heroTempImage, tag, title, subtitle }); saveContent(); closeModal('heroSlideModal'); renderContentHero(); }

function deleteHeroSlide(id) { if (!confirm('Delete?')) return; content.heroSlides = content.heroSlides.filter(s => s.id !== id); saveContent(); renderContentHero(); }

function renderContentStory() {
  const story = content.story;
  const sections = story.sections.map((sec, i) => `<div class="content-item"><div class="content-item-head"><b>Section ${i + 1}</b><button class="btn btn-sm btn-danger" onclick="removeStorySection(${i})"><i class="fas fa-trash"></i></button></div><div class="form-group"><label>Heading</label><input value="${esc(sec.heading)}" onchange="updateStorySection(${i},'heading',this.value)"></div><div class="form-group"><label>Body</label><textarea rows="4" onchange="updateStorySection(${i},'body',this.value)">${esc(sec.body)}</textarea></div></div>`).join('');
  document.getElementById('storyEditor').innerHTML = `<div class="content-block"><h3>Page Hero</h3><div class="form-grid"><div class="form-group"><label>Hero Title</label><input value="${esc(story.heroTitle)}" onchange="updateStory('heroTitle',this.value)"></div><div class="form-group"><label>Hero Subtitle</label><input value="${esc(story.heroSub)}" onchange="updateStory('heroSub',this.value)"></div></div></div><div class="content-block"><h3>Story Sections <button class="btn btn-sm btn-outline" onclick="addStorySection()"><i class="fas fa-plus"></i> Add Section</button></h3>${sections}</div><div class="content-block"><h3>Campaign Box</h3><div class="form-grid"><div class="form-group full"><label>Title</label><input value="${esc(story.campaign.title)}" onchange="updateStoryCampaign('title',this.value)"></div><div class="form-group full"><label>Description</label><textarea rows="2" onchange="updateStoryCampaign('text',this.value)">${esc(story.campaign.text)}</textarea></div><div class="form-group"><label>Coupon Code</label><input value="${esc(story.campaign.code)}" onchange="updateStoryCampaign('code',this.value)"></div></div></div>`;
}

function updateStory(k, v) { content.story[k] = v; saveContent(); }

function updateStoryCampaign(k, v) { content.story.campaign[k] = v; saveContent(); }

function updateStorySection(i, k, v) { if (content.story.sections[i]) { content.story.sections[i][k] = v; saveContent(); } }

function addStorySection() { content.story.sections.push({ heading: 'New Section', body: 'Content here...' }); saveContent(); renderContentStory(); }

function removeStorySection(i) { content.story.sections.splice(i, 1); saveContent(); renderContentStory(); }

function renderContentTrust() {
  const trust = content.trust;
  const cards = trust.cards.map((c, i) => `<div class="content-item"><div class="content-item-head"><b>Card ${i + 1}</b><button class="btn btn-sm btn-danger" onclick="removeTrustCard(${i})"><i class="fas fa-trash"></i></button></div><div class="form-grid"><div class="form-group"><label>Icon class</label><input value="${esc(c.icon)}" onchange="updateTrustCard(${i},'icon',this.value)"></div><div class="form-group"><label>Title</label><input value="${esc(c.title)}" onchange="updateTrustCard(${i},'title',this.value)"></div><div class="form-group full"><label>Body</label><textarea rows="2" onchange="updateTrustCard(${i},'body',this.value)">${esc(c.body)}</textarea></div></div></div>`).join('');
  const badges = trust.certBadges.map((b, i) => `<div class="content-item" style="margin-bottom:8px;"><div style="display:grid;grid-template-columns:1fr 1fr 40px;gap:8px;align-items:center;"><input style="padding:8px 10px;background:var(--bg);border:1px solid var(--border-strong);border-radius:var(--r-sm);color:var(--text);" value="${esc(b.icon)}" onchange="updateCertBadge(${i},'icon',this.value)"><input style="padding:8px 10px;background:var(--bg);border:1px solid var(--border-strong);border-radius:var(--r-sm);color:var(--text);" value="${esc(b.label)}" onchange="updateCertBadge(${i},'label',this.value)"><button class="btn btn-sm btn-danger" onclick="removeCertBadge(${i})"><i class="fas fa-trash"></i></button></div></div>`).join('');
  document.getElementById('trustEditor').innerHTML = `<div class="content-block"><h3>Page Hero</h3><div class="form-grid"><div class="form-group"><label>Hero Title</label><input value="${esc(trust.heroTitle)}" onchange="updateTrust('heroTitle',this.value)"></div><div class="form-group"><label>Hero Subtitle</label><input value="${esc(trust.heroSub)}" onchange="updateTrust('heroSub',this.value)"></div></div></div><div class="content-block"><h3>Trust Cards <button class="btn btn-sm btn-outline" onclick="addTrustCard()"><i class="fas fa-plus"></i> Add Card</button></h3>${cards}</div><div class="content-block"><h3>Certification Badges <button class="btn btn-sm btn-outline" onclick="addCertBadge()"><i class="fas fa-plus"></i> Add Badge</button></h3>${badges}</div>`;
}

function updateTrust(k, v) { content.trust[k] = v; saveContent(); }

function updateTrustCard(i, k, v) { if (content.trust.cards[i]) { content.trust.cards[i][k] = v; saveContent(); } }

function addTrustCard() { content.trust.cards.push({ icon:'fas fa-check', title:'New Card', body:'Description' }); saveContent(); renderContentTrust(); }

function removeTrustCard(i) { content.trust.cards.splice(i, 1); saveContent(); renderContentTrust(); }

function updateCertBadge(i, k, v) { if (content.trust.certBadges[i]) { content.trust.certBadges[i][k] = v; saveContent(); } }

function addCertBadge() { content.trust.certBadges.push({ icon:'fas fa-certificate', label:'New Badge' }); saveContent(); renderContentTrust(); }

function removeCertBadge(i) { content.trust.certBadges.splice(i, 1); saveContent(); renderContentTrust(); }

function renderFiles() {
  let imgs = []; products.forEach(p => { if (p.img) imgs.push(p.img); if (p.images) imgs.push(...p.images); });
  if (content) content.heroSlides.forEach(h => { if (h.bgImage) imgs.push(h.bgImage); });
  imgs = [...new Set(imgs)].filter(Boolean);
  document.getElementById('filesGrid').innerHTML = imgs.length ? imgs.map(src => `<div style="aspect-ratio:1;border-radius:var(--r-sm);overflow:hidden;border:1px solid var(--border);"><img src="${esc(src)}" style="width:100%;height:100%;object-fit:cover;"></div>`).join('') : `<div style="grid-column:1/-1;text-align:center;padding:40px;color:var(--dim);">No media uploaded yet.</div>`;
}

function renderMoney() {
  const orders = store.orders || [], paid = orders.filter(o => Boolean(o.paid) && o.status !== 'Cancelled' && o.status !== 'Draft');
  const gross = paid.reduce((s, o) => s + (o.total || 0), 0), discounts = paid.reduce((s, o) => s + (o.discount || 0), 0), shipping = paid.reduce((s, o) => s + (o.shipping || 0), 0), walletUsed = paid.reduce((s, o) => s + (o.walletUsed || 0), 0), walletBalance = (cloudCustomers || []).reduce((sum, c) => sum + Number(c.wallet_balance || 0), 0);
  document.getElementById('moneyKpiGrid').innerHTML = `${kpiCard('Gross Revenue', fmtINR(gross), 'fa-indian-rupee-sign', '#C5A059', 'rgba(197,160,89,0.15)', `${paid.length} orders`)}${kpiCard('Discounts Given', fmtINR(discounts), 'fa-tag', '#F39C12', 'rgba(243,156,18,0.15)', 'Coupons & promos')}${kpiCard('Shipping Collected', fmtINR(shipping), 'fa-truck', '#3498DB', 'rgba(52,152,219,0.15)', 'Delivery fees')}${kpiCard('Wallet Used', fmtINR(walletUsed), 'fa-wallet', '#9B59B6', 'rgba(155,89,182,0.15)', `Balance: ${fmtINR(walletBalance)}`)}`;
  const days = [], data = [];
  for (let i = 13; i >= 0; i--) { const d = new Date(); d.setDate(d.getDate() - i); days.push(d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })); data.push(paid.filter(o => new Date(o.date).toDateString() === d.toDateString()).reduce((s, o) => s + (o.total || 0), 0)); }
  if (moneyChartInstance) moneyChartInstance.destroy();
  moneyChartInstance = new Chart(document.getElementById('moneyChart'), { type: 'bar', data: { labels: days, datasets: [{ label: 'Revenue', data, backgroundColor: 'rgba(197,160,89,0.7)', borderColor: '#C5A059', borderWidth: 1, borderRadius: 4 }] }, options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, grid: { color: 'rgba(255,255,255,0.05)' }, ticks: { color: '#8A8F8C', font: { size: 10 } } }, x: { grid: { display: false }, ticks: { color: '#8A8F8C', font: { size: 10 } } } } } });
  const payCounts = { COD: 0, UPI: 0, CARD: 0 }; paid.forEach(o => { if (payCounts[o.payment] !== undefined) payCounts[o.payment]++; });
  if (payChartInstance) payChartInstance.destroy();
  payChartInstance = new Chart(document.getElementById('payChart'), { type: 'pie', data: { labels: Object.keys(payCounts), datasets: [{ data: Object.values(payCounts), backgroundColor: ['#3498DB', '#9B59B6', '#F39C12'], borderColor: '#131C18', borderWidth: 3 }] }, options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom', labels: { color: '#8A8F8C', font: { size: 10 }, padding: 10, usePointStyle: true, pointStyle: 'circle' } } } } });
  const log = buildWalletLog(), wl = document.getElementById('walletLogTable');
  if (!log.length) wl.innerHTML = `<tr><td colspan="5"><div class="empty-state" style="padding:30px;"><i class="fas fa-wallet"></i><h3>No wallet activity</h3></div></td></tr>`;
  else wl.innerHTML = log.slice(0, 200).map(l => `<tr><td class="cell-muted">${fmtDateTime(l.date)}</td><td>${esc(l.customerName)}<div class="cell-muted">${esc(l.phone)}</div></td><td><span class="badge-pill ${l.type === 'credit' ? 'badge-paid' : 'badge-pending'}">${esc(l.type)}</span></td><td>${esc(l.orderId ? `Order #${l.orderId}` : l.reason)}</td><td class="cell-price" style="color:${l.type === 'credit' ? 'var(--success)' : 'var(--danger)'};">${l.type === 'credit' ? '+' : '−'} ${fmtINR(l.amount)}</td></tr>`).join('');
}

function buildWalletLog() { return (walletTransactions || []).slice().sort((a, b) => new Date(b.date) - new Date(a.date)); }

function openWalletAdjust() {
  const select = document.getElementById('waCustomer');
  select.innerHTML = '<option value="">Select customer</option>' + (cloudCustomers || []).map(c => `<option value="${esc(c.id)}">${esc(c.name)} · ${esc(c.phone)} · ${fmtINR(c.wallet_balance)}</option>`).join('');
  document.getElementById('waAmount').value = ''; document.getElementById('waReason').value = ''; openModal('walletModal');
}

async function submitWalletAdjust() {
  const customerId = document.getElementById('waCustomer').value;
  const type = document.getElementById('waType').value, amount = Number(document.getElementById('waAmount').value), reason = document.getElementById('waReason').value.trim();
  if (!customerId) return showToast('Select the customer first', 'error');
  if (!Number.isFinite(amount) || amount <= 0) return showToast('Enter a valid amount', 'error');
  if (reason.length < 3) return showToast('Enter a reason (at least 3 characters)', 'error');
  try {
    await adminApi('/admin/wallet/adjust', { method: 'POST', body: JSON.stringify({ customerId, type, amount, reason }) });
    const [customerData, transactionData] = await Promise.all([adminApi('/admin/customers'), adminApi('/admin/wallet/transactions')]);
    cloudCustomers = customerData.customers || []; walletTransactions = transactionData.transactions || [];
    closeModal('walletModal'); renderMoney(); renderCustomers(); showToast('Customer wallet updated and audit record saved');
  } catch (error) { showToast(error.message, 'error'); }
}

function renderPreferences() {
  document.getElementById('prefStoreName').value = preferences.storeName || 'Dhenora';
  document.getElementById('prefEmail').value = preferences.email || 'dhenorafoods@gmail.com';
  document.getElementById('prefPhone').value = preferences.phone || '+91 76767 44265';
  document.getElementById('prefMetaPixel').value = preferences.metaPixel || '';
  document.getElementById('prefGA4').value = preferences.ga4 || '';
}

function renderSettings() {
  document.getElementById('systemInfo').innerHTML = `<div class="od-info-row"><span>Storage used</span><b>${(JSON.stringify(localStorage).length / 1024).toFixed(1)} KB</b></div><div class="od-info-row"><span>Orders</span><b>${(store.orders || []).length}</b></div><div class="od-info-row"><span>Products</span><b>${products.length}</b></div><div class="od-info-row"><span>Wallet Balance</span><b>${fmtINR((cloudCustomers || []).reduce((sum, c) => sum + Number(c.wallet_balance || 0), 0))}</b></div><div class="od-info-row"><span>Last cloud sync</span><b>${window.__dhenoraLastCloudSync ? fmtDateTime(window.__dhenoraLastCloudSync) : 'Pending'}</b></div>`;
}

function exportAllData() {
  const payload = { exportedAt: new Date().toISOString(), store, products, admin, content, coupons, collections, giftcards, preferences };
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })); a.download = 'dhenora-backup.json'; a.click();
}

function importAllData(e) {
  const f = e.target.files?.[0]; if (!f) return; const reader = new FileReader();
  reader.onload = () => {
    try {
      const data = JSON.parse(reader.result); if (!confirm('Overwrite current data?')) return;
      if (data.store) { store = data.store; saveStore(); } if (data.products) { products = data.products; saveProducts(); }
      if (data.content) { content = data.content; saveContent(); } if (data.coupons) { coupons = data.coupons; saveCoupons(); }
      if (data.collections) { collections = data.collections; saveCollections(); } if (data.giftcards) { giftcards = data.giftcards; saveGiftCards(); }
      if (data.preferences) { preferences = data.preferences; savePreferences(); }
      renderAll(); showToast('Data imported');
    } catch { showToast('Import failed', 'error'); } e.target.value = '';
  };
  reader.readAsText(f);
}

function clearOrders() { showToast('Customer order history is retained for accounting and delivery audit. Delete individual draft orders only.', 'warn'); }

function resetProducts() { if (!confirm('Reset products to default?')) return; products = DEFAULT_PRODUCTS.map(p => ({ ...p, images: p.images || [], labTests: p.labTests || [] })); saveProducts(); renderProducts(); showToast('Products reset', 'warn'); }

function globalSearch(q) {
  q = (q || '').trim().toLowerCase(); if (!q) return;
  if (document.getElementById('sec-orders').classList.contains('active')) { document.getElementById('orderSearch').value = q; renderOrders(); }
  else if (document.getElementById('sec-products').classList.contains('active')) { document.getElementById('productSearch').value = q; renderProducts(); }
  else if (document.getElementById('sec-customers').classList.contains('active')) { document.getElementById('customerSearch').value = q; renderCustomers(); }
}

function openStorefront() { window.open('./index.html', '_blank'); }
