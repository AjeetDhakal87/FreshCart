// Vercel Serverless Function: Brevo Transactional Email & Automation Event Handler
// Route: POST /api/send-email

async function trackBrevoEvent(apiKey, eventName, email, eventProps = {}) {
    if (!apiKey || !eventName || !email) return;
    try {
        await fetch('https://api.brevo.com/v3/events', {
            method: 'POST',
            headers: {
                'api-key': apiKey,
                'Content-Type': 'application/json',
                'Accept': 'application/json'
            },
            body: JSON.stringify({
                event_name: eventName,
                identifiers: { email_id: email.trim().toLowerCase() },
                event_properties: eventProps
            })
        });
    } catch (err) {
        console.warn('Brevo event tracking non-blocking warning:', err);
    }
}

import * as K from './_email-kit.js';
import { getCaller, loadOrder, isForeignOrigin, ADMIN_EMAIL } from './_auth.js';
import { recordOrder } from './_marketing.js';

export default async function handler(req, res) {
    // Handle CORS preflight
    if (req.method === 'OPTIONS') {
        res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
        return res.status(200).end();
    }

    if (req.method !== 'POST') {
        return res.status(405).json({ success: false, error: 'Method not allowed. Use POST.' });
    }

    const apiKey = process.env.BREVO_API_KEY;
    if (!apiKey) {
        console.error('Missing BREVO_API_KEY environment variable.');
        return res.status(500).json({ success: false, error: 'Email service is not configured on the server.' });
    }

    try {
        let { type = 'order_confirmation', to, name, order, adminEmail } = req.body || {};

        // Only the email types this site sends; blocks the endpoint being used as a free mail relay
        const ALLOWED_TYPES = ['order_confirmation', 'abandoned_cart', 'order_status_update', 'admin_new_order_alert', 'promotional_campaign'];
        if (!ALLOWED_TYPES.includes(type)) {
            return res.status(400).json({ success: false, error: 'Unknown email type.' });
        }
        // Block requests from other websites (browsers send Origin on cross-site POSTs)
        if (isForeignOrigin(req)) {
            return res.status(403).json({ success: false, error: 'Forbidden.' });
        }

        // Every email needs a real login (Supabase token in the Authorization header)
        const caller = await getCaller(req);
        if (!caller) {
            return res.status(401).json({ success: false, error: 'Please log in.' });
        }
        const ADMIN_ONLY = ['order_status_update', 'promotional_campaign'];
        if (ADMIN_ONLY.includes(type) && !caller.isAdmin) {
            return res.status(403).json({ success: false, error: 'Admins only.' });
        }
        if (!caller.isAdmin) {
            // Customers can only email themselves, one recipient, never a campaign list
            if (req.body) delete req.body.recipients;
            if (type === 'order_confirmation' || type === 'abandoned_cart') {
                to = caller.email;
            }
        }
        if (type === 'admin_new_order_alert') {
            // Always goes to the shop owner, never to an address chosen by the browser
            to = ADMIN_EMAIL; adminEmail = ADMIN_EMAIL;
        }
        if ((type === 'order_confirmation' || type === 'admin_new_order_alert') && !caller.isAdmin) {
            // Use the saved order from the database (its real prices), and only if it belongs to this customer
            const saved = await loadOrder(caller, order?.order_id || order?.id);
            if (!saved) {
                return res.status(403).json({ success: false, error: 'Order not found for this account.' });
            }
            order = { ...saved, order_id: saved.id };
            if (type === 'order_confirmation') name = saved.full_name || name;
        }
        // Only campaigns may go to many people at once
        if (type !== 'promotional_campaign' && Array.isArray(req.body?.recipients) && req.body.recipients.length > 1) {
            return res.status(400).json({ success: false, error: 'Too many recipients.' });
        }
        if (Array.isArray(req.body?.recipients) && req.body.recipients.length > 500) {
            return res.status(400).json({ success: false, error: 'Too many recipients (max 500).' });
        }

        if (!to && !adminEmail && !(Array.isArray(req.body?.recipients) && req.body.recipients.length > 0)) {
            return res.status(400).json({ success: false, error: 'Recipient email address (to or recipients) is required.' });
        }

        const senderName = process.env.BREVO_SENDER_NAME || 'FreshCart';
        const senderEmail = process.env.BREVO_SENDER_EMAIL || 'ajeetdhakal9867165189@gmail.com';

        // Prepare email subject and content based on type
        let subject = 'Notification from FreshCart';
        let htmlContent = '';

        if (type === 'order_confirmation') {
            const customerName = name || 'Valued Customer';
            const orderId = order?.order_id || order?.id || 'FC-' + Math.floor(100000 + Math.random() * 900000);
            const total = order?.total ? parseFloat(order.total).toFixed(2) : '0.00';
            const subtotal = order?.subtotal ? parseFloat(order.subtotal).toFixed(2) : total;
            const deliveryFee = (order?.delivery_fee !== undefined && order?.delivery_fee !== null && order?.delivery_fee !== '') ? parseFloat(order.delivery_fee).toFixed(2) : '50.00';
            const discount = order?.discount_amount ? parseFloat(order.discount_amount).toFixed(2) : null;
            const items = Array.isArray(order?.items) ? order.items : [];
            const paymentMethod = order?.payment_method || 'Cash on Delivery (COD)';
            const shippingAddress = order?.shipping_address || 'Provided at checkout';

            subject = `Order Confirmation #${orderId} - FreshCart`;

            const itemRows = items.map(item => {
                const itemTotal = (parseFloat(item.price || 0) * (item.quantity || 1)).toFixed(2);
                const unit = item.unit || 'kg';
                return `
                    <tr style="border-bottom: 1px solid #edf2f7;">
                        <td style="padding: 12px 8px; font-weight: 600; color: #2d3748;">${item.name || 'Product'}</td>
                        <td style="padding: 12px 8px; text-align: center; color: #718096;">${item.quantity || 1} ${unit}</td>
                        <td style="padding: 12px 8px; text-align: right; font-weight: 600; color: #2d3748;">Rs. ${itemTotal}</td>
                    </tr>
                `;
            }).join('');

            htmlContent = K.layout({
                preheader: `Thank you ${customerName}! Order #${orderId} is confirmed - total Rs. ${total}.`,
                top: K.hero({ img: 'images/email/hero-confirmed.jpg', kicker: 'Order confirmed', title: `Thank you, ${K.esc(customerName)}!`, sub: `Order <b style="color:#fff">#${K.esc(orderId)}</b> is in. We are picking the freshest items for you right now.`, cta: { text: 'Track my order', href: `${K.SITE}/orders.html` } }),
                body: K.steps('Pending')
                    + K.itemsTable(items, 'Your order')
                    + K.totals([
                        ['Subtotal', `Rs. ${subtotal}`],
                        ['Delivery', Number(deliveryFee) === 0 ? '<span style="color:#2f9e44">FREE</span>' : `Rs. ${deliveryFee}`],
                        ...(discount && Number(discount) > 0 ? [['Discount', `- Rs. ${discount}`, { color: '#2f9e44' }]] : []),
                        ['Total', `Rs. ${total}`, { bold: true, color: '#1f4d2b' }]
                    ])
                    + K.infoBox('Delivery address', K.esc(shippingAddress))
                    + K.infoBox('Payment', K.esc(paymentMethod), '💵')
                    + K.P('Our rider will call you before arriving. Need to change something? Just reply to this email.', 'margin-top:16px')
            });
        } else if (type === 'abandoned_cart') {
            const customerName = name || 'Valued Customer';
            const cartItems = Array.isArray(req.body.cart) ? req.body.cart : (Array.isArray(order?.items) ? order.items : []);

            subject = `🛒 Did you forget something fresh in your cart, ${customerName}?`;

            let subtotal = 0;
            const itemRows = cartItems.map(item => {
                const itemTotal = (parseFloat(item.price || 0) * (item.quantity || 1)).toFixed(2);
                subtotal += parseFloat(itemTotal);
                const unit = item.unit || 'kg';
                const imgSrc = item.image && item.image.startsWith('http') 
                    ? item.image 
                    : `https://freshcart-rust.vercel.app/${item.image ? item.image.replace(/^\//, '') : 'images/products/featured_1.jpg'}`;

                return `
                    <tr style="border-bottom: 1px solid #edf2f7;">
                        <td width="60" style="padding: 14px 16px;">
                            <img src="${imgSrc}" alt="${item.name || 'Product'}" width="50" height="50" style="border-radius: 8px; object-fit: cover; display: block;">
                        </td>
                        <td style="padding: 14px 10px;">
                            <div style="font-weight: 700; color: #2d3748; font-size: 14px;">${item.name || 'Product'}</div>
                            <div style="color: #718096; font-size: 12px; margin-top: 2px;">Qty: ${item.quantity || 1} ${unit}</div>
                        </td>
                        <td align="right" style="padding: 14px 16px; font-weight: 800; color: #2d3748; font-size: 15px;">
                            Rs. ${itemTotal}
                        </td>
                    </tr>
                `;
            }).join('');

            htmlContent = K.layout({
                preheader: `Your basket is still waiting, ${customerName} - fresh stock goes fast!`,
                top: K.hero({ img: 'images/email/hero-cart.jpg', kicker: 'Still in your basket', title: 'Forgot something fresh?', sub: `Hi ${K.esc(customerName)}, you left a few things behind. We have kept them ready for you - but fresh stock sells out fast.`, cta: { text: 'Finish my order', href: `${K.SITE}/cart.html` } }),
                body: K.itemsTable(cartItems, 'Waiting in your cart')
                    + K.totals([['Subtotal', `Rs. ${subtotal.toFixed(2)}`, { bold: true, color: '#1f4d2b' }]])
                    + K.button('Return to my cart &rarr;', `${K.SITE}/cart.html`)
                    + '<div style="height:10px"></div>'
                    + K.categoryGrid('Add a few more favourites')
            });
        } else if (type === 'order_status_update') {
            const customerName = name || 'Valued Customer';
            const orderId = order?.order_id || order?.id || 'FC-ORDER';
            const newStatus = req.body.newStatus || order?.status || 'Processing';
            const total = order?.total ? parseFloat(order.total).toFixed(2) : '0.00';

            const statusMeta = {
                Processing: { color: '#1d4ed8', bg: '#dbeafe', title: 'Your Order is Being Packed!', msg: 'Our team is carefully hand-picking your fresh groceries right now.' },
                Shipped: { color: '#7e22ce', bg: '#f3e8ff', title: 'Your Order is Out for Delivery!', msg: 'Your FreshCart rider is on the way to your doorstep.' },
                Shipping: { color: '#7e22ce', bg: '#f3e8ff', title: 'Your Order is Out for Delivery!', msg: 'Your FreshCart rider is on the way to your doorstep.' },
                Delivered: { color: '#15803d', bg: '#dcfce7', title: 'Order Delivered! Enjoy Freshness', msg: 'Your order has been delivered. Thank you for choosing FreshCart!' },
                Cancelled: { color: '#b91c1c', bg: '#fee2e2', title: 'Order Cancelled', msg: 'Your order has been cancelled. If you have questions, reply to this email.' }
            };
            const meta = statusMeta[newStatus] || statusMeta.Processing;

            const deliveredBonusBlock = newStatus === 'Delivered' ? K.P('Loved your groceries? Your next fresh basket is just a tap away.', 'text-align:center;font-weight:600') + K.button('Order again &rarr;', `${K.SITE}/products.html`) : '';

            subject = `Order #${orderId} Update: ${newStatus} - FreshCart`;
            htmlContent = K.layout({
                preheader: `${meta.title} - order #${orderId}`,
                top: K.hero({ img: ({ Delivered: 'images/email/hero-delivered.jpg', Shipped: 'images/email/hero-shipped.jpg', Shipping: 'images/email/hero-shipped.jpg', Processing: 'images/email/hero-packing.jpg' })[newStatus] || 'images/email/hero-confirmed.jpg', kicker: `Order #${K.esc(orderId)} - ${K.esc(newStatus)}`, title: meta.title, sub: `Hi ${K.esc(customerName)}, ${meta.msg}`, cta: { text: 'View order details', href: `${K.SITE}/orders.html` } }),
                body: (newStatus === 'Cancelled' ? '' : K.steps(newStatus))
                    + K.totals([['Order total', `Rs. ${total}`, { bold: true, color: '#1f4d2b' }]])
                    + deliveredBonusBlock
                    + K.P('Questions about your order? Reply to this email or call / WhatsApp us at <a href="tel:+9779867165189" style="color:#2f7d3a;font-weight:700;white-space:nowrap">+977&nbsp;986&#8209;7165189</a> - we are happy to help.', 'margin-top:12px')
            });
        } else if (type === 'admin_new_order_alert') {
            const customerName = name || order?.full_name || 'Customer';
            const orderId = order?.order_id || order?.id || 'FC-NEW';
            const total = order?.total ? parseFloat(order.total).toFixed(2) : '0.00';
            const phone = order?.phone || 'N/A';
            const address = order?.shipping_address || 'N/A';
            const paymentMethod = order?.payment_method || 'COD';
            const itemsCount = Array.isArray(order?.items) ? order.items.length : 0;

            subject = `🛒 New Order #${orderId} (Rs. ${total}) - FreshCart Admin Alert`;
            htmlContent = `
            <!DOCTYPE html>
            <html>
            <head><meta charset="utf-8"></head>
            <body style="margin:0;padding:20px;background:#f4f7f6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#2d3748;">
                <div style="max-width:560px;margin:0 auto;background:#fff;border-radius:16px;overflow:hidden;border:1px solid #e2e8f0;">
                    <div style="background:#0D1F13;padding:22px 24px;color:#EDFAE8;">
                        <h2 style="margin:0;font-size:20px;">New Order Received: #${orderId}</h2>
                        <p style="margin:4px 0 0;font-size:13px;color:#7DAE83;">FreshCart Store Notification</p>
                    </div>
                    <div style="padding:24px;">
                        <p style="margin:0 0 12px;"><strong>Customer:</strong> ${customerName} (${phone})</p>
                        <p style="margin:0 0 12px;"><strong>Address:</strong> ${address}</p>
                        <p style="margin:0 0 12px;"><strong>Items:</strong> ${itemsCount} item(s) • <strong>Payment:</strong> ${paymentMethod}</p>
                        <p style="margin:0 0 20px;font-size:18px;color:#60BB46;"><strong>Total: Rs. ${total}</strong></p>
                        <a href="https://freshcart-rust.vercel.app/admin.html" style="display:inline-block;background:#60BB46;color:#fff;text-decoration:none;padding:12px 24px;border-radius:999px;font-weight:700;">Open Admin Dashboard</a>
                    </div>
                </div>
            </body>
            </html>`;
        } else if (type === 'promotional_campaign') {
            const campaignTitle = req.body.campaignTitle || 'Fresh Harvest Deals Are Live!';
            const discountText = req.body.discountText || 'New Stock';
            const bodyMsg = req.body.message || 'Enjoy farm-fresh vegetables, organic fruits, and daily dairy delivered to your doorstep the same day.';
            const ctaUrl = req.body.ctaUrl || 'https://freshcart-rust.vercel.app/products.html';

            subject = req.body.subject || `${campaignTitle} - FreshCart`;
            htmlContent = K.layout({
                preheader: `${discountText} - ${campaignTitle}`,
                top: K.hero({ img: 'images/email/hero-promo.jpg', kicker: K.esc(discountText), title: K.esc(campaignTitle), sub: K.esc(bodyMsg), cta: { text: 'Shop the deals', href: ctaUrl } }),
                body: K.categoryGrid('What is fresh this week')
                    + '<div style="height:8px"></div>'
                    + K.button('Start shopping &rarr;', ctaUrl),
                footerNote: 'You get this email because you subscribed at FreshCart. Reply "unsubscribe" to stop.'
            });
        } else {
            // Generic email format
            subject = req.body.subject || 'Notification from FreshCart';
            htmlContent = req.body.html || `<p>${req.body.message || 'You have a new message from FreshCart.'}</p>`;
        }

        const targetTo = to || adminEmail;
        const recipientsList = Array.isArray(req.body.recipients) && req.body.recipients.length > 0
            ? req.body.recipients.map(r => typeof r === 'string' ? { email: r, name: r.split('@')[0] } : { email: r.email, name: r.name || r.email.split('@')[0] })
            : [{ email: targetTo, name: name || targetTo.split('@')[0] }];

        // Use Brevo messageVersions when sending to multiple recipients so emails stay private
        const brevoPayload = recipientsList.length > 1
            ? {
                sender: { name: senderName, email: senderEmail },
                subject: subject,
                htmlContent: htmlContent,
                messageVersions: recipientsList.map(r => ({ to: [r] }))
            }
            : {
                sender: { name: senderName, email: senderEmail },
                to: recipientsList,
                subject: subject,
                htmlContent: htmlContent
            };

        const brevoResponse = await fetch('https://api.brevo.com/v3/smtp/email', {
            method: 'POST',
            headers: {
                'api-key': apiKey,
                'Content-Type': 'application/json',
                'Accept': 'application/json'
            },
            body: JSON.stringify(brevoPayload)
        });

        const data = await brevoResponse.json();

        if (!brevoResponse.ok) {
            console.error('Brevo API Error:', data);
            return res.status(brevoResponse.status).json({
                success: false,
                error: data.message || 'Failed to send email via Brevo.',
                details: data
            });
        }

        // Fire Brevo behavioral automation event (non-blocking)
        if (targetTo && ['order_confirmation', 'abandoned_cart', 'order_status_update'].includes(type)) {
            const eventMap = {
                order_confirmation: 'order_completed',
                abandoned_cart: 'cart_abandoned',
                order_status_update: 'order_status_updated'
            };
            await trackBrevoEvent(apiKey, eventMap[type], targetTo, {
                order_id: String(order?.order_id || order?.id || ''),
                total: parseFloat(order?.total || 0),
                status: req.body.newStatus || order?.status || ''
            });
        }

        // Marketing automation: remember last order date + count on the Brevo contact (for win-back emails)
        if (type === 'order_confirmation' && targetTo) {
            await recordOrder(apiKey, targetTo);
        }

        return res.status(200).json({
            success: true,
            messageId: data.messageId,
            message: 'Email sent successfully via Brevo!'
        });
    } catch (err) {
        console.error('Internal Error in send-email handler:', err);
        return res.status(500).json({
            success: false,
            error: err.message || 'Internal Server Error'
        });
    }
}

