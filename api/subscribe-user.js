// Vercel Serverless Function: Brevo Contact Sync & Welcome Automation
// Route: POST /api/subscribe-user

import * as K from './_email-kit.js';
import { isForeignOrigin } from './_auth.js';

export default async function handler(req, res) {
    if (req.method === 'OPTIONS') {
        res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
        return res.status(200).end();
    }

    if (req.method !== 'POST') {
        return res.status(405).json({ success: false, error: 'Method not allowed. Use POST.' });
    }

    // Only this website may call it from a browser
    if (isForeignOrigin(req)) {
        return res.status(403).json({ success: false, error: 'Forbidden.' });
    }

    const apiKey = process.env.BREVO_API_KEY;
    if (!apiKey) {
        console.error('Missing BREVO_API_KEY environment variable.');
        return res.status(500).json({ success: false, error: 'Brevo service is not configured on the server.' });
    }

    try {
        const { email, firstName, lastName, phone, source, listId = 6 } = req.body || {};

        if (!email || typeof email !== 'string' || email.length > 254 || !/^[^\s@<>"']+@[^\s@<>"']+\.[a-z]{2,}$/i.test(email.trim())) {
            return res.status(400).json({ success: false, error: 'Please enter a valid email address.' });
        }

        // Clean & format attributes
        const attributes = {};
        const clean = (v, max = 60) => String(v || '').replace(/[<>"'`]/g, '').trim().slice(0, max);
        if (clean(firstName)) attributes.FIRSTNAME = clean(firstName);
        if (clean(lastName)) attributes.LASTNAME = clean(lastName);
        if (source) attributes.SIGNUP_SOURCE = clean(source, 40);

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
            listIds: [6],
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

        // Send the welcome email only to brand-new contacts (Brevo answers 201 for new, 204 for existing),
        // so the endpoint can't be used to resend welcome emails over and over to the same address.
        if (req.body?.sendWelcomeEmail !== false && brevoResponse.status === 201) {
            try {
                const customerName = clean(firstName) ? `${clean(firstName)} ${clean(lastName)}`.trim() : 'there';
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
                        subject: `Welcome to FreshCart, ${customerName}!`,
                        htmlContent: K.layout({
                            preheader: `Welcome ${customerName}! Farm-fresh groceries, delivered the same day.`,
                            top: K.hero({ img: 'images/email/hero-welcome.jpg', kicker: 'Welcome to FreshCart', title: `Hello ${K.esc(customerName)}, welcome!`, sub: 'Farm-fresh vegetables, fruits, dairy and daily essentials - delivered to your door the same day.', cta: { text: 'Start shopping', href: `${K.SITE}/products.html` } }),
                            body: K.P('Thanks for joining us! Here is what makes FreshCart easy: <b>same-day delivery</b> across Kathmandu Valley, <b>free delivery</b> on orders of Rs. 500 or more, and <b>cash on delivery</b>.', 'text-align:center')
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
                            source: source || 'website'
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
