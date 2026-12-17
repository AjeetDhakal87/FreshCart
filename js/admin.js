// Admin Dashboard Core Logic

let allProducts = [];
let allOrders = [];
let allUsers = [];
let allStatusHistory = [];
let activeView = 'dashboard';
let orderStatusFilter = 'all'; // 'all', 'Pending', 'Processing', 'Shipping', 'Delivered', 'Cancelled', 'History'
let liveAgingInterval = null;
let adminProfile = null; // stores the current logged-in admin's profile

// Configurable warning thresholds in days for active statuses
const AGING_THRESHOLDS_DAYS = {
    Pending: 2,
    Processing: 2,
    Shipping: 3,
    Shipped: 3
};

// ── Time & Duration Calculation Helpers ─────────────────────────────────────

// Format millisecond duration into clean human-readable text
function formatDuration(ms) {
    if (isNaN(ms) || ms < 0) ms = 0;
    const totalSeconds = Math.floor(ms / 1000);
    const totalMinutes = Math.floor(totalSeconds / 60);
    const totalHours = Math.floor(totalMinutes / 60);
    const days = Math.floor(totalHours / 24);
    const remainingHours = totalHours % 24;
    const remainingMinutes = totalMinutes % 60;

    if (days >= 1) {
        if (remainingHours > 0) {
            return `${days} day${days > 1 ? 's' : ''} ${remainingHours} hr${remainingHours > 1 ? 's' : ''}`;
        }
        return `${days} day${days > 1 ? 's' : ''}`;
    }
    if (totalHours >= 1) {
        if (remainingMinutes > 0) {
            return `${totalHours} hr${totalHours > 1 ? 's' : ''} ${remainingMinutes} min`;
        }
        return `${totalHours} hour${totalHours > 1 ? 's' : ''}`;
    }
    if (totalMinutes >= 1) {
        return `${totalMinutes} min${totalMinutes > 1 ? 's' : ''}`;
    }
    return '< 1 min';
}

// Total Order Age: dynamic elapsed time since order creation
function getOrderAge(order, now = new Date()) {
    if (!order || !order.created_at) return 'N/A';
    const created = new Date(order.created_at);
    const diff = Math.max(0, now - created);
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    return {
        text: formatDuration(diff),
        days: days,
        ms: diff
    };
}

// Normalize status string (Shipped vs Shipping)
function normalizeStatus(status) {
    if (!status) return 'Pending';
    if (status.toLowerCase() === 'shipped' || status.toLowerCase() === 'shipping') return 'Shipping';
    return status;
}

// Current Status Duration & lifecycle metrics
function getStatusDurationInfo(order, now = new Date()) {
    if (!order) return { label: 'Status', durationText: 'N/A', days: 0, isWarning: false, isCompleted: false };
    const status = order.status || 'Pending';
    const created = new Date(order.created_at);

    if (status === 'Delivered') {
        const delivered = order.delivered_at ? new Date(order.delivered_at) : (order.current_status_started_at ? new Date(order.current_status_started_at) : now);
        const fulfillmentMs = Math.max(0, delivered - created);
        const deliveredDateStr = delivered.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
        return {
            label: 'Delivered in',
            durationText: formatDuration(fulfillmentMs),
            subtitle: `Delivered on ${deliveredDateStr}`,
            days: Math.floor(fulfillmentMs / (1000 * 60 * 60 * 24)),
            isCompleted: true,
            isWarning: false,
            ms: fulfillmentMs
        };
    }

    if (status === 'Cancelled') {
        const cancelled = order.cancelled_at ? new Date(order.cancelled_at) : (order.current_status_started_at ? new Date(order.current_status_started_at) : now);
        const cancelledAfterMs = Math.max(0, cancelled - created);
        const cancelledDateStr = cancelled.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        return {
            label: 'Cancelled after',
            durationText: formatDuration(cancelledAfterMs),
            subtitle: `Cancelled on ${cancelledDateStr}`,
            days: Math.floor(cancelledAfterMs / (1000 * 60 * 60 * 24)),
            isCompleted: true,
            isWarning: false,
            ms: cancelledAfterMs
        };
    }

    // Active status: Pending, Processing, Shipping/Shipped
    const statusStart = order.current_status_started_at ? new Date(order.current_status_started_at) : created;
    const diff = Math.max(0, now - statusStart);
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));

    const normStatus = normalizeStatus(status);
    const threshold = AGING_THRESHOLDS_DAYS[normStatus] || AGING_THRESHOLDS_DAYS[status] || 3;
    const isWarning = days >= threshold;

    return {
        label: `In ${normStatus}`,
        durationText: formatDuration(diff),
        subtitle: `Started ${statusStart.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`,
        days: days,
        isCompleted: false,
        isWarning: isWarning,
        threshold: threshold,
        ms: diff
    };
}

document.addEventListener('DOMContentLoaded', () => {
    initAdmin();
});

// Wait for Supabase to be initialized
async function initAdmin() {
    let dbLoaded = false;
    for (let i = 0; i < 80; i++) {
        if (window.supabase && typeof window.supabase.auth !== 'undefined' && window.authHelpers) {
            dbLoaded = true;
            break;
        }
        await new Promise(resolve => setTimeout(resolve, 100));
    }

    if (!dbLoaded) {
        const statusEl = document.getElementById('overlayStatus');
        if (statusEl) statusEl.textContent = "Supabase connection error. Redirecting to home...";
        setTimeout(() => window.location.href = 'index.html', 2000);
        return;
    }

    await verifyAdminAccess();
}

async function verifyAdminAccess() {
    const statusEl = document.getElementById('overlayStatus');
    try {
        const session = await window.authHelpers.getCurrentSession();
        if (!session) {
            if (statusEl) statusEl.textContent = "Access Denied. Please log in first. Redirecting...";
            setTimeout(() => window.location.href = 'login.html?redirect=admin.html', 1500);
            return;
        }

        const profile = await window.authHelpers.getCurrentProfile();
        if (!profile || profile.role !== 'admin') {
            if (statusEl) statusEl.textContent = "Access Denied. Administrator role required. Redirecting...";
            setTimeout(() => window.location.href = 'index.html', 2000);
            return;
        }

        // Store globally so views can check admin role
        adminProfile = profile;
        const name = profile.full_name || session.user.email.split('@')[0];
        document.getElementById('adminUserName').textContent = name;
        document.getElementById('adminAvatarLetter').textContent = name[0].toUpperCase();

        // Access authorized - hide overlay
        const overlay = document.getElementById('accessOverlay');
        if (overlay) overlay.style.display = 'none';

        // Load data and show dashboard
        await loadAllDashboardData();
        renderActiveView();

        // Start notification polling
        startNotifPolling();

        // Start Real-Time dynamic aging timer (updates every 30s without reloading page)
        startRealtimeAgingTimer();
        
    } catch (err) {
        console.error("Auth verification failed:", err);
        if (statusEl) statusEl.textContent = "Authorization error. Redirecting...";
        setTimeout(() => window.location.href = 'index.html', 2000);
    }
}

// Fetch all necessary tables from Supabase
async function loadAllDashboardData() {
    try {
        // 1. Fetch Products
        const { data: prods, error: prodErr } = await window.supabase
            .from('products')
            .select('*')
            .order('id', { ascending: true });
        if (prodErr) throw prodErr;
        allProducts = prods || [];

        // 2. Fetch Orders
        const { data: ords, error: ordErr } = await window.supabase
            .from('orders')
            .select('*')
            .order('created_at', { ascending: false });
        if (ordErr) throw ordErr;
        allOrders = ords || [];

        // 2.1 Fetch Order Status History
        try {
            const { data: history, error: histErr } = await window.supabase
                .from('order_status_history')
                .select('*')
                .order('changed_at', { ascending: true });
            if (!histErr) {
                allStatusHistory = history || [];
            }
        } catch (e) {
            console.warn("Could not fetch order_status_history:", e);
        }

        // 3. Fetch Users/Profiles
        const { data: profiles, error: profErr } = await window.supabase
            .from('profiles')
            .select('*')
            .order('role', { ascending: true });
        if (profErr) throw profErr;
        allUsers = profiles || [];

    } catch (err) {
        console.error("Error loading dashboard data:", err);
        showToast("Error loading data from database", "error");
    }
}

// Dynamic Real-time timer updater: updates age & status duration live every 30 seconds
function startRealtimeAgingTimer() {
    if (liveAgingInterval) clearInterval(liveAgingInterval);
    liveAgingInterval = setInterval(() => {
        if (activeView === 'orders' || activeView === 'dashboard') {
            updateDynamicTimersInDOM();
        }
    }, 30000);
}

function updateDynamicTimersInDOM() {
    const now = new Date();
    document.querySelectorAll('[data-order-id]').forEach(el => {
        const orderId = parseInt(el.getAttribute('data-order-id'), 10);
        const order = allOrders.find(o => o.id === orderId);
        if (!order) return;

        const ageEl = el.querySelector('.live-order-age');
        if (ageEl) {
            const age = getOrderAge(order, now);
            ageEl.textContent = age.text;
        }

        const durationValEl = el.querySelector('.live-status-duration');
        if (durationValEl) {
            const durationInfo = getStatusDurationInfo(order, now);
            durationValEl.textContent = `${durationInfo.label}: ${durationInfo.durationText}`;
        }
    });
}

// Switch Sidebar tabs
window.switchView = function(view, element) {
    activeView = view;
    
    // Manage active menu highlights
    const menuItems = document.querySelectorAll('.menu-item');
    menuItems.forEach(item => item.classList.remove('active'));
    if (element) {
        element.classList.add('active');
    }

    // Set page header title
    const viewTitle = document.getElementById('viewTitle');
    if (viewTitle) {
        const titles = {
            dashboard: 'Dashboard Overview',
            products: 'Manage Store Catalog',
            orders: 'Manage Customer Orders',
            accounting: 'Accounting & Financial Ledger',
            users: 'Manage Customers & Roles',
            marketing: 'Brevo Email Marketing & Automation',
            inventory: 'Inventory & Freshness'
        };
        viewTitle.textContent = titles[view] || 'Admin Dashboard';
    }

    renderActiveView();
};


async function renderActiveView() {
    const container = document.getElementById('dynamicViewContent') || document.getElementById('mainContent');
    if (!container) return;

    if (activeView === 'dashboard') {
        await renderDashboardView(container);
    } else if (activeView === 'products') {
        renderProductsView(container);
    } else if (activeView === 'orders') {
        renderOrdersView(container);
    } else if (activeView === 'accounting') {
        renderAccountingView(container);
    } else if (activeView === 'users') {
        renderUsersView(container);
    } else if (activeView === 'marketing') {
        renderMarketingView(container);
    } else if (activeView === 'inventory' && typeof window.renderInventoryView === 'function') {
        window.renderInventoryView(container);
    }
}


// ----------------- VIEW RENDERERS -----------------

async function renderDashboardView(container) {
    const totalProducts = allProducts.length;
    const totalUsers = allUsers.length;
    const pendingCount = allOrders.filter(o => o.status === 'Pending').length;
    const processingCount = allOrders.filter(o => o.status === 'Processing').length;
    const shippingCount = allOrders.filter(o => o.status === 'Shipped' || o.status === 'Shipping').length;
    const deliveredCount = allOrders.filter(o => o.status === 'Delivered').length;
    const cancelledCount = allOrders.filter(o => o.status === 'Cancelled').length;
    const totalOrdersCount = Math.max(1, allOrders.length);
    const categoriesCount = new Set(allProducts.map(p => p.category)).size;

    // Compute 7-day revenue data
    const last7Days = [];
    for (let i = 6; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        const key = d.toLocaleDateString('en-CA');
        const label = d.toLocaleDateString('en-US', { weekday: 'short' });
        const dayOrders = allOrders.filter(o => new Date(o.created_at).toLocaleDateString('en-CA') === key && o.status !== 'Cancelled');
        const rev = dayOrders.reduce((s, o) => s + parseFloat(o.total || 0), 0);
        last7Days.push({ key, label, rev, count: dayOrders.length });
    }
    const maxDayRev = Math.max(1, ...last7Days.map(d => d.rev));

    // Show loading placeholders while RPC fetches
    container.innerHTML = `
        <!-- Quick Actions Bar -->
        <div class="quick-actions-bar">
            <div style="display:flex;align-items:center;gap:10px;">
                <span style="font-weight:700;color:var(--text-dark);font-size:0.95rem;"><i class="fa-solid fa-bolt" style="color:var(--primary-color);"></i> Quick Actions</span>
                ${pendingCount > 0 ? `<span class="badge badge-pending">${pendingCount} Pending</span>` : ''}
            </div>
            <div class="quick-actions-group">
                <button class="btn btn-primary btn-sm" onclick="openProductModal()"><i class="fa-solid fa-plus"></i> Add Product</button>
                <button class="btn btn-outline btn-sm" onclick="switchView('orders', document.querySelectorAll('.menu-item')[2]); setTimeout(() => filterOrdersByStatus('Pending'), 100)"><i class="fa-solid fa-clock"></i> Pending Queue</button>
                <button class="btn btn-outline btn-sm" onclick="exportAdminOrdersCSV()"><i class="fa-solid fa-file-csv"></i> Export Orders</button>
                <button class="btn btn-outline btn-sm" onclick="switchView('accounting', document.querySelectorAll('.menu-item')[3])"><i class="fa-solid fa-file-invoice-dollar"></i> Accounting</button>
            </div>
        </div>

        <!-- Metrics Grid -->
        <div class="metrics-grid">
            <div class="metric-card">
                <div class="metric-info">
                    <h3>Today's Revenue</h3>
                    <div class="metric-value" id="kpi-today-revenue"><i class="fa-solid fa-spinner fa-spin"></i></div>
                    <span style="font-size:0.75rem;color:var(--text-muted);">Paid & delivered today</span>
                </div>
                <div class="metric-icon bg-green-light">
                    <i class="fa-solid fa-wallet"></i>
                </div>
            </div>
            <div class="metric-card">
                <div class="metric-info">
                    <h3>Today's Orders</h3>
                    <div class="metric-value" id="kpi-today-orders"><i class="fa-solid fa-spinner fa-spin"></i></div>
                    <span style="font-size:0.75rem;color:var(--text-muted);">${pendingCount + processingCount} active in queue</span>
                </div>
                <div class="metric-icon bg-blue-light">
                    <i class="fa-solid fa-cart-shopping"></i>
                </div>
            </div>
            <div class="metric-card">
                <div class="metric-info">
                    <h3>Active Catalog</h3>
                    <div class="metric-value">${totalProducts}</div>
                    <span style="font-size:0.75rem;color:var(--text-muted);">Across ${categoriesCount} categories</span>
                </div>
                <div class="metric-icon bg-orange-light">
                    <i class="fa-solid fa-boxes-stacked"></i>
                </div>
            </div>
            <div class="metric-card">
                <div class="metric-info">
                    <h3>Total Customers</h3>
                    <div class="metric-value">${totalUsers}</div>
                    <span style="font-size:0.75rem;color:var(--text-muted);">${allOrders.length} lifetime orders</span>
                </div>
                <div class="metric-icon bg-purple-light">
                    <i class="fa-solid fa-users"></i>
                </div>
            </div>
        </div>

        <!-- Analytics Row -->
        <div class="analytics-grid">
            <div class="panel">
                <div class="panel-header" style="margin-bottom:10px;">
                    <h2 class="panel-title"><i class="fa-solid fa-chart-column"></i> Last 7 Days Revenue</h2>
                    <span style="font-size:0.82rem;color:var(--text-muted);font-weight:600;">Total: Rs. ${last7Days.reduce((s,d)=>s+d.rev,0).toFixed(0)}</span>
                </div>
                <div class="chart-bars">
                    ${last7Days.map(d => {
                        const pct = Math.max(4, Math.round((d.rev / maxDayRev) * 100));
                        return `
                            <div class="chart-bar-col" title="${d.key}: ${d.count} orders, Rs. ${d.rev.toFixed(0)}">
                                <span class="chart-bar-val">${d.rev > 0 ? 'Rs.' + Math.round(d.rev) : '0'}</span>
                                <div class="chart-bar-track">
                                    <div class="chart-bar-fill" style="height:${pct}%;"></div>
                                </div>
                                <span class="chart-bar-label">${d.label}</span>
                            </div>
                        `;
                    }).join('')}
                </div>
            </div>

            <div class="panel">
                <div class="panel-header" style="margin-bottom:14px;">
                    <h2 class="panel-title"><i class="fa-solid fa-chart-pie"></i> Order Breakdown</h2>
                    <span style="font-size:0.82rem;color:var(--text-muted);">${allOrders.length} orders</span>
                </div>
                <div class="status-breakdown-list">
                    ${[
                        { label: 'Pending', count: pendingCount, color: '#f59e0b', filter: 'Pending' },
                        { label: 'Processing', count: processingCount, color: '#3b82f6', filter: 'Processing' },
                        { label: 'Shipping', count: shippingCount, color: '#8b5cf6', filter: 'Shipping' },
                        { label: 'Delivered', count: deliveredCount, color: '#10b981', filter: 'Delivered' },
                        { label: 'Cancelled', count: cancelledCount, color: '#ef4444', filter: 'Cancelled' }
                    ].map(st => {
                        const pct = Math.round((st.count / totalOrdersCount) * 100);
                        return `
                            <div class="status-breakdown-item" onclick="switchView('orders', document.querySelectorAll('.menu-item')[2]); setTimeout(() => filterOrdersByStatus('${st.filter}'), 100)">
                                <div class="status-breakdown-top">
                                    <span>${st.label}</span>
                                    <span>${st.count} (${pct}%)</span>
                                </div>
                                <div class="status-bar-bg">
                                    <div class="status-bar-fill" style="width:${pct}%;background:${st.color};"></div>
                                </div>
                            </div>
                        `;
                    }).join('')}
                </div>
            </div>
        </div>

        <!-- Active Order Queue Panel -->
        <div class="panel" style="margin-top: 20px;">
            <div class="panel-header">
                <h2 class="panel-title"><i class="fa-solid fa-clock-rotate-left"></i> Active Order Queue</h2>
                <div style="display: flex; gap: 8px;">
                    <button class="btn btn-outline btn-sm" onclick="switchView('orders', document.querySelectorAll('.menu-item')[2])">View All Orders</button>
                    <button class="btn btn-primary btn-sm" onclick="switchView('orders', document.querySelectorAll('.menu-item')[2]); setTimeout(() => filterOrdersByStatus('History'), 200)"><i class="fa-solid fa-clock-rotate-left"></i> History</button>
                </div>
            </div>
            
            <div class="table-responsive">
                <table class="admin-table">
                    <thead>
                        <tr>
                            <th>Order ID</th>
                            <th>Customer</th>
                            <th>Order Age</th>
                            <th>Current Status</th>
                            <th>Status Duration</th>
                            <th>Total</th>
                            <th>Payment</th>
                            <th>Placed At</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${allOrders.filter(o => o.status !== 'Delivered' && o.status !== 'Cancelled').slice(0, 5).map(order => {
                            const user = allUsers.find(u => u.id === order.user_id);
                            const customerName = escapeHTML(order.full_name || (user ? user.full_name : 'Guest User'));
                            const formattedDate = new Date(order.created_at).toLocaleDateString('en-US', {
                                month: 'short',
                                day: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit'
                            });
                            
                            const age = getOrderAge(order);
                            const duration = getStatusDurationInfo(order);
                            const normStatus = normalizeStatus(order.status);
                            
                            return `
                                <tr data-order-id="${order.id}">
                                    <td style="font-weight: 600;">FC-${order.id}</td>
                                    <td>${customerName}</td>
                                    <td>
                                        <span class="age-badge"><i class="fa-regular fa-clock"></i> <span class="live-order-age">${age.text}</span></span>
                                    </td>
                                    <td><span class="badge badge-${order.status.toLowerCase()}">${normStatus}</span></td>
                                    <td>
                                        <div class="status-duration-box">
                                            <span class="status-duration-val ${duration.isWarning ? 'duration-warning' : ''}">
                                                <span class="live-status-duration">${duration.label}: ${duration.durationText}</span>
                                            </span>
                                            ${duration.isWarning ? '<span class="age-warning-pill"><i class="fa-solid fa-triangle-exclamation"></i> Long Wait</span>' : ''}
                                        </div>
                                    </td>
                                    <td style="font-weight: bold; color: var(--primary-color);">Rs. ${parseFloat(order.total).toFixed(2)}</td>
                                    <td><span class="badge ${order.payment_status === 'Paid' ? 'badge-delivered' : 'badge-cancelled'}">${order.payment_status || 'Unpaid'}</span></td>
                                    <td style="color: var(--text-light); font-size: 0.85rem;">${formattedDate}</td>
                                </tr>
                            `;
                        }).join('')}
                        ${allOrders.filter(o => o.status !== 'Delivered' && o.status !== 'Cancelled').length === 0 ? '<tr><td colspan="8" style="text-align: center; color: var(--text-light); padding: 30px;">No active orders in queue.</td></tr>' : ''}
                    </tbody>
                </table>
            </div>
        </div>
    `;

    // Fetch today's metrics from RPC
    try {
        const { data, error } = await window.supabase.rpc('get_today_metrics');
        if (error) throw error;
        const metrics = data && data[0] ? data[0] : { today_revenue: 0, today_orders_count: 0 };
        const revEl = document.getElementById('kpi-today-revenue');
        const ordEl = document.getElementById('kpi-today-orders');
        if (revEl) revEl.textContent = `Rs. ${parseFloat(metrics.today_revenue || 0).toFixed(2)}`;
        if (ordEl) ordEl.textContent = metrics.today_orders_count || 0;
    } catch (err) {
        console.warn('get_today_metrics RPC error:', err);
        // Fallback: calculate locally from allOrders
        const todayStr = new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD
        const todayOrders = allOrders.filter(o => {
            const d = new Date(o.created_at).toLocaleDateString('en-CA');
            return d === todayStr;
        });
        const todayRevenue = todayOrders
            .filter(o => o.payment_status === 'Paid' || o.status === 'Delivered')
            .reduce((sum, o) => sum + parseFloat(o.total || 0), 0);
        const revEl = document.getElementById('kpi-today-revenue');
        const ordEl = document.getElementById('kpi-today-orders');
        if (revEl) revEl.textContent = `Rs. ${todayRevenue.toFixed(2)}`;
        if (ordEl) ordEl.textContent = todayOrders.length;
    }
}

let adminProdCategory = 'all';
let adminProdSort = 'default';
let adminProdViewMode = (window.innerWidth <= 768) ? 'grid' : 'table'; // phones: easy-to-tap cards

function renderProductsView(container) {
    const categories = ['all', ...new Set(allProducts.map(p => p.category))];

    container.innerHTML = `
        <div class="panel">
            <div class="panel-header">
                <h2 class="panel-title"><i class="fa-solid fa-boxes-stacked"></i> Products Catalog (${allProducts.length})</h2>
                <div style="display: flex; gap: 10px; flex-wrap: wrap; align-items: center;">
                    <div class="search-bar" style="display: flex; background: var(--bg-color); border-radius: 8px; border: 1px solid var(--border-color); padding: 4px 8px; min-width: 220px;">
                        <i class="fa-solid fa-magnifying-glass" style="padding: 9px; color: var(--text-light);"></i>
                        <input type="text" id="adminSearchInput" oninput="filterAdminProducts()" placeholder="Search catalog..." style="flex: 1; border: none; background: transparent; padding: 5px 8px 5px 0; outline: none; color: var(--text-dark);">
                    </div>
                    <select id="adminProdSortSelect" class="form-control" style="width:auto;padding:8px 12px;cursor:pointer;" onchange="adminProdSort=this.value; filterAdminProducts();">
                        <option value="default">Sort: Default</option>
                        <option value="price-asc">Price: Low–High</option>
                        <option value="price-desc">Price: High–Low</option>
                        <option value="name-asc">Name: A–Z</option>
                    </select>
                    <button class="btn btn-outline btn-sm" onclick="setAdminProductView('${adminProdViewMode === 'table' ? 'grid' : 'table'}')" title="Toggle Grid/Table View">
                        <i class="fa-solid fa-${adminProdViewMode === 'table' ? 'grip' : 'table-list'}"></i>
                    </button>
                    <button class="btn btn-outline btn-sm" onclick="exportAdminProductsCSV()"><i class="fa-solid fa-file-csv"></i> Export</button>
                    <button class="btn btn-primary btn-sm" onclick="openProductModal()"><i class="fa-solid fa-plus"></i> Add Product</button>
                </div>
            </div>

            <div class="admin-cat-pills" id="adminCatPills">
                ${categories.map(cat => `
                    <button type="button" class="admin-cat-pill ${adminProdCategory === cat ? 'active' : ''}" onclick="setAdminProdCategory('${cat}', this)">
                        ${cat === 'all' ? 'All (' + allProducts.length + ')' : cat}
                    </button>
                `).join('')}
            </div>

            <div id="adminProductsGridContainer" class="admin-prod-grid" style="display:${adminProdViewMode === 'grid' ? 'grid' : 'none'};"></div>
            
            <div class="table-responsive" id="adminProductsTableContainer" style="display:${adminProdViewMode === 'table' ? 'block' : 'none'};">
                <table class="admin-table">
                    <thead>
                        <tr>
                            <th>ID</th>
                            <th>Image</th>
                            <th>Name</th>
                            <th>Category</th>
                            <th>Unit</th>
                            <th>Price</th>
                            <th style="text-align: right;">Actions</th>
                        </tr>
                    </thead>
                    <tbody id="adminProductsTableBody">
                        <!-- Loaded dynamically -->
                    </tbody>
                </table>
            </div>
        </div>
    `;
    
    // Load rows immediately
    filterAdminProducts();
}

window.setAdminProdCategory = function(cat, btn) {
    adminProdCategory = cat;
    document.querySelectorAll('.admin-cat-pill').forEach(b => b.classList.remove('active'));
    if (btn) btn.classList.add('active');
    filterAdminProducts();
};

window.setAdminProductView = function(mode) {
    adminProdViewMode = mode;
    const activeMenu = document.querySelectorAll('.menu-item')[1];
    renderProductsView(document.getElementById('dynamicViewContent'));
    if (activeMenu) activeMenu.classList.add('active');
};

window.exportAdminProductsCSV = function() {
    const headers = ['ID', 'Name', 'Category', 'Unit', 'Price (Rs.)'];
    const rows = allProducts.map(p => [p.id, `"${(p.name || '').replace(/"/g, '""')}"`, p.category, p.unit || 'kg', p.price]);
    const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `freshcart-products-${new Date().toISOString().slice(0,10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Products catalog exported to CSV!', 'success');
};

window.filterAdminProducts = function() {
    const searchVal = document.getElementById('adminSearchInput')?.value.toLowerCase().trim() || '';
    const tbody = document.getElementById('adminProductsTableBody');
    const gridEl = document.getElementById('adminProductsGridContainer');
    if (!tbody && !gridEl) return;

    let filtered = allProducts.filter(p => {
        const matchesCat = adminProdCategory === 'all' || p.category === adminProdCategory;
        const matchesSearch = !searchVal ||
            p.name.toLowerCase().includes(searchVal) || 
            p.category.toLowerCase().includes(searchVal) ||
            String(p.id).includes(searchVal);
        return matchesCat && matchesSearch;
    });

    if (adminProdSort === 'price-asc') filtered.sort((a, b) => a.price - b.price);
    else if (adminProdSort === 'price-desc') filtered.sort((a, b) => b.price - a.price);
    else if (adminProdSort === 'name-asc') filtered.sort((a, b) => a.name.localeCompare(b.name));

    if (tbody) {
        tbody.innerHTML = filtered.map(prod => `
            <tr>
                <td>${prod.id}</td>
                <td><img src="${prod.image}" alt="${escapeHTML(prod.name)}" class="thumbnail-img" onerror="this.onerror=null;this.src='';this.style.cssText='display:flex;align-items:center;justify-content:center;background:linear-gradient(135deg,#a8edea,#fed6e3);color:#333;width:45px;height:45px;border-radius:6px;font-size:1.1rem;font-weight:700;';this.alt='${prod.name[0]}';"></td>
                <td style="font-weight: 600;">${escapeHTML(prod.name)}</td>
                <td style="text-transform: capitalize;"><span class="badge badge-user">${prod.category}</span></td>
                <td style="font-weight: 500; text-transform: uppercase;">${prod.unit || 'kg'}</td>
                <td style="font-weight: bold; color: var(--primary-color);">Rs. ${parseFloat(prod.price).toFixed(2)}</td>
                <td style="text-align: right;">
                    <div class="action-group" style="justify-content: flex-end;">
                        <button class="btn btn-edit btn-sm" onclick="openProductModal(${prod.id})"><i class="fa-regular fa-pen-to-square"></i> Edit</button>
                        <button class="btn btn-delete btn-sm" onclick="deleteProduct(${prod.id})"><i class="fa-regular fa-trash-can"></i> Delete</button>
                    </div>
                </td>
            </tr>
        `).join('');

        if (filtered.length === 0) {
            tbody.innerHTML = '<tr><td colspan="7" style="text-align: center; color: var(--text-light); padding: 30px;">No matching products found.</td></tr>';
        }
    }

    if (gridEl) {
        gridEl.innerHTML = filtered.length === 0
            ? '<div style="grid-column:1/-1;text-align:center;color:var(--text-light);padding:30px;">No matching products found.</div>'
            : filtered.map(prod => `
                <div class="admin-prod-card">
                    <img src="${typeof imgSrc === 'function' ? imgSrc(prod.image, 200) : prod.image}" alt="${escapeHTML(prod.name)}" loading="lazy" decoding="async" onerror="this.src='images/products/featured_1.jpg'">
                    <div style="display:flex;justify-content:space-between;align-items:center;">
                        <span class="badge badge-user" style="text-transform:capitalize;">${prod.category}</span>
                        <span style="font-size:0.75rem;color:var(--text-muted);">#${prod.id}</span>
                    </div>
                    <div style="font-weight:700;color:var(--text-dark);">${escapeHTML(prod.name)}</div>
                    <div style="font-weight:800;color:var(--primary-color);">Rs. ${parseFloat(prod.price).toFixed(2)} <span style="font-size:0.75rem;font-weight:500;color:var(--text-muted);">/${(prod.unit||'kg').toUpperCase()}</span></div>
                    <div class="action-group" style="margin-top:auto;">
                        <button class="btn btn-edit btn-sm" style="flex:1;" onclick="openProductModal(${prod.id})"><i class="fa-regular fa-pen-to-square"></i> Edit</button>
                        <button class="btn btn-delete btn-sm" onclick="deleteProduct(${prod.id})"><i class="fa-regular fa-trash-can"></i></button>
                    </div>
                </div>
            `).join('');
    }
};

// Filter helper for status sections
window.filterOrdersByStatus = function(status) {
    orderStatusFilter = status;
    renderActiveView();
};

let adminOrderSearch = '';

window.exportAdminOrdersCSV = function() {
    const headers = ['Order ID', 'Customer', 'Phone', 'Address', 'Status', 'Payment', 'Total (Rs.)', 'Created At'];
    const rows = allOrders.map(o => {
        const user = allUsers.find(u => u.id === o.user_id);
        const name = o.full_name || (user ? user.full_name : 'Guest User');
        return [
            `FC-${o.id}`,
            `"${(name || '').replace(/"/g, '""')}"`,
            `"${(o.phone || '').replace(/"/g, '""')}"`,
            `"${(o.address || '').replace(/"/g, '""')}"`,
            o.status,
            o.payment_status || 'Unpaid',
            parseFloat(o.total || 0).toFixed(2),
            new Date(o.created_at).toISOString()
        ];
    });
    const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `freshcart-orders-${new Date().toISOString().slice(0,10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Orders exported to CSV!', 'success');
};

window.handleAdminOrderSearch = function(val) {
    adminOrderSearch = (val || '').toLowerCase().trim();
    const rows = document.querySelectorAll('#dynamicViewContent table.admin-table tbody tr[data-order-id]');
    rows.forEach(tr => {
        const text = tr.textContent.toLowerCase();
        tr.style.display = (!adminOrderSearch || text.includes(adminOrderSearch)) ? '' : 'none';
    });
};

function renderOrdersView(container) {
    const now = new Date();

    // Categorize orders
    const pendingList = allOrders.filter(o => o.status === 'Pending');
    const processingList = allOrders.filter(o => o.status === 'Processing');
    const shippingList = allOrders.filter(o => o.status === 'Shipped' || o.status === 'Shipping');
    const deliveredList = allOrders.filter(o => o.status === 'Delivered');
    const cancelledList = allOrders.filter(o => o.status === 'Cancelled');

    // Compute oldest in each active queue
    function getQueueAgingInfo(list, thresholdDays) {
        if (!list || list.length === 0) {
            return { text: 'None', days: 0, isWarning: false, count: 0 };
        }
        let oldestTimestamp = Infinity;
        let oldestOrder = null;
        list.forEach(o => {
            const t = new Date(o.current_status_started_at || o.created_at).getTime();
            if (t < oldestTimestamp) {
                oldestTimestamp = t;
                oldestOrder = o;
            }
        });
        const diff = Math.max(0, now.getTime() - oldestTimestamp);
        const days = Math.floor(diff / (1000 * 60 * 60 * 24));
        const isWarning = days >= thresholdDays;
        return {
            text: formatDuration(diff),
            days: days,
            isWarning: isWarning,
            count: list.length,
            oldestOrder: oldestOrder
        };
    }

    const pendingStats = getQueueAgingInfo(pendingList, AGING_THRESHOLDS_DAYS.Pending);
    const processingStats = getQueueAgingInfo(processingList, AGING_THRESHOLDS_DAYS.Processing);
    const shippingStats = getQueueAgingInfo(shippingList, AGING_THRESHOLDS_DAYS.Shipping);

    const hasAnyAgingWarning = pendingStats.isWarning || processingStats.isWarning || shippingStats.isWarning;

    // Filter & Sort for current tab (Requirement 7: Longest wait first for active queues)
    let displayOrders = [...allOrders];

    if (orderStatusFilter === 'Pending') {
        displayOrders = [...pendingList];
        // Sort by current_status_started_at ASC (earliest first = longest waiting at top!)
        displayOrders.sort((a, b) => new Date(a.current_status_started_at || a.created_at) - new Date(b.current_status_started_at || b.created_at));
    } else if (orderStatusFilter === 'Processing') {
        displayOrders = [...processingList];
        // Sort by current_status_started_at ASC
        displayOrders.sort((a, b) => new Date(a.current_status_started_at || a.created_at) - new Date(b.current_status_started_at || b.created_at));
    } else if (orderStatusFilter === 'Shipping') {
        displayOrders = [...shippingList];
        // Sort by current_status_started_at ASC
        displayOrders.sort((a, b) => new Date(a.current_status_started_at || a.created_at) - new Date(b.current_status_started_at || b.created_at));
    } else if (orderStatusFilter === 'Delivered') {
        displayOrders = [...deliveredList];
        // Sort by delivered_at DESC
        displayOrders.sort((a, b) => new Date(b.delivered_at || b.current_status_started_at || b.created_at) - new Date(a.delivered_at || a.current_status_started_at || a.created_at));
    } else if (orderStatusFilter === 'Cancelled') {
        displayOrders = [...cancelledList];
        // Sort by cancelled_at DESC
        displayOrders.sort((a, b) => new Date(b.cancelled_at || b.current_status_started_at || b.created_at) - new Date(a.cancelled_at || a.current_status_started_at || a.created_at));
    } else if (orderStatusFilter === 'History') {
        // History: Delivered + Cancelled, newest first
        displayOrders = [...deliveredList, ...cancelledList];
        displayOrders.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    } else {
        // 'all' — exclude Delivered & Cancelled from the main queue (they go to History)
        displayOrders = allOrders.filter(o => o.status !== 'Delivered' && o.status !== 'Cancelled');
        displayOrders.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    }

    container.innerHTML = `
        <div class="panel">
            <div class="panel-header">
                <div>
                    <h2 class="panel-title"><i class="fa-solid fa-truck-ramp-box"></i> Manage Customer Orders</h2>
                    <p style="font-size: 0.85rem; color: var(--text-light); margin-top: 4px;">
                        Dynamic Order Aging & Status Duration Tracking • ${allOrders.length} Total Orders
                    </p>
                </div>
                <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;">
                    <div class="search-bar" style="display: flex; background: var(--bg-color); border-radius: 8px; border: 1px solid var(--border-color); padding: 4px 8px; min-width: 230px;">
                        <i class="fa-solid fa-magnifying-glass" style="padding: 9px; color: var(--text-light);"></i>
                        <input type="text" id="adminOrderSearchInput" value="${adminOrderSearch}" oninput="handleAdminOrderSearch(this.value)" placeholder="Search FC-ID, customer, phone..." style="flex: 1; border: none; background: transparent; padding: 5px 8px 5px 0; outline: none; color: var(--text-dark);">
                    </div>
                    <button class="btn btn-outline btn-sm" onclick="exportAdminOrdersCSV()"><i class="fa-solid fa-file-csv"></i> Export CSV</button>
                </div>
            </div>

            <!-- Aging & Workflow Dashboard Summary (Requirement 12) -->
            <div class="aging-summary-grid">
                <div class="aging-card ${pendingStats.isWarning ? 'has-warning' : ''}">
                    <div class="aging-card-title" style="color: #b45309;">
                        <span><i class="fa-solid fa-clock"></i> Pending</span>
                        ${pendingStats.isWarning ? '<i class="fa-solid fa-triangle-exclamation tab-alert-icon"></i>' : ''}
                    </div>
                    <div class="aging-card-count">${pendingStats.count}</div>
                    <div class="aging-card-sub">
                        ${pendingStats.count > 0 ? `Oldest: ${pendingStats.text}` : 'Queue clear'}
                    </div>
                </div>

                <div class="aging-card ${processingStats.isWarning ? 'has-warning' : ''}">
                    <div class="aging-card-title" style="color: #1d4ed8;">
                        <span><i class="fa-solid fa-gears"></i> Processing</span>
                        ${processingStats.isWarning ? '<i class="fa-solid fa-triangle-exclamation tab-alert-icon"></i>' : ''}
                    </div>
                    <div class="aging-card-count">${processingStats.count}</div>
                    <div class="aging-card-sub">
                        ${processingStats.count > 0 ? `Oldest: ${processingStats.text}` : 'Queue clear'}
                    </div>
                </div>

                <div class="aging-card ${shippingStats.isWarning ? 'has-warning' : ''}">
                    <div class="aging-card-title" style="color: #7e22ce;">
                        <span><i class="fa-solid fa-truck-fast"></i> Shipping</span>
                        ${shippingStats.isWarning ? '<i class="fa-solid fa-triangle-exclamation tab-alert-icon"></i>' : ''}
                    </div>
                    <div class="aging-card-count">${shippingStats.count}</div>
                    <div class="aging-card-sub">
                        ${shippingStats.count > 0 ? `Oldest: ${shippingStats.text}` : 'Queue clear'}
                    </div>
                </div>

                <div class="aging-card">
                    <div class="aging-card-title" style="color: #15803d;">
                        <span><i class="fa-solid fa-circle-check"></i> Delivered</span>
                    </div>
                    <div class="aging-card-count">${deliveredList.length}</div>
                    <div class="aging-card-sub">Completed orders</div>
                </div>

                <div class="aging-card">
                    <div class="aging-card-title" style="color: #b91c1c;">
                        <span><i class="fa-solid fa-ban"></i> Cancelled</span>
                    </div>
                    <div class="aging-card-count">${cancelledList.length}</div>
                    <div class="aging-card-sub">Archived orders</div>
                </div>
            </div>

            ${hasAnyAgingWarning ? `
                <div style="background: #fff1f2; border: 1px solid #fecdd3; border-radius: 10px; padding: 12px 18px; margin-bottom: 20px; display: flex; align-items: center; gap: 12px; color: #9f1239; font-size: 0.88rem;">
                    <i class="fa-solid fa-triangle-exclamation" style="font-size: 1.2rem; color: #e11d48;"></i>
                    <div>
                        <strong>Order Aging Notice:</strong> Unusually long wait times detected in your active queues (thresholds: Pending > 2d, Processing > 2d, Shipping > 3d). 
                        Orders waiting the longest are automatically prioritized at the top of each status view.
                    </div>
                </div>
            ` : ''}

            <!-- Status Section Tabs (Requirement 6) -->
            <div class="status-tabs">
                <button class="status-tab-btn ${orderStatusFilter === 'all' ? 'active' : ''}" onclick="filterOrdersByStatus('all')">
                    <i class="fa-solid fa-list"></i> Active Queue <span class="status-tab-count">${allOrders.filter(o => o.status !== 'Delivered' && o.status !== 'Cancelled').length}</span>
                </button>
                <button class="status-tab-btn ${orderStatusFilter === 'Pending' ? 'active' : ''}" onclick="filterOrdersByStatus('Pending')">
                    <i class="fa-solid fa-clock"></i> Pending <span class="status-tab-count">${pendingList.length}</span>
                    ${pendingStats.isWarning ? '<i class="fa-solid fa-triangle-exclamation tab-alert-icon" title="Long wait orders in Pending"></i>' : ''}
                </button>
                <button class="status-tab-btn ${orderStatusFilter === 'Processing' ? 'active' : ''}" onclick="filterOrdersByStatus('Processing')">
                    <i class="fa-solid fa-gears"></i> Processing <span class="status-tab-count">${processingList.length}</span>
                    ${processingStats.isWarning ? '<i class="fa-solid fa-triangle-exclamation tab-alert-icon" title="Long wait orders in Processing"></i>' : ''}
                </button>
                <button class="status-tab-btn ${orderStatusFilter === 'Shipping' ? 'active' : ''}" onclick="filterOrdersByStatus('Shipping')">
                    <i class="fa-solid fa-truck-fast"></i> Shipping <span class="status-tab-count">${shippingList.length}</span>
                    ${shippingStats.isWarning ? '<i class="fa-solid fa-triangle-exclamation tab-alert-icon" title="Long wait orders in Shipping"></i>' : ''}
                </button>
                <button class="status-tab-btn ${orderStatusFilter === 'History' ? 'active' : ''}" onclick="filterOrdersByStatus('History')" style="border-left: 3px solid #7e22ce;">
                    <i class="fa-solid fa-clock-rotate-left"></i> History <span class="status-tab-count">${deliveredList.length + cancelledList.length}</span>
                </button>
            </div>

            <!-- Admin Order Table (Requirement 5) -->
            <div class="table-responsive">
                <table class="admin-table">
                    <thead>
                        <tr>
                            <th>Order ID</th>
                            <th>Customer</th>
                            <th>Order Date</th>
                            <th>Order Age</th>
                            <th>Current Status</th>
                            <th>Status Duration</th>
                            <th>Total Amount</th>
                            <th>Payment Status</th>
                            <th style="text-align: right;">Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${displayOrders.map(order => {
                            const user = allUsers.find(u => u.id === order.user_id);
                            const customerName = escapeHTML(order.full_name || (user ? user.full_name : 'Guest User'));
                            
                            const formattedDate = new Date(order.created_at).toLocaleString('en-US', {
                                month: 'short',
                                day: 'numeric',
                                year: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit'
                            });
                            
                            const orderAge = getOrderAge(order, now);
                            const durationInfo = getStatusDurationInfo(order, now);
                            const normStatus = normalizeStatus(order.status);

                            const statusIcons = {
                                'Pending': 'fa-clock',
                                'Processing': 'fa-gears',
                                'Shipping': 'fa-truck-fast',
                                'Shipped': 'fa-truck-fast',
                                'Delivered': 'fa-circle-check',
                                'Cancelled': 'fa-ban'
                            };
                            const statusIcon = statusIcons[normStatus] || statusIcons[order.status] || 'fa-circle';
                            const badgeClass = normStatus.toLowerCase();
                            
                            return `
                                <tr data-order-id="${order.id}">
                                    <td style="font-weight: 700; font-family: monospace; font-size: 0.95rem;">
                                        FC-${order.id}
                                    </td>
                                    <td>
                                        <div style="font-weight: 600;">${customerName}</div>
                                        <div style="font-size:0.75rem; color:var(--text-light); max-width: 160px; overflow:hidden; text-overflow:ellipsis;" title="${escapeHTML(order.phone || '')} ${escapeHTML(order.shipping_address || '')}">
                                            <i class="fa-solid fa-phone" style="font-size: 0.7rem;"></i> ${escapeHTML(order.phone || 'No phone')}
                                        </div>
                                    </td>
                                    <td style="font-size: 0.85rem; color: var(--text-dark); white-space: nowrap;">
                                        ${formattedDate}
                                    </td>
                                    <td>
                                        <span class="age-badge" title="Total time since order placed on ${formattedDate}">
                                            <i class="fa-regular fa-clock"></i> 
                                            <span class="live-order-age">${orderAge.text}</span>
                                        </span>
                                    </td>
                                    <td>
                                        <span id="badge-status-${order.id}" class="badge badge-${badgeClass}">
                                            <i class="fa-solid ${statusIcon}"></i> ${normStatus}
                                        </span>
                                    </td>
                                    <td>
                                        <div class="status-duration-box">
                                            ${durationInfo.isCompleted ? `
                                                <span class="status-duration-val" style="color: ${order.status === 'Delivered' ? '#166534' : '#991b1b'};">
                                                    <i class="fa-solid ${order.status === 'Delivered' ? 'fa-circle-check' : 'fa-ban'}"></i>
                                                    <span class="live-status-duration">${durationInfo.label} ${durationInfo.durationText}</span>
                                                </span>
                                                <span class="status-duration-sub">${durationInfo.subtitle}</span>
                                            ` : `
                                                <span class="status-duration-val ${durationInfo.isWarning ? 'duration-warning' : ''}">
                                                    <span class="live-status-duration">${durationInfo.label}: ${durationInfo.durationText}</span>
                                                </span>
                                                ${durationInfo.isWarning ? `<span class="age-warning-pill"><i class="fa-solid fa-triangle-exclamation"></i> Over ${durationInfo.threshold}d</span>` : ''}
                                                <span class="status-duration-sub">${durationInfo.subtitle}</span>
                                            `}
                                        </div>
                                    </td>
                                    <td style="font-weight: 800; color: var(--primary-color); white-space: nowrap;">
                                        Rs. ${parseFloat(order.total).toFixed(2)}
                                    </td>
                                    <td>
                                        <select class="form-control" style="padding: 4px 8px; font-size: 0.82rem; width: auto; cursor: pointer; margin-bottom: 2px;" onchange="updatePaymentStatus(${order.id}, this.value)">
                                            <option value="Pending" ${order.payment_status === 'Pending' ? 'selected' : ''}>Pending</option>
                                            <option value="Paid" ${order.payment_status === 'Paid' ? 'selected' : ''}>Paid</option>
                                            <option value="Failed" ${order.payment_status === 'Failed' ? 'selected' : ''}>Failed</option>
                                        </select>
                                        <div style="font-size: 0.7rem; color: var(--text-light);">${order.payment_method || 'eSewa'}</div>
                                    </td>
                                    <td style="text-align: right;">
                                        <div style="display: inline-flex; flex-direction: column; gap: 6px; align-items: flex-end;">
                                            <div style="display: flex; gap: 6px; align-items: center;">
                                                <select class="form-control" style="padding: 5px 10px; font-size: 0.82rem; width: auto; cursor: pointer; font-weight: 600;" onchange="updateOrderStatus(${order.id}, this.value)">
                                                    <option value="Pending" ${order.status === 'Pending' ? 'selected' : ''}>Pending</option>
                                                    <option value="Processing" ${order.status === 'Processing' ? 'selected' : ''}>Processing</option>
                                                    <option value="Shipped" ${order.status === 'Shipped' || order.status === 'Shipping' ? 'selected' : ''}>Shipping</option>
                                                    <option value="Delivered" ${order.status === 'Delivered' ? 'selected' : ''}>Delivered</option>
                                                    <option value="Cancelled" ${order.status === 'Cancelled' ? 'selected' : ''}>Cancelled</option>
                                                </select>
                                                <button class="btn btn-outline btn-sm" onclick="viewOrderHistory(${order.id})" title="View Complete Status Audit Trail" style="padding: 5px 10px; white-space: nowrap;">
                                                    <i class="fa-solid fa-clock-rotate-left"></i> Timeline
                                                </button>
                                                <button class="btn btn-outline btn-sm" onclick="printAdminInvoice(${order.id})" title="Print Tax Invoice" style="padding: 5px 10px; white-space: nowrap;">
                                                    <i class="fa-solid fa-print"></i> Invoice
                                                </button>
                                            </div>
                                            ${(order.status === 'Delivered' && adminProfile && adminProfile.role === 'admin') ? `
                                                <button class="btn btn-sm" onclick="revertOrderToProcessing(${order.id})" title="Revert this delivered order back to Processing" style="background: #fef3c7; color: #92400e; border: 1px solid #fcd34d; padding: 5px 12px; border-radius: 6px; font-size: 0.8rem; cursor: pointer; white-space: nowrap;">
                                                    <i class="fa-solid fa-rotate-left"></i> Revert to Processing
                                                </button>
                                            ` : ''}
                                            <div style="display: flex; align-items: center; gap: 4px;">
                                                <span style="font-size: 0.72rem; color: var(--text-light);">Est. Delivery:</span>
                                                <input type="date" class="form-control" style="padding: 3px 6px; font-size: 0.75rem; width: auto;" value="${order.delivery_date || ''}" onchange="updateDeliveryDate(${order.id}, this.value)">
                                            </div>
                                        </div>
                                    </td>
                                </tr>
                            `;
                        }).join('')}
                        ${displayOrders.length === 0 ? `
                            <tr>
                                <td colspan="9" style="text-align: center; color: var(--text-light); padding: 40px;">
                                    <i class="fa-solid fa-inbox" style="font-size: 2rem; margin-bottom: 10px; display: block; opacity: 0.5;"></i>
                                    ${orderStatusFilter === 'History' ? 'No completed or cancelled orders in history yet.' : `No orders found in the "${orderStatusFilter}" status section.`}
                                </td>
                            </tr>
                        ` : ''}
                    </tbody>
                </table>
            </div>
        </div>
    `;
}

let adminUserSearch = '';
let adminUserRoleFilter = 'all';

function renderUsersView(container) {
    // Compute per-user order stats
    const userStatsMap = {};
    allOrders.forEach(o => {
        if (!o.user_id) return;
        if (!userStatsMap[o.user_id]) userStatsMap[o.user_id] = { count: 0, spent: 0 };
        userStatsMap[o.user_id].count += 1;
        if (o.status !== 'Cancelled') {
            userStatsMap[o.user_id].spent += parseFloat(o.total || 0);
        }
    });

    const filteredUsers = allUsers.filter(u => {
        const name = (u.full_name || 'User').toLowerCase();
        const id = String(u.id || '').toLowerCase();
        const matchesSearch = !adminUserSearch || name.includes(adminUserSearch) || id.includes(adminUserSearch);
        const matchesRole = adminUserRoleFilter === 'all' || u.role === adminUserRoleFilter;
        return matchesSearch && matchesRole;
    });

    container.innerHTML = `
        <div class="panel">
            <div class="panel-header">
                <h2 class="panel-title"><i class="fa-solid fa-users"></i> Registered Customers (${filteredUsers.length} / ${allUsers.length})</h2>
                <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;">
                    <div class="search-bar" style="display: flex; background: var(--bg-color); border-radius: 8px; border: 1px solid var(--border-color); padding: 4px 8px; min-width: 210px;">
                        <i class="fa-solid fa-magnifying-glass" style="padding: 9px; color: var(--text-light);"></i>
                        <input type="text" id="adminUserSearchInput" value="${adminUserSearch}" oninput="adminUserSearch=this.value.toLowerCase().trim(); renderUsersView(document.getElementById('dynamicViewContent'));" placeholder="Search name or ID..." style="flex: 1; border: none; background: transparent; padding: 5px 8px 5px 0; outline: none; color: var(--text-dark);">
                    </div>
                    <select class="form-control" style="width:auto;padding:8px 12px;cursor:pointer;" onchange="adminUserRoleFilter=this.value; renderUsersView(document.getElementById('dynamicViewContent'));">
                        <option value="all" ${adminUserRoleFilter === 'all' ? 'selected' : ''}>All Roles</option>
                        <option value="user" ${adminUserRoleFilter === 'user' ? 'selected' : ''}>Customers Only</option>
                        <option value="admin" ${adminUserRoleFilter === 'admin' ? 'selected' : ''}>Admins Only</option>
                    </select>
                </div>
            </div>
            
            <div class="table-responsive">
                <table class="admin-table">
                    <thead>
                        <tr>
                            <th>Avatar</th>
                            <th>Customer Name</th>
                            <th>Orders</th>
                            <th>Total Spent</th>
                            <th>Account ID</th>
                            <th>System Role</th>
                            <th>Toggle Admin Access</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${filteredUsers.map(profile => {
                            const name = profile.full_name || 'User';
                            const letter = name[0].toUpperCase();
                            const stats = userStatsMap[profile.id] || { count: 0, spent: 0 };
                            
                            return `
                                <tr>
                                    <td>
                                        <div class="admin-avatar" style="background-color: ${profile.role === 'admin' ? '#e74c3c' : 'var(--primary-color)'}; font-size: 1rem; width: 35px; height: 35px;">${letter}</div>
                                    </td>
                                    <td style="font-weight: 600;">${escapeHTML(name)}</td>
                                    <td><span class="badge badge-user">${stats.count} order${stats.count !== 1 ? 's' : ''}</span></td>
                                    <td style="font-weight: 700; color: var(--primary-color);">Rs. ${stats.spent.toFixed(2)}</td>
                                    <td style="font-family: monospace; font-size: 0.82rem; color: var(--text-light);">${profile.id}</td>
                                    <td><span id="role-badge-${profile.id}" class="badge ${profile.role === 'admin' ? 'badge-admin' : 'badge-user'}">${profile.role}</span></td>
                                    <td>
                                        <select class="form-control" style="padding: 6px 12px; font-size: 0.85rem; width: auto; cursor: pointer;" onchange="updateUserRole('${profile.id}', this.value)">
                                            <option value="user" ${profile.role === 'user' ? 'selected' : ''}>Standard User</option>
                                            <option value="admin" ${profile.role === 'admin' ? 'selected' : ''}>Administrator</option>
                                        </select>
                                    </td>
                                </tr>
                            `;
                        }).join('')}
                        ${filteredUsers.length === 0 ? '<tr><td colspan="7" style="text-align:center;padding:30px;color:var(--text-light);">No matching customers found.</td></tr>' : ''}
                    </tbody>
                </table>
            </div>
        </div>
    `;
}

// ----------------- CORE DATA OPERATIONS -----------------

window.updateModalImagePreview = function(url) {
    const img = document.getElementById('modalProdImgPreview');
    if (img) img.src = url || 'images/products/featured_1.jpg';
};

// Add/Edit Product Modal triggers
window.openProductModal = function(productId = null) {
    const modal = document.getElementById('productModal');
    const title = document.getElementById('modalTitle');
    const form = document.getElementById('productForm');
    
    // Reset Form
    form.reset();
    document.getElementById('modalProductId').value = '';
    
    if (productId) {
        title.textContent = 'Edit Product';
        const prod = allProducts.find(p => p.id === productId);
        if (prod) {
            document.getElementById('modalProductId').value = prod.id;
            document.getElementById('modalProdName').value = prod.name;
            document.getElementById('modalProdCategory').value = prod.category;
            document.getElementById('modalProdPrice').value = prod.price;
            document.getElementById('modalProdUnit').value = prod.unit || 'kg';
            document.getElementById('modalProdImage').value = prod.image;
            updateModalImagePreview(prod.image);
            if (typeof apFillProductExtras === 'function') apFillProductExtras(prod);
        }
    } else {
        title.textContent = 'Add New Product';
        // Set generic placeholder image
        document.getElementById('modalProdImage').value = 'images/products/featured_1.jpg';
        updateModalImagePreview('images/products/product_1.jpg');
    }
    
    modal.classList.add('active');
};

window.closeProductModal = function() {
    const modal = document.getElementById('productModal');
    if (modal) modal.classList.remove('active');
};

window.handleProductFormSubmit = async function(e) {
    e.preventDefault();
    
    const id = document.getElementById('modalProductId').value;
    const name = document.getElementById('modalProdName').value.trim();
    const category = document.getElementById('modalProdCategory').value;
    const price = parseFloat(document.getElementById('modalProdPrice').value);
    const unit = document.getElementById('modalProdUnit').value;
    const image = document.getElementById('modalProdImage').value.trim();
    
    try {
        const baseData = { name, category, price, unit, image };
        const extras = (typeof apReadProductExtras === 'function') ? apReadProductExtras() : {};
        let prodData = { ...baseData, ...extras };
        // If the optional columns are not in the database yet, save the basic fields and tell the admin.
        const runSave = async (data) => id
            ? window.supabase.from('products').update(data).eq('id', id)
            : window.supabase.from('products').insert(data);
        let { error } = await runSave(prodData);
        if (error && Object.keys(extras).length && typeof apIsColumnError === 'function' && apIsColumnError(error)) {
            ({ error } = await runSave(baseData));
            if (!error) showToast(apMigrationHint, "info");
        }
        if (error) throw error;

        if (id) {
            showToast("Product updated successfully in the database!", "success");
        } else {
            showToast("New product inserted into the database!", "success");
        }
        
        closeProductModal();
        await loadAllDashboardData();
        renderActiveView();
        
    } catch (err) {
        console.error("Product save failed:", err);
        showToast(err.message || "Failed to save product", "error");
    }
};

window.deleteProduct = async function(productId) {
    if (!confirm("Are you sure you want to permanently delete this product from the store catalog?")) {
        return;
    }
    
    try {
        const { error } = await window.supabase
            .from('products')
            .delete()
            .eq('id', productId);
            
        if (error) throw error;
        
        showToast("Product deleted from database successfully.", "success");
        await loadAllDashboardData();
        renderActiveView();
        
    } catch (err) {
        console.error("Product deletion failed:", err);
        showToast(err.message || "Failed to delete product", "error");
    }
};

window.updateOrderStatus = async function(orderId, newStatus) {
    try {
        const order = allOrders.find(o => o.id === orderId);
        if (!order) return;

        if (order.status === newStatus) return; // No change

        // Allowed transitions validation (Requirement 15)
        if (order.status === 'Delivered' && newStatus !== 'Delivered') {
            if (!confirm("This order is already marked Delivered. Are you sure you want to change its status?")) {
                renderActiveView();
                return;
            }
        }
        if (order.status === 'Cancelled' && newStatus !== 'Cancelled') {
            if (!confirm("This order was Cancelled. Are you sure you want to reopen it?")) {
                renderActiveView();
                return;
            }
        }

        const nowIso = new Date().toISOString();
        const updatePayload = {
            status: newStatus,
            current_status_started_at: nowIso
        };

        if (newStatus === 'Delivered') {
            updatePayload.delivered_at = nowIso;
        } else if (newStatus === 'Cancelled') {
            updatePayload.cancelled_at = nowIso;
        }

        const { error } = await window.supabase
            .from('orders')
            .update(updatePayload)
            .eq('id', orderId);

        if (error) throw error;

        // Dispatch Brevo Order Status Update Email if customer email is available
        const customerEmail = order.email || order.customer_email || allUsers.find(u => u.id === order.user_id)?.email || null;
        const customerName = order.full_name || allUsers.find(u => u.id === order.user_id)?.full_name || 'Customer';
        let emailNote = '';
        const EMAIL_STATUSES = ['Processing', 'Shipped', 'Shipping', 'Delivered', 'Cancelled'];
        if (customerEmail && EMAIL_STATUSES.includes(newStatus) && typeof window.sendOrderStatusEmail === 'function') {
            window.sendOrderStatusEmail({ ...order, status: newStatus }, newStatus, customerEmail, customerName);
            emailNote = ` Email sent to ${customerEmail}.`;
        } else if (!customerEmail && EMAIL_STATUSES.includes(newStatus)) {
            emailNote = ' (No customer email on this order - email not sent.)';
        }

        showToast(`Order #FC-${orderId} moved to ${normalizeStatus(newStatus)}.${emailNote}`, "success");

        // Reload data to fetch trigger-generated history entries & new timestamps
        await loadAllDashboardData();
        renderActiveView();

    } catch (err) {
        console.error("Failed to update order status:", err);
        showToast(err.message || "Status update failed", "error");
        renderActiveView();
    }
};

// Admin-only: revert a Delivered order back to Processing
window.revertOrderToProcessing = async function(orderId) {
    // Double-check admin role on the client side (server RLS is the real guard)
    if (!adminProfile || adminProfile.role !== 'admin') {
        showToast('Access denied. Only admins can revert delivered orders.', 'error');
        return;
    }

    const order = allOrders.find(o => o.id === orderId);
    if (!order) return;

    if (order.status !== 'Delivered') {
        showToast('Only Delivered orders can be reverted to Processing.', 'error');
        return;
    }

    if (!confirm(`Revert Order FC-${orderId} from Delivered back to Processing?\n\nThis action is logged and should only be done if the delivery failed or was recorded by mistake.`)) {
        return;
    }

    try {
        const nowIso = new Date().toISOString();
        const { error } = await window.supabase
            .from('orders')
            .update({
                status: 'Processing',
                current_status_started_at: nowIso,
                delivered_at: null
            })
            .eq('id', orderId);

        if (error) throw error;

        showToast(`Order FC-${orderId} has been reverted to Processing.`, 'success');
        await loadAllDashboardData();
        renderActiveView();
    } catch (err) {
        console.error('Revert order failed:', err);
        showToast(err.message || 'Failed to revert order.', 'error');
    }
};

// View Order History & Lifecycle Timeline Modal
window.viewOrderHistory = function(orderId) {
    const order = allOrders.find(o => o.id === orderId);
    if (!order) return;

    const user = allUsers.find(u => u.id === order.user_id);
    const customerName = escapeHTML(order.full_name || (user ? user.full_name : 'Guest User'));
    const now = new Date();

    const orderAge = getOrderAge(order, now);
    const durationInfo = getStatusDurationInfo(order, now);
    const normStatus = normalizeStatus(order.status);

    const historyRecords = allStatusHistory.filter(h => h.order_id === orderId);

    // Build timeline events
    let timelineEvents = [];

    // Base event: Order Created
    const createdDate = new Date(order.created_at);
    timelineEvents.push({
        status: 'Order Placed (Pending)',
        previousStatus: null,
        timestamp: createdDate,
        changedBy: 'Customer / Checkout',
        isInitial: true
    });

    // Subsequent history events
    historyRecords.forEach(h => {
        const changeDate = new Date(h.changed_at);
        // Avoid duplicate initial event if it matches creation time closely
        if (Math.abs(changeDate.getTime() - createdDate.getTime()) < 2000 && !h.previous_status) {
            return;
        }
        timelineEvents.push({
            status: normalizeStatus(h.new_status),
            previousStatus: h.previous_status ? normalizeStatus(h.previous_status) : null,
            timestamp: changeDate,
            changedBy: h.changed_by || 'Admin',
            isInitial: false
        });
    });

    // Sort timeline chronologically
    timelineEvents.sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());

    // Calculate duration between each step
    for (let i = 0; i < timelineEvents.length; i++) {
        const current = timelineEvents[i];
        const next = (i < timelineEvents.length - 1) ? timelineEvents[i + 1] : null;
        if (next) {
            const stepDurationMs = next.timestamp.getTime() - current.timestamp.getTime();
            current.durationInStep = formatDuration(stepDurationMs);
        } else {
            // Last step:
            if (order.status === 'Delivered') {
                current.durationInStep = 'Completed';
            } else if (order.status === 'Cancelled') {
                current.durationInStep = 'Cancelled';
            } else {
                const currentDurationMs = now.getTime() - current.timestamp.getTime();
                current.durationInStep = `${formatDuration(currentDurationMs)} (Current)`;
            }
        }
    }

    const modalTitle = document.getElementById('historyModalTitle');
    if (modalTitle) {
        modalTitle.innerHTML = `<i class="fa-solid fa-clock-rotate-left"></i> Order #FC-${order.id} Lifecycle & Timeline`;
    }

    const modalBody = document.getElementById('historyModalBody');
    if (modalBody) {
        modalBody.innerHTML = `
            <!-- Order Quick Summary Header -->
            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap: 12px; background: var(--secondary-color); padding: 15px; border-radius: 12px; margin-bottom: 20px; border: 1px solid var(--border-color);">
                <div>
                    <div style="font-size: 0.75rem; color: var(--text-light); text-transform: uppercase; font-weight: 700;">Customer</div>
                    <div style="font-weight: 700; font-size: 0.95rem; color: var(--text-dark);">${customerName}</div>
                </div>
                <div>
                    <div style="font-size: 0.75rem; color: var(--text-light); text-transform: uppercase; font-weight: 700;">Total Amount</div>
                    <div style="font-weight: 800; font-size: 0.95rem; color: var(--primary-color);">Rs. ${parseFloat(order.total).toFixed(2)}</div>
                </div>
                <div>
                    <div style="font-size: 0.75rem; color: var(--text-light); text-transform: uppercase; font-weight: 700;">Total Order Age</div>
                    <div style="font-weight: 700; font-size: 0.95rem; color: var(--text-dark);">${orderAge.text}</div>
                </div>
                <div>
                    <div style="font-size: 0.75rem; color: var(--text-light); text-transform: uppercase; font-weight: 700;">Status Duration</div>
                    <div style="font-weight: 700; font-size: 0.95rem; color: ${durationInfo.isWarning ? '#e11d48' : 'var(--text-dark)'};">
                        ${durationInfo.label}: ${durationInfo.durationText}
                    </div>
                </div>
            </div>

            <!-- Status Details Alert Box -->
            ${order.status === 'Delivered' ? `
                <div style="background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 10px; padding: 12px 16px; margin-bottom: 20px; color: #166534; font-size: 0.9rem; display: flex; align-items: center; gap: 10px;">
                    <i class="fa-solid fa-circle-check" style="font-size: 1.3rem;"></i>
                    <div>
                        <strong>Order Fulfilled:</strong> Total fulfillment time was <strong>${durationInfo.durationText}</strong>. ${durationInfo.subtitle}.
                    </div>
                </div>
            ` : order.status === 'Cancelled' ? `
                <div style="background: #fef2f2; border: 1px solid #fecaca; border-radius: 10px; padding: 12px 16px; margin-bottom: 20px; color: #991b1b; font-size: 0.9rem; display: flex; align-items: center; gap: 10px;">
                    <i class="fa-solid fa-ban" style="font-size: 1.3rem;"></i>
                    <div>
                        <strong>Order Cancelled:</strong> Cancelled after <strong>${durationInfo.durationText}</strong> from initial placement.
                    </div>
                </div>
            ` : `
                <div style="background: var(--card-bg); border: 1px solid var(--border-color); border-radius: 10px; padding: 12px 16px; margin-bottom: 20px; font-size: 0.88rem; display: flex; align-items: center; justify-content: space-between;">
                    <div>
                        <span style="color: var(--text-light);">Current Active Status:</span> 
                        <strong style="color: var(--primary-color);">${normStatus}</strong>
                    </div>
                    <div style="font-weight: 700; color: ${durationInfo.isWarning ? '#e11d48' : 'var(--text-dark)'};">
                        ${durationInfo.durationText} in this status
                    </div>
                </div>
            `}

            <!-- Step-by-Step History Timeline Audit Trail -->
            <div style="font-weight: 700; font-size: 0.95rem; margin-bottom: 12px; color: var(--text-dark);">
                <i class="fa-solid fa-timeline"></i> Status Transition History (${timelineEvents.length} record${timelineEvents.length !== 1 ? 's' : ''})
            </div>

            <div class="timeline-container">
                ${timelineEvents.map((evt, idx) => {
                    const isLast = (idx === timelineEvents.length - 1);
                    let dotClass = 'active';
                    if (evt.status === 'Delivered') dotClass = 'delivered';
                    else if (evt.status === 'Cancelled') dotClass = 'cancelled';
                    else if (!isLast) dotClass = '';

                    const formattedEvtDate = evt.timestamp.toLocaleString('en-US', {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit'
                    });

                    return `
                        <div class="timeline-item">
                            <div class="timeline-dot ${dotClass}">
                                ${evt.status === 'Delivered' ? '<i class="fa-solid fa-check"></i>' : evt.status === 'Cancelled' ? '<i class="fa-solid fa-xmark"></i>' : (idx + 1)}
                            </div>
                            <div class="timeline-content">
                                <div class="timeline-title">
                                    ${evt.previousStatus ? `${evt.previousStatus} &rarr; ` : ''}${evt.status}
                                </div>
                                <div class="timeline-meta">
                                    <i class="fa-regular fa-clock" style="margin-right: 4px;"></i> ${formattedEvtDate}
                                    <span style="margin: 0 6px;">&bull;</span>
                                    <i class="fa-solid fa-user-gear" style="margin-right: 4px;"></i> Actor: <strong>${escapeHTML(evt.changedBy)}</strong>
                                </div>
                                ${evt.durationInStep ? `
                                    <div class="timeline-duration-tag">
                                        <i class="fa-solid fa-stopwatch" style="margin-right: 4px; color: var(--primary-color);"></i>
                                        Duration: <strong>${evt.durationInStep}</strong>
                                    </div>
                                ` : ''}
                            </div>
                        </div>
                    `;
                }).join('')}
            </div>
        `;
    }

    const modal = document.getElementById('orderHistoryModal');
    if (modal) modal.classList.add('active');
};

window.closeHistoryModal = function() {
    const modal = document.getElementById('orderHistoryModal');
    if (modal) modal.classList.remove('active');
};

window.updatePaymentStatus = async function(orderId, paymentStatus) {
    try {
        const { error } = await window.supabase
            .from('orders')
            .update({ payment_status: paymentStatus })
            .eq('id', orderId);
            
        if (error) throw error;
        
        showToast(`Payment status updated to ${paymentStatus}!`, "success");
        
        const order = allOrders.find(o => o.id === orderId);
        if (order) order.payment_status = paymentStatus;
        
    } catch (err) {
        console.error("Failed to update payment status:", err);
        showToast(err.message || "Payment status update failed", "error");
    }
};

window.updateDeliveryDate = async function(orderId, dateStr) {
    try {
        const { error } = await window.supabase
            .from('orders')
            .update({ delivery_date: dateStr })
            .eq('id', orderId);
            
        if (error) throw error;
        
        showToast(`Delivery date updated!`, "success");
        
        const order = allOrders.find(o => o.id === orderId);
        if (order) order.delivery_date = dateStr;
        
    } catch (err) {
        console.error("Failed to update delivery date:", err);
        showToast(err.message || "Delivery date update failed", "error");
    }
};

window.updateUserRole = async function(userId, role) {
    try {
        const { error } = await window.supabase
            .from('profiles')
            .update({ role })
            .eq('id', userId);
            
        if (error) throw error;
        
        showToast(`User system role changed to ${role}!`, "success");
        
        // Update local memory
        const userProfile = allUsers.find(u => u.id === userId);
        if (userProfile) userProfile.role = role;
        
        const badge = document.getElementById(`role-badge-${userId}`);
        if (badge) {
            badge.textContent = role;
            badge.className = `badge ${role === 'admin' ? 'badge-admin' : 'badge-user'}`;
        }
        
    } catch (err) {
        console.error("Failed to update user role:", err);
        showToast(err.message || "Role change failed", "error");
    }
};

// ----------------- ADMINISTRATIVE UTILITIES -----------------

function showToast(message, type = "success") {
    const toast = document.getElementById('adminToast');
    const msgSpan = document.getElementById('toastMessage');
    const icon = document.getElementById('toastIcon');
    
    if (!toast || !msgSpan || !icon) return;
    
    msgSpan.textContent = message;
    toast.className = `toast toast-${type}`;
    
    if (type === "success") {
        icon.className = "fa-solid fa-circle-check";
    } else {
        icon.className = "fa-solid fa-circle-exclamation";
    }
    
    toast.style.display = "flex";
    
    setTimeout(() => {
        toast.style.display = "none";
    }, 3000);
}

// Local dark mode for admin
window.toggleAdminTheme = function() {
    const themeBtn = document.getElementById('adminThemeToggle');
    const root = document.documentElement;
    const currentTheme = root.getAttribute('data-theme');
    
    if (currentTheme === 'dark') {
        root.removeAttribute('data-theme');
        localStorage.setItem('theme', 'light');
        if (themeBtn) themeBtn.innerHTML = '<i class="fa-solid fa-moon"></i>';
    } else {
        root.setAttribute('data-theme', 'dark');
        localStorage.setItem('theme', 'dark');
        if (themeBtn) themeBtn.innerHTML = '<i class="fa-solid fa-sun"></i>';
    }
};

// =====================================================
// ADMIN NOTIFICATION SYSTEM
// =====================================================

let adminNotifications = [];
let notifPollingInterval = null;
let lastNotifCount = 0;

// Fetch notifications from Supabase
async function fetchAdminNotifications() {
    try {
        if (!window.supabase) return;

        const { data, error } = await window.supabase
            .from('admin_notifications')
            .select('*')
            .order('created_at', { ascending: false })
            .limit(50);

        if (error) {
            console.error("Error fetching notifications:", error);
            return;
        }

        adminNotifications = data || [];
        
        // Check if new notifications arrived
        const unreadCount = adminNotifications.filter(n => !n.is_read).length;
        if (unreadCount > lastNotifCount && lastNotifCount > 0) {
            // New notification arrived - play subtle sound effect
            playNotifSound();
        }
        lastNotifCount = unreadCount;

        updateNotifBadge();
        renderNotifPanel();

    } catch (err) {
        console.error("Notification fetch error:", err);
    }
}

// Update the badge count on the bell
function updateNotifBadge() {
    const badge = document.getElementById('notifBadge');
    if (!badge) return;

    const unreadCount = adminNotifications.filter(n => !n.is_read).length;

    if (unreadCount > 0) {
        badge.textContent = unreadCount > 99 ? '99+' : unreadCount;
        badge.classList.remove('hidden');
    } else {
        badge.classList.add('hidden');
    }
}

// Render notifications inside the panel
function renderNotifPanel() {
    const body = document.getElementById('notifPanelBody');
    if (!body) return;

    if (adminNotifications.length === 0) {
        body.innerHTML = `
            <div class="notif-empty">
                <i class="fa-regular fa-bell-slash"></i>
                <p>No notifications yet</p>
                <p style="font-size: 0.8rem; margin-top: 5px;">New order notifications will appear here</p>
            </div>
        `;
        return;
    }

    body.innerHTML = adminNotifications.map(notif => {
        const timeAgo = getTimeAgo(notif.created_at);
        const isUnread = !notif.is_read;
        
        return `
            <div class="notif-item ${isUnread ? 'unread' : ''}" onclick="handleNotifClick(${notif.id}, ${notif.order_id || 'null'})">
                <div class="notif-icon-wrap notif-icon-order">
                    <i class="fa-solid fa-shopping-bag"></i>
                </div>
                <div class="notif-content">
                    <div class="notif-title">${escapeHTML(notif.title)}</div>
                    <div class="notif-message">${escapeHTML(notif.message)}</div>
                    <div class="notif-time"><i class="fa-regular fa-clock"></i> ${timeAgo}</div>
                </div>
                <div class="notif-dot ${isUnread ? '' : 'read'}"></div>
            </div>
        `;
    }).join('');
}

// Escape HTML to prevent XSS
function escapeHTML(str) {
    if (str === null || str === undefined) return '';
    // also escapes quotes, so it is safe inside HTML attributes (title="", alt="")
    return String(str).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

// Time ago formatter
function getTimeAgo(dateStr) {
    const now = new Date();
    const date = new Date(dateStr);
    const diffMs = now - date;
    const diffSecs = Math.floor(diffMs / 1000);
    const diffMins = Math.floor(diffSecs / 60);
    const diffHours = Math.floor(diffMins / 60);
    const diffDays = Math.floor(diffHours / 24);

    if (diffSecs < 60) return 'Just now';
    if (diffMins < 60) return `${diffMins} min${diffMins > 1 ? 's' : ''} ago`;
    if (diffHours < 24) return `${diffHours} hour${diffHours > 1 ? 's' : ''} ago`;
    if (diffDays < 7) return `${diffDays} day${diffDays > 1 ? 's' : ''} ago`;
    
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

// Toggle notification panel
window.toggleNotifPanel = function() {
    const panel = document.getElementById('notifPanel');
    if (panel) {
        panel.classList.toggle('active');
    }
};

// Close panel when clicking outside
document.addEventListener('click', (e) => {
    const container = document.getElementById('notifBellContainer');
    const panel = document.getElementById('notifPanel');
    if (container && panel && !container.contains(e.target)) {
        panel.classList.remove('active');
    }
});

// Handle notification click - mark as read and navigate to orders
window.handleNotifClick = async function(notifId, orderId) {
    try {
        // Mark this notification as read
        if (window.supabase) {
            await window.supabase
                .from('admin_notifications')
                .update({ is_read: true })
                .eq('id', notifId);
        }

        // Update local state
        const notif = adminNotifications.find(n => n.id === notifId);
        if (notif) notif.is_read = true;
        updateNotifBadge();
        renderNotifPanel();

        // Navigate to orders view
        const ordersMenuItem = document.querySelectorAll('.menu-item')[2];
        switchView('orders', ordersMenuItem);

        // Close panel
        const panel = document.getElementById('notifPanel');
        if (panel) panel.classList.remove('active');

    } catch (err) {
        console.error("Error handling notification click:", err);
    }
};

// Mark all notifications as read
window.markAllNotificationsRead = async function() {
    try {
        if (!window.supabase) return;

        const unreadIds = adminNotifications.filter(n => !n.is_read).map(n => n.id);
        if (unreadIds.length === 0) return;

        const { error } = await window.supabase
            .from('admin_notifications')
            .update({ is_read: true })
            .in('id', unreadIds);

        if (error) throw error;

        // Update local state
        adminNotifications.forEach(n => n.is_read = true);
        updateNotifBadge();
        renderNotifPanel();

        showToast("All notifications marked as read!", "success");

    } catch (err) {
        console.error("Error marking all as read:", err);
        showToast("Failed to mark notifications as read", "error");
    }
};

// Play a subtle notification sound
function playNotifSound() {
    try {
        const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        const oscillator = audioCtx.createOscillator();
        const gainNode = audioCtx.createGain();
        
        oscillator.connect(gainNode);
        gainNode.connect(audioCtx.destination);
        
        oscillator.frequency.setValueAtTime(800, audioCtx.currentTime);
        oscillator.frequency.setValueAtTime(1000, audioCtx.currentTime + 0.1);
        oscillator.frequency.setValueAtTime(800, audioCtx.currentTime + 0.2);
        
        gainNode.gain.setValueAtTime(0.1, audioCtx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.3);
        
        oscillator.start(audioCtx.currentTime);
        oscillator.stop(audioCtx.currentTime + 0.3);
    } catch (e) {
        // Audio not available, ignore
    }
}

// Start polling for new notifications
function startNotifPolling() {
    // Initial fetch
    fetchAdminNotifications();

    // Poll every 15 seconds
    notifPollingInterval = setInterval(() => {
        fetchAdminNotifications();
    }, 15000);
}

// Stop polling when leaving page
window.addEventListener('beforeunload', () => {
    if (notifPollingInterval) {
        clearInterval(notifPollingInterval);
    }
});


// ----------------- ACCOUNTING & FINANCIAL LEDGER -----------------
function parseOrderDiscount(order) {
    // Coupons were removed; only the real discount column of old orders counts
    // (never parse customer-typed text, which could fake a discount).
    return parseFloat(order.discount_amount) || 0;
}

function renderAccountingView(container) {
    const activeOrders = allOrders.filter(o => o.status !== 'Cancelled');
    const cancelledOrders = allOrders.filter(o => o.status === 'Cancelled');

    let grossSubtotal = 0;
    let totalDiscounts = 0;
    let totalDelivery = 0;
    let netTotal = 0;
    let collectedCash = 0;
    let codReceivable = 0;
    let cancelledTotal = 0;
    let codTotal = 0;
    let esewaTotal = 0;

    activeOrders.forEach(o => {
        const sub = parseFloat(o.subtotal || o.total || 0);
        const del = parseFloat(o.delivery_fee || 0);
        const disc = parseOrderDiscount(o);
        const tot = parseFloat(o.total || 0);
        grossSubtotal += sub;
        totalDiscounts += disc;
        totalDelivery += del;
        netTotal += tot;

        const isPaid = o.payment_status === 'Paid' || o.status === 'Delivered';
        if (isPaid) collectedCash += tot;
        else codReceivable += tot;

        if ((o.payment_method || '').toLowerCase() === 'esewa') esewaTotal += tot;
        else codTotal += tot;
    });

    cancelledOrders.forEach(o => { cancelledTotal += parseFloat(o.total || 0); });
    const estimatedVat = netTotal - (netTotal / 1.13);

    container.innerHTML = `
        <div class="metrics-grid">
            <div class="metric-card">
                <div class="metric-info">
                    <h3>Net Revenue (Active)</h3>
                    <div class="metric-value">Rs. ${netTotal.toFixed(2)}</div>
                </div>
                <div class="metric-icon bg-green-light"><i class="fa-solid fa-sack-dollar"></i></div>
            </div>
            <div class="metric-card">
                <div class="metric-info">
                    <h3>Collected (Paid/Deliv.)</h3>
                    <div class="metric-value" style="color:#16a34a;">Rs. ${collectedCash.toFixed(2)}</div>
                </div>
                <div class="metric-icon bg-blue-light"><i class="fa-solid fa-circle-check"></i></div>
            </div>
            <div class="metric-card">
                <div class="metric-info">
                    <h3>COD Receivable</h3>
                    <div class="metric-value" style="color:#d97706;">Rs. ${codReceivable.toFixed(2)}</div>
                </div>
                <div class="metric-icon bg-orange-light"><i class="fa-solid fa-hand-holding-dollar"></i></div>
            </div>
            <div class="metric-card">
                <div class="metric-info">
                    <h3>Past Discounts</h3>
                    <div class="metric-value" style="color:#dc2626;">-Rs. ${totalDiscounts.toFixed(2)}</div>
                </div>
                <div class="metric-icon bg-purple-light"><i class="fa-solid fa-ticket"></i></div>
            </div>
        </div>

        <div class="panel" style="margin-top: 20px;">
            <div class="panel-header">
                <div>
                    <h2 class="panel-title"><i class="fa-solid fa-file-invoice-dollar"></i> Financial Summary & Bookkeeping</h2>
                    <p style="font-size:0.85rem;color:var(--text-light);margin-top:4px;">Breakdown across ${activeOrders.length} active orders and ${cancelledOrders.length} cancelled orders</p>
                </div>
                <button class="btn btn-primary btn-sm" onclick="exportAccountingCSV()">
                    <i class="fa-solid fa-file-csv"></i> Export CSV Ledger
                </button>
            </div>
            <div class="aging-summary-grid">
                <div class="aging-card">
                    <div class="aging-card-title">Gross Item Sales</div>
                    <div class="aging-card-count" style="font-size:1.35rem;">Rs. ${grossSubtotal.toFixed(2)}</div>
                    <div class="aging-card-sub">Before discounts & delivery</div>
                </div>
                <div class="aging-card">
                    <div class="aging-card-title">Delivery Fees</div>
                    <div class="aging-card-count" style="font-size:1.35rem;">Rs. ${totalDelivery.toFixed(2)}</div>
                    <div class="aging-card-sub">Orders under Rs. 500</div>
                </div>
                <div class="aging-card">
                    <div class="aging-card-title">Est. 13% VAT Portion</div>
                    <div class="aging-card-count" style="font-size:1.35rem;">Rs. ${estimatedVat.toFixed(2)}</div>
                    <div class="aging-card-sub">Tax-inclusive estimate</div>
                </div>
                <div class="aging-card">
                    <div class="aging-card-title">COD vs eSewa</div>
                    <div class="aging-card-count" style="font-size:1.1rem;">Rs. ${codTotal.toFixed(0)} / Rs. ${esewaTotal.toFixed(0)}</div>
                    <div class="aging-card-sub">COD / Digital split</div>
                </div>
                <div class="aging-card">
                    <div class="aging-card-title" style="color:#dc2626;">Cancelled Value</div>
                    <div class="aging-card-count" style="font-size:1.35rem;color:#dc2626;">Rs. ${cancelledTotal.toFixed(2)}</div>
                    <div class="aging-card-sub">Excluded from net revenue</div>
                </div>
            </div>
        </div>

        <div class="panel" style="margin-top: 20px;">
            <div class="panel-header">
                <h2 class="panel-title"><i class="fa-solid fa-book"></i> Order Ledger</h2>
            </div>
            <div class="table-responsive">
                <table class="admin-table">
                    <thead>
                        <tr>
                            <th>Order ID</th>
                            <th>Date</th>
                            <th>Customer</th>
                            <th>Subtotal</th>
                            <th>Discount</th>
                            <th>Delivery</th>
                            <th>Net Total</th>
                            <th>Payment</th>
                            <th style="text-align:right;">Invoice</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${allOrders.map(o => {
                            const disc = parseOrderDiscount(o);
                            const dateStr = new Date(o.created_at).toLocaleDateString('en-CA');
                            return `
                                <tr>
                                    <td style="font-weight:700;">FC-${o.id}</td>
                                    <td>${dateStr}</td>
                                    <td>${escapeHTML(o.full_name || 'Customer')}</td>
                                    <td>Rs. ${parseFloat(o.subtotal || o.total || 0).toFixed(2)}</td>
                                    <td style="color:#dc2626;">${disc > 0 ? '-Rs. ' + disc.toFixed(2) : '—'}</td>
                                    <td>Rs. ${parseFloat(o.delivery_fee || 0).toFixed(2)}</td>
                                    <td style="font-weight:800;color:var(--primary-color);">Rs. ${parseFloat(o.total || 0).toFixed(2)}</td>
                                    <td>
                                        <span class="badge ${o.payment_status === 'Paid' ? 'badge-delivered' : 'badge-pending'}">${o.payment_status || 'Pending'}</span>
                                        <small style="display:block;color:var(--text-light);">${o.payment_method || 'COD'}</small>
                                    </td>
                                    <td style="text-align:right;">
                                        <button class="btn btn-outline btn-sm" onclick="printAdminInvoice(${o.id})" style="padding:5px 10px;">
                                            <i class="fa-solid fa-print"></i> Print
                                        </button>
                                    </td>
                                </tr>
                            `;
                        }).join('')}
                    </tbody>
                </table>
            </div>
        </div>
    `;
}

window.exportAccountingCSV = function() {
    const headers = ['Order ID', 'Date', 'Customer', 'Phone', 'Status', 'Payment Method', 'Payment Status', 'Subtotal', 'Discount', 'Delivery Fee', 'Net Total'];
    const rows = allOrders.map(o => [
        `FC-${o.id}`,
        new Date(o.created_at).toISOString(),
        `"${(o.full_name || '').replace(/"/g, '""')}"`,
        `"${(o.phone || '').replace(/"/g, '""')}"`,
        o.status || 'Pending',
        o.payment_method || 'COD',
        o.payment_status || 'Pending',
        parseFloat(o.subtotal || o.total || 0).toFixed(2),
        parseOrderDiscount(o).toFixed(2),
        parseFloat(o.delivery_fee || 0).toFixed(2),
        parseFloat(o.total || 0).toFixed(2)
    ]);
    const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `freshcart-ledger-${new Date().toISOString().slice(0,10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Accounting CSV exported!', 'success');
};

window.printAdminInvoice = function(orderId) {
    const order = allOrders.find(o => o.id === orderId);
    if (!order) return;
    const disc = parseOrderDiscount(order);
    const rows = (order.items || []).map(i => `
        <tr>
            <td style="padding:8px;border-bottom:1px solid #e2e8f0;">${escapeHTML(i.name)}</td>
            <td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:center;">${i.quantity} ${i.unit || 'kg'}</td>
            <td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:right;">Rs. ${(parseFloat(i.price || 0) * (i.quantity || 1)).toFixed(2)}</td>
        </tr>
    `).join('');
    const w = window.open('', '_blank', 'width=760,height=840');
    if (!w) { showToast('Please allow pop-ups to print.', 'error'); return; }
    w.document.write(`
        <!DOCTYPE html><html><head><title>Tax Invoice #FC-${order.id}</title></head>
        <body style="font-family:Inter,Arial,sans-serif;padding:40px;color:#0D1F13;">
            <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:3px solid #60BB46;padding-bottom:16px;margin-bottom:24px;">
                <div><h1 style="margin:0;color:#60BB46;">FreshCart Nepal</h1><p style="margin:4px 0 0;font-size:12px;color:#555;">Kathmandu Valley, Nepal • +977 986-7165189</p></div>
                <div style="text-align:right;"><strong>INVOICE</strong><br><span>#FC-${order.id}</span><br><span style="font-size:12px;color:#666;">${new Date(order.created_at).toLocaleString()}</span></div>
            </div>
            <p><strong>Billed To:</strong> ${escapeHTML(order.full_name || 'Customer')}<br><strong>Phone:</strong> ${escapeHTML(order.phone || 'N/A')}<br><strong>Shipping Address:</strong> ${escapeHTML(order.shipping_address || 'N/A')}<br><strong>Payment:</strong> ${order.payment_method || 'COD'} — ${order.payment_status || 'Pending'}</p>
            <table style="width:100%;border-collapse:collapse;margin:20px 0;">
                <thead><tr style="background:#f3f7f4;"><th style="padding:10px;text-align:left;">Item</th><th style="padding:10px;text-align:center;">Qty</th><th style="padding:10px;text-align:right;">Line Total</th></tr></thead>
                <tbody>${rows}</tbody>
            </table>
            <div style="text-align:right;font-size:14px;line-height:1.8;">
                <div>Subtotal: <strong>Rs. ${parseFloat(order.subtotal || order.total).toFixed(2)}</strong></div>
                ${disc > 0 ? `<div style="color:#dc2626;">Discount: <strong>-Rs. ${disc.toFixed(2)}</strong></div>` : ''}
                <div>Delivery Fee: <strong>Rs. ${parseFloat(order.delivery_fee || 0).toFixed(2)}</strong></div>
                <div style="font-size:19px;color:#60BB46;margin-top:8px;">Net Total: <strong>Rs. ${parseFloat(order.total).toFixed(2)}</strong></div>
            </div>
            <script>window.onload=function(){window.print();}</script>
        </body></html>
    `);
    w.document.close();
};

// ----------------- BREVO EMAIL MARKETING & AUTOMATION -----------------
function renderMarketingView(container) {
    const customerEmails = [...new Set(
        allUsers.map(u => u.email).concat(allOrders.map(o => o.email || o.customer_email)).filter(Boolean)
    )];

    container.innerHTML = `
        <div class="metrics-grid">
            <div class="metric-card">
                <div class="metric-info">
                    <h3>Welcome Automation</h3>
                    <div class="metric-value" style="font-size:1.3rem;color:var(--primary-color);">Active</div>
                    <span style="font-size:0.75rem;color:var(--text-muted);">Popup &amp; Signup welcome email</span>
                </div>
                <div class="metric-icon bg-green-light"><i class="fa-solid fa-envelope-open-text"></i></div>
            </div>
            <div class="metric-card">
                <div class="metric-info">
                    <h3>Order Lifecycle Emails</h3>
                    <div class="metric-value" style="font-size:1.3rem;color:#1d4ed8;">Active</div>
                    <span style="font-size:0.75rem;color:var(--text-muted);">Confirmation + Live Status Updates</span>
                </div>
                <div class="metric-icon bg-blue-light"><i class="fa-solid fa-truck-fast"></i></div>
            </div>
            <div class="metric-card">
                <div class="metric-info">
                    <h3>Abandoned Cart Recovery</h3>
                    <div class="metric-value" style="font-size:1.3rem;color:#b45309;">Active</div>
                    <span style="font-size:0.75rem;color:var(--text-muted);">Auto-triggers after 2m idle cart</span>
                </div>
                <div class="metric-icon bg-orange-light"><i class="fa-solid fa-cart-arrow-down"></i></div>
            </div>
            <div class="metric-card">
                <div class="metric-info">
                    <h3>Reachable Contacts</h3>
                    <div class="metric-value">${customerEmails.length}</div>
                    <span style="font-size:0.75rem;color:var(--text-muted);">Synced to Brevo List #6</span>
                </div>
                <div class="metric-icon bg-purple-light"><i class="fa-solid fa-address-book"></i></div>
            </div>
        </div>

        <div class="analytics-grid" style="margin-top:20px;">
            <div class="panel">
                <div class="panel-header">
                    <h2 class="panel-title"><i class="fa-solid fa-bullhorn"></i> Send Brevo Promotional Campaign</h2>
                </div>
                <form onsubmit="sendBrevoCampaign(event)" style="display:flex;flex-direction:column;gap:14px;">
                    <div class="form-group">
                        <label>Target Audience</label>
                        <select id="campTargetMode" class="form-control" onchange="document.getElementById('campTestEmailWrap').style.display=this.value==='test'?'block':'none';">
                            <option value="all">All Customers with Email (${customerEmails.length})</option>
                            <option value="test">Send Single Test / Specific Email</option>
                        </select>
                    </div>
                    <div class="form-group" id="campTestEmailWrap" style="display:none;">
                        <label>Recipient Email</label>
                        <input type="email" id="campTestEmail" class="form-control" placeholder="customer@example.com">
                    </div>
                    <div style="display:flex;gap:12px;flex-wrap:wrap;">
                        <div class="form-group" style="flex:2;min-width:200px;">
                            <label>Email Subject</label>
                            <input type="text" id="campSubject" class="form-control" value="Fresh Harvest Is Here!" required>
                        </div>
                        <div class="form-group" style="flex:1;min-width:120px;">
                            <label>Badge</label>
                            <input type="text" id="campDiscountText" class="form-control" value="New Stock">
                        </div>
                    </div>
                    <div class="form-group">
                        <label>Campaign Headline</label>
                        <input type="text" id="campHeadline" class="form-control" value="Weekend Organic Harvest Deals Are Live!" required>
                    </div>
                    <div class="form-group">
                        <label>Message Body</label>
                        <textarea id="campMessage" class="form-control" rows="3" required>Enjoy farm-fresh vegetables, seasonal fruits, and pure dairy delivered in 2 hours across Kathmandu Valley. Free delivery above Rs. 500!</textarea>
                    </div>
                    <button type="submit" class="btn btn-primary" id="campSendBtn">
                        <i class="fa-solid fa-paper-plane"></i> Dispatch Campaign via Brevo
                    </button>
                </form>
            </div>

            <div class="panel">
                <div class="panel-header">
                    <h2 class="panel-title"><i class="fa-solid fa-gears"></i> Automation Quick Triggers</h2>
                </div>
                <div style="display:flex;flex-direction:column;gap:12px;">
                    <div style="padding:14px;border:1px solid var(--border-color);border-radius:12px;background:var(--bg-color);">
                        <strong style="display:block;margin-bottom:4px;">1. Shop Popup &amp; Newsletter Welcome</strong>
                        <p style="font-size:0.82rem;color:var(--text-muted);margin-bottom:10px;">Automatically adds subscribers to Brevo List #6 and sends a branded welcome email.</p>
                        <span class="badge badge-delivered">Auto-Active on Storefront</span>
                    </div>
                    <div style="padding:14px;border:1px solid var(--border-color);border-radius:12px;background:var(--bg-color);">
                        <strong style="display:block;margin-bottom:4px;">2. Order Confirmation &amp; Status Updates</strong>
                        <p style="font-size:0.82rem;color:var(--text-muted);margin-bottom:10px;">Dispatches transactional emails on checkout and whenever you change status to Processing, Shipped, or Delivered.</p>
                        <span class="badge badge-delivered">Auto-Active on Orders</span>
                    </div>
                    <div style="padding:14px;border:1px solid var(--border-color);border-radius:12px;background:var(--bg-color);">
                        <strong style="display:block;margin-bottom:4px;">3. Test Abandoned Cart Recovery</strong>
                        <p style="font-size:0.82rem;color:var(--text-muted);margin-bottom:10px;">Send a sample abandoned cart recovery email via Brevo to verify your template.</p>
                        <div style="display:flex;gap:8px;">
                            <input type="email" id="testAbandonedEmail" class="form-control" placeholder="Enter test email..." style="padding:7px 10px;font-size:0.85rem;">
                            <button type="button" class="btn btn-outline btn-sm" onclick="triggerBrevoTestAutomation()">Test</button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `;
}

window.sendBrevoCampaign = async function(e) {
    e.preventDefault();
    const mode = document.getElementById('campTargetMode')?.value || 'test';
    const testEmail = document.getElementById('campTestEmail')?.value?.trim();
    const customerEmails = [...new Set(
        allUsers.map(u => u.email).concat(allOrders.map(o => o.email || o.customer_email)).filter(Boolean)
    )];

    const recipients = mode === 'test' ? (testEmail ? [testEmail] : []) : customerEmails;
    if (recipients.length === 0) {
        showToast('No recipient email addresses found. Switch to Test Email to enter one.', 'error');
        return;
    }

    const btn = document.getElementById('campSendBtn');
    if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Sending via Brevo...'; }

    try {
        const res = await fetch('/api/send-email', {
            method: 'POST',
            headers: await window.authJsonHeaders(),
            body: JSON.stringify({
                type: 'promotional_campaign',
                recipients,
                subject: document.getElementById('campSubject')?.value,
                campaignTitle: document.getElementById('campHeadline')?.value,
                discountText: document.getElementById('campDiscountText')?.value,
                message: document.getElementById('campMessage')?.value
            })
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.success) {
            showToast(`Campaign sent to ${recipients.length} recipient(s) via Brevo!`, 'success');
        } else {
            showToast(data.error || 'Brevo campaign failed (check BREVO_API_KEY).', 'error');
        }
    } catch (err) {
        showToast('Could not reach /api/send-email.', 'error');
    } finally {
        if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fa-solid fa-paper-plane"></i> Dispatch Campaign via Brevo'; }
    }
};

window.triggerBrevoTestAutomation = async function() {
    const email = document.getElementById('testAbandonedEmail')?.value?.trim();
    if (!email || !email.includes('@')) {
        showToast('Please enter a valid email address.', 'error');
        return;
    }
    try {
        const sampleItems = allProducts.slice(0, 2).map(p => ({ ...p, quantity: 1 }));
        const res = await fetch('/api/send-email', {
            method: 'POST',
            headers: await window.authJsonHeaders(),
            body: JSON.stringify({
                type: 'abandoned_cart',
                to: email,
                name: email.split('@')[0],
                order: { items: sampleItems }
            })
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.success) showToast(`Abandoned cart test email sent to ${email}!`, 'success');
        else showToast(data.error || 'Failed to send test email.', 'error');
    } catch (err) {
        showToast('Could not reach /api/send-email.', 'error');
    }
};
