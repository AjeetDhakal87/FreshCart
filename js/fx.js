/* ============================================================
   FreshCart FX — motion layer (2026-12-17)
   1. Fly-and-drop: the product picture jumps up, flies over to the cart
      and drops into it; the cart catches it and bounces.
   2. Login page motion.
   Loaded after products.js + main.js. Safe if anything is missing.
   ============================================================ */
(function () {
  'use strict';
  // The owner wants the cart animation for everyone, so it is not switched off
  // by the "reduce motion" setting; it is only made a little shorter there.
  const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const getProducts = () => (typeof products !== 'undefined' && Array.isArray(products)) ? products : [];

  /* ---------- 1. Fly and drop into the cart ---------- */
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

  function catchInCart(el) {
    if (!el) return;
    el.classList.remove('fx-cart-catch'); void el.offsetWidth; el.classList.add('fx-cart-catch');
    if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
    const plus = document.createElement('span');
    plus.className = 'fx-plus-one'; plus.textContent = '+1';
    el.appendChild(plus);
    const ring = document.createElement('span');
    ring.className = 'fx-cart-ring';
    el.appendChild(ring);
    setTimeout(() => { plus.remove(); ring.remove(); el.classList.remove('fx-cart-catch'); }, 900);
  }

  window.fxFlyToCart = function (src, fromRect) {
    const target = cartTarget();
    if (!target || !fromRect) { catchInCart(target); return; }
    const to = target.getBoundingClientRect();
    const size = Math.max(56, Math.min(110, Math.min(fromRect.width, fromRect.height) * 0.6));
    const sx = fromRect.left + fromRect.width / 2, sy = fromRect.top + fromRect.height / 2;
    const tx = to.left + to.width / 2, ty = to.top + to.height / 2;
    const ghost = document.createElement('div');
    ghost.className = 'fx-fly';
    ghost.style.width = ghost.style.height = size + 'px';
    ghost.style.left = (sx - size / 2) + 'px';
    ghost.style.top = (sy - size / 2) + 'px';
    if (src) ghost.style.backgroundImage = `url("${String(src).replace(/"/g, '%22')}")`;
    else ghost.innerHTML = '<i class="fa-solid fa-basket-shopping"></i>';
    document.body.appendChild(ghost);

    const dx = tx - sx, dy = ty - sy;
    const hoverY = dy - 70;                         // point just above the cart
    const peak = Math.min(-60, Math.min(0, hoverY) - 90); // top of the arc
    const t = (x, y, s, r) => `translate(${x}px, ${y}px) scale(${s}) rotate(${r}deg)`;
    const anim = ghost.animate([
      { transform: t(0, 0, 1, 0), opacity: 1, offset: 0, easing: 'cubic-bezier(.3,1.6,.6,1)' },
      { transform: t(0, -26, 1.12, -6), opacity: 1, offset: 0.14, easing: 'cubic-bezier(.4,0,.6,1)' },   // jump up
      { transform: t(dx * 0.5, peak, 0.8, 8), opacity: 1, offset: 0.48, easing: 'cubic-bezier(.3,0,.5,1)' }, // fly over
      { transform: t(dx, hoverY, 0.55, 0), opacity: 1, offset: 0.72, easing: 'cubic-bezier(.55,0,1,.45)' },   // hang above cart
      { transform: t(dx, dy, 0.18, 0), opacity: 0.85, offset: 1 }                                              // drop in
    ], { duration: reduceMotion ? 650 : 1050, fill: 'forwards' });
    // shadow on the cart grows while the item falls
    setTimeout(() => target.classList.add('fx-cart-open'), (reduceMotion ? 650 : 1050) * 0.7);
    anim.onfinish = () => { ghost.remove(); target.classList.remove('fx-cart-open'); catchInCart(target); };
  };

  function imageFromEvent(ev) {
    const btn = ev && (ev.currentTarget && ev.currentTarget.nodeType === 1 ? ev.currentTarget : ev.target);
    if (!btn || !btn.closest) return null;
    const card = btn.closest('.product-card, .modal-content, .quick-view-content, .qv-content, [data-product-id]');
    const img = card && card.querySelector('img');
    if (img && img.getBoundingClientRect().width > 0) return { src: img.currentSrc || img.src, rect: img.getBoundingClientRect() };
    return { src: null, rect: btn.getBoundingClientRect() };
  }

  function wrap(name) {
    const original = window[name];
    if (typeof original !== 'function' || original.__fx) return;
    const wrapped = function (productId, ev) {
      const origin = imageFromEvent(ev || window.event);
      const before = (JSON.parse(localStorage.getItem('freshcart') || '[]') || []).length;
      const result = original.apply(this, arguments);
      const p = getProducts().find(x => x.id === productId);
      const src = (origin && origin.src) || (p && p.image);
      const rect = origin ? origin.rect : null;
      // only fly if something was actually added (e.g. not when out of stock / invalid)
      const after = (JSON.parse(localStorage.getItem('freshcart') || '[]') || []).length;
      if (rect && (after >= before)) window.fxFlyToCart(src, rect);
      return result;
    };
    wrapped.__fx = true;
    window[name] = wrapped;
  }
  function wrapAddToCart() { wrap('addToCart'); wrap('addQuickViewToCart'); }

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
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  window.addEventListener('load', wrapAddToCart); // in case addToCart is defined by a later script
})();
