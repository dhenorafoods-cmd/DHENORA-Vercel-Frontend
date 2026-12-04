// DHENORA admin feature functions. Loaded as classic scripts to preserve legacy inline-handler compatibility.

function renderShipping() {
  const p = integrationStatus?.shipping || {};
  const status = p.configured ? `Credentials set · ${p.environment}` : 'Setup incomplete';
  const el = document.getElementById('sfStatus');
  if (el) { el.textContent = status; el.className = 'int-status' + (p.configured ? '' : ' inactive'); }
  const details = document.getElementById('sfDetails');
  if (details) details.innerHTML = `Environment: <b>${esc(p.environment || 'not selected')}</b><br>Authentication: <b>${p.authConfigured ? 'Credentials present' : 'Missing'}</b> (${esc(p.authMode || 'token')})<br>Pickup address: <b>${p.pickupConfigured ? 'Configured' : 'Missing'}</b><br>Return address: <b>${p.returnConfigured ? 'Configured' : 'Missing'}</b><br>Order type: <b>${esc(p.orderType || 'not selected')}</b><br>Supply chain: <b>${esc(p.supplyChain || 'not selected')}</b><br>Webhook URL token: <b>${p.webhookConfigured ? 'Configured' : 'Missing'}</b><br>Seller GSTIN: <b>${p.sellerGstinConfigured ? 'Configured' : 'Not configured'}</b> · HSN: <b>${p.defaultHsnConfigured ? 'Configured' : 'Not configured'}</b><br><span style="color:var(--dim)">Local delivery: ${esc(integrationStatus?.localDelivery?.radiusKm ?? '—')} km radius from ${esc(integrationStatus?.localDelivery?.latitude ?? '—')}, ${esc(integrationStatus?.localDelivery?.longitude ?? '—')}. Change STORE_LOCATION_LAT/LNG and LOCAL_DELIVERY_RADIUS_KM in Render to update it. Status reflects server-side configuration, not a successful live API booking. Register the private callback URL https://api.dhenora.in/api/shipping/webhook/[your-private-token] with your Shadowfax integration contact. Replace the bracketed segment with the exact SHADOWFAX_WEBHOOK_SECRET value stored in Render; never publish or share that URL publicly.</span>`;
}

async function quoteShadowfaxRate() {
  const pin = document.getElementById('sfTestPincode').value.replace(/\D/g, '');
  const weightKg = Number(document.getElementById('sfTestWeight').value);
  const out = document.getElementById('sfRateResult');
  if (!/^[1-9]\d{5}$/.test(pin)) { out.textContent = 'Enter a valid six-digit delivery pincode.'; return; }
  if (!Number.isFinite(weightKg) || weightKg <= 0 || weightKg > 100) { out.textContent = 'Enter packed weight in kg.'; return; }
  out.textContent = 'Requesting a Shadowfax prepaid rate quote…';
  try {
    const quote = await adminApi('/shipping/rate-quote', { method: 'POST', body: JSON.stringify({ destinationPincode: pin, weightKg }) });
    out.textContent = quote.available ? `Zone ${quote.zone || '—'} · Freight ${fmtINR(quote.shippingRate)} + GST ${fmtINR(quote.gst)} = ${fmtINR(quote.total)} for ${quote.weightKg} kg. Quote only; no shipment booked.` : (quote.message || 'Rate unavailable for this pincode pair.');
  } catch (error) { out.textContent = error.message; }
}

async function checkShadowfaxServiceability() {
  const pin = document.getElementById('sfTestPincode').value.replace(/\D/g, '');
  const out = document.getElementById('sfServiceabilityResult');
  if (!/^[1-9]\d{5}$/.test(pin)) { out.textContent = 'Enter a valid six-digit Indian pincode.'; return; }
  out.textContent = 'Checking pickup, return and customer-delivery serviceability…';
  try {
    const result = await adminApi('/shipping/serviceability/' + encodeURIComponent(pin));
    out.innerHTML = (result.results || []).map(r => `<div style="padding:6px 0;border-bottom:1px solid var(--line)"><b>${esc(r.service)}</b> · ${esc(r.pincode)} · Required tier: ${esc(r.requiredTier || 'not configured')} · <b style="color:${r.serviceable ? 'var(--success)' : 'var(--danger)'}">${r.serviceable ? 'Serviceable' : 'Not serviceable'}</b> <span style="color:var(--dim)">(${esc((r.availableTiers || []).join(', ') || 'no tiers returned')})</span></div>`).join('') + `<p style="font-weight:700;color:${result.allServiceable ? 'var(--success)' : 'var(--danger)'}">${result.allServiceable ? 'All required shipment legs are serviceable.' : 'One or more shipment legs are not serviceable.'}</p>`;
  } catch (error) { out.textContent = error.message; }
}

async function bookShadowfaxOrder(id) {
  const order = (store.orders || []).find(x => x.id === id);
  if (!order) return showToast('Order not found', 'error');
  if (order.status !== 'Packed') return showToast('Mark this order as Packed before booking Shadowfax.', 'warn');
  const suggestedWeight = (order.items || []).every(item => Number(item.packedWeightKg) > 0)
    ? (order.items || []).reduce((sum, item) => sum + Number(item.packedWeightKg) * Number(item.qty || 1), 0).toFixed(3)
    : '';
  const packedWeightInput = prompt('Enter the final packed parcel weight in kg (include jar, carton and protective packing):', suggestedWeight);
  if (packedWeightInput === null) return;
  const packedWeightKg = Number(String(packedWeightInput).replace(',', '.'));
  if (!Number.isFinite(packedWeightKg) || packedWeightKg <= 0 || packedWeightKg > 100) return showToast('Enter a valid packed weight greater than 0 and up to 100 kg.', 'error');
  let ewayBillNumber = '';
  if (Number(order.subtotal || 0) - Number(order.discount || 0) >= 50000) {
    ewayBillNumber = prompt('Enter the 12-character e-way bill number for this shipment:') || '';
    if (!/^[0-9]{12}$/.test(ewayBillNumber)) return showToast('A valid 12-character e-way bill number is required.', 'error');
  }
  if (!confirm('Create a Shadowfax forward shipment for order #' + id + '? This may create a real courier booking in the configured environment.')) return;
  try {
    const result = await adminApi('/shipping/book/' + encodeURIComponent(id), { method: 'POST', body: JSON.stringify({ ewayBillNumber, packedWeightKg }) });
    order.shippingProvider = 'Shadowfax'; order.shippingMode = 'SHADOWFAX'; order.shippingStatus = 'New'; order.tracking = result.tracking || { courier: 'Shadowfax', awbNumber: result.awbNumber, trackingId: result.awbNumber, status: 'New' };
    await saveStore();
    showToast('Shadowfax booking created. AWB: ' + result.awbNumber);
    renderOrders(); openOrderModal(id);
  } catch (error) { showToast(error.message, 'error'); }
}

async function trackShadowfaxOrder(id) {
  try {
    const result = await adminApi('/shipping/track/' + encodeURIComponent(id), { method: 'POST', body: '{}' });
    const idx = (store.orders || []).findIndex(x => x.id === id);
    if (idx >= 0) store.orders[idx] = result.order;
    await saveStore(); renderOrders(); openOrderModal(id); showToast('Shadowfax tracking refreshed');
  } catch (error) { showToast(error.message, 'error'); }
}

async function cancelShadowfaxShipment(id) {
  if (!confirm('Cancel the Shadowfax courier shipment for order #' + id + '?')) return;
  try {
    const result = await adminApi('/shipping/cancel/' + encodeURIComponent(id), { method: 'POST', body: JSON.stringify({ remarks: 'Cancelled by DHENORA admin' }) });
    const idx = (store.orders || []).findIndex(x => x.id === id);
    if (idx >= 0) store.orders[idx] = result.order;
    await saveStore(); renderOrders(); openOrderModal(id); showToast('Shadowfax shipment cancelled');
  } catch (error) { showToast(error.message, 'error'); }
}
