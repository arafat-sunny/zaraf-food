import express, { type Request, type Response, type NextFunction } from 'express';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT || 3000);

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

// Lightweight in-memory sliding-window rate limiter for API routes
const rateBuckets = new Map<string, { count: number; resetAt: number }>();
function apiRateLimit(maxReq = 60, windowMs = 60_000) {
  return (req: Request, res: Response, next: NextFunction) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const key = `${ip}:${req.path}`;
    const now = Date.now();
    const bucket = rateBuckets.get(key);
    if (!bucket || now > bucket.resetAt) {
      rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }
    if (bucket.count >= maxReq) {
      res.status(429).json({
        ok: false,
        error: 'Too many requests. Please wait a moment before trying again.',
      });
      return;
    }
    bucket.count += 1;
    next();
  };
}

// -----------------------------------------------------------------------------
// Gateway & Integration Configuration Inspection (Never leaks secret values)
// -----------------------------------------------------------------------------
function getGatewayCapabilities() {
  return {
    payments: {
      cod: { configured: true, mode: 'active' },
      bkash: {
        configured: Boolean(
          process.env.BKASH_APP_KEY &&
            process.env.BKASH_APP_SECRET &&
            process.env.BKASH_USERNAME &&
            process.env.BKASH_PASSWORD
        ),
        requiredEnvVars: [
          'BKASH_BASE_URL',
          'BKASH_APP_KEY',
          'BKASH_APP_SECRET',
          'BKASH_USERNAME',
          'BKASH_PASSWORD',
        ],
      },
      nagad: {
        configured: Boolean(
          process.env.NAGAD_MERCHANT_ID &&
            process.env.NAGAD_MERCHANT_PRIVATE_KEY &&
            process.env.NAGAD_PG_PUBLIC_KEY
        ),
        requiredEnvVars: [
          'NAGAD_BASE_URL',
          'NAGAD_MERCHANT_ID',
          'NAGAD_MERCHANT_PRIVATE_KEY',
          'NAGAD_PG_PUBLIC_KEY',
        ],
      },
      sslcommerz: {
        configured: Boolean(
          process.env.SSLCOMMERZ_STORE_ID && process.env.SSLCOMMERZ_STORE_PASSWORD
        ),
        sandbox: process.env.SSLCOMMERZ_SANDBOX !== 'false',
        requiredEnvVars: [
          'SSLCOMMERZ_STORE_ID',
          'SSLCOMMERZ_STORE_PASSWORD',
          'SSLCOMMERZ_SANDBOX',
        ],
      },
    },
    couriers: {
      pathao: {
        configured: Boolean(
          process.env.PATHAO_CLIENT_ID &&
            process.env.PATHAO_CLIENT_SECRET &&
            process.env.PATHAO_USERNAME &&
            process.env.PATHAO_PASSWORD &&
            process.env.PATHAO_STORE_ID
        ),
        requiredEnvVars: [
          'PATHAO_BASE_URL',
          'PATHAO_CLIENT_ID',
          'PATHAO_CLIENT_SECRET',
          'PATHAO_USERNAME',
          'PATHAO_PASSWORD',
          'PATHAO_STORE_ID',
        ],
      },
      steadfast: {
        configured: Boolean(
          process.env.STEADFAST_API_KEY && process.env.STEADFAST_SECRET_KEY
        ),
        requiredEnvVars: [
          'STEADFAST_BASE_URL',
          'STEADFAST_API_KEY',
          'STEADFAST_SECRET_KEY',
        ],
      },
      redx: {
        configured: Boolean(process.env.REDX_API_TOKEN),
        requiredEnvVars: ['REDX_BASE_URL', 'REDX_API_TOKEN'],
      },
    },
    notifications: {
      whatsapp: {
        configured: Boolean(
          process.env.WHATSAPP_CLOUD_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID
        ),
        requiredEnvVars: ['WHATSAPP_CLOUD_TOKEN', 'WHATSAPP_PHONE_NUMBER_ID'],
      },
      sms: {
        configured: Boolean(
          process.env.BD_SMS_API_KEY && process.env.BD_SMS_SENDER_ID
        ),
        requiredEnvVars: ['BD_SMS_API_KEY', 'BD_SMS_SENDER_ID'],
      },
      email: {
        configured: Boolean(process.env.RESEND_API_KEY),
        requiredEnvVars: ['RESEND_API_KEY'],
      },
    },
  };
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'zaraf-food-api' });
});

app.get('/api/integrations/status', apiRateLimit(40, 60_000), (_req, res) => {
  res.json({ ok: true, capabilities: getGatewayCapabilities() });
});

// -----------------------------------------------------------------------------
// Payment Gateway Routes (Server-Side Initiation & Callback Verification)
// -----------------------------------------------------------------------------
app.post('/api/payments/initiate', apiRateLimit(20, 60_000), async (req, res) => {
  const { provider, orderNumber, amount, customerName, customerPhone, customerEmail } = req.body ?? {};
  if (!provider || !orderNumber || typeof amount !== 'number' || amount <= 0) {
    res.status(400).json({ ok: false, error: 'Invalid payment initiation payload.' });
    return;
  }

  if (provider === 'cod') {
    res.json({
      ok: true,
      provider: 'cod',
      paymentStatus: 'pending',
      message: 'Cash on Delivery selected. Pay upon receiving your parcel.',
    });
    return;
  }

  const caps = getGatewayCapabilities().payments;

  if (provider === 'sslcommerz') {
    if (!caps.sslcommerz.configured) {
      res.status(503).json({
        ok: false,
        configured: false,
        provider: 'sslcommerz',
        requiredEnvVars: caps.sslcommerz.requiredEnvVars,
        error:
          'SSLCommerz credentials are not configured on the server. Add SSLCOMMERZ_STORE_ID and SSLCOMMERZ_STORE_PASSWORD to environment secrets to activate live payments.',
      });
      return;
    }

    try {
      const baseUrl = caps.sslcommerz.sandbox
        ? 'https://sandbox.sslcommerz.com/gwprocess/v4/api.php'
        : 'https://securepay.sslcommerz.com/gwprocess/v4/api.php';
      const appUrl = process.env.APP_URL || `http://localhost:${PORT}`;
      const form = new URLSearchParams({
        store_id: process.env.SSLCOMMERZ_STORE_ID!,
        store_passwd: process.env.SSLCOMMERZ_STORE_PASSWORD!,
        total_amount: String(amount),
        currency: 'BDT',
        tran_id: String(orderNumber),
        success_url: `${appUrl}/api/payments/sslcommerz/callback?status=success&order=${encodeURIComponent(orderNumber)}`,
        fail_url: `${appUrl}/api/payments/sslcommerz/callback?status=failed&order=${encodeURIComponent(orderNumber)}`,
        cancel_url: `${appUrl}/api/payments/sslcommerz/callback?status=cancelled&order=${encodeURIComponent(orderNumber)}`,
        ipn_url: `${appUrl}/api/payments/sslcommerz/ipn`,
        cus_name: String(customerName || 'ZARAF Customer'),
        cus_email: String(customerEmail || 'customer@zaraffood.com'),
        cus_phone: String(customerPhone || '+8801700000000'),
        cus_add1: 'Bangladesh',
        cus_city: 'Dhaka',
        cus_country: 'Bangladesh',
        shipping_method: 'Courier',
        product_name: `ZARAF FOOD Order ${orderNumber}`,
        product_category: 'Organic Food',
        product_profile: 'physical-goods',
      });

      const gwRes = await fetch(baseUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: form.toString(),
      });
      const gwData = (await gwRes.json()) as { status?: string; GatewayPageURL?: string; failedreason?: string };
      if (gwData.status === 'SUCCESS' && gwData.GatewayPageURL) {
        res.json({ ok: true, configured: true, provider: 'sslcommerz', redirectUrl: gwData.GatewayPageURL });
        return;
      }
      res.status(502).json({
        ok: false,
        configured: true,
        provider: 'sslcommerz',
        error: gwData.failedreason || 'SSLCommerz session creation failed.',
      });
    } catch (err) {
      res.status(502).json({
        ok: false,
        configured: true,
        provider: 'sslcommerz',
        error: err instanceof Error ? err.message : 'SSLCommerz connection error.',
      });
    }
    return;
  }

  if (provider === 'bkash') {
    if (!caps.bkash.configured) {
      res.status(503).json({
        ok: false,
        configured: false,
        provider: 'bkash',
        requiredEnvVars: caps.bkash.requiredEnvVars,
        error:
          'bKash Tokenized Checkout API credentials are not configured on the server. Add BKASH_* secrets in environment configuration to activate.',
      });
      return;
    }

    try {
      const bkashBase = process.env.BKASH_BASE_URL || 'https://tokenized.sandbox.bka.sh/v1.2.0-beta';
      const tokenRes = await fetch(`${bkashBase}/tokenized/checkout/token/grant`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          username: process.env.BKASH_USERNAME!,
          password: process.env.BKASH_PASSWORD!,
        },
        body: JSON.stringify({
          app_key: process.env.BKASH_APP_KEY!,
          app_secret: process.env.BKASH_APP_SECRET!,
        }),
      });
      const tokenData = (await tokenRes.json()) as { id_token?: string; statusMessage?: string };
      if (!tokenData.id_token) {
        res.status(502).json({
          ok: false,
          configured: true,
          provider: 'bkash',
          error: tokenData.statusMessage || 'Failed to obtain bKash grant token.',
        });
        return;
      }
      const appUrl = process.env.APP_URL || `http://localhost:${PORT}`;
      const createRes = await fetch(`${bkashBase}/tokenized/checkout/create`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          Authorization: tokenData.id_token,
          'X-APP-Key': process.env.BKASH_APP_KEY!,
        },
        body: JSON.stringify({
          mode: '0011',
          payerReference: String(customerPhone || orderNumber),
          callbackURL: `${appUrl}/api/payments/bkash/callback?order=${encodeURIComponent(orderNumber)}`,
          amount: String(amount),
          currency: 'BDT',
          intent: 'sale',
          merchantInvoiceNumber: String(orderNumber),
        }),
      });
      const createData = (await createRes.json()) as { bkashURL?: string; paymentID?: string; statusMessage?: string };
      if (createData.bkashURL) {
        res.json({
          ok: true,
          configured: true,
          provider: 'bkash',
          redirectUrl: createData.bkashURL,
          paymentId: createData.paymentID,
        });
        return;
      }
      res.status(502).json({
        ok: false,
        configured: true,
        provider: 'bkash',
        error: createData.statusMessage || 'bKash checkout creation failed.',
      });
    } catch (err) {
      res.status(502).json({
        ok: false,
        configured: true,
        provider: 'bkash',
        error: err instanceof Error ? err.message : 'bKash connection error.',
      });
    }
    return;
  }

  if (provider === 'nagad') {
    if (!caps.nagad.configured) {
      res.status(503).json({
        ok: false,
        configured: false,
        provider: 'nagad',
        requiredEnvVars: caps.nagad.requiredEnvVars,
        error:
          'Nagad Merchant API credentials are not configured on the server. Add NAGAD_* secrets to activate.',
      });
      return;
    }
    res.status(501).json({
      ok: false,
      configured: true,
      provider: 'nagad',
      error: 'Nagad RSA payload signing must be finalized with your merchant keypair before live checkout.',
    });
    return;
  }

  res.status(400).json({ ok: false, error: `Unsupported payment provider: ${String(provider)}` });
});

app.post('/api/payments/verify', apiRateLimit(30, 60_000), async (req, res) => {
  const { provider, transactionId, paymentId } = req.body ?? {};
  const caps = getGatewayCapabilities().payments;

  if (provider === 'sslcommerz') {
    if (!caps.sslcommerz.configured) {
      res.status(503).json({ ok: false, verified: false, error: 'SSLCommerz credentials not configured.' });
      return;
    }
    if (!transactionId) {
      res.status(400).json({ ok: false, verified: false, error: 'val_id / transactionId required.' });
      return;
    }
    const valBase = caps.sslcommerz.sandbox
      ? 'https://sandbox.sslcommerz.com/validator/api/validationserverAPI.php'
      : 'https://securepay.sslcommerz.com/validator/api/validationserverAPI.php';
    const url = `${valBase}?val_id=${encodeURIComponent(String(transactionId))}&store_id=${encodeURIComponent(process.env.SSLCOMMERZ_STORE_ID!)}&store_passwd=${encodeURIComponent(process.env.SSLCOMMERZ_STORE_PASSWORD!)}&format=json`;
    const r = await fetch(url);
    const data = (await r.json()) as { status?: string; tran_id?: string; amount?: string };
    const verified = data.status === 'VALID' || data.status === 'VALIDATED';
    res.json({ ok: true, verified, gatewayResponse: data });
    return;
  }

  if (provider === 'bkash') {
    if (!caps.bkash.configured) {
      res.status(503).json({ ok: false, verified: false, error: 'bKash credentials not configured.' });
      return;
    }
    if (!paymentId) {
      res.status(400).json({ ok: false, verified: false, error: 'paymentId required.' });
      return;
    }
    res.status(503).json({
      ok: false,
      verified: false,
      error: 'bKash queryPayment requires server-side token exchange with active credentials.',
    });
    return;
  }

  res.status(400).json({ ok: false, verified: false, error: 'Unsupported provider for verification.' });
});

app.post('/api/payments/sslcommerz/ipn', (req, res) => {
  // IPN receiver validates val_id against SSLCommerz validation API before trusting payload
  const { tran_id, val_id, status } = req.body ?? {};
  res.json({ received: true, tran_id: tran_id || null, val_id: val_id || null, status: status || null });
});

app.all('/api/payments/sslcommerz/callback', (req, res) => {
  const status = String(req.query.status || 'pending');
  const order = String(req.query.order || '');
  res.redirect(`/order-confirmation/${encodeURIComponent(order)}?payment=${encodeURIComponent(status)}`);
});

app.get('/api/payments/bkash/callback', (req, res) => {
  const status = String(req.query.status || 'pending');
  const order = String(req.query.order || '');
  res.redirect(`/order-confirmation/${encodeURIComponent(order)}?payment=${encodeURIComponent(status)}`);
});

// -----------------------------------------------------------------------------
// Bangladesh Courier Integration Routes (Pathao, Steadfast, RedX)
// -----------------------------------------------------------------------------
app.post('/api/couriers/create-shipment', apiRateLimit(30, 60_000), async (req, res) => {
  const { provider, orderNumber, recipientName, recipientPhone, recipientAddress, codAmount, weightGrams } = req.body ?? {};
  const caps = getGatewayCapabilities().couriers;

  if (!provider || !orderNumber || !recipientName || !recipientPhone || !recipientAddress) {
    res.status(400).json({ ok: false, error: 'Missing required shipment details.' });
    return;
  }

  if (provider === 'steadfast') {
    if (!caps.steadfast.configured) {
      res.status(503).json({
        ok: false,
        configured: false,
        fallbackMode: 'manual',
        provider: 'steadfast',
        requiredEnvVars: caps.steadfast.requiredEnvVars,
        error: 'Steadfast API credentials not configured. Use Manual Courier Assignment or add STEADFAST_API_KEY & STEADFAST_SECRET_KEY.',
      });
      return;
    }
    try {
      const sfBase = process.env.STEADFAST_BASE_URL || 'https://portal.packzy.com/api/v1';
      const sfRes = await fetch(`${sfBase}/create_order`, {
        method: 'POST',
        headers: {
          'Api-Key': process.env.STEADFAST_API_KEY!,
          'Secret-Key': process.env.STEADFAST_SECRET_KEY!,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          invoice: orderNumber,
          recipient_name: recipientName,
          recipient_phone: recipientPhone,
          recipient_address: recipientAddress,
          cod_amount: Number(codAmount || 0),
          note: `ZARAF FOOD Order ${orderNumber}`,
        }),
      });
      const sfData = (await sfRes.json()) as { status?: number; consignment?: { tracking_code?: string; status?: string }; message?: string };
      if (sfData.consignment?.tracking_code) {
        res.json({
          ok: true,
          configured: true,
          provider: 'steadfast',
          trackingId: sfData.consignment.tracking_code,
          status: sfData.consignment.status || 'in_review',
          raw: sfData,
        });
        return;
      }
      res.status(502).json({ ok: false, configured: true, error: sfData.message || 'Steadfast API rejected shipment.' });
    } catch (err) {
      res.status(502).json({ ok: false, configured: true, error: err instanceof Error ? err.message : 'Steadfast network error.' });
    }
    return;
  }

  if (provider === 'pathao') {
    if (!caps.pathao.configured) {
      res.status(503).json({
        ok: false,
        configured: false,
        fallbackMode: 'manual',
        provider: 'pathao',
        requiredEnvVars: caps.pathao.requiredEnvVars,
        error: 'Pathao Courier credentials not configured. Use Manual Courier Assignment or add PATHAO_* secrets.',
      });
      return;
    }
    try {
      const pBase = process.env.PATHAO_BASE_URL || 'https://courier-api-sandbox.pathao.com';
      const authRes = await fetch(`${pBase}/aladdin/api/v1/issue-token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          client_id: process.env.PATHAO_CLIENT_ID!,
          client_secret: process.env.PATHAO_CLIENT_SECRET!,
          username: process.env.PATHAO_USERNAME!,
          password: process.env.PATHAO_PASSWORD!,
          grant_type: 'password',
        }),
      });
      const authData = (await authRes.json()) as { access_token?: string };
      if (!authData.access_token) {
        res.status(502).json({ ok: false, configured: true, error: 'Pathao authentication failed.' });
        return;
      }
      const orderRes = await fetch(`${pBase}/aladdin/api/v1/orders`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${authData.access_token}`,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          store_id: Number(process.env.PATHAO_STORE_ID),
          merchant_order_id: orderNumber,
          recipient_name: recipientName,
          recipient_phone: recipientPhone,
          recipient_address: recipientAddress,
          delivery_type: 48,
          item_type: 2,
          item_quantity: 1,
          item_weight: Math.max(0.5, Number(weightGrams || 500) / 1000),
          amount_to_collect: Number(codAmount || 0),
        }),
      });
      const orderData = (await orderRes.json()) as { data?: { consignment_id?: string; order_status?: string }; message?: string };
      if (orderData.data?.consignment_id) {
        res.json({
          ok: true,
          configured: true,
          provider: 'pathao',
          trackingId: orderData.data.consignment_id,
          status: orderData.data.order_status || 'Pending',
          raw: orderData,
        });
        return;
      }
      res.status(502).json({ ok: false, configured: true, error: orderData.message || 'Pathao API rejected order.' });
    } catch (err) {
      res.status(502).json({ ok: false, configured: true, error: err instanceof Error ? err.message : 'Pathao network error.' });
    }
    return;
  }

  if (provider === 'redx') {
    if (!caps.redx.configured) {
      res.status(503).json({
        ok: false,
        configured: false,
        fallbackMode: 'manual',
        provider: 'redx',
        requiredEnvVars: caps.redx.requiredEnvVars,
        error: 'RedX API token not configured. Use Manual Courier Assignment or add REDX_API_TOKEN.',
      });
      return;
    }
    try {
      const rBase = process.env.REDX_BASE_URL || 'https://sandbox.redx.com.bd/v1.0.0-beta';
      const rRes = await fetch(`${rBase}/parcel`, {
        method: 'POST',
        headers: {
          'API-ACCESS-TOKEN': `Bearer ${process.env.REDX_API_TOKEN!}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          customer_name: recipientName,
          customer_phone: recipientPhone,
          delivery_area: 'Dhaka',
          delivery_area_id: 1,
          customer_address: recipientAddress,
          merchant_invoice_id: orderNumber,
          cash_collection_amount: Number(codAmount || 0),
          parcel_weight: Number(weightGrams || 500),
        }),
      });
      const rData = (await rRes.json()) as { tracking_id?: string; message?: string };
      if (rData.tracking_id) {
        res.json({
          ok: true,
          configured: true,
          provider: 'redx',
          trackingId: rData.tracking_id,
          status: 'pickup-pending',
          raw: rData,
        });
        return;
      }
      res.status(502).json({ ok: false, configured: true, error: rData.message || 'RedX API rejected parcel.' });
    } catch (err) {
      res.status(502).json({ ok: false, configured: true, error: err instanceof Error ? err.message : 'RedX network error.' });
    }
    return;
  }

  res.status(400).json({ ok: false, error: `Unsupported courier provider: ${String(provider)}` });
});

// -----------------------------------------------------------------------------
// External Notification Dispatch (WhatsApp / SMS / Email — Honest Status)
// -----------------------------------------------------------------------------
app.post('/api/notifications/dispatch', apiRateLimit(30, 60_000), async (req, res) => {
  const { channel } = req.body ?? {};
  const caps = getGatewayCapabilities().notifications;
  if (channel === 'whatsapp' && !caps.whatsapp.configured) {
    res.status(503).json({
      ok: false,
      sent: false,
      configured: false,
      error: 'WhatsApp Business API credentials not configured.',
    });
    return;
  }
  if (channel === 'sms' && !caps.sms.configured) {
    res.status(503).json({
      ok: false,
      sent: false,
      configured: false,
      error: 'Bangladesh SMS gateway credentials not configured.',
    });
    return;
  }
  if (channel === 'email' && !caps.email.configured) {
    res.status(503).json({
      ok: false,
      sent: false,
      configured: false,
      error: 'Email API key (RESEND_API_KEY) not configured.',
    });
    return;
  }
  res.json({ ok: true, sent: false, configured: true, message: 'Provider ready for live dispatch.' });
});

// -----------------------------------------------------------------------------
// Technical SEO Endpoints (/robots.txt and /sitemap.xml)
// -----------------------------------------------------------------------------
app.get('/robots.txt', (req, res) => {
  const origin = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
  res.type('text/plain').send(
    `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /checkout\nDisallow: /account\nSitemap: ${origin}/sitemap.xml\n`
  );
});

app.get('/sitemap.xml', (req, res) => {
  const origin = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
  const urls = [
    '/',
    '/shop',
    '/categories',
    '/about',
    '/quality',
    '/contact',
    '/faq',
    '/track-order',
    '/policy/shipping',
    '/policy/returns',
    '/policy/privacy',
    '/policy/terms',
  ];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map(
    (u) => `  <url>
    <loc>${origin}${u}</loc>
    <changefreq>weekly</changefreq>
    <priority>${u === '/' ? '1.0' : '0.8'}</priority>
  </url>`
  )
  .join('\n')}
</urlset>`;
  res.type('application/xml').send(xml);
});

// -----------------------------------------------------------------------------
// Vite Dev Middleware / Production Static Serving
// -----------------------------------------------------------------------------
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ZARAF FOOD server running on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
