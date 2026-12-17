// Route: GET /api/cron-marketing  (Vercel Cron, daily 09:00 Nepal time - see vercel.json)
// Daily marketing automation for people on the Brevo newsletter list (list 6):
//   1. First-order nudge: joined 3-30 days ago, never ordered            -> once
//   2. Win-back: last order 21+ days ago                                 -> once per last order
//   3. Weekly "fresh picks" every Friday                                 -> at most once every 6 days
// Every step is recorded on the contact, so running it twice sends nothing extra.
import { brevo, ensureAttributes, npDate, daysBetween, freshProducts, nudgeEmail, winbackEmail, weeklyEmail, sendMarketing, LIST_ID } from './_marketing.js';

const MAX_PER_RUN = 250; // stays under Brevo's free 300 emails/day

export default async function handler(req, res) {
    // If CRON_SECRET is set in Vercel, only Vercel Cron (which sends it) may run this.
    const cronSecret = process.env.CRON_SECRET;
    if (cronSecret && req.headers?.authorization !== `Bearer ${cronSecret}`) {
        return res.status(401).json({ ok: false, error: 'Unauthorized' });
    }
    const apiKey = process.env.BREVO_API_KEY;
    if (!apiKey) return res.status(500).json({ ok: false, error: 'Email service not configured' });

    const dry = req.query?.dry === '1'; // plan only, sends nothing
    const today = npDate();
    const isFriday = new Date(today + 'T00:00:00Z').getUTCDay() === 5;
    const stats = { contacts: 0, nudge: 0, winback: 0, weekly: 0, failed: 0, dry, today, isFriday };

    try {
        await ensureAttributes(apiKey);

        // All contacts on the newsletter list
        const contacts = [];
        for (let offset = 0; offset < 5000; offset += 500) {
            const r = await brevo(apiKey, `/contacts/lists/${LIST_ID}/contacts?limit=500&offset=${offset}`);
            if (!r.ok) break;
            const d = await r.json();
            contacts.push(...(d.contacts || []));
            if (!d.contacts || d.contacts.length < 500) break;
        }
        stats.contacts = contacts.length;

        let products = null;
        const getProducts = async () => (products ??= await freshProducts(6));
        let sent = 0;

        for (const c of contacts) {
            if (sent >= MAX_PER_RUN) break;
            if (c.emailBlacklisted || !c.email) continue;
            const a = c.attributes || {};
            const name = (a.FIRSTNAME || '').toString().trim();
            const joined = (c.createdAt || '').slice(0, 10);
            const orders = Number(a.ORDER_COUNT || 0);
            const lastOrder = a.LAST_ORDER_DATE ? String(a.LAST_ORDER_DATE).slice(0, 10) : '';
            let mail = null, mark = null, kind = null;

            if (!orders && !a.NUDGE_SENT && joined && daysBetween(joined, today) >= 3 && daysBetween(joined, today) <= 30) {
                kind = 'nudge'; mail = nudgeEmail(name, c.email); mark = { NUDGE_SENT: today };
            } else if (lastOrder && daysBetween(lastOrder, today) >= 21 && (!a.WINBACK_SENT || String(a.WINBACK_SENT).slice(0, 10) < lastOrder)) {
                kind = 'winback'; mail = winbackEmail(name, c.email, await getProducts()); mark = { WINBACK_SENT: today };
            } else if (isFriday && (!a.LAST_WEEKLY || daysBetween(String(a.LAST_WEEKLY).slice(0, 10), today) >= 6)) {
                kind = 'weekly'; mail = weeklyEmail(name, c.email, await getProducts()); mark = { LAST_WEEKLY: today };
            }
            if (!mail) continue;
            if (dry) { stats[kind]++; continue; }

            // Mark first, so a crash or a second run can never send the same email twice
            const up = await brevo(apiKey, `/contacts/${encodeURIComponent(c.email)}`, 'PUT', { attributes: mark });
            if (!up.ok) { stats.failed++; continue; }
            const ok = await sendMarketing(apiKey, c.email, name, mail);
            if (ok) { stats[kind]++; sent++; } else stats.failed++;
        }
        return res.status(200).json({ ok: true, ...stats });
    } catch (err) {
        console.error('cron-marketing error:', err);
        return res.status(500).json({ ok: false, error: 'Internal error', ...stats });
    }
}
