const services = new Set([
  'Social Media Marketing', 'Website Design & Development', 'Content Creation',
  'Business Automation', 'Branding & Creative Design', 'Search Engine Optimization (SEO)', 'Digital Advertising',
  'Not sure yet — guide me', 'Business Website', 'Online Store', 'Marketing / Leads'
]);
const budgets = new Set([
  'Starter (Under ₹10,000)', 'Growth (₹10,000 – ₹20,000)', 'Custom / Larger project', 'Need a quote first'
]);

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    return res.status(405).json({ saved: false, error: 'Method not allowed' });
  }

  let input = req.body;
  if (typeof input === 'string') {
    try { input = JSON.parse(input); } catch { return res.status(400).json({ saved: false }); }
  }

  const name = typeof input?.name === 'string' ? input.name.trim() : '';
  const whatsapp = typeof input?.whatsapp === 'string' ? input.whatsapp : '';
  const sourcePage = typeof input?.sourcePage === 'string' ? input.sourcePage.slice(0, 500) : '';
  const timestamp = typeof input?.timestamp === 'string' ? input.timestamp : '';

  if (!name || name.length > 100 || !/^\+91\d{10}$/.test(whatsapp) ||
      !services.has(input?.service) || !budgets.has(input?.budget) ||
      !sourcePage || !Number.isFinite(Date.parse(timestamp))) {
    return res.status(400).json({ saved: false });
  }

  const lead = { name, whatsapp, service: input.service, budget: input.budget, sourcePage, timestamp };

  const webhookUrl = process.env.LEAD_WEBHOOK_URL;
  if (webhookUrl) {
    try {
      await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(lead)
      });
    } catch (err) {
      console.error('Lead webhook error:', err?.message || err);
    }
  }

  return res.status(201).json({ saved: true });
};
