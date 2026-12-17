// Shared request checks for the email functions.
// Verifies the caller's Supabase login token and looks up their role.
// The anon key below is the same public key the website already ships in js/supabase.js.
const SUPABASE_URL = (process.env.SUPABASE_URL || "https://jlouazcpnfoumrvcyiqj.supabase.co").replace(/\/$/, '');
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Impsb3VhemNwbmZvdW1ydmN5aXFqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzkxNTc0NjUsImV4cCI6MjA5NDczMzQ2NX0.cHuhURxBoy2IMzatMLn1AfE5WpttvpoXj-i_kJ6RkkY";

export const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || process.env.BREVO_SENDER_EMAIL || 'ajeetdhakal9867165189@gmail.com').trim().toLowerCase();

// Returns { id, email, isAdmin, token } or null when there is no valid login.
export async function getCaller(req) {
    const header = req.headers?.authorization || req.headers?.Authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
    if (!token || token.length > 4096) return null;
    try {
        const r = await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${token}` } });
        if (!r.ok) return null;
        const user = await r.json();
        if (!user?.id) return null;
        const pr = await fetch(`${SUPABASE_URL}/rest/v1/profiles?id=eq.${encodeURIComponent(user.id)}&select=role`, {
            headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${token}` }
        });
        const rows = pr.ok ? await pr.json().catch(() => []) : [];
        return { id: user.id, email: String(user.email || '').toLowerCase(), isAdmin: rows?.[0]?.role === 'admin', token };
    } catch (e) {
        return null;
    }
}

// Loads one order with the caller's own token, so database rules decide access
// (customers see only their own orders, admins see all). Returns null if not allowed.
export async function loadOrder(caller, orderId) {
    const id = Number(orderId);
    if (!caller || !Number.isInteger(id) || id <= 0) return null;
    try {
        const r = await fetch(`${SUPABASE_URL}/rest/v1/orders?id=eq.${id}&select=*`, {
            headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${caller.token}` }
        });
        if (!r.ok) return null;
        const rows = await r.json().catch(() => []);
        return rows?.[0] || null;
    } catch (e) {
        return null;
    }
}

// Same-site check: blocks other websites from calling these endpoints from a browser.
export function isForeignOrigin(req) {
    const origin = req.headers?.origin;
    const host = req.headers?.host;
    if (!origin || !host) return false;
    return !origin.endsWith('//' + host) && !/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
}
