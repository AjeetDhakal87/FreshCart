// Route: GET/POST /api/unsubscribe?e=<email>&t=<signed token>
// Removes the contact from FreshCart marketing emails. Order emails still arrive.
import { brevo, checkUnsubToken, LIST_ID } from './_marketing.js';

const page = (title, text) => `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${title} - FreshCart</title>
<style>body{margin:0;font-family:-apple-system,'Segoe UI',Roboto,Arial,sans-serif;background:#eef3ee;color:#1f2d24;display:flex;min-height:100vh;align-items:center;justify-content:center;padding:20px}
.b{background:#fff;border-radius:18px;padding:32px 26px;max-width:420px;text-align:center;box-shadow:0 10px 30px rgba(31,77,43,.12)}h1{font-size:1.4rem;margin:12px 0 8px}p{color:#5b6b60;line-height:1.6}a{display:inline-block;margin-top:14px;background:#60BB46;color:#fff;text-decoration:none;padding:11px 22px;border-radius:999px;font-weight:700}</style></head>
<body><div class="b"><img src="/images/brand/logo-icon.png" width="56" height="56" alt="FreshCart"><h1>${title}</h1><p>${text}</p><a href="/">Back to FreshCart</a></div></body></html>`;

export default async function handler(req, res) {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    const email = String(req.query?.e || '').trim().toLowerCase();
    const token = String(req.query?.t || '');
    if (!email || email.length > 254 || !checkUnsubToken(email, token)) {
        return res.status(400).send(page('Link not valid', 'This unsubscribe link is not valid. Please use the link from your latest FreshCart email.'));
    }
    const apiKey = process.env.BREVO_API_KEY;
    if (!apiKey) return res.status(500).send(page('Please try later', 'Something went wrong on our side. Please try again later.'));
    try {
        // Leave the newsletter list (no more marketing emails). Order and delivery emails still come.
        await brevo(apiKey, `/contacts/lists/${LIST_ID}/contacts/remove`, 'POST', { emails: [email] });
    } catch (err) {
        console.error('unsubscribe error:', err?.message);
        return res.status(500).send(page('Please try later', 'Something went wrong on our side. Please try again later.'));
    }
    return res.status(200).send(page('You are unsubscribed', 'You will not get FreshCart offers and news emails any more. Emails about your own orders will still arrive.'));
}
