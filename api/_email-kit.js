// FreshCart email design kit (2026-12-17)
// Shared, email-client-safe building blocks: tables + inline styles, 600px wide,
// absolute JPG image URLs, works in Gmail / Outlook / Apple Mail and on phones.
// Files starting with "_" in /api are not deployed as endpoints by Vercel.

export const SITE = (process.env.SITE_URL || 'https://freshcart-rust.vercel.app').replace(/\/$/, '');
const C = { green: '#60BB46', dark: '#1f4d2b', deep: '#163a20', ink: '#1f2d24', muted: '#6b7a70', line: '#e5ece6', soft: '#f1f8ee', cream: '#fffaf0', orange: '#f59f00' };
const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

export const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const url = p => (/^https?:\/\//i.test(p || '') ? p : `${SITE}/${String(p || '').replace(/^\//, '')}`);
export const money = n => 'Rs. ' + Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
const unitLabel = (u, q) => {
  const map = { kg: 'kg', litre: 'L', pack: 'pack', piece: 'pc', dozen: 'dozen', darjan: 'dozen' };
  return `${Number(q || 1)} ${map[u] || u || ''}`.trim();
};
// AVIF/WEBP do not show in many email apps: fall back to the shop photo for those
const emailImg = img => (/\.(avif)$/i.test(img || '') ? url('images/email/cat-grocery.jpg') : url(img || 'images/email/cat-vegetables.jpg'));

export function button(text, href, opts = {}) {
  const bg = opts.bg || C.green, color = opts.color || '#ffffff';
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="${opts.align || 'center'}" style="margin:${opts.margin || '8px auto'}"><tr>
    <td style="border-radius:999px;background:${bg};box-shadow:0 6px 16px rgba(96,187,70,.35)">
      <a href="${esc(href)}" style="display:inline-block;padding:14px 34px;font-family:${FONT};font-size:16px;font-weight:800;color:${color};text-decoration:none;border-radius:999px">${text}</a>
    </td></tr></table>`;
}

export function hero({ img, kicker, title, sub, cta }) {
  return `
  <tr><td style="padding:0"><a href="${esc(cta ? cta.href : SITE)}"><img src="${esc(url(img || 'images/email/hero-store.jpg'))}" width="600" alt="" style="display:block;width:100%;max-width:600px;height:auto;border:0"></a></td></tr>
  <tr><td style="background:${C.dark};background-image:linear-gradient(135deg,${C.dark},${C.deep});padding:30px 32px 34px;text-align:center">
    ${kicker ? `<div style="display:inline-block;background:${C.orange};color:#fff;font:800 12px ${FONT};letter-spacing:1.5px;text-transform:uppercase;padding:6px 14px;border-radius:999px">${kicker}</div>` : ''}
    <h1 style="margin:14px 0 8px;font:800 30px/1.2 ${FONT};color:#ffffff">${title}</h1>
    ${sub ? `<p style="margin:0 auto 18px;max-width:440px;font:400 16px/1.55 ${FONT};color:#d7ecd0">${sub}</p>` : ''}
    ${cta ? button(cta.text, cta.href, { margin: '6px auto 0' }) : ''}
  </td></tr>`;
}

export function coupon(code, line1, line2) {
  return `
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:6px 0 18px"><tr>
    <td style="background:${C.cream};border:2px dashed ${C.orange};border-radius:16px;padding:22px;text-align:center">
      <div style="font:800 12px ${FONT};letter-spacing:2px;color:#b45309;text-transform:uppercase">${line1 || 'Your coupon code'}</div>
      <div style="margin:10px auto;display:inline-block;background:#ffffff;border-radius:10px;padding:10px 22px;font:900 28px 'Courier New',monospace;letter-spacing:5px;color:${C.dark};border:1px solid #fde3b0">${esc(code)}</div>
      ${line2 ? `<div style="font:500 14px/1.5 ${FONT};color:#7c5a1c">${line2}</div>` : ''}
    </td></tr></table>`;
}

const CATS = [
  ['Vegetables', 'vegetables', 'images/email/cat-vegetables.jpg'],
  ['Fruits', 'fruits', 'images/email/cat-fruits.jpg'],
  ['Dairy & Eggs', 'dairy', 'images/email/cat-dairy.jpg'],
  ['Rice & Grains', 'grains', 'images/email/cat-grocery.jpg']
];
export function categoryGrid(title = 'Shop by category') {
  const cell = ([name, slug, img]) => `
    <td width="50%" style="padding:6px;vertical-align:top">
      <a href="${SITE}/products.html?category=${slug}" style="text-decoration:none;display:block;background:#ffffff;border:1px solid ${C.line};border-radius:14px;overflow:hidden">
        <img src="${url(img)}" width="264" alt="${name}" style="display:block;width:100%;height:auto;border:0">
        <div style="padding:10px 12px;font:800 15px ${FONT};color:${C.ink}">${name} <span style="color:${C.green}">&rarr;</span></div>
      </a></td>`;
  return `
  <div style="font:800 18px ${FONT};color:${C.ink};margin:8px 0 6px">${title}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
    <tr>${cell(CATS[0])}${cell(CATS[1])}</tr>
    <tr>${cell(CATS[2])}${cell(CATS[3])}</tr>
  </table>`;
}

export function itemRows(items) {
  return (items || []).map(it => {
    const total = Number(it.price || 0) * Number(it.quantity || 1);
    return `<tr>
      <td width="64" style="padding:10px 0;border-bottom:1px solid ${C.line}"><img src="${esc(emailImg(it.image))}" width="56" height="56" alt="" style="display:block;width:56px;height:56px;border-radius:12px;object-fit:cover;border:1px solid ${C.line};background:${C.soft}"></td>
      <td style="padding:10px 12px;border-bottom:1px solid ${C.line};font:700 15px ${FONT};color:${C.ink}">${esc(it.name || 'Item')}<div style="font:400 13px ${FONT};color:${C.muted};margin-top:3px">${esc(unitLabel(it.unit, it.quantity))} &times; ${money(it.price)}</div></td>
      <td align="right" style="padding:10px 0;border-bottom:1px solid ${C.line};font:800 15px ${FONT};color:${C.ink};white-space:nowrap">${money(total)}</td>
    </tr>`;
  }).join('');
}
export function itemsTable(items, title = 'Your items') {
  return `
  <div style="font:800 18px ${FONT};color:${C.ink};margin:8px 0 2px">${title}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${itemRows(items)}</table>`;
}

export function totals(rows) {
  // rows: [[label, value, {bold, color}]]
  return `
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:14px 0;background:${C.soft};border-radius:14px">
    ${rows.map(([l, v, o = {}]) => `<tr>
      <td style="padding:${o.bold ? '12px' : '8px'} 18px;font:${o.bold ? 800 : 500} ${o.bold ? 18 : 14}px ${FONT};color:${o.color || C.ink};${o.bold ? `border-top:1px solid ${C.line}` : ''}">${l}</td>
      <td align="right" style="padding:${o.bold ? '12px' : '8px'} 18px;font:${o.bold ? 900 : 600} ${o.bold ? 20 : 14}px ${FONT};color:${o.color || C.ink};${o.bold ? `border-top:1px solid ${C.line}` : ''}">${v}</td></tr>`).join('')}
  </table>`;
}

export function infoBox(label, html, icon = '📍') {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:10px 0"><tr>
    <td style="border-left:4px solid ${C.green};background:#fafdf9;border-radius:0 12px 12px 0;padding:12px 16px;font:400 14px/1.5 ${FONT};color:#3d4c42">
    <b style="color:${C.ink}">${icon} ${label}</b><br>${html}</td></tr></table>`;
}

export function steps(active) {
  // order tracker: Placed > Packed > On the way > Delivered
  const names = ['Placed', 'Packed', 'On the way', 'Delivered'];
  const idx = { Pending: 0, Processing: 1, Shipped: 2, Shipping: 2, Delivered: 3 }[active] ?? 0;
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:6px 0 18px"><tr>
    ${names.map((n, i) => `<td width="25%" align="center" style="font:700 12px ${FONT};color:${i <= idx ? C.dark : '#a3b1a7'}">
      <div style="width:34px;height:34px;line-height:34px;border-radius:50%;margin:0 auto 6px;background:${i <= idx ? C.green : '#e8eee9'};color:#fff;font:800 15px ${FONT}">${i < idx || (i === idx && idx === 3) ? '✓' : i + 1}</div>${n}</td>`).join('')}
  </tr></table>`;
}

export function trustRow() {
  const c = (icon, t, s) => `<td width="33%" align="center" style="padding:12px 6px;vertical-align:top">
    <div style="font-size:26px;line-height:1">${icon}</div>
    <div style="font:800 13px ${FONT};color:${C.ink};margin-top:6px">${t}</div>
    <div style="font:400 12px ${FONT};color:${C.muted}">${s}</div></td>`;
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:16px;border-top:1px solid ${C.line}"><tr>
    ${c('🚚', 'Same-day delivery', 'Kathmandu Valley')}${c('🌿', '100% fresh', 'From local farms')}${c('💵', 'Cash on delivery', 'Pay at your door')}
  </tr></table>`;
}

export function layout({ preheader = '', top = '', body = '', footerNote = '' }) {
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light">
<title>FreshCart</title>
<style>
  @media (max-width:620px){ .fc-wrap{width:100%!important;border-radius:0!important} .fc-pad{padding:22px 18px!important} h1{font-size:24px!important} }
  a{color:${C.green}}
</style></head>
<body style="margin:0;padding:0;background:#eef3ee">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent">${esc(preheader)}&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#eef3ee"><tr><td align="center" style="padding:24px 10px">
  <table role="presentation" class="fc-wrap" width="600" cellpadding="0" cellspacing="0" border="0" style="width:600px;max-width:600px;background:#ffffff;border-radius:20px;overflow:hidden;box-shadow:0 10px 30px rgba(31,77,43,.12)">
    <tr><td style="padding:16px 24px;border-bottom:1px solid ${C.line}">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
        <td><a href="${SITE}" style="text-decoration:none;font:900 22px ${FONT};color:${C.ink}"><span style="display:inline-block;width:32px;height:32px;line-height:32px;text-align:center;background:${C.green};border-radius:9px;color:#fff;font-size:17px;vertical-align:middle">🍃</span>&nbsp;<span style="vertical-align:middle">Fresh<span style="color:${C.green}">Cart</span></span></a></td>
        <td align="right" style="font:700 13px ${FONT}"><a href="${SITE}/products.html" style="color:${C.ink};text-decoration:none">Shop</a>&nbsp;&nbsp;&middot;&nbsp;&nbsp;<a href="${SITE}/orders.html" style="color:${C.ink};text-decoration:none">My orders</a></td>
      </tr></table>
    </td></tr>
    ${top}
    <tr><td class="fc-pad" style="padding:28px 32px;font:400 15px/1.6 ${FONT};color:#3d4c42">${body}${trustRow()}</td></tr>
    <tr><td style="background:${C.deep};padding:24px 28px;text-align:center;font:400 12px/1.7 ${FONT};color:#a9c6ad">
      <div style="font:900 16px ${FONT};color:#ffffff;margin-bottom:4px">Fresh<span style="color:${C.green}">Cart</span></div>
      Farm-fresh groceries delivered across Kathmandu Valley<br>
      <a href="${SITE}" style="color:#d7ecd0">Visit store</a> &nbsp;&middot;&nbsp; <a href="${SITE}/orders.html" style="color:#d7ecd0">Track an order</a> &nbsp;&middot;&nbsp; <a href="${SITE}/products.html" style="color:#d7ecd0">Today's prices</a>
      ${footerNote ? `<div style="margin-top:10px;color:#86a78b">${footerNote}</div>` : ''}
      <div style="margin-top:10px;color:#6f8f74">&copy; ${new Date().getFullYear()} FreshCart, Kathmandu, Nepal</div>
    </td></tr>
  </table>
</td></tr></table>
</body></html>`;
}

export const P = (html, style = '') => `<p style="margin:0 0 14px;font:400 15px/1.6 ${FONT};color:#3d4c42;${style}">${html}</p>`;
export const H = html => `<h2 style="margin:0 0 10px;font:800 22px/1.3 ${FONT};color:${C.ink}">${html}</h2>`;
export const COLORS = C;
