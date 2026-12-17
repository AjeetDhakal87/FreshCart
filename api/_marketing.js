// Shared helpers for FreshCart marketing automation (Brevo contacts + marketing emails).
// No coupons here on purpose (owner's choice, 2026-12-17).
import crypto from 'node:crypto';
import * as K from './_email-kit.js';

export const LIST_ID = 6; // Brevo "New user" list = people who signed up / joined the newsletter
const BREVO = 'https://api.brevo.com/v3';
const SUPABASE_URL = (process.env.SUPABASE_URL || 'https://jlouazcpnfoumrvcyiqj.supabase.co').replace(/\/$/, '');
// Same public anon key the website ships in js/supabase.js (products are public).
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Impsb3VhemNwbmZvdW1ydmN5aXFqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzkxNTc0NjUsImV4cCI6MjA5NDczMzQ2NX0.cHuhURxBoy2IMzatMLn1AfE5WpttvpoXj-i_kJ6RkkY';

// Contact attributes this automation keeps in Brevo
export const ATTRS = { LAST_ORDER_DATE: 'date', ORDER_COUNT: 'float', NUDGE_SENT: 'date', WINBACK_SENT: 'date', LAST_WEEKLY: 'date' };

export function brevo(apiKey, path, method = 'GET', body) {
    return fetch(BREVO + path, {
        method,
        headers: { 'api-key': apiKey, 'Content-Type': 'application/json', Accept: 'application/json' },
        body: body ? JSON.stringify(body) : undefined
    });
}

// Creates the attributes once; Brevo answers 400 when one already exists, which is fine.
export async function ensureAttributes(apiKey) {
    await Promise.all(Object.entries(ATTRS).map(([name, type]) =>
        brevo(apiKey, `/contacts/attributes/normal/${name}`, 'POST', { type }).catch(() => null)));
}

// Date as YYYY-MM-DD in Nepal time
export function npDate(d = new Date()) {
    return new Date(d.getTime() + 5.75 * 3600 * 1000).toISOString().slice(0, 10);
}
export function daysBetween(a, b) {
    return Math.round((new Date(b + 'T00:00:00Z') - new Date(a + 'T00:00:00Z')) / 86400000);
}

// Signed unsubscribe link (HMAC with a server secret, so nobody can unsubscribe other people)
function secret() { return process.env.UNSUB_SECRET || process.env.BREVO_API_KEY || ''; }
export function unsubToken(email) {
    return crypto.createHmac('sha256', secret()).update(String(email).trim().toLowerCase()).digest('hex').slice(0, 32);
}
export function checkUnsubToken(email, token) {
    const want = unsubToken(email);
    return typeof token === 'string' && token.length === want.length && crypto.timingSafeEqual(Buffer.from(want), Buffer.from(token));
}
export function unsubUrl(email) {
    const e = String(email).trim().toLowerCase();
    return `${K.SITE}/api/unsubscribe?e=${encodeURIComponent(e)}&t=${unsubToken(e)}`;
}

// After an order: remember the date and count on the Brevo contact (does NOT add them to the newsletter list)
export async function recordOrder(apiKey, email) {
    if (!apiKey || !email) return;
    const e = String(email).trim().toLowerCase();
    try {
        await ensureAttributes(apiKey);
        let count = 0;
        const r = await brevo(apiKey, `/contacts/${encodeURIComponent(e)}`);
        if (r.ok) { const c = await r.json(); count = Number(c?.attributes?.ORDER_COUNT || 0); }
        await brevo(apiKey, '/contacts', 'POST', {
            email: e, updateEnabled: true,
            attributes: { LAST_ORDER_DATE: npDate(), ORDER_COUNT: count + 1 }
        });
    } catch (err) { console.warn('recordOrder (non-blocking):', err?.message); }
}

// In-stock products for the emails, newest first
export async function freshProducts(limit = 6) {
    try {
        const q = `${SUPABASE_URL}/rest/v1/products?select=name,price,unit,image,category,stock,expiry_date&or=(stock.is.null,stock.gt.0)&order=created_at.desc&limit=40`;
        const r = await fetch(q, { headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` } });
        if (!r.ok) return [];
        const today = npDate();
        const rows = (await r.json()).filter(p => p.image && (!p.expiry_date || p.expiry_date > today));
        // mix categories: take one per category first, then fill
        const seen = new Set(), pick = [];
        for (const p of rows) if (!seen.has(p.category) && pick.length < limit) { seen.add(p.category); pick.push(p); }
        for (const p of rows) if (pick.length < limit && !pick.includes(p)) pick.push(p);
        return pick;
    } catch { return []; }
}

// 2-column product grid (photo, name, price) for emails
export function productGrid(products, title = 'Fresh picks this week') {
    if (!products.length) return K.categoryGrid(title);
    const FONT = "'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
    const C = K.COLORS;
    const cell = p => !p ? '<td width="50%"></td>' : `
    <td width="50%" style="padding:6px;vertical-align:top">
      <a href="${K.SITE}/products.html?search=${encodeURIComponent(p.name)}" style="text-decoration:none;display:block;background:#ffffff;border:1px solid ${C.line};border-radius:14px;overflow:hidden">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td height="140" align="center" valign="middle" style="height:140px;background:#f7faf6;padding:8px">
          <img src="${encodeURI(K.url(p.image))}" alt="${K.esc(p.name)}" style="display:block;margin:0 auto;max-width:100%;max-height:124px;width:auto;height:auto;border:0">
        </td></tr></table>
        <div style="padding:10px 12px">
          <div style="font:800 14px/1.3 ${FONT};color:${C.ink}">${K.esc(p.name)}</div>
          <div style="font:700 13px/1.4 ${FONT};color:${C.green};white-space:nowrap">${K.money(p.price)}${p.unit ? ' / ' + K.esc(p.unit) : ''}</div>
        </div>
      </a></td>`;
    let rows = '';
    for (let i = 0; i < products.length; i += 2) rows += `<tr>${cell(products[i])}${cell(products[i + 1])}</tr>`;
    return `<div style="font:800 18px ${FONT};color:${C.ink};margin:8px 0 6px">${title}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${rows}</table>`;
}

const footer = email => `You get this email because you joined FreshCart. <a href="${unsubUrl(email)}" style="color:#d7ecd0">Unsubscribe</a>`;

// ---- The three marketing emails ----
export function nudgeEmail(name, email) {
    const n = K.esc(name || 'there');
    return {
        subject: `${name ? name + ', y' : 'Y'}our first FreshCart basket is waiting`,
        html: K.layout({
            preheader: 'Same-day delivery in Kathmandu Valley. Free delivery from Rs. 500. Pay cash on delivery.',
            top: K.hero({ img: 'images/email/hero-welcome.jpg', kicker: 'Ready when you are', title: `Hi ${n}, fill your first basket`, sub: 'Fresh vegetables, fruits, dairy and daily essentials, delivered to your door the same day.', cta: { text: 'Start shopping', href: `${K.SITE}/products.html` } }),
            body: K.P('Ordering takes about a minute: pick your items, add your address, and <b>pay cash when it arrives</b>. Orders of <b>Rs. 500 or more get free delivery</b>.', 'text-align:center')
                + K.categoryGrid('Most people start here')
                + '<div style="height:8px"></div>' + K.button('Shop now &rarr;', `${K.SITE}/products.html`),
            footerNote: footer(email)
        })
    };
}

export function winbackEmail(name, email, products) {
    const n = K.esc(name || 'there');
    return {
        subject: `${name ? name + ', w' : 'W'}e saved you some fresh picks`,
        html: K.layout({
            preheader: 'Fresh stock is in. Same-day delivery, cash on delivery.',
            top: K.hero({ img: 'images/email/hero-promo.jpg', kicker: 'We miss you', title: `Hi ${n}, it's been a while`, sub: 'Your kitchen staples are a few taps away, delivered the same day across Kathmandu Valley.', cta: { text: 'Order again', href: `${K.SITE}/products.html` } }),
            body: productGrid(products, 'Fresh in the store now')
                + '<div style="height:8px"></div>' + K.button('See all products &rarr;', `${K.SITE}/products.html`)
                + K.P('Need help with an order? Just reply to this email or message us on WhatsApp.', 'text-align:center;margin-top:14px'),
            footerNote: footer(email)
        })
    };
}

export function weeklyEmail(name, email, products) {
    const n = K.esc(name || 'there');
    return {
        subject: 'Fresh picks this week at FreshCart',
        html: K.layout({
            preheader: 'This week in the store: fresh vegetables, fruits and daily essentials.',
            top: K.hero({ img: 'images/email/hero-promo.jpg', kicker: 'This week at FreshCart', title: `Fresh this week, ${n}`, sub: 'A few things in stock right now. Order today, get it today.', cta: { text: 'Shop this week', href: `${K.SITE}/products.html` } }),
            body: productGrid(products, 'Fresh picks this week')
                + '<div style="height:8px"></div>' + K.button('See all products &rarr;', `${K.SITE}/products.html`),
            footerNote: footer(email)
        })
    };
}

export async function sendMarketing(apiKey, to, name, { subject, html }) {
    const senderEmail = process.env.BREVO_SENDER_EMAIL || 'ajeetdhakal9867165189@gmail.com';
    const r = await brevo(apiKey, '/smtp/email', 'POST', {
        sender: { name: process.env.BREVO_SENDER_NAME || 'FreshCart', email: senderEmail },
        to: [{ email: to, name: name || undefined }],
        subject, htmlContent: html,
        headers: { 'List-Unsubscribe': `<${unsubUrl(to)}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' },
        tags: ['marketing-automation']
    });
    return r.ok;
}
