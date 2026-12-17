// Vercel Serverless Function: Brevo Contact Sync & Welcome Automation
// Route: POST /api/subscribe-user

import * as K from './_email-kit.js';

export default async function handler(req, res) {
    if (req.method === 'OPTIONS') {
        res.setHeader('Access-Control-Allow-Origin', '*');
        res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
        return res.status(200).end();
    }

    if (req.method !== 'POST') {
        return res.status(405).json({ success: false, error: 'Method not allowed. Use POST.' });
    }

    res.setHeader('Access-Control-Allow-Origin', '*');

    const apiKey = process.env.BREVO_API_KEY;
    if (!apiKey) {
        console.error('Missing BREVO_API_KEY environment variable.');
        return res.status(500).json({ success: false, error: 'Brevo service is not configured on the server.' });
    }

    try {
        const { email, firstName, lastName, phone, couponCode, source, listId = 6 } = req.body || {};

        if (!email) {
            return res.status(400).json({ success: false, error: 'Email address is required.' });
        }

        // Clean & format attributes
        const attributes = {};
        if (firstName) attributes.FIRSTNAME = firstName.trim();
        if (lastName) attributes.LASTNAME = lastName.trim();
        if (couponCode) attributes.COUPON_CODE = couponCode.toString().trim().toUpperCase();
        if (source) attributes.SIGNUP_SOURCE = source.toString().trim();

        // Format phone number to E.164 standard (Brevo requires international format for SMS attribute)
        if (phone) {
            let cleanedPhone = phone.toString().replace(/[\s\-\(\)]/g, '');
            if (cleanedPhone.startsWith('+')) {
                attributes.SMS = cleanedPhone;
            } else if (/^9[0-9]{9}$/.test(cleanedPhone)) {
                // Nepal standard 10-digit mobile number starting with 9
                attributes.SMS = `+977${cleanedPhone}`;
            } else if (/^[0-9]{10,14}$/.test(cleanedPhone)) {
                attributes.SMS = `+${cleanedPhone}`;
            }
        }

        const brevoPayload = {
            email: email.trim().toLowerCase(),
            attributes: attributes,
            listIds: [Number(listId)],
            updateEnabled: true
        };

        const brevoResponse = await fetch('https://api.brevo.com/v3/contacts', {
            method: 'POST',
            headers: {
                'api-key': apiKey,
                'Content-Type': 'application/json',
                'Accept': 'application/json'
            },
            body: JSON.stringify(brevoPayload)
        });

        const data = await brevoResponse.json().catch(() => ({}));

        // Send Welcome Transactional Email with Unique Coupon Code
        if (req.body?.sendWelcomeEmail !== false) {
            try {
                const customerName = firstName ? `${firstName} ${lastName || ''}`.trim() : 'Valued Customer';
                const code = couponCode || attributes.COUPON_CODE || 'WELCOME10';
                const senderEmail = process.env.BREVO_SENDER_EMAIL || 'ajeetdhakal9867165189@gmail.com';

                await fetch('https://api.brevo.com/v3/smtp/email', {
                    method: 'POST',
                    headers: {
                        'api-key': apiKey,
                        'Content-Type': 'application/json',
                        'Accept': 'application/json'
                    },
                    body: JSON.stringify({
                        sender: { name: 'FreshCart', email: senderEmail },
                        to: [{ email: email.trim().toLowerCase(), name: customerName }],
                        subject: `Welcome to FreshCart! Here is your exclusive 10% coupon: ${code}`,
                        htmlContent: K.layout({
                            preheader: `Welcome ${customerName}! Your 10% coupon ${code} is inside.`,
                            top: K.hero({ img: 'images/email/hero-store.jpg', kicker: 'Welcome to FreshCart', title: `Hello ${K.esc(customerName)}, welcome!`, sub: 'Farm-fresh vegetables, fruits, dairy and daily essentials - delivered to your door the same day.', cta: { text: 'Start shopping', href: `${K.SITE}/products.html` } }),
                            body: K.coupon(code, 'Your welcome gift: 10% off', 'Use this code at checkout on your first order.')
                                + K.categoryGrid('Popular right now')
                                + '<div style="height:8px"></div>'
                                + K.button('Fill my basket &rarr;', `${K.SITE}/products.html`),
                            footerNote: 'You get this email because you signed up at FreshCart.'
                        })
                    })
                });
            } catch (emailErr) {
                console.warn('Welcome email dispatch non-blocking error:', emailErr);
            }
        }

        // Status 201 (Created) or 204 (Updated) or 200 means success
        if (brevoResponse.ok || brevoResponse.status === 201 || brevoResponse.status === 204) {
            // Fire Brevo behavioral event (non-blocking)
            try {
                await fetch('https://api.brevo.com/v3/events', {
                    method: 'POST',
                    headers: {
                        'api-key': apiKey,
                        'Content-Type': 'application/json',
                        'Accept': 'application/json'
                    },
                    body: JSON.stringify({
                        event_name: 'user_subscribed',
                        identifiers: { email_id: email.trim().toLowerCase() },
                        event_properties: {
                            source: source || 'website',
                            coupon_code: couponCode || attributes.COUPON_CODE || 'WELCOME10'
                        }
                    })
                });
            } catch (evErr) {
                console.warn('Brevo subscribe event warning:', evErr);
            }

            return res.status(200).json({
                success: true,
                message: 'Contact added to Brevo "New user" list successfully! Automation triggered.',
                data
            });
        }

        // If duplicate contact already exists, Brevo might return duplicate_parameter
        if (data.code === 'duplicate_parameter') {
            return res.status(200).json({
                success: true,
                message: 'Contact already exists and was updated in "New user" list.',
                data
            });
        }

        console.error('Brevo API Contact Error:', data);
        return res.status(brevoResponse.status || 400).json({
            success: false,
            error: data.message || 'Failed to add contact in Brevo.',
            details: data
        });
    } catch (err) {
        console.error('Internal Error in subscribe-user handler:', err);
        return res.status(500).json({
            success: false,
            error: err.message || 'Internal Server Error'
        });
    }
}
