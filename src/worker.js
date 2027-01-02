const SERVICES = new Set([
  'Social Media Marketing', 'Website Design & Development', 'Content Creation',
  'Business Automation', 'Branding & Creative Design', 'Search Engine Optimization (SEO)', 'Digital Advertising',
  'Not sure yet — guide me', 'Business Website', 'Online Store', 'Marketing / Leads'
]);

const BUDGETS = new Set([
  'Starter (Under ₹10,000)', 'Growth (₹10,000 – ₹20,000)', 'Custom / Larger project', 'Need a quote first'
]);

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Frame-Options': 'SAMEORIGIN'
};

const BLOCKED_PATHS = new Set([
  '/package.json',
  '/package-lock.json',
  '/vercel.json',
  '/server.cjs',
  '/.gitignore',
  '/cloudflare.config.ts'
]);

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...SECURITY_HEADERS,
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store'
    }
  });
}

function withSecurityHeaders(response) {
  const headers = new Headers(response.headers);
  for (const [key, value] of Object.entries(SECURITY_HEADERS)) {
    headers.set(key, value);
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers
  });
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const { pathname } = url;

    if (pathname === '/api/health' || pathname === '/healthz') {
      return jsonResponse({
        ok: true,
        service: 'apna-digi-web',
        timestamp: new Date().toISOString()
      });
    }

    if (pathname === '/api/leads') {
      if (request.method !== 'POST') {
        return jsonResponse({ saved: false, error: 'Method not allowed' }, 405);
      }

      let input;
      try {
        input = await request.json();
      } catch {
        return jsonResponse({ saved: false }, 400);
      }

      const name = typeof input?.name === 'string' ? input.name.trim() : '';
      const whatsapp = typeof input?.whatsapp === 'string' ? input.whatsapp : '';
      const sourcePage = typeof input?.sourcePage === 'string' ? input.sourcePage.slice(0, 500) : '';
      const timestamp = typeof input?.timestamp === 'string' ? input.timestamp : '';

      if (
        !name ||
        name.length > 100 ||
        !/^\+91\d{10}$/.test(whatsapp) ||
        !SERVICES.has(input?.service) ||
        !BUDGETS.has(input?.budget) ||
        !sourcePage ||
        !Number.isFinite(Date.parse(timestamp))
      ) {
        return jsonResponse({ saved: false }, 400);
      }

      const lead = {
        name,
        whatsapp,
        service: input.service,
        budget: input.budget,
        sourcePage,
        timestamp
      };

      const targetPhone = (env.WHATSAPP_NOTIFY_PHONE || '919479706996').replace(/\D/g, '');
      const whatsappMessage = [
        'New Apna Digi Lead:',
        `Name: ${lead.name}`,
        `WhatsApp: ${lead.whatsapp}`,
        `Service: ${lead.service}`,
        `Budget: ${lead.budget}`,
        `Page: ${lead.sourcePage}`
      ].join('\n');

      const backgroundTasks = [];

      const webhookUrl = (env.WHATSAPP_WEBHOOK_URL || env.LEAD_WEBHOOK_URL || '').trim();
      if (webhookUrl) {
        backgroundTasks.push(
          fetch(webhookUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ...lead, notifyPhone: targetPhone, message: whatsappMessage })
          }).catch((err) => {
            console.error('Lead webhook error:', err?.message || err);
          })
        );
      }

      const waToken = (env.WHATSAPP_TOKEN || '').trim();
      const waPhoneId = (env.WHATSAPP_PHONE_NUMBER_ID || '').trim();
      if (waToken && waPhoneId) {
        backgroundTasks.push(
          fetch(`https://graph.facebook.com/v21.0/${waPhoneId}/messages`, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${waToken}`,
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({
              messaging_product: 'whatsapp',
              to: targetPhone,
              type: 'text',
              text: { body: whatsappMessage }
            })
          }).catch((err) => {
            console.error('WhatsApp Cloud API error:', err?.message || err);
          })
        );
      }

      const callMeBotKey = (env.CALLMEBOT_API_KEY || '').trim();
      if (callMeBotKey) {
        const callMeBotUrl = `https://api.callmebot.com/whatsapp.php?phone=${encodeURIComponent(targetPhone)}&text=${encodeURIComponent(whatsappMessage)}&apikey=${encodeURIComponent(callMeBotKey)}`;
        backgroundTasks.push(
          fetch(callMeBotUrl).catch((err) => {
            console.error('CallMeBot WhatsApp error:', err?.message || err);
          })
        );
      }

      if (backgroundTasks.length > 0) {
        ctx.waitUntil(Promise.allSettled(backgroundTasks));
      }

      return jsonResponse({ saved: true }, 201);
    }

    if (
      BLOCKED_PATHS.has(pathname) ||
      pathname.startsWith('/.env') ||
      pathname.startsWith('/.git') ||
      pathname.startsWith('/src/') ||
      pathname.startsWith('/api/') ||
      pathname.startsWith('/tests/') ||
      pathname.startsWith('/data/') ||
      pathname.startsWith('/scripts/')
    ) {
      return new Response('Not found', { status: 404, headers: SECURITY_HEADERS });
    }

    const assetUrl = new URL(request.url);
    if (pathname === '/') {
      assetUrl.pathname = '/Apna-Digi-Preview.html';
    }

    const assetResponse = await env.ASSETS.fetch(new Request(assetUrl, request));
    return withSecurityHeaders(assetResponse);
  }
};
