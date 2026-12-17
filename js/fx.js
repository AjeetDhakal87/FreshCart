/* ============================================================
   FreshCart FX — motion layer (2026-12-17)
   1. Fly-to-cart animation for every "Add to cart"
   2. "Today's Picks" interactive shelf on the home page
      (products turn toward you on hover/tap; click opens a detail card)
   Loaded after products.js + main.js. Safe if anything is missing.
   ============================================================ */
(function () {
  'use strict';
  const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const getProducts = () => (typeof products !== 'undefined' && Array.isArray(products)) ? products : [];
  const money = n => 'Rs. ' + Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });
  const suffix = u => (window.unitSuffixes && window.unitSuffixes[u || 'kg']) || 'KG';

  /* ---------- 1. Fly to cart ---------- */
  function cartTarget() {
    const ids = ['openCartBtn', 'floatingCartBtn', 'mobileBottomCartBtn'];
    const els = ids.map(id => document.getElementById(id))
      .concat([document.getElementById('globalCartCount'), document.getElementById('floatingCartCount'), document.getElementById('mobileBottomCartCount')].map(e => e && e.parentElement))
      .filter(Boolean);
    for (const el of els) {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight) return el;
    }
    return els[0] || null;
  }

  function bumpCart(el) {
    if (!el) return;
    el.classList.remove('fx-cart-bump'); void el.offsetWidth; el.classList.add('fx-cart-bump');
    const plus = document.createElement('span');
    plus.className = 'fx-plus-one'; plus.textContent = '+1';
    el.style.position = el.style.position || (getComputedStyle(el).position === 'static' ? 'relative' : '');
    el.appendChild(plus);
    setTimeout(() => plus.remove(), 900);
  }

  window.fxFlyToCart = function (src, fromRect) {
    const target = cartTarget();
    if (!target || !fromRect) { bumpCart(target); return; }
    if (reduceMotion) { bumpCart(target); return; }
    const to = target.getBoundingClientRect();
    const size = Math.max(46, Math.min(90, fromRect.width * 0.45));
    const ghost = document.createElement('div');
    ghost.className = 'fx-fly';
    ghost.style.width = ghost.style.height = size + 'px';
    ghost.style.left = (fromRect.left + fromRect.width / 2 - size / 2) + 'px';
    ghost.style.top = (fromRect.top + fromRect.height / 2 - size / 2) + 'px';
    if (src) ghost.style.backgroundImage = `url("${String(src).replace(/"/g, '%22')}")`;
    else ghost.innerHTML = '<i class="fa-solid fa-basket-shopping"></i>';
    document.body.appendChild(ghost);
    const dx = (to.left + to.width / 2) - (fromRect.left + fromRect.width / 2);
    const dy = (to.top + to.height / 2) - (fromRect.top + fromRect.height / 2);
    const lift = Math.min(-80, dy * 0.35 - 120);
    const anim = ghost.animate([
      { transform: 'translate(0,0) scale(1) rotate(0deg)', opacity: 1, offset: 0 },
      { transform: `translate(${dx * 0.45}px, ${lift}px) scale(0.85) rotate(-12deg)`, opacity: 1, offset: 0.45 },
      { transform: `translate(${dx}px, ${dy}px) scale(0.18) rotate(8deg)`, opacity: 0.6, offset: 1 }
    ], { duration: 820, easing: 'cubic-bezier(.45,.05,.35,1)' });
    anim.onfinish = () => { ghost.remove(); bumpCart(target); };
  };

  function imageFromEvent(ev) {
    const btn = ev && (ev.currentTarget && ev.currentTarget.nodeType === 1 ? ev.currentTarget : ev.target);
    if (!btn || !btn.closest) return null;
    const card = btn.closest('.product-card, .fx-shelf-item, .fx-modal-card, .quick-view-content, .qv-content, .modal-content, [data-product-id]');
    const img = card && card.querySelector('img');
    if (img && img.getBoundingClientRect().width > 0) return { src: img.currentSrc || img.src, rect: img.getBoundingClientRect() };
    return { src: null, rect: btn.getBoundingClientRect() };
  }

  function wrapAddToCart() {
    if (typeof window.addToCart !== 'function' || window.addToCart.__fx) return;
    const original = window.addToCart;
    const wrapped = function (productId, ev) {
      const origin = imageFromEvent(ev || window.event);
      const result = original.apply(this, arguments);
      const p = getProducts().find(x => x.id === productId);
      if (origin) window.fxFlyToCart((origin.src) || (p && p.image), origin.rect);
      return result;
    };
    wrapped.__fx = true;
    window.addToCart = wrapped;
  }

  /* ---------- 2. Today's Picks shelf ---------- */
  const PACKAGED = ['grains', 'snacks', 'beverages', 'household', 'pulses', 'spices', 'dairy'];
  function pickFeatured() {
    const all = getProducts();
    const flagged = all.filter(p => p.is_featured === true || p.is_featured === 'true');
    if (flagged.length) return flagged.slice(0, 12);
    const packaged = all.filter(p => p.unit === 'pack' || p.unit === 'litre' || PACKAGED.includes(p.category));
    // stable "daily" rotation so the shelf changes each day
    const day = Math.floor(Date.now() / 864e5);
    return packaged.map((p, i) => ({ p, k: (p.id * 9301 + day * 49297) % 233280 }))
      .sort((a, b) => a.k - b.k).slice(0, 10).map(x => x.p);
  }

  function fmtDate(d) {
    if (!d) return null;
    const dt = new Date(d);
    return isNaN(dt) ? null : dt.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  }

  function buildShelf() {
    if (document.getElementById('fxShelf')) return;
    const anchor = document.getElementById('featuredProductGrid');
    const items = pickFeatured();
    if (!anchor || !items.length) return;
    const section = document.createElement('section');
    section.className = 'home-section fx-shelf-section';
    section.id = 'fxShelf';
    section.innerHTML = `
      <div class="section-header" style="flex-wrap:wrap;gap:14px;">
        <div>
          <div class="section-label"><i class="fa-solid fa-store"></i> Fresh on the shelf</div>
          <h2 class="section-title">Today's Picks</h2>
          <p class="fx-shelf-hint">Hover or tap a product to turn it around · click for details</p>
        </div>
        <div class="fx-shelf-nav">
          <button type="button" class="fx-shelf-arrow" data-dir="-1" aria-label="Scroll left"><i class="fa-solid fa-chevron-left"></i></button>
          <button type="button" class="fx-shelf-arrow" data-dir="1" aria-label="Scroll right"><i class="fa-solid fa-chevron-right"></i></button>
        </div>
      </div>
      <div class="fx-shelf">
        <div class="fx-shelf-track" role="list">
          ${items.map((p, i) => `
            <button type="button" class="fx-shelf-item" role="listitem" data-id="${esc(p.id)}" style="--i:${i}" aria-label="${esc(p.name)}, ${esc(money(p.price))}">
              <span class="fx-box">
                <span class="fx-box-front"><img src="${esc(p.image)}" alt="${esc(p.name)}" loading="lazy" decoding="async"></span>
                <span class="fx-box-shine"></span>
              </span>
              <span class="fx-shelf-name">${esc(p.name)}</span>
              <span class="fx-shelf-price">${esc(money(p.price))} <small>/ ${esc(suffix(p.unit))}</small></span>
            </button>`).join('')}
        </div>
        <div class="fx-shelf-rail" aria-hidden="true"></div>
      </div>`;
    const featuredSection = anchor.closest('section');
    featuredSection.parentNode.insertBefore(section, featuredSection);

    const track = section.querySelector('.fx-shelf-track');
    section.querySelectorAll('.fx-shelf-arrow').forEach(b => b.addEventListener('click', () =>
      track.scrollBy({ left: Number(b.dataset.dir) * track.clientWidth * 0.8, behavior: reduceMotion ? 'auto' : 'smooth' })));

    const isTouch = window.matchMedia('(hover: none)').matches;
    track.addEventListener('click', e => {
      const item = e.target.closest('.fx-shelf-item');
      if (!item) return;
      if (isTouch && !item.classList.contains('is-turned')) {   // first tap turns it, second tap opens
        track.querySelectorAll('.is-turned').forEach(x => x.classList.remove('is-turned'));
        item.classList.add('is-turned');
        return;
      }
      openCard(Number(item.dataset.id), item);
    });
    // subtle tilt that follows the pointer (desktop)
    if (!isTouch && !reduceMotion) {
      track.addEventListener('pointermove', e => {
        const item = e.target.closest('.fx-shelf-item'); if (!item) return;
        const r = item.getBoundingClientRect();
        item.style.setProperty('--rx', (((e.clientY - r.top) / r.height) - 0.5) * -10 + 'deg');
        item.style.setProperty('--ry', (((e.clientX - r.left) / r.width) - 0.5) * 14 + 'deg');
      });
      track.addEventListener('pointerleave', () => track.querySelectorAll('.fx-shelf-item').forEach(i => { i.style.removeProperty('--rx'); i.style.removeProperty('--ry'); }), true);
    }
    requestAnimationFrame(() => section.classList.add('is-in'));
  }

  function addFromCard(p, qty, btn) {
    const cart = JSON.parse(localStorage.getItem('freshcart') || '[]');
    const i = cart.findIndex(it => it.id === p.id);
    if (i >= 0) cart[i].quantity = Math.round((cart[i].quantity + qty) * 100) / 100;
    else cart.push({ id: p.id, name: p.name, category: p.category, price: p.price, unit: p.unit || 'kg', image: p.image, quantity: qty });
    localStorage.setItem('freshcart', JSON.stringify(cart));
    if (typeof window.updateGlobalCartCount === 'function') window.updateGlobalCartCount();
    if (typeof window.updateDeliveryProgressBar === 'function') window.updateDeliveryProgressBar();
    const img = btn.closest('.fx-modal-card').querySelector('img');
    window.fxFlyToCart(p.image, (img || btn).getBoundingClientRect());
    if (typeof window.showToast === 'function') window.showToast(`${p.name} added to cart`, 'success');
  }

  function openCard(id, fromEl) {
    const p = getProducts().find(x => x.id === id);
    if (!p) return;
    const step = (p.unit === 'kg' || p.unit === 'litre') ? 0.5 : 1;
    const mfg = fmtDate(p.mfg_date), exp = fmtDate(p.expiry_date);
    const wrap = document.createElement('div');
    wrap.className = 'fx-modal';
    wrap.setAttribute('role', 'dialog'); wrap.setAttribute('aria-modal', 'true'); wrap.setAttribute('aria-label', p.name);
    wrap.innerHTML = `
      <div class="fx-modal-card">
        <button type="button" class="fx-modal-close" aria-label="Close"><i class="fa-solid fa-xmark"></i></button>
        <div class="fx-modal-img"><img src="${esc(p.image)}" alt="${esc(p.name)}"></div>
        <div class="fx-modal-body">
          <span class="fx-modal-cat">${esc(p.category || '')}</span>
          <h3>${esc(p.name)}</h3>
          <div class="fx-modal-price">${esc(money(p.price))} <small>/ ${esc(suffix(p.unit))}</small></div>
          <div class="fx-modal-dates">
            <div><i class="fa-solid fa-industry"></i><span>Manufactured</span><b>${esc(mfg || 'See pack')}</b></div>
            <div><i class="fa-solid fa-hourglass-end"></i><span>Best before</span><b>${esc(exp || 'See pack')}</b></div>
          </div>
          <div class="fx-modal-actions">
            <div class="fx-qty"><button type="button" data-q="-1" aria-label="Less">−</button><input type="number" value="1" min="${step}" step="${step}" aria-label="Quantity"><button type="button" data-q="1" aria-label="More">+</button></div>
            <button type="button" class="btn btn-primary fx-add"><i class="fa-solid fa-cart-plus"></i> Add to cart</button>
          </div>
        </div>
      </div>`;
    document.body.appendChild(wrap);
    document.body.classList.add('fx-modal-open');
    const card = wrap.querySelector('.fx-modal-card');
    if (fromEl && !reduceMotion) {
      const a = fromEl.getBoundingClientRect(), b = card.getBoundingClientRect();
      card.animate([
        { transform: `translate(${a.left + a.width / 2 - (b.left + b.width / 2)}px, ${a.top + a.height / 2 - (b.top + b.height / 2)}px) scale(${Math.max(0.2, a.width / b.width)}) rotateY(-35deg)`, opacity: 0.2 },
        { transform: 'none', opacity: 1 }
      ], { duration: 420, easing: 'cubic-bezier(.2,.8,.2,1)' });
    }
    const input = wrap.querySelector('input');
    const close = () => { document.removeEventListener('keydown', onKey); wrap.classList.add('is-out'); document.body.classList.remove('fx-modal-open'); setTimeout(() => wrap.remove(), 220); };
    const onKey = e => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    wrap.addEventListener('click', e => {
      if (e.target === wrap || e.target.closest('.fx-modal-close')) return close();
      const q = e.target.closest('[data-q]');
      if (q) { const v = Math.max(step, Math.round(((parseFloat(input.value) || 0) + Number(q.dataset.q) * step) * 100) / 100); input.value = v; return; }
      const add = e.target.closest('.fx-add');
      if (add) { addFromCard(p, Math.max(step, parseFloat(input.value) || step), add); setTimeout(close, 450); }
    });
    wrap.querySelector('.fx-add').focus();
  }


  /* ---------- 3. Login page motion ---------- */
  function initLogin() {
    const wrap = document.querySelector('.auth-split-wrapper');
    if (!wrap) return;
    document.body.classList.add('fx-login');
    // floating produce in the showcase panel
    const show = document.querySelector('.auth-showcase');
    if (show && !reduceMotion) {
      const layer = document.createElement('div');
      layer.className = 'fx-floaters'; layer.setAttribute('aria-hidden', 'true');
      const items = ['🥕', '🍎', '🥦', '🍋', '🍇', '🥛', '🍅', '🥑', '🍌', '🌽', '🍓', '🧅'];
      items.forEach((e, i) => {
        const s = document.createElement('span');
        s.textContent = e;
        s.style.left = (5 + (i * 83) % 90) + '%';
        s.style.fontSize = (1.2 + (i % 4) * 0.45) + 'rem';
        s.style.animationDuration = (9 + (i % 5) * 2.3) + 's';
        s.style.animationDelay = (-i * 1.7) + 's';
        layer.appendChild(s);
      });
      show.prepend(layer);
    }
    // ripple on buttons
    document.addEventListener('pointerdown', e => {
      const b = e.target.closest('.auth-split-card .btn, .auth-tabs button');
      if (!b || reduceMotion) return;
      const r = b.getBoundingClientRect(), d = Math.max(r.width, r.height) * 2;
      const rip = document.createElement('span');
      rip.className = 'fx-ripple';
      rip.style.cssText = `width:${d}px;height:${d}px;left:${e.clientX - r.left - d / 2}px;top:${e.clientY - r.top - d / 2}px`;
      if (getComputedStyle(b).position === 'static') b.style.position = 'relative';
      b.style.overflow = 'hidden';
      b.appendChild(rip); setTimeout(() => rip.remove(), 650);
    });
    // shake on error, leaf burst on success
    const watch = (id, fn) => {
      const el = document.getElementById(id); if (!el) return;
      let shown = false;
      new MutationObserver(() => {
        const vis = el.style.display !== 'none' && el.offsetParent !== null && el.textContent.trim().length > 0;
        if (vis && !shown) fn(el);
        shown = vis;
      }).observe(el, { attributes: true, childList: true, subtree: true, characterData: true });
    };
    watch('errorAlert', () => {
      const card = document.querySelector('.auth-panel-right');
      if (card && !reduceMotion) { card.classList.remove('fx-shake'); void card.offsetWidth; card.classList.add('fx-shake'); }
    });
    watch('successAlert', el => {
      if (reduceMotion) return;
      const r = el.getBoundingClientRect();
      for (let i = 0; i < 22; i++) {
        const leaf = document.createElement('span');
        leaf.className = 'fx-leaf'; leaf.textContent = ['🍃', '🌿', '✨', '🥬'][i % 4];
        leaf.style.left = (r.left + r.width / 2) + 'px'; leaf.style.top = (r.top + r.height / 2) + 'px';
        document.body.appendChild(leaf);
        const a = (Math.PI * 2 * i) / 22, dist = 90 + Math.random() * 110;
        leaf.animate([{ transform: 'translate(-50%,-50%) scale(.4)', opacity: 1 },
          { transform: `translate(calc(-50% + ${Math.cos(a) * dist}px), calc(-50% + ${Math.sin(a) * dist + 60}px)) rotate(${Math.random() * 360}deg) scale(1)`, opacity: 0 }],
          { duration: 1100 + Math.random() * 500, easing: 'cubic-bezier(.2,.7,.3,1)' }).onfinish = () => leaf.remove();
      }
    });
  }

  function init() {
    initLogin();
    wrapAddToCart();
    window.addEventListener('load', wrapAddToCart); // in case addToCart is defined by a later script
    if (!document.getElementById('featuredProductGrid')) return;
    // Products may still be loading from Supabase: build once they are there.
    let tries = 0;
    const wait = () => {
      const loaded = getProducts().length > 0;
      if (loaded && (tries > 6 || window.__fxProductsFresh)) return buildShelf();
      if (tries++ < 40) setTimeout(wait, 250); else if (loaded) buildShelf();
    };
    if (typeof window.fetchProductsFromDatabase === 'function' || typeof fetchProductsFromDatabase === 'function') {
      (window.fetchProductsFromDatabase || fetchProductsFromDatabase)().catch(() => {}).finally(() => { window.__fxProductsFresh = true; });
    }
    wait();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  window.addEventListener('load', wrapAddToCart);
})();
