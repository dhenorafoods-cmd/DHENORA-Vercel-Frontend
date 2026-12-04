// DHENORA admin shared state, base declarations and startup. Feature functions load before this file.


const STORE_KEY = 'dhenora';
const PRODUCTS_KEY = 'dhenora_products';
const ADMIN_KEY = 'dhenora_admin';
const CONTENT_KEY = 'dhenora_content';
const COUPONS_KEY = 'dhenora_coupons';
const COLLECTIONS_KEY = 'dhenora_collections';
const GIFTCARDS_KEY = 'dhenora_giftcards';
const PREFERENCES_KEY = 'dhenora_preferences';
const INTEGRATIONS_KEY = 'dhenora_integrations';

const DEFAULT_PRODUCTS = [];

const DEFAULT_CONTENT = {
  heroSlides: [
    { id:'h1', bgImage:'', tag:'Premium Desi Cow Ghee', title:'Desi Cow Ghee, <em>Prepared with Care</em>', subtitle:'Traditional Bilona-Style Preparation' }
  ],
  story: {
    heroTitle: 'Our Approach', heroSub: 'Premium Desi Cow Ghee',
    sections: [
      { heading: 'Traditional Preparation', body: 'We prepare premium desi cow ghee using a traditional bilona-style process, with care at each stage of preparation and packing.' },
      { heading: 'Clear Product Information', body: 'We aim to share accurate product, sourcing and batch information so customers can make an informed choice.' }
    ],
    campaign: { title: 'Discover DHENORA', text: 'Explore our premium desi cow ghee and contact us for current product details.', code: '' }
  },
  trust: {
    heroTitle: 'About Our Product', heroSub: 'Product details and batch information',
    cards: [
      { icon:'fas fa-cow', title:'Desi Cow Ghee', body:'Premium desi cow ghee prepared using a traditional bilona-style process.' },
      { icon:'fas fa-file-alt', title:'Batch Information', body:'Contact DHENORA for available product and batch documentation.' }
    ],
    certBadges: []
  }
};;

const DEFAULT_INTEGRATIONS = {}; // Provider credentials belong only in Render environment variables.

const SECTION_META = {
  dashboard: { title: 'Home', sub: 'Overview of your store performance' },
  orders: { title: 'Orders', sub: 'Track, confirm and dispatch customer orders' },
  'draft-orders': { title: 'Draft Orders', sub: 'Manually created orders' },
  abandoned: { title: 'Abandoned Checkouts', sub: 'Customers who did not complete checkout' },
  products: { title: 'Products', sub: 'Add, edit and manage your catalog' },
  inventory: { title: 'Inventory', sub: 'Adjust stock levels across variants' },
  collections: { title: 'Collections', sub: 'Group products into categories' },
  'gift-cards': { title: 'Gift Cards', sub: 'Generate and track gift cards' },
  customers: { title: 'Customers', sub: 'Everyone who has ordered from Dhenora' },
  'password-resets': { title: 'Password Reset Requests', sub: 'Send secure password reset links to customers through WhatsApp' },
  segments: { title: 'Segments', sub: 'Filter customers by value and behavior' },
  campaigns: { title: 'Campaigns', sub: 'Email and WhatsApp marketing blasts' },
  referrals: { title: 'Referrals & Payouts', sub: 'Track Customer A -> B, C, D referrals & UPI/Bank transfers' },
  discounts: { title: 'Discounts', sub: 'Manage coupon codes' },
  'content-hero': { title: 'Content - Hero', sub: 'Manage homepage slides' },
  'content-story': { title: 'Content - Story', sub: 'Edit the Our Story page' },
  'content-trust': { title: 'Content - Trust', sub: 'Edit the Why Trust Us page' },
  files: { title: 'Files', sub: 'Media library' },
  money: { title: 'Money Flow', sub: 'Revenue, payments, wallet activity' },
  reports: { title: 'Reports', sub: 'Export sales data' },
  'live-view': { title: 'Live View', sub: 'Real-time visitor count' },
  payments: { title: 'Payment Gateway', sub: 'Configure Cashfree integration' },
  shipping: { title: 'Shipping Gateway', sub: 'Configure Shadowfax & local delivery' },
  preferences: { title: 'Store Preferences', sub: 'Store details and tracking pixels' },
  settings: { title: 'Admin Settings', sub: 'Data export and system information' }
};

let store = {}, products = [], admin = {}, content = null, coupons = {}, collections = [], giftcards = [], preferences = {}, integrations = {};
let cloudCustomers = [];
let walletTransactions = [];
let orderFilter = 'all', productCategory = 'all', editingProductId = null, editingMedia = { images: [], videoUrl: '' }, editingHeroId = null, heroTempImage = '', editingCollectionId = null;
let revChartInstance = null, statusChartInstance = null, moneyChartInstance = null, payChartInstance = null, liveInterval = null;

function loadStore() { try { return JSON.parse(localStorage.getItem(STORE_KEY) || '{}') || {}; } catch { return {}; } }
function loadProducts() { try { const raw = localStorage.getItem(PRODUCTS_KEY); if (raw) { const arr = JSON.parse(raw); if (Array.isArray(arr) && arr.length) return arr; } } catch {} return []; } // Do not seed fake products, prices, farm names or lab values.
function loadAdmin() { try { const saved = JSON.parse(localStorage.getItem(ADMIN_KEY) || '{}') || {}; if (Object.prototype.hasOwnProperty.call(saved, 'pin')) { delete saved.pin; localStorage.setItem(ADMIN_KEY, JSON.stringify(saved)); } return saved; } catch { return {}; } }
function loadContent() { try { const raw = localStorage.getItem(CONTENT_KEY); if (raw) { const parsed = JSON.parse(raw); return { heroSlides: parsed.heroSlides || DEFAULT_CONTENT.heroSlides, story: { ...DEFAULT_CONTENT.story, ...(parsed.story || {}) }, trust: { ...DEFAULT_CONTENT.trust, ...(parsed.trust || {}) } }; } } catch {} return JSON.parse(JSON.stringify(DEFAULT_CONTENT)); }
function loadCoupons() { try { const raw = localStorage.getItem(COUPONS_KEY); if (raw) return JSON.parse(raw); } catch {} return {}; } // Coupons must be deliberately created by DHENORA before use.
function loadCollections() { try { return JSON.parse(localStorage.getItem(COLLECTIONS_KEY) || '[]'); } catch { return []; } }
function loadGiftCards() { try { return JSON.parse(localStorage.getItem(GIFTCARDS_KEY) || '[]'); } catch { return []; } }
function loadPreferences() { try { return JSON.parse(localStorage.getItem(PREFERENCES_KEY) || '{"storeName":"Dhenora","email":"dhenorafoods@gmail.com","phone":"+91 76767 44265"}'); } catch { return {}; } }
function loadIntegrations() { try { localStorage.removeItem(INTEGRATIONS_KEY); } catch {} return {}; }

function persistAdminState(key, value) {
  try {
    adminCacheWrite(key, value);
  } catch (error) {
    showToast('Could not update local cache: ' + error.message, 'error');
  }
  const body = JSON.stringify({ value });
  return adminApi('/admin/state/' + encodeURIComponent(key), { method: 'PUT', body })
    .then(() => { window.__dhenoraLastCloudSync = new Date().toISOString(); })
    .catch(error => { showToast('Cloud save failed for ' + key + ': ' + error.message + '. Changes are not saved to the server.', 'error'); return null; });
}
function adminCacheWrite(key, value) {
  const keyMap = { store: STORE_KEY, products: PRODUCTS_KEY, admin: ADMIN_KEY, content: CONTENT_KEY, coupons: COUPONS_KEY, collections: COLLECTIONS_KEY, giftcards: GIFTCARDS_KEY, preferences: PREFERENCES_KEY };
  const storageKey = keyMap[key];
  if (storageKey) localStorage.setItem(storageKey, JSON.stringify(value));
}
function saveProducts() { return persistAdminState('products', products); }
function saveStore() { return persistAdminState('store', store); }
function saveAdmin() { return persistAdminState('admin', admin); }
function saveContent() { return persistAdminState('content', content).then(() => showToast('Content saved to cloud')); }
function saveCoupons() { return persistAdminState('coupons', coupons); }
function saveCollections() { return persistAdminState('collections', collections); }
function saveGiftCards() { return persistAdminState('giftcards', giftcards); }
function savePreferences() { return persistAdminState('preferences', preferences).then(() => showToast('Preferences saved to cloud')); }
function saveIntegrations() { try { localStorage.removeItem(INTEGRATIONS_KEY); } catch {} }

function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function fmtINR(n) { return '₹' + Number(n || 0).toLocaleString('en-IN'); }
function fmtDate(d) { if (!d) return '—'; const dt = new Date(d); return isNaN(dt.getTime()) ? '—' : dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }); }
function fmtDateTime(d) { if (!d) return '—'; const dt = new Date(d); return isNaN(dt.getTime()) ? '—' : dt.toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }); }
function showToast(msg, type) { const t = document.getElementById('toast'); if (!t) return; t.textContent = msg; t.className = 'toast show' + (type ? ' ' + type : ''); clearTimeout(showToast._t); showToast._t = setTimeout(() => t.classList.remove('show'), 2800); }
function openModal(id) { const m = document.getElementById(id); if (m) { m.classList.add('show'); document.body.style.overflow = 'hidden'; } }
function closeModal(id) { const m = document.getElementById(id); if (m) { m.classList.remove('show'); if (!document.querySelector('.modal.show')) document.body.style.overflow = ''; } }

function compressImage(file, maxW = 800, quality = 0.75) {
  return new Promise((resolve, reject) => {
    const img = new Image(), reader = new FileReader();
    reader.onload = e => img.src = e.target.result;
    reader.onerror = reject;
    img.onload = () => {
      const canvas = document.createElement('canvas'), ratio = Math.min(1, maxW / img.width);
      canvas.width = Math.round(img.width * ratio); canvas.height = Math.round(img.height * ratio);
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL('image/jpeg', quality));
    };
    img.onerror = reject;
    reader.readAsDataURL(file);
  });
}
function readFileAsDataURL(file) { return new Promise((resolve, reject) => { const r = new FileReader(); r.onload = e => resolve(e.target.result); r.onerror = reject; r.readAsDataURL(file); }); }

const ADMIN_API_BASE = window.DHENORA_API_URL ? window.DHENORA_API_URL.replace(/\/$/, '') + '/api' : (window.DHENORA_CONFIG?.apiBase || '/api');
let pendingMfaSetup = false;
                                             
                                                                                                                                                                                                                        
                                                       
                                                                                   
              
 
                             
                                                                        
                                                                       
                                                                      
                                                                       
                                                                                                
                                                                                                                        
       
                                                               
                             
                                                                                    
                                                                      
                                                                                                
                                                                       
                                                                       
                                                                       
                                                                                                                           
                                                                                                                                   
                             
             
     
                                                                                                       
                                                                                            
                                                                
                                                                
                                                          
              
                                                                                                    
                                                                               
 
                                      
                                                                    
                                                                       
                                                                                                               
       
                                                                                                                                                                                               
                                                                    
                                                                      
                                                                      
                                                                                                                                            
                                                                                                                     
                                                             
                                                       
                                                       
                                                                                              
                                              
 

                                                                                            
function toggleGroup(el) { el.parentElement.classList.toggle('open'); }
function toggleSidebar(force) {
  const sb = document.getElementById('sidebar'), bd = document.getElementById('sidebarBackdrop');
  if (!sb) return;
  const open = typeof force === 'boolean' ? force : !sb.classList.contains('open');
  sb.classList.toggle('open', open); bd.classList.toggle('show', open);
}

function switchSection(name) {
  document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
  const sec = document.getElementById('sec-' + name);
  if (sec) sec.classList.add('active');
  document.querySelectorAll('.sb-item').forEach(a => a.classList.toggle('active', a.dataset.sec === name));
  document.querySelectorAll('.sb-sub a').forEach(a => a.classList.toggle('active', a.dataset.sec === name));
  const meta = SECTION_META[name] || { title: name, sub: '' };
  document.getElementById('tbTitle').textContent = meta.title;
  document.getElementById('tbSub').textContent = meta.sub;
  toggleSidebar(false);
  if (name === 'dashboard') renderDashboard();
  if (name === 'orders') renderOrders();
  if (name === 'draft-orders') renderDraftOrders();
  if (name === 'abandoned') renderAbandoned();
  if (name === 'products') renderProducts();
  if (name === 'inventory') renderInventory();
  if (name === 'collections') renderCollections();
  if (name === 'gift-cards') renderGiftCards();
  if (name === 'customers') renderCustomers();
  if (name === 'password-resets') renderPasswordResets();
  if (name === 'segments') renderSegments();
  if (name === 'campaigns') renderCampaigns();
  if (name === 'referrals') renderReferrals();
  if (name === 'discounts') renderDiscounts();
  if (name === 'content-hero') renderContentHero();
  if (name === 'content-story') renderContentStory();
  if (name === 'content-trust') renderContentTrust();
  if (name === 'files') renderFiles();
  if (name === 'money') renderMoney();
  if (name === 'reports') renderReports();
  if (name === 'live-view') renderLiveView();
  if (name === 'payments') { renderPayments(); refreshIntegrationStatus(); }
  if (name === 'shipping') { renderShipping(); refreshIntegrationStatus(); }
  if (name === 'preferences') renderPreferences();
  if (name === 'settings') renderSettings();
}

let integrationStatus = null;
                                           
                                                   
                                                   
                                           
                                           
       
                                                                     
                     
                     
                   
                                                                                           
                                                                                           
                                                           
                                                           
                                                                                                                                  
                                                                                                                                  
   
 
                           
                                              
                                                                                                                                             
                                                 
                                                                                                       
                                                       
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   
 
                           
                                              
                                                                                          
                                                 
                                                                                                       
                                                       
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 
 
                                     
                                                                                
                                                                         
                                                      
                                                                                                           
                                                                                                                                
                                                                 
       
                                                                                                                                          
                                                                                                                                                                                                                                                                                         
                                                      
 

                                               
                                                                                
                                                                
                                                                                                         
                                                                                    
       
                                                                                         
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              
                                                      
 

                            
                                                                                                                                                                               
                                                                                                        
                                                                                                                                                                              
                                                                           
                                                                                                                  
                                                                              

                                                  
                                                                                                                                          
                                                                                                                                                                     
                                                                                                            
                                                                                                                               
    

                                
                                 
                                                     
                                                                                 
                                                                                                                                       
   
                                                   
                                                                     
                                                                                                                                                                                                                                                                             
                                                                                                                                                                                                                                                                                                                          
     

                                                                                              
                                                                                               
                                                         
                                                                           
                                                                                                                                                                                                                                       
                                                                                                                                                                                                                                   
     

                                                                      
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          

                       
                                                                                                                                                                                                                                  
                                                                                        
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  

                                                                                                               
                                                                                                                                                                                                                                                                                                                                                                                                                                               
 
                                                                                                                                                                                                                                                                                                                     

                                                                                                                                                                                                            
                         
                                                                        
                                                                                
                                                                                                                                                                                                                                                                                                             
                                                       
                                                                                                                                                                                                                                   
                                       
                                                                                                                                                                                                                                                                 
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      
              
 

                                       
                                                            
                                                           
                                                                                                                 
                                                                                            
                                                                                                                        
         
                                                                                                                                                
                                         
                                                                             
                                                                                                                                                                                 
                          
                                                                           
                                                                                                 
                                                                                                                              
   
                                                                                                                                                           
       
                                                                                                                                                            
                                                                                                                                                                                                                                                 
                      
                                                                     
                                       
                                                        
 
                                        
       
                                                                                                               
                                                                 
                                                   
                                                                                                     
                                                        
 
                                            
                                                                                       
       
                                                                                                                                                                     
                                                                 
                                                   
                                                                                                     
                                                        
 

                             
                                                            
                     
                                                                                                                                                                     
                                                 
                                                                                                
                                                                       
                                                                                                                                                             
              
                                                                                                                                                                                                                                                         
                                                                    
                                                         
                                                                                                                               
                                                                                                                               
                                                                                                                                                                         
          
                                   
                                                                                                                                                  
                               
                                                                                            
                                                                                                                                                       
                                                                                                                                                         
                                                                                                                            
                                                                                            
              
            
           
                                                                                                         
                                                                                         
                                                                                           
                                                                                                                                                                                       
              
                                                                                            
                                                                                                                                                    
                                                                                                                                            
                                                                                                                                       
                                                                                                                                                                    
                                                                                                                                                                              
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    
                                                                                                                         
                                                                                                                                                                  
              
            
          
                                                                                                                                                 
                                                       
                                                                                                                                                                                            
                                                                                                                                                                                                                                                                          
                                                                                                                                                                                                           
                                                                                                                                                                                                                                         
                                                                                                                                                                                                                               
                                                                                                                                                                                                       
                                                                                                                                                                                                          
                                                                                       
          
    
                          
 

                                           
                                                               
                      
                                  
                           
                                                                                           
                                                                                  
                                                                                                                         
                                                                                 
                            
              
                                         
                 
                     
 
                             
                                                                                                         
                                                                                              
                                                                                    
                                  
                                                                                                                
                                                                                                                                      
                                                                                                            
 
                                
                                                                                    
                                  
                                                                                                  
                                                                                                                      
                                                                                 
                             
                                                                                                                                     
                                                                                                                                                                           
 

                              
                                                                        
                                                            
                                                                                                                                                                                                                        
                                                                                                                                                                                                                                                                                                                                                                                                                                        
 
                                
                                                                                                                                                                     
                                                                                                                                                                                           
                               
 
                           
                                                                                                                                                                                                                                                                                                                                                            
                                                                                       
                                                                                                              
                                                                                                                                                                                                                                                                                                                                                                                                                                                                           
                                                                                                                                                                       
 
                                                                                                                                                                                                                                                                                                                                                                                 

                            
                                                                                                   
                                                          
                                                                                                                                                                                                                                              
                                                                                                                                                                                                                                                                                                                                                                                                        
 

                                                                                                                                                                                                                
                           
                                                                                  
                                                                                                                                                                                   
                                                         
                                                                                                                                                                                                                  
                                   
                                                                                                                                                                                                                                         
                                                               
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              
              
 

                               
                                                                                       
                                                                                                
                                                                                                  
                                                                                                                               
                                                                                                                                                                                            
                                                                                                                  
                                                                                                                          
                                                                                                                     
                                                                                                                             
                                                                  
                                                                                                      
                                                                                                      
 
                             
                                                  
                                                                                                                                                                                                                                                                                                                                                                                                                     
                                                                                                                                 
 
                            
                                                                               
          
                                                                                                   
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               
                                                                  
                                                                                                                                                                                             
 
                                                                                     
                                                                                                                           
                                     
                                                                                             
                                                                                                                                                               
                                          
 
                                                                                                                                                                                                                                                     
                                                                                           
                                
                                                       
                                                                                                                                                                                                                                                                                                                                                                              
 
                          
                                                                            
                                                                                                                                                                                                                             
                                                           
 
                        
                                                                                                                                                                                                                                                             
                                                                                                               
                                                                                                                                                                                                                                                
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 
                                                                                                                                                                                             
                                                                  
                                                               
 
                                                                                                                                                                                                                                                            

                            
                                                                                    
                                                                                                                
                                                                       
                                                                                                                                                                                                                                         
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  
              
 
                                                                                                                                                                                                                                                                                                                                   

                              
                                                          
                                                                                                                                                                                            
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           
 
                                  
                                                                                             
                                                                                                         
                                                                                                                     
                                                                                                                                                                                                                                                                                                                                                                  
                               
 
                           
                                                                                                                                                                                                                          
                                                        
                                                                                                                                                                        
                                                                             
                                                                                                       
 
                                                        
                                                                                                                                                                              

                            
                                                          
                                                                                                                                                                        
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            
 
                                                                                                                                                           
                                                                                                                                                                                                                                                                                                                                                                                                                                                       
                                                                                                                                                          

                         
                 
                                     
                                                                               
                                               
                                                                                                                                                                                             
                                                                                                                   
                                                                       
                                                                         
                                                     
     
                                        
                                                                       
                       
                                                                                                                                                               
                                                                                                                                                                                                                                                                            
     
                                                                                                                                             
 
                            
                                                                                   
                                                                                                                                                                                                                                                   
                                                          
                                                                                                                                                                            
                                        
                                                                                                        
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          
              
 
let passwordResetRequests = [];
                                       
                                                              
                                                                                                                                                                                                                          
                                                         
                                                                            
                
     
 
                                   
                                                                                                                                                                      
                                                                 
 
                                       
                                                              
                     
                                                                      
       
                                                            
                                                  
                                                                                                                                                                                                                                                
                                                      
                                                             
                                                                                                                                         
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          
                
                   
                                                                                                                                                                                                
   
 
                                
                                                         
                                                                                                                       
                                                   
                                                             
                                                                                                                                                                                                                                                                                                      
                                                                                  
                                         
                                                                                                                                                  
 
                                  
                                                                                                                                                                      
                                                     
 

                                   
                                                                        
                                                                                                      
                                                                                                    
                                                                                                                                                                                                                                             
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      
                             
 
                            
                                                                                  
                                                                                                                    
                                                                                                                                                                                                                                               
 
                           
                                   
                                                                                                                                                                                                                                                                                     
                                                                                                                                                    
                                                                                                                                             
                                                                                                                                         
 
                            
                                                                                                                                                                                                                                                                                                    
 

/* ---------- Live Referrals (Customer A -> B, C, D...) + UPI / Bank Account Payouts ---------- */
                            
                                                                                           
                                                                       
                                                                                                   
                                                                                                                                                                      
                                                   
                                                                                                                        

                                                                     
                                                                             
                                                                        
                                                                                     

                                                                        
                     
                             
                              
                                                                                                        
                            
               
                                                                                                           
                                                                                                                                                                                                             
                                                                          
                          
     

                                                                   
                                         
                                                          
        
                                                            
                                                                  
                          
                                                                                     
                                                                                    
         
                                                                                                                                                                             

                                                          
                                                           
                                                                                                                                                                                                             
                                                                                                    
                                                                                                                                                                                                                                                 
                                                                                                                                                                                                                                                                                                                                                                                          
                                                                                                                                                                

                                                                  
                                                                       
                                                                                                                                                                         
                
                                                        
                                                                                                                        
                                                                                        
                                                                                    
                                                     
                                                                                                                                           
                                                                                                                                                                                                                                   
           
                                                                                                                                                                                                                                                       
 

                               
                                                      
                                                                                      
                                                                                        
 
                            
                                                                                                   
                                                                                              
                                                                                              
                                              
                                                 
 
                                 
                                                                          
                                                                       
                                                           
                                                            
                                                                                                                  
                                                                                                                                                        
                         
                                                              
                                                                                                
          
                                                                         
                                                                        
                                                                            
                                                                                                                      
   
                                                        
                                      
                                      
                           
                                                                  
   
                                          
                                                                                                                                                   
                                                                                                       
 
                                         
                                            
                         
                                                                             
                                   
                      
                                          
                                                                                                                                                                                                                        
                                                                                  
 

                            
                                                                                       
                                                                                                                                                               
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    
 
                                                                                                                                                                                                                                                      
                         
                                                                                                                                                                                                                                                                                                                                                             
                                                                                 
                                                                                                                                          
 
                                                                                                                                                                                 

                              
                                                                                      
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                
 
                                                                                                                                                                                                                                                                                                                                                 
                                                                                                                                                                                                                                                                                                                                                                                                                                                                               
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         
                                                                         
                                                                                                                                                                                                                                     
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   
                                                                                                                                                                       

                               
                              
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              
 
                                                                   
                                                                                    
                                                                                                                            
                                                                                                                                                     
                                                                                                            

                               
                              
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  
 
                                                                   
                                                                                                                   
                                                                                                                                                         
                                                                                                      
                                                                                                                             
                                                                                                                                                 
                                                                                                           

                        
                                                                                                               
                                                                                         
                                            
                                                                                                                                                                                                                                                                                                                                                                                                  
 

                        
                                                                                                                                    
                                                                                                                                                                                                                                                                                                                                                         
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                
                             
                                                                                                                                                                                                                                                                                              
                                                       
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   
                                                                                                                                        
                                                   
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             
                                                                               
                                                                                                                                                                                
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              
 
                                                                                                                            
                             
                                                       
                                                                                                                                                                                                                    
                                                                                                                           
 
                                     
                                                                 
                                                                                                                                                                              
                                                                          
                                                                                                 
                                                                                             
       
                                                                                                                           
                                                                                                                                      
                                                                                                           
                                                                                                                             
                                                        
 

                          
                                                                                                                                     
                                                                                                                                                                                                                                                
                                                                                                                                        
                                                                                                                                                                                                                                                                                                                                                                                                                                                                            
 
function exportOrdersCSV() {
  const rows = [['Order ID', 'Date', 'Customer', 'Phone', 'Items', 'Total', 'Status']];
  (store.orders || []).forEach(o => rows.push([o.id, fmtDate(o.date), o.address?.name, o.address?.phone, (o.items||[]).length, o.total, o.status]));
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([rows.map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n')], { type: 'text/csv' })); a.download = 'dhenora-orders.csv'; a.click();
}
                           
                                                                                      
                                                                        
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               
 
                              
                                                                                      
                                                                                             
                                                                                      
                                                                               
                                                                   
 
                           
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               
 

                          
                                                                                                                                          
                                                                                                                                                                                                 
 
                           
                                                                                 
                         
         
                                                                                              
                                                                                                                           
                                                                                                                               
                                                                                                                                                       
                                                                                  
                                              
                                                                         
    
                       
 
                                                                                                                                                           
                                                                                                                                                                                                                                                             
                          
                                                     
                                                                                                                                               
                                                                                                                                                          
                                                                                                                                                             
 
                             
                                                                                                                                                                                                                                 
       
                                                  
                                                             
                                                                                                                 
                             
                
                                                   
                              
                            
                                               
                                       
                                                                                                                                                         
                                                                                                                                                                                                                                       
       
                                            
                                  
                                                                                                                          
                                         
                                               
                                         
                                             
                                             
                                                     
                                                 
                                                     
     
                                                                                                                                                          
                                                                                                                                   
                                                                                                                                                                                       
                                                                                                                                     
                      
                
                                     
                                                
                   
                                                                                                                                                                                                                                            
                
                                                                                            
   
 
                                                                    
                    
               
                                                                        
                                                                                                                                                                     
                                                                                                                                                                  
                                                                                                                                  
 
                                                                                                                                                   

document.addEventListener('DOMContentLoaded', () => {
  store = loadStore(); products = loadProducts(); admin = loadAdmin(); content = loadContent(); coupons = loadCoupons(); collections = loadCollections(); giftcards = loadGiftCards(); preferences = loadPreferences(); integrations = loadIntegrations();
  document.getElementById('adminPasswordInput')?.addEventListener('keydown', e => { if (e.key === 'Enter') adminLogin(); });
  document.getElementById('adminTotpInput')?.addEventListener('keydown', e => { if (e.key === 'Enter') adminLogin(); });
  // Authentication is verified by the Render API; browser-only PIN flags are not accepted.
  const token = sessionStorage.getItem('dhenora_admin_token');
  if (token) {
    fetch(ADMIN_API_BASE + '/admin/state', { headers: { Authorization: 'Bearer ' + token } })
      .then(r => { if (!r.ok) throw new Error('Expired session'); return r.json(); })
      .then(() => { document.getElementById('loginGate').style.display = 'none'; document.getElementById('app').style.display = 'grid'; initApp(); })
      .catch(() => { sessionStorage.removeItem('dhenora_admin_token'); document.getElementById('adminEmailInput')?.focus(); });
  } else document.getElementById('adminEmailInput')?.focus();
});
