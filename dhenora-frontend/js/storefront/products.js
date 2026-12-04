// DHENORA storefront feature functions. Loaded as classic scripts to preserve legacy inline-handler compatibility.

function showBestsellersOnSearch() {
  const q = document.getElementById('search-input').value.trim();
  if (q) return;
  const box = document.getElementById('search-suggestions');
  if (!box || box.classList.contains('show')) return;
  const top = PRODUCTS.filter(p => p.badge === 'Bestseller' || p.badge === 'Best Value' || p.rating >= 4.9).slice(0, 4);
  if (!top.length) return;
  box.innerHTML = `
    <div class="ss-header">Bestsellers</div>
    ${top.map(p => `
      <div class="search-suggestion" onclick="selectSearchProduct('${p.id}')">
        <img src="${esc(p.img)}" alt="${esc(p.name)}">
        <div class="ss-info">
          <div class="ss-name">${esc(p.name)}</div>
          <div class="ss-size">${esc(p.size)}</div>
        </div>
        <div class="ss-price">${fmtINR(p.price)}</div>
      </div>`).join('')}`;
  box.classList.add('show');
}

function handleSearchInput() {
  const q = document.getElementById('search-input').value.trim().toLowerCase();
  const box = document.getElementById('search-suggestions');
  if (!q) { box.classList.remove('show'); box.innerHTML = ''; return; }
  const matches = PRODUCTS.filter(p =>
    p.name.toLowerCase().includes(q) || p.size.toLowerCase().includes(q)
  ).slice(0, 6);
  if (!matches.length) { box.classList.remove('show'); box.innerHTML = ''; return; }
  box.innerHTML = matches.map(p => `
    <div class="search-suggestion" onclick="selectSearchProduct('${p.id}')">
      <img src="${esc(p.img)}" alt="${esc(p.name)}">
      <div class="ss-info">
        <div class="ss-name">${esc(p.name)}</div>
        <div class="ss-size">${esc(p.size)}</div>
      </div>
      <div class="ss-price">${fmtINR(p.price)}</div>
    </div>
  `).join('');
  box.classList.add('show');
}

function selectSearchProduct(id) {
  document.getElementById('search-suggestions').classList.remove('show');
  document.getElementById('search-input').value = '';
  openProductModal(id);
}

function doSearch() {
  const q = document.getElementById('search-input').value.trim();
  if (!q) return;
  document.getElementById('search-suggestions').classList.remove('show');
  showPage('shop');
  const ql = q.toLowerCase();
  const matches = PRODUCTS.filter(p =>
    p.name.toLowerCase().includes(ql) || p.size.toLowerCase().includes(ql)
  );
  renderProducts('shop-products', matches);
}

function renderProducts(targetId, list) {
  const el = document.getElementById(targetId);
  if (!el) return;
  const data = list || PRODUCTS;
  if (!data.length) {
    el.innerHTML = `<div style="grid-column:1/-1;"><div class="empty-state">
      <i class="fas fa-search"></i>
      <h3>No products found</h3>
      <p>Try a different search term.</p>
      <button class="btn-outline" onclick="showPage('shop')">Show all products</button>
    </div></div>`;
    return;
  }
  el.innerHTML = data.map(p => productCardHTML(p)).join('');
}

function productCardHTML(p) {
  const inW = state.wishlist.includes(p.id);
  const out = p.stock === 0;
  return `
    <div class="product-card" id="card-${p.id}" onclick="openProductModal('${p.id}')">
      ${p.badge ? `<span class="badge">${esc(p.badge)}</span>` : ''}
      <button class="wishlist-heart ${inW ? 'active' : ''}" aria-label="Wishlist"
        onclick="event.stopPropagation();toggleWishlist('${p.id}')">
        <i class="${inW ? 'fas' : 'far'} fa-heart"></i>
      </button>
      <img src="${esc(p.img)}" alt="${esc(p.name)} ${esc(p.size)}" loading="lazy" id="img-${p.id}">
      <h3>${esc(p.name)}</h3>
      <div class="size">${esc(p.size)}</div>
      <div class="price">${fmtINR(p.price)} <small>${fmtINR(p.mrp)}</small></div>
      <div class="stock-status ${out ? 'out' : ''}">${out ? 'Out of stock' : `In stock (${p.stock})`}</div>
      <div class="card-actions">
        <div class="qty-selector" onclick="event.stopPropagation()">
          <button onclick="changeCardQty('${p.id}', -1)">−</button>
          <input type="text" value="1" id="qty-${p.id}" readonly aria-label="Quantity">
          <button onclick="changeCardQty('${p.id}', 1)">+</button>
        </div>
        <button class="btn-add" ${out ? 'disabled' : ''}
          onclick="event.stopPropagation();addToCartFromCard('${p.id}')">
          ${out ? 'Sold Out' : 'Add to Cart'}
        </button>
      </div>
    </div>
  `;
}

function changeCardQty(id, delta) {
  const p = PRODUCTS.find(x => x.id === id);
  const input = document.getElementById('qty-' + id);
  if (!p || !input) return;
  let v = parseInt(input.value) || 1;
  v = Math.min(p.stock || 1, Math.max(1, v + delta));
  input.value = v;
}

function addToCartFromCard(id) {
  const input = document.getElementById('qty-' + id);
  const qty = Math.max(1, parseInt(input?.value) || 1);
  const img = document.getElementById('img-' + id);
  flyToCart(img);
  addToCart(id, qty);
  if (input) input.value = 1;
}

function flyToCart(sourceEl) {
  if (!sourceEl) return;
  const target = document.getElementById('floating-cart');
  if (!target) return;
  const prefMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (prefMotion.matches) return;

  const sRect = sourceEl.getBoundingClientRect();
  const tRect = target.getBoundingClientRect();

  const fly = document.createElement('img');
  fly.className = 'fly-to-cart';
  fly.src = sourceEl.tagName === 'IMG' ? sourceEl.src : (sourceEl.querySelector('img')?.src || '');
  fly.style.left = (sRect.left + sRect.width / 2 - 27.5) + 'px';
  fly.style.top = (sRect.top + sRect.height / 2 - 27.5) + 'px';
  document.body.appendChild(fly);

  requestAnimationFrame(() => {
    fly.style.left = (tRect.left + tRect.width / 2 - 27.5) + 'px';
    fly.style.top = (tRect.top + tRect.height / 2 - 27.5) + 'px';
    fly.style.transform = 'scale(0.4) rotate(45deg)';
    fly.style.opacity = '0.85';
  });

  setTimeout(() => fly.classList.add('arrive'), 750);
  setTimeout(() => {
    fly.remove();
    target.classList.add('bump');
    setTimeout(() => target.classList.remove('bump'), 500);
  }, 900);
}

function openProductModal(id) {
  const p = PRODUCTS.find(x => x.id === id);
  if (!p) return;
  const inW = state.wishlist.includes(id);
  const labBtn = p.labTests ? `
    <button class="view-lab-btn" onclick="openLabReport('${p.id}')">
      <i class="fas fa-flask-vial"></i> View Lab Report
    </button>` : '';
  const galleryImgs = (p.images && p.images.length) ? p.images : (p.img ? [p.img] : []);
  const thumbsHtml = galleryImgs.length > 1 ? `<div style="display:flex;gap:8px;justify-content:center;margin-top:10px;flex-wrap:wrap;">${galleryImgs.map((u, idx) => `<img src="${esc(u)}" alt="${esc(p.name)} ${idx+1}" onclick="document.getElementById('pm-main-img').src=this.src" style="width:48px;height:48px;object-fit:cover;border-radius:6px;border:1px solid var(--border);cursor:pointer;">`).join('')}</div>` : '';
  const videoHtml = p.videoUrl ? `<div style="margin:12px 0;"><a href="${esc(p.videoUrl)}" target="_blank" rel="noopener noreferrer" style="font-size:0.75rem;color:var(--gold);font-weight:700;text-decoration:none;"><i class="fas fa-play-circle"></i> Watch Product Video</a></div>` : '';
  const farmMeta = (p.farm || p.harvestDate) ? `<p style="font-size:0.74rem;color:var(--muted);margin-bottom:10px;">${p.farm ? 'Source: ' + esc(p.farm) : ''}${p.farm && p.harvestDate ? ' · ' : ''}${p.harvestDate ? 'Batch: ' + esc(p.harvestDate) : ''}</p>` : '';
  document.getElementById('product-modal-body').innerHTML = `
    <div style="text-align:center;">
      <img id="pm-main-img" src="${esc(galleryImgs[0] || p.img || '')}" alt="${esc(p.name)}" style="width:100%;max-width:280px;height:220px;object-fit:contain;">
      ${thumbsHtml}
      ${videoHtml}
      ${p.badge ? `<span class="badge" style="position:static;display:inline-block;margin-top:10px;">${esc(p.badge)}</span>` : ''}
      <h2 class="modal-title" style="margin-top:14px;">${esc(p.name)}</h2>
      <p class="modal-sub" style="margin-bottom:10px;">${esc(p.size)} · ${p.rating} ★</p>
      ${farmMeta}
      <p style="font-size:0.88rem;line-height:1.6;color:var(--text);margin-bottom:16px;">${esc(p.desc)}</p>
      <div style="font-family:var(--heading);font-size:1.8rem;color:var(--green);margin-bottom:14px;">
        ${fmtINR(p.price)} <small style="text-decoration:line-through;color:#999;font-size:0.9rem;">${fmtINR(p.mrp)}</small>
      </div>
      ${labBtn}
      <div style="display:flex;gap:8px;justify-content:center;">
        <button class="btn-outline" style="flex:1;" onclick="event.stopPropagation();toggleWishlist('${p.id}');openProductModal('${p.id}')">
          <i class="${inW ? 'fas' : 'far'} fa-heart"></i> ${inW ? 'Saved' : 'Save'}
        </button>
        <button class="btn-primary" style="flex:2;" ${p.stock === 0 ? 'disabled' : ''}
          onclick="addToCartFromModal('${p.id}')">
          <i class="fas fa-shopping-bag"></i> ${p.stock === 0 ? 'Sold Out' : 'Add to Cart'}
        </button>
      </div>
    </div>
  `;
  openModal('product-modal');
}

function addToCartFromModal(id) {
  const modalImg = document.querySelector('#product-modal-body img');
  flyToCart(modalImg);
  addToCart(id, 1);
  setTimeout(() => closeModal('product-modal'), 300);
}

function openLabReport(id) {
  const p = PRODUCTS.find(x => x.id === id);
  if (!p || !p.labTests) return;
  const rows = p.labTests.map(t => `
    <div class="lab-row">
      <span>${esc(t.name)}</span>
      <b>${esc(t.value)} <i class="fas fa-check-circle"></i></b>
    </div>`).join('');
  document.getElementById('product-modal-body').innerHTML = `
    <div>
      <button class="btn-outline" style="margin-bottom:16px;" onclick="openProductModal('${p.id}')">
        <i class="fas fa-arrow-left"></i> Back to product
      </button>
      <h2 class="modal-title"><i class="fas fa-flask-vial" style="color:var(--gold);"></i> Lab Report</h2>
      <p class="modal-sub">${esc(p.name)} · Batch ${esc(p.batch)}</p>
      <div class="lab-card">
        <div class="lab-meta">
          <div><span>Quality information</span><b>Contact DHENORA</b></div>
        </div>
        <div class="lab-rows">${rows}</div>
        <p style="font-size:0.72rem;color:var(--muted);margin-top:14px;line-height:1.5;">
          Every batch is independently tested for purity, adulterants and freshness before packing.
          Contact dhenorafoods@gmail.com for a signed PDF report.
        </p>
      </div>
    </div>`;
}

function toggleWishlist(id) {
  const i = state.wishlist.indexOf(id);
  if (i >= 0) state.wishlist.splice(i, 1);
  else state.wishlist.push(id);
  saveState();
  updateHeaderBadges();
  renderProducts('home-products', PRODUCTS.slice(0, 4));
  if (document.getElementById('page-shop').classList.contains('active')) renderProducts('shop-products');
  if (document.getElementById('page-wishlist').classList.contains('active')) renderWishlist();
}

function renderWishlist() {
  const el = document.getElementById('wishlist-content');
  if (!el) return;
  if (!state.wishlist.length) {
    el.innerHTML = `<div class="empty-state">
      <i class="far fa-heart"></i>
      <h3>Your wishlist is empty</h3>
      <p>Tap the heart on any product to save it for later.</p>
      <button class="btn-outline" onclick="showPage('shop')">Browse Products</button>
    </div>`;
    return;
  }
  const items = PRODUCTS.filter(p => state.wishlist.includes(p.id));
  el.innerHTML = `<div class="products-grid">${items.map(productCardHTML).join('')}</div>`;
}
