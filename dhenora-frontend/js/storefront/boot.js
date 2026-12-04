// DHENORA storefront shared state, base declarations and startup. Feature functions load before this file.


/* =========================================================
   DHENORA — App Script (EN / KN / HI)
   ========================================================= */

const LOGO = '/assets/logo.png';

let STORE_LOCATION = { lat: null, lng: null };
let DELIVERY_RADIUS_KM = 15;

const PRODUCTS_KEY = 'dhenora_products';
const DEFAULT_PRODUCTS = [];

function loadProductsCatalog() {
  try {
    const raw = localStorage.getItem(PRODUCTS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length) return parsed;
    }
  } catch {}
  return []; // Never show demo catalogue items or invented prices when cloud products are unavailable.
}
function saveProductsCatalog() {
  try { localStorage.setItem(PRODUCTS_KEY, JSON.stringify(PRODUCTS)); } catch {}
}
let PRODUCTS = loadProductsCatalog();

const COUPONS_KEY = 'dhenora_coupons';
const DEFAULT_COUPONS = {}; // No promotional coupons are active until DHENORA creates and approves them in Admin.
function loadCouponsCatalog() { try { const r = localStorage.getItem(COUPONS_KEY); if (r) return JSON.parse(r); } catch {} return { ...DEFAULT_COUPONS }; }
let COUPONS = loadCouponsCatalog();

const DEFAULT_STATE = {
  lang: 'en',
  cart: [],
  wishlist: [],
  orders: [],
  user: null,
  wallet: 0,
  walletEarned: 0,
  walletUsed: 0,
  walletWithdrawn: 0,
  savedAddress: null,
  coupon: null,
  useWallet: false,
  payMethod: 'COD',
  isPlus: false,
};

let state = loadState();

function loadState() {
  try {
    const raw = localStorage.getItem('dhenora');
    if (!raw) return { ...DEFAULT_STATE };
    const parsed = JSON.parse(raw);
    const merged = { ...DEFAULT_STATE, ...parsed };
    if (typeof parsed.wallet === 'number' && typeof parsed.walletEarned !== 'number') {
      merged.walletEarned = parsed.wallet;
      merged.walletUsed = 0;
      merged.walletWithdrawn = 0;
    }
    return merged;
  } catch { return { ...DEFAULT_STATE }; }
}
function saveState() {
  try { localStorage.setItem('dhenora', JSON.stringify(state)); } catch {}
}

/* Referral code: first 4 letters of surname + 3 random digits */
function generateReferralCode(name) {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean);
  const surname = parts.length > 1 ? parts[parts.length - 1] : (parts[0] || 'DHEN');
  const first4 = surname.substring(0, 4).toUpperCase().padEnd(4, 'X');
  const random = Math.floor(100 + Math.random() * 900);
  return first4 + random;
}

function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({
    '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
  }[c]));
}
function showToast(msg, isErr) {
  const t = document.getElementById('toast');
  if (!t) return;
  t.textContent = msg;
  t.classList.toggle('err', !!isErr);
  t.classList.add('show');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => t.classList.remove('show'), 2600);
}
function copyText(text) {
  const done = () => showToast('Copied: ' + text);
  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(text).then(done).catch(() => showToast('Copy failed', true));
  } else {
    const ta = document.createElement('textarea');
    ta.value = text; ta.style.position='fixed'; ta.style.opacity='0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); done(); } catch { showToast('Copy failed', true); }
    ta.remove();
  }
}
function haversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const toRad = d => d * Math.PI / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat/2)**2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon/2)**2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
function getShippingMode(lat, lng) {
  if (typeof lat !== 'number' || typeof lng !== 'number') return { mode: 'SHADOWFAX', distanceKm: null };
  if (!Number.isFinite(STORE_LOCATION.lat) || !Number.isFinite(STORE_LOCATION.lng)) return { mode: 'SHADOWFAX', distanceKm: null };
  const km = haversineKm(STORE_LOCATION.lat, STORE_LOCATION.lng, lat, lng);
  return { mode: km <= DELIVERY_RADIUS_KM ? 'SELF_DELIVERY' : 'SHADOWFAX', distanceKm: km };
}
function fmtINR(n) { return '₹' + Number(n).toLocaleString('en-IN'); }

function openModal(id) {
  const m = document.getElementById(id);
  if (!m) return;
  m.classList.add('show');
  document.body.style.overflow = 'hidden';
  const first = m.querySelector('input, button, textarea');
  if (first) setTimeout(() => first.focus(), 80);
}
function closeModal(id) {
  const m = document.getElementById(id);
  if (!m) return;
  m.classList.remove('show');
  if (!document.querySelector('.modal-overlay.show')) document.body.style.overflow = '';
}

const LANG_ORDER = ['en', 'kn', 'hi'];
const LANG_LABEL = { en: 'ಕನ್ನಡ', kn: 'हिन्दी', hi: 'English' };

                              
                                              
                    
              
                                                       
                                                            
                                                            
                                       

                                                        
                                                       
     
                                                             
                                                                      
                                                        
     
                                                                    
                                                                             
                                                                 
     
                                                  
                                              
 
                           
                                                                    
                      
 

function showPage(page) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  const el = document.getElementById('page-' + page);
  if (el) el.classList.add('active');
  document.querySelectorAll('.desktop-nav a, .bottom-nav a').forEach(a => {
    a.classList.toggle('active', a.dataset.page === page);
  });
  window.scrollTo({ top: 0, behavior: 'smooth' });

  if (page === 'shop') renderProducts('shop-products');
  if (page === 'wishlist') renderWishlist();
  if (page === 'cart') renderCart();
  if (page === 'orders') renderOrders();
  if (page === 'account') renderAccount();
  if (page === 'refer') renderRefer();
  const sFab = document.getElementById('support-fab');
  if (sFab) sFab.classList.toggle('visible', page === 'account');
  if (page !== 'account') {
    const sPanel = document.getElementById('support-panel');
    if (sPanel) sPanel.classList.remove('show');
  }
}

                                    
                                                                 
                
                                                            
                                                     
                                                                                                                        
                          
                   
                                            
                    
                                                                              
                                                      
                             
                                                   
                                                   
              
                                                      
                          
                            
 
                              
                                                                               
                                                            
                                                                       
                                      
                                                                        
                
                                                                                    
                                    
                                                                            
                                                    
                           
                                                 
                                                 
            
                                                    
          
              
                            
 
                                  
                                                                         
                                                     
                       
 
                     
                                                                 
                 
                                                                         
                   
                             
                                      
                                                                          
    
                                           
 

                                         
                                               
                  
                                
                     
                                                                            
                                   
                                
                                         
                                                                                       
                  
           
   
                                                            
 

                             
                                            
                            
          
                                                                                      
                                                                    
                                                                                 
                                                                    
                                                       
               
                                                                                                   
                             
                                            
                                                                                 
                                                                                                           
                                
                                                                    
                                                                   
                                                                                       
                                                                  
              
                                                        
                                                                         
                                             
                 
            
          
    
 
                                   
                                            
                                                     
                           
                                     
                                                     
                  
 
                                
                                                     
                                                       
                                                   
                 
                     
                             
 

/* Fly-to-cart animation */
                              
                        
                                                          
                      
                                                                           
                                 

                                                 
                                               

                                            
                                
                                                                                                   
                                                                
                                                               
                                 

                               
                                                                  
                                                                 
                                                     
                               
     

                                                     
                    
                 
                                 
                                                           
          
 

                               
                                            
                 
                                          
                               
                                                                    
                                                       
                    
                                                                                        
                                                                                                                                                                                                                                                                                                                                                                                                                                  
                                                                                                                                                                                                                                                                                              
                                                                                                                                                                                                                                                                     
                                                             
                                    
                                                                                                                                                                 
                   
                  
                                                                                                                                  
                                                                          
                                                                                         
                 
                                                                                                           
                                                                                                      
                                                                                                                            
            
               
                                                                
                                                                                                                                            
                                                                                   
                 
                                                                                      
                                                  
                                                                                           
                 
            
          
    
                             
 

                                 
                                                                     
                      
                   
                                                     
 

                            
                                            
                                
                                    
                         
                                 
                                                                
                      
                                                             
         
                                                                                                    
                                                         
               
                                                                                                          
                                                                     
                            
                              
                                                                           
              
                                           
                                                                                         
                                                                                                   
                                                                 
            
            
            
 

                             
                                       
                                          
                               
              
                       
                                                        
                                                                                                         
                                                                                              
 
                           
                                                         
                  
                               
                                             
                                  
                                     
                                                               
                                                                                     
            
           
   
                                                                    
                                                                                           
 

                             
                                            
                 
                                                     
                                                                     
                                    
              
                       
                                                 
 
                               
                                              
                 
                                            
                                                        
              
                       
               
 
                             
                                                   
              
                       
               
                            
 

                          
                                 
                           
                                                
                                                                      
     
                   
                                              
                                     
                             
                                                                                       
     
   
                                                                                       
                                                                                          
                                                           
                                                                         
                                                                       
 

                       
                                                     
                  
                           
                                             
                                         
                                 
                                                           
                                                                              
            
           
   
                                         
                                                
                      
            
                             
                                                      
                                    
                                 
                                                   
                                                                
              
                                  
                                                               
                                                                 
                                                              
              
                                                                                                                               
              
              

                            
                                                                                  
                                                
                                                                                                
                                                                
                        

                                           
                                                   
                              
                            
                                                                                  
                                                                                                                                                                                    
                                                                                                                      
                                                                                                              
                                                                              
                                                                                                                                                 

                                
                                                   
                          
                                    
                                                                                    
                                                                                  
                     
                                  
                                                                                                             
                                                                                                           
                
                                                        
          
                              
                                       
                                                                                                             
                                           
                                          
                         
                                                                                                        
            

                                                                                    
                                                       
               
          
          
 

                                
                                           
                                                    
                                                                                                         
                           
                                                                                                       
                            
                            
                                                                                                                
           
   
                      
              
                              
               
 
                         
                      
              
               
 
                           
                         
              
               
 

                               
                                                              
                                          
                                                   
                                                       
                                                             
           
                               
                                               
                                                                             
   
            
                                
                                                
                                                                                
   
           
                               
                                               
   
 

                         
                                                                            
                                   
                                                          
                                                          
                                                         

                                                            
                              
                                
                                 
                                                                
                                                                                                          
                                                                           
          
                                 
                            
                                 
                     
                                                                       
                                                                         
     
   
                     
                          
                                                                             
                    
                                                                                                  
                                                                    
                                                                                                      
                                                           
                        
     
            

                              
 

                                
                                                                                
                                                                                
                                                      
                 
                                 
                              
                            
    
                                           
                                                                                 
            
                                                                                                                   
                                                                                                
      
              
                                    
 

                                  
                            
                                                                
                    
                                                                                                                               
                                                                                                                  
                                                                                                                    
                                                                                                            
    
                                                                          
                                                        
                                                                    
                                                                                             
 

                                
                                                          
                                                          
                                                         
                               
                          
                               
                                     
                                                          
                                                            
                                                                
                                                          
                                                                
                                                                       
 
                                    
                                  
                 
 

                           
                                                                                  
                                                            
                                                  
                                           
              
                                                                  
                                               
                                             
                                                                                                                        
                                                                                                                            
                                                                        
      
                                                                             
                                                
    
 

                        
                                   
                                                                                          
              

                          
                           
          
                                                                 
                                                                   
                                                                    
                                                                 
                                                                       
                                                                                 
                                                                                        
                                                                               
                                                         
                                                                                          

                                                            
                                  
                                                
                                                
     

                                                             
                                   
                  
     
   

                                 
                     
                    
 

                            
                            
                                                                
                                                   
                                                 
                                                                                         
                          

                                                    
                                                                               
                                                         
                                    
          
                                                                       
                                                                                                                             
                                         
                              
          
    
                                                                     
                                                         
                                                                                                      
 

                            
                                                                                   
                             
                                   
                                                                                              
                                                                                             
                                                                                                
                    
 

                         
                                                         
                                                         
                                      
                                                          
                                                       

                      
                                                         
                                               

                                                          

       
                                    
                                                                                          
                           
                                          
             
     

                                                           
                     
                                                      
                            
                
                      
                                                                        
                      
                                         
                                               
                                
                                         
                                                             
        
       
                                                    
                                                                                               
                                                                           

                                                                                   
                                                                      
                                                                                                            
                                                                                   
                                                                                                             
                                                                                                                                                           
                                                                                                                                                
                 
                       
                                                                                                     
             
                         
                                        
   
 

                                       
                                                                         
                                 
                 
                        
                                   
                                
                                                  
                                                                                                       
                                                                                  
       
                              
                              
                                  
                              
                         
                             
                             
                       
                                           
                        
                                                                             
                            
                                
                                    
    

                                                                         
                                                            
                   
                                                                                       
     
                                                                                                                                        
                                    

                                                                                   
                                                                                     

                                                                           
                          
                  
                      
                                    
                              
              
                       

                                                                               
       
                                                                  
                                                                                                                               
                                                                     
                                                                 
                          
                                                                           
   

                               
                                                                           
                             
               
                 
                  
 

                         
                                                       
                  
                             
                                             
                                     
                            
                                                            
                                                                                    
            
           
   
                                        
                                     
                                     
             
                                                     
                                                                 
              
                                                                 
            
                
                                                                                                       
            
                                     
                                       
               
                                                   
                                                    
                
                                                                                                         
              
                                       
                                            
                                                     
                    
                                             
                                                                                          
                                                                                                                            
                                                                                                                              
                                                                                                                      
                                                                                      
                  
                
                                            
                                                                 
                                       
                                                                                      
                                                                                        
                                                                                                                                                                                                         
                                                                                                                                               
                                                                                                                                
                  
                                       
                                                                                                                         
                                                                                                                                                                                                                                                                          
                  
                
              
            
      
              
 

                          
                                                        
                  
                    
                                             
                                 
                                 
                                                                                               
                                                                                              
                                                                                                                                                                                                                                                                              
                                                                                                                              
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    
                                           
                 
                                                                                    
                                                                     
                 
            
            
           
   

                                                                           
                                          
                                 
                            
                                                                                        
                                                                          
            
                            
                                                  
                                                                                                                
                                                                         
            
                 

                                          
                                      
                                                
                                     
                                      

                                            
                              
                                                        
                                                            
                                                                                                                                                                                                                                                                    
                                                                                                                               
                               
                                                  
                                                     
                                  
                                                                 
                                                             
                                                                       
              
                     
                                                                                                                                      
                                                                       
            
                  
          
         
                                                                                              
                                                                 
                                
                                  
                                                  
                                                                                                           
                
                                                                                                                     
                                  
                                                                                                    
                                     
                
              
                                                                                                                                                                                   
          
          
 
                    
                                                         
                    
                    
                   
                       
              
                          
                  
 

                                 
                                                                       
                                                             
                                                               
                                                           
                                                              
 

                              
                                    
                                                                          
                                                                  
                                                                                                             
                                                        
                                                     
                                                                                                        
                                                                                                  
                                                                                                    
                         
                              
 

                                 
                                                                              
                                                                            
                                                                                                                      
                                                                                    
                                                                                            
                                     
                         
                                                                         
                                                                                                                                   
          
                                                                                    
                                                                                 
                                                                                       
                                                                                                                                                   
   
       
                                                                                                   
                                                          
                                                                                                                                        
                                                                   
                
                                 
                                                                                                                                                                     
                                   
                   
                                                                            
   
 

function renderRefer() {
  const codeEl = document.getElementById('refer-code');
  const walletEl = document.getElementById('refer-wallet');
  const code = (state.user && state.user.referralCode) || 'Sign in to see code';
  if (codeEl) codeEl.textContent = code;
  if (walletEl) walletEl.textContent = fmtINR(state.wallet || 0);
  const wWrap = document.getElementById('refer-withdraw-wrap');
  if (wWrap) {
    const bal = state.wallet || 0;
    wWrap.innerHTML = bal >= 200
      ? '<button type="button" class="wc-withdraw" onclick="openWithdrawModal()"><i class="fas fa-arrow-up-from-bracket"></i> Withdraw (UPI / Bank)</button>'
      : '<div class="wc-hint">Withdrawal available at ₹200+ (UPI or Bank Account)</div>';
  }
  const dash = document.getElementById('refer-dashboard');
  if (!dash) return;
  if (!state.user || !state.user.referralCode) {
    dash.innerHTML = '<h3>Your Referral Dashboard</h3><p style="font-size:0.84rem;color:var(--muted);">Sign in to track referred friends and earn 5% on eligible delivered orders, up to ₹20,000 per calendar month.</p><button class="btn-outline" style="margin-top:12px;" onclick="openAuth(\'login\')">Sign In to View</button>';
    return;
  }
  const myCode = state.user.referralCode;
  const refOrders = Array.isArray(state.referralOrders) ? state.referralOrders : [];
  const activeOrders = refOrders.filter(o => o.status !== 'Cancelled' && o.status !== 'Returned');
  const creditedAmt = Number(state.referralMonthly?.lifetimeEarned || 0);
  const pendingAmt = activeOrders.filter(o => !o.referralCredited).reduce((sum, o) => sum + Number(o.referrerRewardAmount || 0), 0);
  const monthlyEarned = Number(state.referralMonthly?.earned || 0);
  const monthlyRemaining = Number(state.referralMonthly?.remaining ?? 20000);

  const rowsHtml = refOrders.length ? refOrders.map(o => {
    const rew = Number(o.referrerRewardAmount ?? Math.round((o.total || 0) * 0.05));
    const isCanc = o.status === 'Cancelled';
    const isCred = !isCanc && Boolean(o.referralCredited);
    const pill = isCanc ? '<span class="ref-pill canc">Cancelled</span>' : isCred ? '<span class="ref-pill ok">Credited</span>' : '<span class="ref-pill pend">Pending Delivery</span>';
    return `<tr>
      <td><b>Referred customer</b></td>
      <td>#${esc(o.id)}<div style="font-size:0.72rem;color:var(--muted);">${new Date(o.date).toLocaleDateString('en-IN')}</div></td>
      <td>${fmtINR(o.total)}</td>
      <td style="font-weight:700;color:#2E7D32;">${fmtINR(isCred ? Number(o.referrerRewardCreditedAmount ?? rew) : rew)}${isCred && o.referralMonthlyCapReached ? ' <small>(monthly cap applied)</small>' : ''}</td>
      <td>${pill}</td>
    </tr>`;
  }).join('') : '';

  dash.innerHTML = `
    <h3>Your Referral Dashboard</h3>
    <div class="refer-kpis">
      <div class="refer-kpi"><span>Referred Orders</span><b>${activeOrders.length}</b></div>
      
      <div class="refer-kpi"><span>5% Credited · Lifetime</span><b style="color:#2E7D32;">${fmtINR(creditedAmt)}</b></div>
      <div class="refer-kpi"><span>Earned this month / ₹20,000</span><b style="color:#2E7D32;">${fmtINR(monthlyEarned)}</b><small>${fmtINR(monthlyRemaining)} remaining</small></div>
      <div class="refer-kpi"><span>Pending Delivery</span><b style="color:#B26A00;">${fmtINR(pendingAmt)}</b></div>
    </div>
    ${refOrders.length ? `
      <div class="refer-table-wrap">
        <table class="refer-table">
          <thead><tr><th>Referred Customer</th><th>Order</th><th>Order Total</th><th>Your 5% Reward</th><th>Status</th></tr></thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>` : `<p style="font-size:0.84rem;color:var(--muted);">No referral orders yet. Share your code <b>${esc(myCode)}</b>—whenever friends B, C, or D order, your 5% reward (up to ₹20,000 total per calendar month) will appear here.</p>`}
  `;
}

function copyReferralCode() {
  const code = state.user && state.user.referralCode;
  if (!code) return showToast('Sign in to get your referral code', true);
  copyText(code);
}

function shareReferWhatsApp() {
  const code = state.user && state.user.referralCode;
  if (!code) return showToast('Sign in to get your referral code', true);
  const origin = window.location.origin;
  const msg = `I'm sharing DHENORA desi cow ghee. Use my referral code *${code}* here: ${origin}/?ref=${code}`;
  const url = `https://wa.me/?text=${encodeURIComponent(msg)}`;
  window.open(url, '_blank');
}

function shareReferNative() {
  const code = state.user && state.user.referralCode;
  if (!code) return showToast('Sign in to get your referral code', true);
  const origin = window.location.origin;
  const msg = `Explore DHENORA desi cow ghee using my referral code ${code}: ${origin}/?ref=${code}`;
  if (navigator.share) {
    navigator.share({
      title: 'Dhenora Refer & Earn — 5% Cashback, up to ₹20,000 monthly',
      text: msg,
      url: `${origin}/?ref=${code}`
    }).catch(() => {});
  } else {
    copyText(msg);
    showToast('Link copied — paste it anywhere');
  }
}

let authMode = 'login';

                         
                             
                     
                                                                            
                                                       
                                                                           
                                                                                     
   
                               
                          
                                     
 
                           
                                                       
                     
 
                             
                                         
                                                                
                                              
     
                                                               
                                              
     
                                                                                                   
                                                            
                                                                            
                                                                             
                                                                                                   
                                                                                                                
                                                                                                    
                                                       
                                
 

                            
                                         
                  
                                      
                                       
                                                                      
 
                      
          
                       
                           
                           
                      
                               
    
 
                       
                                                            
                                                              
                         
                                                        
                                                      
                                                          
            
                                  
                                
                                                                                                                  
   
                                                                                                   
                                                           
                                                    
     
                                                    
          
                                                               
                                                                                              
                                                                                      
   
 
                            
                                                                                 
              
                                                                                     
                                                      
                                                       
               
                                         
 

                              
       
                                                                                        
                                                                 
            
                                       
 

                                  
                                        
                                                                 
                                                                                                                                          
                                 
 

                                           
                                                                                                                               
 

                               
                                       
                                                               
                                                                     
                                       

                                                                           
                           
                                   
                          
                                               
                       
       
                                              
                       
                    
                    
                 
                           
       
                                   
                                       
                          
                                                                                                                                                           
                                                
          
                                   
                                       
   
 

                                  
                                                                             
            
 

                               
                                                                       
 

                                       
                                       
                  
                                                                                                                      
   
                                                               
                         
                                
          
                                                                               
   
 

                                      
       
                                                    
                                     
                                         
                                      
       
                         
                                                      
                                       
                                               
                                                                                 
                   
                                                                    
   
 

                         
                                                                         
                                         
                                                            
                                     
       
               
                   
                                                                     
                                                                       
                                                                                                    
                                                                                    
                                                                                              
                                                                                                   
                                                                   
                                                                                                                                              
                                                                                                                                   
                                                                                                                             
                                        
                                                                                                                                                                                   
                                                                                                                  
                                                                                                     
                                                                                                                                                             
            
                                                                                        
                                                                                                                             
                                                                                            
                                                   
                                                                                                                    
                                       
              
                                              
       
                                                                                                           
     
                                              
                             
                                                                          
                                
                
                             
                                                                                                              
                                                         
                   
                                                          
             
                                        
   
 

                                       
                                                                                                                      
                     
                                                                                                       
       
                                                                                                          
                                                                                                                      
                                                                                           
 

function openSubModal() {
  if (state.isPlus) {
    showToast('You are already a Dhenora Plus member');
    return;
  }
  openModal('sub-modal');
}
function joinPlus() {
  showToast('Dhenora Plus membership is not enabled for online purchase yet. Please contact support.', true);
}


async function hydrateRemoteStorefront() {
  try {
    const remote = await DhenoraAPI.request('/public/storefront');
    if (remote.cashfreeMode === 'production' || remote.cashfreeMode === 'sandbox') window.__cashfreeMode = remote.cashfreeMode;
    if (remote.deliveryConfig?.localDeliveryConfigured && Number.isFinite(Number(remote.deliveryConfig.lat)) && Number.isFinite(Number(remote.deliveryConfig.lng))) { STORE_LOCATION = { lat: Number(remote.deliveryConfig.lat), lng: Number(remote.deliveryConfig.lng) }; DELIVERY_RADIUS_KM = Math.max(1, Number(remote.deliveryConfig.radiusKm || 15)); }
    PRODUCTS = Array.isArray(remote.products) ? remote.products : [];
    localStorage.setItem(PRODUCTS_KEY, JSON.stringify(PRODUCTS));
    COUPONS = remote.coupons && typeof remote.coupons === 'object' && !Array.isArray(remote.coupons) ? remote.coupons : {};
    localStorage.setItem(COUPONS_KEY, JSON.stringify(COUPONS));
    if (remote.content) localStorage.setItem('dhenora_content', JSON.stringify(remote.content));
    if (remote.preferences) localStorage.setItem('dhenora_preferences', JSON.stringify(remote.preferences));
  } catch (error) {
    console.error('Storefront catalogue could not be loaded from the server:', error.message);
    throw error;
  }

  if (!DhenoraAPI.getCustomerToken()) {
    state.user = null;
    state.orders = [];
    state.referralOrders = [];
    state.referralMonthly = { earned: 0, lifetimeEarned: 0, limit: 20000, remaining: 20000 };
    state.wallet = 0;
    state.isPlus = false;
    saveState();
    return;
  }

  try {
    const me = await DhenoraAPI.request('/auth/me');
    state.user = me.user;
    state.isPlus = Boolean(me.user && me.user.isPlus);
    const orders = await DhenoraAPI.request('/orders/mine');
    state.orders = orders.orders || [];
    const wallet = await DhenoraAPI.request('/wallet/me');
    state.wallet = Number(wallet.balance || 0);
    const referrals = await DhenoraAPI.request('/wallet/referrals').catch(() => ({ orders: [], monthly: { earned: 0, lifetimeEarned: 0, limit: 20000, remaining: 20000 } }));
    state.referralOrders = referrals.orders || [];
    state.referralMonthly = referrals.monthly || { earned: 0, lifetimeEarned: 0, limit: 20000, remaining: 20000 };
    state.walletEarned = Math.max(Number(state.walletEarned || 0), state.wallet);
    saveState();
  } catch (error) {
    console.warn('Customer session could not be restored:', error.message);
    DhenoraAPI.clearCustomerToken();
    state.user = null;
    state.orders = [];
    state.referralOrders = [];
    state.referralMonthly = { earned: 0, lifetimeEarned: 0, limit: 20000, remaining: 20000 };
    state.wallet = 0;
    state.isPlus = false;
    saveState();
  }
}

document.addEventListener('DOMContentLoaded', async () => {
  try { await hydrateRemoteStorefront(); }
  catch (error) { PRODUCTS = []; COUPONS = {}; try { localStorage.setItem(PRODUCTS_KEY, '[]'); localStorage.setItem(COUPONS_KEY, '{}'); } catch {} showToast('Store connection is unavailable. Please refresh before placing an order.', true); }
  finally { init(); }
});
