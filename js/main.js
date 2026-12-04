// Global script for shared components and interactions

// Auto-load supabase.js if not already present
if (!window.supabase && !document.querySelector('script[src="js/supabase.js"]')) {
    const script = document.createElement('script');
    script.src = 'js/supabase.js';
    script.async = false;
    document.head.appendChild(script);
}

/* ============================================================
   NAVBAR HTML — Professional FreshCart v3
   ============================================================ */
const NAVBAR_HTML = `
    <div class="container">
      <div class="navbar-inner">
        <a href="index.html" class="logo">
          <div class="logo-icon"><i class="fa-solid fa-leaf"></i></div>
          Fresh<span>Cart</span>
        </a>

        <div class="nav-search">
          <i class="fa-solid fa-magnifying-glass"></i>
          <input type="text" id="navSearchInput" placeholder="Search fresh groceries…" autocomplete="off">
          <button class="nav-search-btn" onclick="handleNavSearch()">Search</button>
        </div>

        <nav class="nav-links" id="navLinks">
          <div class="nav-search mobile-nav-search">
            <i class="fa-solid fa-magnifying-glass"></i>
            <input type="text" id="mobileNavSearchInput" placeholder="Search fresh groceries…" autocomplete="off">
            <button class="nav-search-btn" onclick="handleMobileNavSearch()">Go</button>
          </div>
          <a href="index.html"><i class="fa-solid fa-house"></i> Home</a>
          <a href="products.html"><i class="fa-solid fa-store"></i> Products</a>
          <a href="cart.html"><i class="fa-solid fa-cart-arrow-down"></i> Cart</a>
          <a href="orders.html"><i class="fa-solid fa-box"></i> My Orders</a>
        </nav>

        <div class="nav-icons">
          <button class="icon-btn" id="themeToggle" title="Toggle Dark Mode">
            <i class="fa-solid fa-moon"></i>
          </button>
          <div class="user-menu-container" id="userMenuContainer" style="position:relative;display:inline-block;">
            <a href="login.html" class="icon-btn" id="loginNavBtn" title="Login">
              <i class="fa-regular fa-user"></i>
            </a>
            <div class="user-dropdown" id="userDropdown">
              <p id="userDropdownName" style="font-weight:800;margin-bottom:2px;color:var(--text-heading);font-family:var(--font-heading);font-size:1rem;"></p>
              <p id="userDropdownRole" style="font-size:0.75rem;color:var(--primary);text-transform:uppercase;font-weight:700;margin-bottom:14px;"></p>
              <hr style="border:0;border-top:1px solid var(--border-light);margin:0 0 12px;">
              <a href="orders.html" style="display:flex;color:var(--text-body);padding:9px 10px;font-weight:600;font-size:0.9rem;align-items:center;gap:10px;border-radius:var(--radius-sm);transition:var(--ease);" onmouseover="this.style.background='var(--primary-light)'" onmouseout="this.style.background=''"><i class="fa-solid fa-box" style="color:var(--primary);"></i> My Orders</a>
              <a href="admin.html" id="adminDropdownLink" style="display:none;color:var(--text-body);padding:9px 10px;font-weight:600;font-size:0.9rem;align-items:center;gap:10px;border-radius:var(--radius-sm);transition:var(--ease);" onmouseover="this.style.background='var(--primary-light)'" onmouseout="this.style.background=''"><i class="fa-solid fa-gauge" style="color:var(--primary);"></i> Admin Dashboard</a>
              <hr id="adminDropdownHr" style="display:none;border:0;border-top:1px solid var(--border-light);margin:12px 0;">
              <button id="signOutBtn" class="btn btn-outline btn-sm" style="width:100%;border-radius:var(--radius-md);margin-top:4px;"><i class="fa-solid fa-right-from-bracket"></i> Sign Out</button>
            </div>
          </div>
          <a href="#" class="icon-btn cart-icon-container" id="openCartBtn" title="Cart">
            <i class="fa-solid fa-cart-shopping"></i>
            <span class="cart-count" id="globalCartCount">0</span>
          </a>
          <button class="hamburger" id="hamburgerBtn">
            <i class="fa-solid fa-bars"></i>
          </button>
        </div>
      </div>
    </div>
`;

/* ============================================================
   FOOTER HTML — Professional FreshCart v3
   ============================================================ */
const FOOTER_HTML = `
  <div class="container">
    <div class="footer-grid">
      <div>
        <div class="footer-brand-logo">
          <i class="fa-solid fa-leaf"></i> FreshCart
        </div>
        <p class="footer-desc">Nepal's most loved online grocery store. Farm-fresh produce, dairy, meat & daily essentials delivered to your doorstep across the Kathmandu Valley and beyond.</p>
        <div class="footer-social">
          <a href="#" class="social-btn" title="Facebook"><i class="fa-brands fa-facebook-f"></i></a>
          <a href="#" class="social-btn" title="Instagram"><i class="fa-brands fa-instagram"></i></a>
          <a href="#" class="social-btn" title="WhatsApp"><i class="fa-brands fa-whatsapp"></i></a>
          <a href="#" class="social-btn" title="YouTube"><i class="fa-brands fa-youtube"></i></a>
        </div>
      </div>
      <div>
        <h4 class="footer-heading">Quick Links</h4>
        <div class="footer-links">
          <a href="index.html"><i class="fa-solid fa-chevron-right"></i> Home</a>
          <a href="products.html"><i class="fa-solid fa-chevron-right"></i> Shop</a>
          <a href="cart.html"><i class="fa-solid fa-chevron-right"></i> Cart</a>
          <a href="orders.html"><i class="fa-solid fa-chevron-right"></i> My Orders</a>
          <a href="login.html"><i class="fa-solid fa-chevron-right"></i> Login / Sign Up</a>
        </div>
      </div>
      <div>
        <h4 class="footer-heading">Categories</h4>
        <div class="footer-links">
          <a href="products.html?category=vegetables"><i class="fa-solid fa-chevron-right"></i> Vegetables</a>
          <a href="products.html?category=fruits"><i class="fa-solid fa-chevron-right"></i> Fruits</a>
          <a href="products.html?category=dairy"><i class="fa-solid fa-chevron-right"></i> Dairy</a>
          <a href="products.html?category=meat"><i class="fa-solid fa-chevron-right"></i> Meat & Fish</a>
          <a href="products.html?category=grains"><i class="fa-solid fa-chevron-right"></i> Grains & Rice</a>
          <a href="products.html?category=snacks"><i class="fa-solid fa-chevron-right"></i> Snacks</a>
        </div>
      </div>
      <div>
        <h4 class="footer-heading">Contact Us</h4>
        <div class="footer-contact-item">
          <i class="fa-solid fa-location-dot"></i>
          <span>Thamel, Kathmandu<br>Bagmati Province, Nepal</span>
        </div>
        <div class="footer-contact-item">
          <i class="fa-solid fa-phone"></i>
          <span>+977 98-0000-0000</span>
        </div>
        <div class="footer-contact-item">
          <i class="fa-regular fa-envelope"></i>
          <span>support@freshcart.com.np</span>
        </div>
        <div class="footer-contact-item">
          <i class="fa-regular fa-clock"></i>
          <span>Mon–Sat: 7 AM – 8 PM<br>Sun: 9 AM – 6 PM</span>
        </div>
      </div>
    </div>
  </div>
  <div class="footer-bottom">
    <div class="container" style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;width:100%;">
      <span>&copy; 2026 FreshCart E-commerce. All rights reserved. Made with <i class="fa-solid fa-heart" style="color:var(--primary);"></i> in Nepal.</span>
      <div class="footer-bottom-links">
        <a href="#" onclick="openPolicyModal('privacy'); return false;">Privacy Policy</a>
        <a href="#" onclick="openPolicyModal('terms'); return false;">Terms of Service</a>
        <a href="#" onclick="openPolicyModal('refund'); return false;">Refund Policy</a>
      </div>
    </div>
  </div>
`;

/* ============================================================
   INIT
   ============================================================ */
document.addEventListener('DOMContentLoaded', () => {
    // Inject Navbar
    const navbars = document.querySelectorAll('.document-navbar');
    navbars.forEach(nav => {
        nav.innerHTML = NAVBAR_HTML;
        nav.style.position = 'sticky';
        nav.style.top = '0';
        nav.style.zIndex = '200';
    });

    // Inject Footer
    const footers = document.querySelectorAll('.document-footer');
    footers.forEach(footer => footer.innerHTML = FOOTER_HTML);

    // Navbar search
    const navInput = document.getElementById('navSearchInput');
    if (navInput) {
        navInput.addEventListener('keypress', e => {
            if (e.key === 'Enter') handleNavSearch();
        });
    }
    const mobileNavInput = document.getElementById('mobileNavSearchInput');
    if (mobileNavInput) {
        mobileNavInput.addEventListener('keypress', e => {
            if (e.key === 'Enter') handleMobileNavSearch();
        });
    }

    // Mobile Bottom Navigation Bar (storefront pages only)
    initMobileBottomNav();

    // Scroll-shrink navbar
    window.addEventListener('scroll', () => {
        const navbar = document.querySelector('.navbar');
        if (navbar) {
            if (window.scrollY > 60) {
                navbar.style.boxShadow = '0 4px 20px rgba(0,0,0,0.12)';
            } else {
                navbar.style.boxShadow = '';
            }
        }
    });

    // Scroll reveal
    initScrollReveal();

    initTheme();
    initMobileMenu();
    initCartSidebar();
    updateGlobalCartCount();
    initUserDropdown();
    setTimeout(checkAuthOnLoad, 500);
});

function handleNavSearch() {
    const input = document.getElementById('navSearchInput');
    if (!input) return;
    const q = input.value.trim();
    window.location.href = q ? `products.html?search=${encodeURIComponent(q)}` : 'products.html';
}

function handleMobileNavSearch() {
    const input = document.getElementById('mobileNavSearchInput');
    if (!input) return;
    const q = input.value.trim();
    window.location.href = q ? `products.html?search=${encodeURIComponent(q)}` : 'products.html';
}

function initMobileBottomNav() {
    if (document.querySelector('.admin-sidebar') || document.getElementById('mobileBottomNav')) return;
    const page = window.location.pathname.split('/').pop() || 'index.html';
    const isHome = page === '' || page === 'index.html';
    const isShop = page.includes('products');
    const isCart = page.includes('cart');
    const isOrders = page.includes('orders');
    const isLogin = page.includes('login');

    const bottomNavHTML = `
        <nav class="mobile-bottom-nav" id="mobileBottomNav" aria-label="Mobile Navigation">
            <a href="index.html" class="mobile-bottom-item ${isHome ? 'active' : ''}">
                <i class="fa-solid fa-house"></i>
                <span>Home</span>
            </a>
            <a href="products.html" class="mobile-bottom-item ${isShop ? 'active' : ''}">
                <i class="fa-solid fa-store"></i>
                <span>Shop</span>
            </a>
            <a href="cart.html" class="mobile-bottom-item ${isCart ? 'active' : ''}">
                <i class="fa-solid fa-cart-shopping"></i>
                <span class="mobile-bottom-badge" id="mobileBottomCartCount" style="display:none;">0</span>
                <span>Cart</span>
            </a>
            <a href="orders.html" class="mobile-bottom-item ${isOrders ? 'active' : ''}">
                <i class="fa-solid fa-box"></i>
                <span>Orders</span>
            </a>
            <a href="login.html" class="mobile-bottom-item ${isLogin ? 'active' : ''}" id="mobileBottomAccountLink">
                <i class="fa-regular fa-user"></i>
                <span>Account</span>
            </a>
        </nav>
    `;
    document.body.insertAdjacentHTML('beforeend', bottomNavHTML);
    document.body.classList.add('has-bottom-nav');
}

// Auth changed listener
window.addEventListener('auth-changed', (e) => {
    const { session, profile } = e.detail;
    if (session) {
        localStorage.setItem('freshcart_session', JSON.stringify(session));
        if (profile) localStorage.setItem('freshcart_profile', JSON.stringify(profile));
    } else {
        localStorage.removeItem('freshcart_session');
        localStorage.removeItem('freshcart_profile');
    }
    updateNavbarAuthUI(session, profile);
});

/* ============================================================
   THEME
   ============================================================ */
function initTheme() {
    const themeBtn = document.getElementById('themeToggle');
    const root = document.documentElement;
    const isDark = localStorage.getItem('theme') === 'dark';

    if (isDark) {
        root.setAttribute('data-theme', 'dark');
        if (themeBtn) themeBtn.innerHTML = '<i class="fa-solid fa-sun"></i>';
    }

    if (themeBtn) {
        themeBtn.addEventListener('click', () => {
            const currentTheme = root.getAttribute('data-theme');
            if (currentTheme === 'dark') {
                root.removeAttribute('data-theme');
                localStorage.setItem('theme', 'light');
                themeBtn.innerHTML = '<i class="fa-solid fa-moon"></i>';
            } else {
                root.setAttribute('data-theme', 'dark');
                localStorage.setItem('theme', 'dark');
                themeBtn.innerHTML = '<i class="fa-solid fa-sun"></i>';
            }
        });
    }
}

/* ============================================================
   MOBILE MENU
   ============================================================ */
function initMobileMenu() {
    const hamburgerBtn = document.getElementById('hamburgerBtn');
    const navLinks = document.getElementById('navLinks');

    if (hamburgerBtn && navLinks) {
        hamburgerBtn.addEventListener('click', () => {
            navLinks.classList.toggle('active');
        });

        // Close on outside click
        document.addEventListener('click', (e) => {
            if (!e.target.closest('.navbar-inner')) {
                navLinks.classList.remove('active');
            }
        });
    }
}

/* ============================================================
   USER DROPDOWN
   ============================================================ */
function initUserDropdown() {
    const loginBtn = document.getElementById('loginNavBtn');
    const dropdown = document.getElementById('userDropdown');
    const signOutBtn = document.getElementById('signOutBtn');

    if (loginBtn && dropdown) {
        loginBtn.addEventListener('click', (e) => {
            const session = localStorage.getItem('freshcart_session');
            if (session) {
                e.preventDefault();
                dropdown.classList.toggle('active');
            }
        });

        document.addEventListener('click', (e) => {
            if (!e.target.closest('#userMenuContainer')) {
                dropdown.classList.remove('active');
            }
        });
    }

    if (signOutBtn) {
        signOutBtn.addEventListener('click', async () => {
            if (window.authHelpers) {
                try { await window.authHelpers.signOut(); }
                catch (err) { console.error('Sign out failed:', err); }
            }
        });
    }
}

async function checkAuthOnLoad() {
    if (window.authHelpers) {
        try {
            const session = await window.authHelpers.getCurrentSession();
            if (session) {
                localStorage.setItem('freshcart_session', JSON.stringify(session));
                const profile = await window.authHelpers.getCurrentProfile();
                if (profile) localStorage.setItem('freshcart_profile', JSON.stringify(profile));
                updateNavbarAuthUI(session, profile);
            } else {
                localStorage.removeItem('freshcart_session');
                localStorage.removeItem('freshcart_profile');
                updateNavbarAuthUI(null, null);
            }
        } catch (err) { console.error('Error in checkAuthOnLoad:', err); }
    }
}

function updateNavbarAuthUI(session, profile) {
    const loginBtn    = document.getElementById('loginNavBtn');
    const dropdown    = document.getElementById('userDropdown');
    const dName       = document.getElementById('userDropdownName');
    const dRole       = document.getElementById('userDropdownRole');
    const adminLink   = document.getElementById('adminDropdownLink');
    const adminHr     = document.getElementById('adminDropdownHr');
    const navLinks    = document.getElementById('navLinks');

    if (!loginBtn) return;

    if (session && session.user) {
        loginBtn.innerHTML = `<i class="fa-solid fa-circle-user" style="color:var(--primary);font-size:1.2rem;"></i>`;
        loginBtn.title = 'Account Menu';
        loginBtn.setAttribute('href', '#');

        if (dName) {
            const name = profile ? profile.full_name : (session.user.user_metadata?.full_name || session.user.email.split('@')[0]);
            dName.textContent = name;
        }
        if (dRole) {
            dRole.textContent = profile ? profile.role : 'Member';
        }

        const isAdmin = profile && profile.role === 'admin';
        if (isAdmin) {
            if (adminLink) adminLink.style.display = 'flex';
            if (adminHr)   adminHr.style.display = 'block';
            if (navLinks && !document.getElementById('navAdminLink')) {
                const a = document.createElement('a');
                a.href = 'admin.html';
                a.id = 'navAdminLink';
                a.style.color = '#e74c3c';
                a.style.fontWeight = 'bold';
                a.innerHTML = `<i class="fa-solid fa-gauge-high"></i> Admin`;
                navLinks.appendChild(a);
            }
        } else {
            if (adminLink) adminLink.style.display = 'none';
            if (adminHr)   adminHr.style.display = 'none';
            const eAdmin = document.getElementById('navAdminLink');
            if (eAdmin) eAdmin.remove();
        }
    } else {
        loginBtn.innerHTML = `<i class="fa-regular fa-user"></i>`;
        loginBtn.title = 'Login';
        loginBtn.setAttribute('href', 'login.html');
        if (dropdown) dropdown.classList.remove('active');
        const eAdmin = document.getElementById('navAdminLink');
        if (eAdmin) eAdmin.remove();
    }
}

/* ============================================================
   CHECKOUT SECURITY CHECK
   ============================================================ */
window.checkoutCheck = function(e) {
    const session = localStorage.getItem('freshcart_session');
    if (!session) {
        if (e) { e.preventDefault(); e.stopPropagation(); }
        alert('Please Log In or Sign Up to complete your purchase!');
        const currentLoc = window.location.pathname.split('/').pop() || 'index.html';
        window.location.href = 'login.html?redirect=' + encodeURIComponent(currentLoc);
        return false;
    }
    return true;
};

/* ============================================================
   CART COUNT
   ============================================================ */
function updateGlobalCartCount() {
    const cartCountEl      = document.getElementById('globalCartCount');
    const floatingCount    = document.getElementById('floatingCartCount');
    const mobileBottomBadge = document.getElementById('mobileBottomCartCount');
    if (cartCountEl || floatingCount || mobileBottomBadge) {
        const cart = JSON.parse(localStorage.getItem('freshcart') || '[]');
        const totalItems = Math.round(cart.reduce((sum, item) => sum + item.quantity, 0) * 100) / 100;
        const badgeText = totalItems > 99 ? '99+' : totalItems;
        if (cartCountEl) {
            cartCountEl.textContent = badgeText;
            cartCountEl.style.display = totalItems > 0 ? '' : 'none';
        }
        if (floatingCount) floatingCount.textContent = badgeText;
        if (mobileBottomBadge) {
            mobileBottomBadge.textContent = badgeText;
            mobileBottomBadge.style.display = totalItems > 0 ? '' : 'none';
        }

        const floatingBtn = document.getElementById('floatingCartBtn');
        if (floatingBtn) floatingBtn.style.display = totalItems > 0 ? 'flex' : 'none';
    }
}

/* ============================================================
   CART SIDEBAR
   ============================================================ */
function initCartSidebar() {
    const cartHTML = `
        <div class="cart-overlay" id="cartOverlay"></div>
        <div class="cart-sidebar" id="cartSidebar">
            <div class="cart-header">
                <h2><i class="fa-solid fa-cart-shopping"></i> Your Cart</h2>
                <button class="close-cart" id="closeCartBtn"><i class="fa-solid fa-xmark"></i></button>
            </div>
            <div class="cart-items" id="sidebarCartItems"></div>
            <div class="cart-footer" id="sidebarCartFooter"></div>
        </div>
        <button class="floating-cart-btn" id="floatingCartBtn" style="display:none;">
            <i class="fa-solid fa-cart-shopping"></i>
            <span>Cart</span>
            <span style="background:rgba(255,255,255,0.25);border-radius:999px;padding:1px 8px;font-size:0.85rem;" id="floatingCartCount">0</span>
        </button>
    `;

    if (!document.getElementById('cartSidebar')) {
        document.body.insertAdjacentHTML('beforeend', cartHTML);
    }

    const openBtns   = document.querySelectorAll('#openCartBtn');
    const floatingBtn = document.getElementById('floatingCartBtn');
    const closeBtn    = document.getElementById('closeCartBtn');
    const overlay     = document.getElementById('cartOverlay');
    const sidebar     = document.getElementById('cartSidebar');

    const openSidebar = (e) => {
        if (e) e.preventDefault();
        renderSidebarCart();
        overlay.classList.add('active');
        sidebar.classList.add('active');
        document.body.style.overflow = 'hidden';
    };

    openBtns.forEach(btn => btn.addEventListener('click', openSidebar));
    if (floatingBtn) floatingBtn.addEventListener('click', openSidebar);

    const closeCart = () => {
        overlay.classList.remove('active');
        sidebar.classList.remove('active');
        document.body.style.overflow = '';
    };

    if (closeBtn) closeBtn.addEventListener('click', closeCart);
    if (overlay)  overlay.addEventListener('click', closeCart);
}

window.renderSidebarCart = function() {
    const container = document.getElementById('sidebarCartItems');
    const footerEl  = document.getElementById('sidebarCartFooter');
    if (!container || !footerEl) return;

    let cart = JSON.parse(localStorage.getItem('freshcart') || '[]');
    container.innerHTML = '';

    if (cart.length === 0) {
        container.innerHTML = `
            <div style="text-align:center;padding:50px 20px;color:var(--text-muted);">
                <i class="fa-solid fa-cart-shopping" style="font-size:3rem;margin-bottom:16px;color:var(--border);display:block;"></i>
                <p style="font-weight:700;color:var(--text-heading);margin-bottom:8px;">Your cart is empty</p>
                <p style="font-size:0.85rem;">Add some fresh products to get started!</p>
            </div>`;
        footerEl.innerHTML = `
            <a href="products.html" class="btn btn-primary" style="width:100%;justify-content:center;">
                <i class="fa-solid fa-store"></i> Browse Products
            </a>`;
        return;
    }

    let total = 0;
    cart.forEach(item => {
        total += item.price * item.quantity;
        const div = document.createElement('div');
        div.className = 'cart-item';
        const unitType   = item.unit || 'kg';
        const unitSuffix = (typeof unitSuffixes !== 'undefined') ? (unitSuffixes[unitType] || 'KG') : unitType.toUpperCase();
        const step       = ['kg','litre','darjan'].includes(unitType) ? 0.5 : 1;

        div.innerHTML = `
            <img src="${item.image}" alt="${item.name}">
            <div class="cart-item-details">
                <div class="cart-item-title">${item.name}</div>
                <div style="font-size:0.75rem;color:var(--text-muted);margin-bottom:2px;">Rs. ${parseFloat(item.price).toFixed(2)} / ${unitSuffix}</div>
                <div class="cart-item-price">Rs. ${(item.price * item.quantity).toFixed(2)}</div>
                <div class="cart-qty-controls">
                    <button class="qty-btn" onclick="updateSidebarCartQty(${item.id}, -1)">−</button>
                    <div class="qty-input-wrapper sidebar-qty-wrapper">
                        <input type="number" value="${item.quantity}" min="0.1" step="${step}" class="qty-number-input sidebar-qty-input" onchange="updateSidebarCartInput(${item.id}, this.value)">
                        <span class="qty-unit-label">${unitSuffix}</span>
                    </div>
                    <button class="qty-btn" onclick="updateSidebarCartQty(${item.id}, 1)">+</button>
                    <button class="remove-item" title="Remove item" onclick="removeSidebarCartItem(${item.id})"><i class="fa-solid fa-trash-can"></i></button>
                </div>
            </div>
        `;
        container.appendChild(div);
    });

    const freeThreshold = 500;
    const remainingForFree = Math.max(0, freeThreshold - total);
    const progressPct = Math.min(100, Math.round((total / freeThreshold) * 100));
    const deliveryFee = total >= freeThreshold ? 0 : (total > 0 ? 50 : 0);
    const finalTotal  = total + deliveryFee;

    const progressBanner = `
        <div style="background:var(--surface);border:1px solid var(--border);border-radius:var(--radius-md);padding:10px 12px;margin-bottom:12px;font-size:0.8rem;">
            ${remainingForFree > 0
                ? `🚚 Add <strong>Rs. ${remainingForFree.toFixed(0)}</strong> more for <strong>FREE Delivery</strong>`
                : `🎉 You unlocked <strong>FREE Delivery!</strong>`}
            <div class="cart-delivery-track"><div class="cart-delivery-fill" style="width:${progressPct}%;"></div></div>
        </div>
    `;

    footerEl.innerHTML = `
        ${progressBanner}
        <div class="bill-summary">
            <div class="bill-row"><span>Subtotal (${cart.length} item${cart.length !== 1 ? 's' : ''})</span><span>Rs. ${total.toFixed(2)}</span></div>
            <div class="bill-row"><span>Delivery Fee</span><span>${deliveryFee === 0 ? '<strong style="color:var(--primary);">FREE</strong>' : 'Rs. ' + deliveryFee.toFixed(2)}</span></div>
            <div class="bill-total-row"><span>Total</span><span>Rs. ${finalTotal.toFixed(2)}</span></div>
        </div>
        <div style="display:flex;gap:8px;">
            <button class="btn btn-ghost btn-sm" onclick="clearSidebarCart()" title="Clear Cart" style="padding:12px 14px;border-radius:var(--radius-full);">
                <i class="fa-solid fa-trash-can"></i>
            </button>
            <button class="btn btn-primary" style="flex:1;" onclick="if(checkoutCheck(event)) window.location.href='checkout.html'">
                <i class="fa-solid fa-lock"></i> Checkout
            </button>
        </div>
    `;
};

window.clearSidebarCart = function() {
    if (!confirm('Clear all items from your cart?')) return;
    localStorage.setItem('freshcart', '[]');
    renderSidebarCart();
    updateGlobalCartCount();
    if (typeof renderCart === 'function') renderCart();
};

window.updateSidebarCartQty = function(id, direction) {
    let cart = JSON.parse(localStorage.getItem('freshcart') || '[]');
    const index = cart.findIndex(item => item.id === id);
    if (index >= 0) {
        const item = cart[index];
        const step = ['kg','litre','darjan'].includes(item.unit) ? 0.5 : 1;
        item.quantity = Math.round((item.quantity + direction * step) * 100) / 100;
        if (item.quantity <= 0) cart.splice(index, 1);
        localStorage.setItem('freshcart', JSON.stringify(cart));
        renderSidebarCart();
        updateGlobalCartCount();
    }
};

window.updateSidebarCartInput = function(id, newValue) {
    let cart = JSON.parse(localStorage.getItem('freshcart') || '[]');
    const index = cart.findIndex(item => item.id === id);
    if (index >= 0) {
        const parsed = parseFloat(newValue);
        if (isNaN(parsed) || parsed <= 0) {
            cart.splice(index, 1);
        } else {
            cart[index].quantity = Math.round(parsed * 100) / 100;
        }
        localStorage.setItem('freshcart', JSON.stringify(cart));
        renderSidebarCart();
        updateGlobalCartCount();
    }
};

window.removeSidebarCartItem = function(id) {
    let cart = JSON.parse(localStorage.getItem('freshcart') || '[]');
    cart = cart.filter(item => item.id !== id);
    localStorage.setItem('freshcart', JSON.stringify(cart));
    renderSidebarCart();
    updateGlobalCartCount();
};

/* ============================================================
   SCROLL REVEAL
   ============================================================ */
function initScrollReveal() {
    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('visible');
                observer.unobserve(entry.target);
            }
        });
    }, { threshold: 0.1 });

    document.querySelectorAll('.reveal').forEach(el => observer.observe(el));
}


/* ============================================================
   TOASTS, QUICK VIEW, WISHLIST & POLICY MODALS
   ============================================================ */
window.showToast = function(message, type = 'success') {
    let container = document.getElementById('fcToastContainer');
    if (!container) {
        container = document.createElement('div');
        container.id = 'fcToastContainer';
        container.className = 'fc-toast-container';
        document.body.appendChild(container);
    }
    const toast = document.createElement('div');
    toast.className = `fc-toast ${type}`;
    const icon = type === 'error' ? 'fa-circle-exclamation' : (type === 'info' ? 'fa-circle-info' : 'fa-circle-check');
    const color = type === 'error' ? '#ef4444' : (type === 'info' ? '#3b82f6' : 'var(--primary)');
    toast.innerHTML = `<i class="fa-solid ${icon}" style="color:${color};font-size:1.1rem;"></i><span>${message}</span>`;
    container.appendChild(toast);
    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateX(20px)';
        toast.style.transition = 'all 0.25s ease';
        setTimeout(() => toast.remove(), 250);
    }, 3200);
};

window.toggleWishlist = function(productId, btn) {
    let wishlist = JSON.parse(localStorage.getItem('freshcart_wishlist') || '[]');
    const idx = wishlist.indexOf(productId);
    let added = false;
    if (idx >= 0) {
        wishlist.splice(idx, 1);
    } else {
        wishlist.push(productId);
        added = true;
    }
    localStorage.setItem('freshcart_wishlist', JSON.stringify(wishlist));
    if (btn) {
        btn.classList.toggle('wished', added);
        btn.innerHTML = `<i class="fa-${added ? 'solid' : 'regular'} fa-heart"></i>`;
    }
    showToast(added ? 'Added to your wishlist!' : 'Removed from wishlist.', added ? 'success' : 'info');
};

window.openQuickView = function(productId) {
    const list = (typeof products !== 'undefined' && Array.isArray(products)) ? products : [];
    const item = list.find(p => p.id === productId);
    if (!item) return;

    let modal = document.getElementById('fcQuickViewModal');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'fcQuickViewModal';
        modal.className = 'fc-modal-backdrop';
        modal.addEventListener('click', e => { if (e.target === modal) modal.classList.remove('active'); });
        document.body.appendChild(modal);
    }

    const unitType = item.unit || 'kg';
    const unitSuffix = (typeof unitSuffixes !== 'undefined') ? (unitSuffixes[unitType] || 'KG') : unitType.toUpperCase();
    const isDecimal = ['kg', 'litre', 'darjan'].includes(unitType);
    const step = isDecimal ? 0.5 : 1;
    const defVal = isDecimal ? 0.5 : 1;

    modal.innerHTML = `
        <div class="fc-modal-card">
            <button type="button" onclick="document.getElementById('fcQuickViewModal').classList.remove('active')" style="position:absolute;top:14px;right:14px;z-index:2;width:36px;height:36px;border-radius:50%;border:1px solid var(--border);background:var(--surface);color:var(--text-heading);cursor:pointer;display:flex;align-items:center;justify-content:center;">
                <i class="fa-solid fa-xmark"></i>
            </button>
            <div class="qv-grid">
                <div style="background:var(--surface-2);display:flex;align-items:center;justify-content:center;padding:24px;">
                    <img src="${item.image}" alt="${item.name}" style="width:100%;max-height:280px;object-fit:cover;border-radius:var(--radius-lg);">
                </div>
                <div style="padding:28px;display:flex;flex-direction:column;justify-content:center;">
                    <span class="badge badge-green" style="align-self:flex-start;margin-bottom:10px;text-transform:capitalize;">${item.category}</span>
                    <h2 style="font-size:1.5rem;margin-bottom:8px;font-family:var(--font-heading);">${item.name}</h2>
                    <div style="font-size:1.5rem;font-weight:800;color:var(--primary-dark);margin-bottom:12px;">
                        Rs. ${parseFloat(item.price).toFixed(2)} <span style="font-size:0.85rem;color:var(--text-muted);font-weight:500;">/ ${unitSuffix}</span>
                    </div>
                    <p style="font-size:0.88rem;color:var(--text-muted);margin-bottom:20px;line-height:1.6;">
                        Farm-fresh ${item.name.toLowerCase()} sourced from trusted local Nepali farms & suppliers. Same-day delivery in Kathmandu Valley.
                    </p>
                    <div style="display:flex;align-items:center;gap:12px;margin-bottom:20px;">
                        <button type="button" class="qty-btn" onclick="const i=document.getElementById('qvQtyInput');i.value=Math.max(0.1,Math.round((parseFloat(i.value)-${step})*100)/100);">−</button>
                        <div class="qty-input-wrapper">
                            <input type="number" id="qvQtyInput" value="${defVal}" min="0.1" step="${step}" class="qty-number-input">
                            <span class="qty-unit-label">${unitSuffix}</span>
                        </div>
                        <button type="button" class="qty-btn" onclick="const i=document.getElementById('qvQtyInput');i.value=Math.round((parseFloat(i.value)+${step})*100)/100;">+</button>
                    </div>
                    <button type="button" class="btn btn-primary" style="width:100%;" onclick="addQuickViewToCart(${item.id})">
                        <i class="fa-solid fa-cart-plus"></i> Add to Cart
                    </button>
                </div>
            </div>
        </div>
    `;
    modal.classList.add('active');
};

// Brevo Abandoned Cart Email Automation Watcher
(function initAbandonedCartWatcher() {
    if (window.location.pathname.includes('checkout') || window.location.pathname.includes('admin')) return;
    let idleTimer = null;
    const IDLE_MS = 120000; // 2 minutes

    function dispatchAbandonedCart(useBeacon = false) {
        if (sessionStorage.getItem('freshcart_abandoned_sent')) return;
        const cart = JSON.parse(localStorage.getItem('freshcart') || '[]');
        if (!cart.length) return;
        let sessionEmail = null;
        let sessionName = 'Valued Customer';
        try {
            const s = JSON.parse(localStorage.getItem('freshcart_session') || 'null');
            sessionEmail = s?.user?.email || null;
            sessionName = s?.user?.user_metadata?.full_name || sessionEmail?.split('@')[0] || sessionName;
        } catch (e) {}
        if (!sessionEmail) return;
        sessionStorage.setItem('freshcart_abandoned_sent', '1');
        if (useBeacon && navigator.sendBeacon) {
            const blob = new Blob([JSON.stringify({
                type: 'abandoned_cart',
                to: sessionEmail,
                name: sessionName,
                order: { items: cart, coupon_code: 'FRESH15' }
            })], { type: 'application/json' });
            navigator.sendBeacon('/api/send-email', blob);
        } else if (typeof window.sendAbandonedCartEmail === 'function') {
            window.sendAbandonedCartEmail(cart, sessionEmail, sessionName);
        }
    }

    function scheduleCheck() {
        clearTimeout(idleTimer);
        idleTimer = setTimeout(() => dispatchAbandonedCart(false), IDLE_MS);
    }

    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') {
            dispatchAbandonedCart(true);
        }
    });

    ['mousemove', 'keydown', 'click', 'scroll'].forEach(evt => {
        document.addEventListener(evt, scheduleCheck, { passive: true });
    });
    document.addEventListener('DOMContentLoaded', scheduleCheck);
})();

window.addQuickViewToCart = function(productId) {
    const list = (typeof products !== 'undefined' && Array.isArray(products)) ? products : [];
    const product = list.find(p => p.id === productId);
    if (!product) return;
    const qty = parseFloat(document.getElementById('qvQtyInput')?.value) || 1;
    let cart = JSON.parse(localStorage.getItem('freshcart') || '[]');
    const idx = cart.findIndex(i => i.id === productId);
    if (idx >= 0) {
        cart[idx].quantity = Math.round((cart[idx].quantity + qty) * 100) / 100;
        cart[idx].unit = product.unit || 'kg';
    } else {
        cart.push({ ...product, quantity: qty, unit: product.unit || 'kg' });
    }
    localStorage.setItem('freshcart', JSON.stringify(cart));
    updateGlobalCartCount();
    document.getElementById('fcQuickViewModal')?.classList.remove('active');
    showToast(`Added ${product.name} to cart!`, 'success');
};

window.openPolicyModal = function(type) {
    const policies = {
        privacy: {
            title: 'Privacy Policy',
            body: 'FreshCart Nepal respects your privacy. We collect only the details needed to deliver your groceries (name, email, phone, and delivery address) and send order updates via Brevo. We never sell your data to third parties.'
        },
        terms: {
            title: 'Terms of Service',
            body: 'Orders placed before 2:00 PM in Kathmandu Valley qualify for same-day delivery. Free delivery applies automatically on orders of Rs. 500 or above. First-order welcome coupons apply once per customer.'
        },
        refund: {
            title: 'Refund & Return Policy',
            body: 'If any fresh produce or grocery item arrives damaged or below quality standards, contact us at +977 98-0000-0000 or support@freshcart.com.np within 24 hours for an instant replacement or full refund.'
        }
    };
    const p = policies[type] || policies.privacy;
    let modal = document.getElementById('fcPolicyModal');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'fcPolicyModal';
        modal.className = 'fc-modal-backdrop';
        modal.addEventListener('click', e => { if (e.target === modal) modal.classList.remove('active'); });
        document.body.appendChild(modal);
    }
    modal.innerHTML = `
        <div class="fc-modal-card" style="max-width:500px;padding:28px;">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
                <h2 style="font-size:1.3rem;font-family:var(--font-heading);">${p.title}</h2>
                <button type="button" onclick="document.getElementById('fcPolicyModal').classList.remove('active')" style="width:34px;height:34px;border-radius:50%;border:1px solid var(--border);background:var(--surface-2);cursor:pointer;">
                    <i class="fa-solid fa-xmark"></i>
                </button>
            </div>
            <p style="font-size:0.92rem;color:var(--text-body);line-height:1.7;margin-bottom:20px;">${p.body}</p>
            <button type="button" class="btn btn-primary btn-sm" onclick="document.getElementById('fcPolicyModal').classList.remove('active')">Got It</button>
        </div>
    `;
    modal.classList.add('active');
};

// Brevo Abandoned Cart Email Automation Watcher
(function initAbandonedCartWatcher() {
    if (window.location.pathname.includes('checkout') || window.location.pathname.includes('admin')) return;
    let idleTimer = null;
    const IDLE_MS = 120000; // 2 minutes

    function dispatchAbandonedCart(useBeacon = false) {
        if (sessionStorage.getItem('freshcart_abandoned_sent')) return;
        const cart = JSON.parse(localStorage.getItem('freshcart') || '[]');
        if (!cart.length) return;
        let sessionEmail = null;
        let sessionName = 'Valued Customer';
        try {
            const s = JSON.parse(localStorage.getItem('freshcart_session') || 'null');
            sessionEmail = s?.user?.email || null;
            sessionName = s?.user?.user_metadata?.full_name || sessionEmail?.split('@')[0] || sessionName;
        } catch (e) {}
        if (!sessionEmail) return;
        sessionStorage.setItem('freshcart_abandoned_sent', '1');
        if (useBeacon && navigator.sendBeacon) {
            const blob = new Blob([JSON.stringify({
                type: 'abandoned_cart',
                to: sessionEmail,
                name: sessionName,
                order: { items: cart, coupon_code: 'FRESH15' }
            })], { type: 'application/json' });
            navigator.sendBeacon('/api/send-email', blob);
        } else if (typeof window.sendAbandonedCartEmail === 'function') {
            window.sendAbandonedCartEmail(cart, sessionEmail, sessionName);
        }
    }

    function scheduleCheck() {
        clearTimeout(idleTimer);
        idleTimer = setTimeout(() => dispatchAbandonedCart(false), IDLE_MS);
    }

    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') {
            dispatchAbandonedCart(true);
        }
    });

    ['mousemove', 'keydown', 'click', 'scroll'].forEach(evt => {
        document.addEventListener(evt, scheduleCheck, { passive: true });
    });
    document.addEventListener('DOMContentLoaded', scheduleCheck);
})();
