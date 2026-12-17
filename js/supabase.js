// Supabase Configuration and Initialization
const SUPABASE_URL = "https://jlouazcpnfoumrvcyiqj.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Impsb3VhemNwbmZvdW1ydmN5aXFqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzkxNTc0NjUsImV4cCI6MjA5NDczMzQ2NX0.cHuhURxBoy2IMzatMLn1AfE5WpttvpoXj-i_kJ6RkkY";

window.supabase = null;

// Dynamically load Supabase CDN if not already loaded
function loadSupabaseScript() {
    return new Promise((resolve, reject) => {
        // If client is already fully initialized, resolve immediately
        if (window.supabase && typeof window.supabase.auth !== 'undefined') {
            resolve(window.supabase);
            return;
        }
        
        // If script is already in the document, wait for client initialization
        const existingScript = document.querySelector('script[src*="cdn.jsdelivr.net/npm/@supabase"], script[src*="unpkg.com/@supabase"]');
        if (existingScript) {
            const checkInterval = setInterval(() => {
                if (window.supabase && typeof window.supabase.auth !== 'undefined') {
                    clearInterval(checkInterval);
                    resolve(window.supabase);
                }
            }, 50);
            
            // Timeout after 10 seconds
            setTimeout(() => {
                clearInterval(checkInterval);
                reject(new Error("Timeout waiting for Supabase client initialization"));
            }, 10000);
            
            return;
        }

        const script = document.createElement('script');
        script.src = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2";
        script.async = true;
        script.onload = () => {
            initializeSupabaseClient();
            resolve(window.supabase);
        };
        script.onerror = (err) => {
            console.warn("jsdelivr CDN failed to load Supabase SDK, trying unpkg fallback...", err);
            // Fallback to unpkg CDN
            const fallbackScript = document.createElement('script');
            fallbackScript.src = "https://unpkg.com/@supabase/supabase-js@2";
            fallbackScript.async = true;
            fallbackScript.onload = () => {
                initializeSupabaseClient();
                resolve(window.supabase);
            };
            fallbackScript.onerror = (fallbackErr) => reject(fallbackErr);
            document.head.appendChild(fallbackScript);
        };
        document.head.appendChild(script);
    });
}

function initializeSupabaseClient() {
    if (window.supabase && typeof window.supabase.auth !== 'undefined') {
        // Already initialized client
        return;
    }

    const supabaseLib = window.supabasejs || window.supabaseJS || window.supabase;
    if (supabaseLib && typeof supabaseLib.createClient === 'function') {
        window.supabase = supabaseLib.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
        console.log("Supabase client initialized successfully.");
        
        // Set up auth state change listener (synchronous to avoid deadlocks in Supabase client)
        window.supabase.auth.onAuthStateChange((event, session) => {
            console.log(`Auth event: ${event}`, session);
            
            const dispatchEvent = (profileData) => {
                const authEvent = new CustomEvent('auth-changed', {
                    detail: { event, session, profile: profileData }
                });
                window.dispatchEvent(authEvent);
            };

            if (session && session.user) {
                // Fetch the profile asynchronously in a non-blocking way
                fetchUserProfile(session.user.id).then(profile => {
                    dispatchEvent(profile);
                }).catch(err => {
                    console.error("Error fetching profile in auth change:", err);
                    dispatchEvent(null);
                });
            } else {
                dispatchEvent(null);
            }
        });
    } else {
        console.error("Supabase library not found or createClient is not a function on window.supabase");
    }
}

async function fetchUserProfile(userId) {
    try {
        const { data, error } = await window.supabase
            .from('profiles')
            .select('*')
            .eq('id', userId)
            .single();
            
        if (error) throw error;
        return data;
    } catch (err) {
        console.error("Error fetching profile:", err);
        return null;
    }
}

// Authentication Helpers
window.authHelpers = {
    async signUp(email, password, fullName, phone = '', firstName = '', lastName = '') {
        await loadSupabaseScript();
        const { data, error } = await window.supabase.auth.signUp({
            email,
            password,
            options: {
                data: {
                    full_name: fullName,
                    first_name: firstName,
                    last_name: lastName,
                    phone: phone
                }
            }
        });
        if (error) throw error;

        // Sync contact to Brevo "New user" list to trigger Welcome Automation
        if (typeof window.syncBrevoContact === 'function') {
            window.syncBrevoContact({
                email,
                firstName,
                lastName,
                phone
            });
        }

        return data;
    },

    async signIn(email, password) {
        await loadSupabaseScript();
        const { data, error } = await window.supabase.auth.signInWithPassword({
            email,
            password
        });
        if (error) throw error;
        return data;
    },

    async signOut() {
        await loadSupabaseScript();
        const { error } = await window.supabase.auth.signOut();
        if (error) throw error;
        localStorage.removeItem('freshcart_session');
        localStorage.removeItem('freshcart_profile');
        window.location.reload();
    },

    async getCurrentSession() {
        await loadSupabaseScript();
        const { data: { session }, error } = await window.supabase.auth.getSession();
        if (error) return null;
        return session;
    },

    async getCurrentProfile() {
        const session = await this.getCurrentSession();
        if (!session || !session.user) return null;
        return await fetchUserProfile(session.user.id);
    }
};

// Admin Notification Helper
window.sendAdminNotification = async function(orderData) {
    try {
        // Wait for supabase
        for (let i = 0; i < 20; i++) {
            if (window.supabase) break;
            await new Promise(r => setTimeout(r, 100));
        }
        if (!window.supabase) return;

        const itemCount = orderData.items ? orderData.items.length : 0;
        const itemNames = orderData.items 
            ? orderData.items.map(i => `${i.name} (×${i.quantity})`).join(', ')
            : 'Unknown items';

        const notification = {
            type: 'new_order',
            title: `New Order from ${orderData.full_name || 'Customer'}`,
            message: `Rs. ${parseFloat(orderData.total).toFixed(2)} — ${itemCount} item${itemCount !== 1 ? 's' : ''}: ${itemNames}. Payment: ${orderData.payment_method} (${orderData.payment_status}).`,
            order_id: orderData.order_id || null,
            is_read: false
        };

        const { error } = await window.supabase
            .from('admin_notifications')
            .insert(notification);

        if (error) {
            console.error("Failed to send admin notification:", error);
        } else {
            console.log("Admin notification sent successfully!");
        }
    } catch (err) {
        console.error("Error sending admin notification:", err);
    }
};

// Brevo Transactional Email Helper (calls secure /api/send-email serverless function)
window.sendOrderEmail = async function(orderData, customerEmail, customerName) {
    try {
        const targetEmail = customerEmail || (function() {
            try {
                const s = localStorage.getItem('freshcart_session');
                return s ? JSON.parse(s).user?.email : null;
            } catch(e) { return null; }
        })();

        const payload = {
            type: 'order_confirmation',
            to: targetEmail,
            name: customerName || orderData.full_name || 'Customer',
            order: orderData
        };

        const res = await fetch('/api/send-email', {
            method: 'POST',
            headers: await window.authJsonHeaders(),
            keepalive: true,
            body: JSON.stringify(payload)
        });

        const result = await res.json();
        if (result.success) {
            console.log("Confirmation email dispatched via Brevo! Message ID:", result.messageId);
        } else {
            console.warn("Brevo email warning:", result.error);
        }
    } catch (err) {
        console.warn("Non-blocking error dispatching Brevo email:", err);
    }
};

// Headers for calls to our /api email functions: includes the user's login token,
// which the server checks before sending anything.
window.authJsonHeaders = async function() {
    const headers = { 'Content-Type': 'application/json' };
    let token = null;
    try {
        if (window.supabase && window.supabase.auth && window.supabase.auth.getSession) {
            const { data } = await window.supabase.auth.getSession();
            token = data && data.session ? data.session.access_token : null;
        }
    } catch (e) {}
    if (!token) {
        try { token = JSON.parse(localStorage.getItem('freshcart_session') || 'null')?.access_token || null; } catch (e) {}
    }
    if (token) headers['Authorization'] = 'Bearer ' + token;
    return headers;
};

// Brevo Admin New Order Alert Helper
window.sendAdminNewOrderEmail = async function(orderData, customerName) {
    try {
        await fetch('/api/send-email', {
            method: 'POST',
            headers: await window.authJsonHeaders(),
            keepalive: true,
            body: JSON.stringify({
                type: 'admin_new_order_alert',
                to: 'ajeetdhakal9867165189@gmail.com',
                name: customerName || orderData?.full_name || 'Customer',
                order: orderData
            })
        });
    } catch (err) {
        console.warn('Non-blocking error dispatching admin order alert email:', err);
    }
};

// Brevo Contact Sync Helper (Calls /api/subscribe-user to add to list 6 "New user")
window.syncBrevoContact = async function(contactData) {
    try {
        if (!contactData || !contactData.email) return;

        const res = await fetch('/api/subscribe-user', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                email: contactData.email,
                firstName: contactData.firstName || '',
                lastName: contactData.lastName || '',
                phone: contactData.phone || '',
                source: contactData.source || 'website',
                sendWelcomeEmail: contactData.sendWelcomeEmail !== false,
                listId: 6
            })
        });

        const result = await res.json();
        if (result.success) {
            console.log("Contact synced with Brevo 'New user' list successfully!", result);
        } else {
            console.warn("Brevo contact sync warning:", result.error);
        }
    } catch (e) {
        console.warn("Non-blocking error syncing with Brevo:", e);
    }
};

// Brevo Order Status Update Email Helper
window.sendOrderStatusEmail = async function(orderData, newStatus, customerEmail, customerName) {
    try {
        if (!customerEmail) return;
        await fetch('/api/send-email', {
            method: 'POST',
            headers: await window.authJsonHeaders(),
            keepalive: true,
            body: JSON.stringify({
                type: 'order_status_update',
                to: customerEmail,
                name: customerName || orderData?.full_name || 'Customer',
                newStatus: newStatus,
                order: orderData
            })
        });
    } catch (err) {
        console.warn('Non-blocking error dispatching order status email:', err);
    }
};

// Brevo Abandoned Cart Recovery Helper
window.sendAbandonedCartEmail = async function(cartItems, customerEmail, customerName) {
    try {
        if (!customerEmail || !Array.isArray(cartItems) || cartItems.length === 0) return;
        await fetch('/api/send-email', {
            method: 'POST',
            headers: await window.authJsonHeaders(),
            keepalive: true,
            body: JSON.stringify({
                type: 'abandoned_cart',
                to: customerEmail,
                name: customerName || 'Valued Customer',
                order: {
                    items: cartItems
                }
            })
        });
    } catch (err) {
        console.warn('Non-blocking error dispatching abandoned cart email:', err);
    }
};

// Auto-initialize when file is included
loadSupabaseScript().catch(err => {
    console.error("Failed to load Supabase SDK script:", err);
});
