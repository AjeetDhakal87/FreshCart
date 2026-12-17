/* ============================================================
   FreshCart Admin+ (2026-12-17)
   "Inventory & Freshness" view:
   - choose which products appear on the home page "Today's Picks" shelf
   - manufacture / expiry dates and stock per product
   - expiring-soon, expired and low-stock alerts
   - orders CSV export and a printable packing list for open orders
   Needs the optional columns from supabase/migrations/20261217_featured_and_dates.sql.
   Loaded after admin.js (uses allProducts, allOrders, showToast, loadAllDashboardData).
   ============================================================ */
(function () {
  'use strict';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const DAY = 864e5;
  const LOW_STOCK = 5;
  let invFilter = 'all';
  let invSearch = '';
  const today0 = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
  const daysLeft = d => d ? Math.round((new Date(d) - today0()) / DAY) : null;
  const prods = () => (typeof allProducts !== 'undefined' ? allProducts : []);
  const ords = () => (typeof allOrders !== 'undefined' ? allOrders : []);
  const toast = (m, t) => (typeof showToast === 'function' ? showToast(m, t) : alert(m));
  const MIGRATION_HINT = 'Database columns missing: run supabase/migrations/20261217_featured_and_dates.sql in the Supabase SQL editor once.';
  const isColumnError = err => /column|schema cache|is_featured|mfg_date|expiry_date|stock/i.test((err && (err.message || err.details)) || '');

  window.adminColumnsReady = function () {
    return prods().some(p => Object.prototype.hasOwnProperty.call(p, 'is_featured'));
  };

  function freshness(p) {
    const d = daysLeft(p.expiry_date);
    if (d === null) return { cls: 'none', label: 'No date' };
    if (d < 0) return { cls: 'expired', label: `Expired ${-d}d ago` };
    if (d <= 7) return { cls: 'soon', label: d === 0 ? 'Expires today' : `${d}d left` };
    return { cls: 'ok', label: `${d}d left` };
  }

  function stats() {
    const ps = prods();
    return {
      featured: ps.filter(p => p.is_featured).length,
      soon: ps.filter(p => { const d = daysLeft(p.expiry_date); return d !== null && d >= 0 && d <= 7; }).length,
      expired: ps.filter(p => { const d = daysLeft(p.expiry_date); return d !== null && d < 0; }).length,
      low: ps.filter(p => p.stock !== null && p.stock !== undefined && Number(p.stock) <= LOW_STOCK).length,
      open: ords().filter(o => ['Pending', 'Processing'].includes(o.status)).length
    };
  }

  window.renderInventoryView = function (container) {
    const s = stats();
    const ready = window.adminColumnsReady();
    container.innerHTML = `
      ${ready ? '' : `<div class="ap-banner"><i class="fa-solid fa-database"></i><div><b>One-time setup needed.</b> ${esc(MIGRATION_HINT)}<br><small>Until then the home page shows an automatic daily selection of packaged products.</small></div></div>`}
      <div class="ap-stats">
        ${card('fa-star', 'On Today\'s Picks', s.featured, 'featured', 'Products shown on the home page shelf')}
        ${card('fa-hourglass-half', 'Expiring ≤ 7 days', s.soon, 'soon', 'Sell first or discount')}
        ${card('fa-triangle-exclamation', 'Expired', s.expired, 'expired', 'Remove from sale')}
        ${card('fa-box-open', 'Low stock (≤ ' + LOW_STOCK + ')', s.low, 'low', 'Re-order soon')}
      </div>
      <div class="panel">
        <div class="panel-header">
          <h2 class="panel-title"><i class="fa-solid fa-warehouse"></i> Inventory & Freshness</h2>
          <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;">
            <input type="search" class="form-control" id="apSearch" placeholder="Search products..." value="${esc(invSearch)}" style="width:200px;padding:8px 12px;">
            <select id="apFilter" class="form-control" style="width:auto;padding:8px 12px;cursor:pointer;">
              ${[['all', 'All products'], ['featured', 'On Today\'s Picks'], ['soon', 'Expiring soon'], ['expired', 'Expired'], ['low', 'Low stock']]
                .map(([v, t]) => `<option value="${v}" ${invFilter === v ? 'selected' : ''}>${t}</option>`).join('')}
            </select>
            <button class="btn btn-outline btn-sm" onclick="apExportOrdersCSV()"><i class="fa-solid fa-file-csv"></i> Orders CSV</button>
            <button class="btn btn-primary btn-sm" onclick="apPrintPackingList()"><i class="fa-solid fa-print"></i> Packing list (${s.open})</button>
          </div>
        </div>
        <div class="table-responsive">
          <table class="admin-table ap-table">
            <thead><tr><th>Product</th><th>Today's Picks</th><th>Manufactured</th><th>Expiry</th><th>Stock</th><th style="text-align:right">Save</th></tr></thead>
            <tbody id="apRows"></tbody>
          </table>
        </div>
      </div>`;
    container.querySelector('#apSearch').addEventListener('input', e => { invSearch = e.target.value.toLowerCase(); renderRows(); });
    container.querySelector('#apFilter').addEventListener('change', e => { invFilter = e.target.value; renderRows(); });
    container.querySelectorAll('.ap-stat').forEach(c => c.addEventListener('click', () => {
      invFilter = c.dataset.filter; container.querySelector('#apFilter').value = invFilter; renderRows();
    }));
    renderRows();
  };

  function card(icon, label, n, filter, hint) {
    return `<button type="button" class="ap-stat ap-${filter}" data-filter="${filter}" title="${esc(hint)}">
      <i class="fa-solid ${icon}"></i><div><b>${n}</b><span>${esc(label)}</span></div></button>`;
  }

  function renderRows() {
    const body = document.getElementById('apRows');
    if (!body) return;
    let list = prods().slice();
    if (invSearch) list = list.filter(p => (p.name || '').toLowerCase().includes(invSearch) || (p.category || '').toLowerCase().includes(invSearch));
    list = list.filter(p => {
      const d = daysLeft(p.expiry_date);
      if (invFilter === 'featured') return !!p.is_featured;
      if (invFilter === 'soon') return d !== null && d >= 0 && d <= 7;
      if (invFilter === 'expired') return d !== null && d < 0;
      if (invFilter === 'low') return p.stock !== null && p.stock !== undefined && Number(p.stock) <= LOW_STOCK;
      return true;
    });
    if (!list.length) { body.innerHTML = '<tr><td colspan="6" style="text-align:center;padding:30px;color:var(--text-light)">Nothing here.</td></tr>'; return; }
    body.innerHTML = list.map(p => {
      const f = freshness(p);
      return `<tr data-id="${esc(p.id)}">
        <td><div class="ap-prod"><img src="${esc(p.image)}" alt="" loading="lazy"><div><b>${esc(p.name)}</b><small>${esc(p.category)} · Rs. ${esc(p.price)}</small></div></div></td>
        <td><button type="button" class="ap-star ${p.is_featured ? 'on' : ''}" aria-pressed="${p.is_featured ? 'true' : 'false'}" title="Show on Today's Picks"><i class="fa-${p.is_featured ? 'solid' : 'regular'} fa-star"></i></button></td>
        <td><input type="date" class="form-control ap-mfg" value="${esc((p.mfg_date || '').slice(0, 10))}"></td>
        <td><input type="date" class="form-control ap-exp" value="${esc((p.expiry_date || '').slice(0, 10))}"><span class="ap-chip ${f.cls}">${esc(f.label)}</span></td>
        <td><input type="number" min="0" step="1" class="form-control ap-stock" value="${p.stock == null ? '' : esc(p.stock)}" placeholder="—"></td>
        <td style="text-align:right"><button type="button" class="btn btn-primary btn-sm ap-save"><i class="fa-solid fa-floppy-disk"></i></button></td>
      </tr>`;
    }).join('');
    body.querySelectorAll('.ap-star').forEach(b => b.addEventListener('click', () => {
      const tr = b.closest('tr'); const on = !b.classList.contains('on');
      saveRow(tr, { is_featured: on });
    }));
    body.querySelectorAll('.ap-save').forEach(b => b.addEventListener('click', () => {
      const tr = b.closest('tr');
      const stockVal = tr.querySelector('.ap-stock').value;
      saveRow(tr, {
        mfg_date: tr.querySelector('.ap-mfg').value || null,
        expiry_date: tr.querySelector('.ap-exp').value || null,
        stock: stockVal === '' ? null : Math.max(0, parseInt(stockVal, 10) || 0)
      });
    }));
  }

  async function saveRow(tr, patch) {
    const id = Number(tr.dataset.id);
    if (patch.mfg_date && patch.expiry_date && patch.expiry_date < patch.mfg_date) { toast('Expiry date is before the manufacture date.', 'error'); return; }
    tr.classList.add('ap-saving');
    try {
      const { error } = await window.supabase.from('products').update(patch).eq('id', id);
      if (error) throw error;
      const p = prods().find(x => Number(x.id) === id);
      if (p) Object.assign(p, patch);
      toast('Saved.', 'success');
      const c = document.getElementById('dynamicViewContent');
      if (c) window.renderInventoryView(c);
    } catch (err) {
      console.error('Inventory save failed:', err);
      toast(isColumnError(err) ? MIGRATION_HINT : (err.message || 'Save failed'), 'error');
    } finally { tr.classList.remove('ap-saving'); }
  }

  const csvCell = v => {
    let s = String(v == null ? '' : v);
    if (/^[=+\-@]/.test(s)) s = "'" + s;           // stop spreadsheet formula injection
    return '"' + s.replace(/"/g, '""') + '"';
  };

  window.apExportOrdersCSV = function () {
    const head = ['Order ID', 'Date', 'Customer', 'Phone', 'Address', 'Status', 'Payment', 'Payment status', 'Subtotal', 'Discount', 'Delivery', 'Total'];
    const rows = ords().map(o => [o.id, o.created_at, o.full_name, o.phone, o.shipping_address, o.status, o.payment_method, o.payment_status, o.subtotal, o.discount_amount, o.delivery_fee, o.total]);
    const csv = [head, ...rows].map(r => r.map(csvCell).join(',')).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' }));
    a.download = `freshcart-orders-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a); a.click(); a.remove();
    toast(`Exported ${rows.length} orders.`, 'success');
  };

  function itemsOf(o) {
    let it = o.items;
    if (typeof it === 'string') { try { it = JSON.parse(it); } catch (e) { it = []; } }
    return Array.isArray(it) ? it : [];
  }

  window.apPrintPackingList = function () {
    const open = ords().filter(o => ['Pending', 'Processing'].includes(o.status));
    if (!open.length) { toast('No pending or processing orders to pack.', 'info'); return; }
    const label = (i) => (typeof getUnitLabel === 'function' ? getUnitLabel(i.unit, i.quantity) : `x${i.quantity}`);
    const totals = {};
    open.forEach(o => itemsOf(o).forEach(i => {
      const k = (i.name || 'Item') + '|' + (i.unit || '');
      totals[k] = totals[k] || { name: i.name, unit: i.unit, quantity: 0 };
      totals[k].quantity = Math.round((totals[k].quantity + Number(i.quantity || 0)) * 100) / 100;
    }));
    const w = window.open('', '_blank');
    if (!w) { toast('Allow pop-ups to print the packing list.', 'error'); return; }
    w.document.write(`<!doctype html><html><head><title>FreshCart packing list</title><style>
      body{font-family:Arial,sans-serif;margin:24px;color:#1f3326} h1{margin:0 0 4px} .muted{color:#6b7a70}
      table{width:100%;border-collapse:collapse;margin:10px 0 24px} th,td{border:1px solid #d5e2d8;padding:6px 8px;text-align:left;font-size:13px}
      th{background:#eef8ea} .order{page-break-inside:avoid;margin-bottom:18px} .box{display:inline-block;width:14px;height:14px;border:1.5px solid #333;vertical-align:middle}
    </style></head><body>
      <h1>FreshCart — Packing list</h1><div class="muted">${esc(new Date().toLocaleString())} · ${open.length} open orders</div>
      <h2>Pick totals</h2><table><tr><th></th><th>Item</th><th>Total quantity</th></tr>
      ${Object.values(totals).sort((a, b) => String(a.name).localeCompare(b.name)).map(t => `<tr><td><span class="box"></span></td><td>${esc(t.name)}</td><td>${esc(label(t))}</td></tr>`).join('')}</table>
      <h2>Orders</h2>
      ${open.map(o => `<div class="order"><b>#${esc(o.id)}</b> · ${esc(o.full_name || '')} · ${esc(o.phone || '')} · ${esc(o.status)}<br>
        <span class="muted">${esc(o.shipping_address || '')}</span>
        <table><tr><th></th><th>Item</th><th>Qty</th></tr>${itemsOf(o).map(i => `<tr><td><span class="box"></span></td><td>${esc(i.name)}</td><td>${esc(label(i))}</td></tr>`).join('')}</table></div>`).join('')}
      <script>window.onload=()=>window.print()<\/script></body></html>`);
    w.document.close();
  };

  // Product modal: extra fields (featured, dates, stock) are read by handleProductFormSubmit in admin.js
  window.apFillProductExtras = function (prod) {
    const set = (id, v) => { const el = document.getElementById(id); if (el) { if (el.type === 'checkbox') el.checked = !!v; else el.value = v == null ? '' : String(v).slice(0, 10); } };
    set('modalProdFeatured', prod && prod.is_featured);
    set('modalProdMfg', prod && prod.mfg_date);
    set('modalProdExpiry', prod && prod.expiry_date);
    const st = document.getElementById('modalProdStock'); if (st) st.value = prod && prod.stock != null ? prod.stock : '';
  };
  window.apReadProductExtras = function () {
    const g = id => document.getElementById(id);
    if (!g('modalProdFeatured')) return {};
    const stock = g('modalProdStock').value;
    return {
      is_featured: g('modalProdFeatured').checked,
      mfg_date: g('modalProdMfg').value || null,
      expiry_date: g('modalProdExpiry').value || null,
      stock: stock === '' ? null : Math.max(0, parseInt(stock, 10) || 0)
    };
  };
  window.apIsColumnError = isColumnError;
  window.apMigrationHint = MIGRATION_HINT;
})();
