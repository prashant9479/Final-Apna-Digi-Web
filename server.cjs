const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const root = __dirname;
const host = process.env.HOST || '127.0.0.1';
const port = Number(process.env.PORT || 4173);
const leadsFile = path.resolve(process.env.LEADS_FILE || path.join(process.cwd(), 'data', 'leads.jsonl'));
const services = new Set([
  'Social Media Marketing', 'Website Design & Development', 'Content Creation',
  'Business Automation', 'Branding & Creative Design', 'Search Engine Optimization (SEO)', 'Digital Advertising',
  'Not sure yet — guide me', 'Business Website', 'Online Store', 'Marketing / Leads'
]);
const budgets = new Set(['Starter (Under ₹10,000)', 'Growth (₹10,000 – ₹20,000)', 'Custom / Larger project', 'Need a quote first']);
const types = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mp4': 'video/mp4',
  '.md': 'text/plain; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml'
};
// Bundled media and libraries used by the preview and service pages.
const bundledAssets = new Set([
  'vendor/gsap.min.js', 'vendor/ScrollTrigger.min.js',
  ...['lift-scroll.mp4', 'lift-poster.jpg', 'lift-services.jpg', 'lift-about.jpg', 'lift-finale.jpg']
    .map(name => 'public/videos/' + name),
  ...['lift-01.jpg', 'lift-02.jpg', 'lift-03.jpg', 'lift-04.jpg', 'why-01.jpg', 'why-02.jpg', 'why-03.jpg', 'prashant-founder.jpg', 'vishesh-founder.jpg',
    'hero-01.jpg', 'hero-02.jpg', 'hero-03.jpg', 'hero-04.jpg', 'hero-05.jpg', 'hero-06.jpg', 'hero-07.jpg', 'hero-08.jpg', 'hero-09.jpg', 'hero-10.jpg', 'hero-11.jpg',
    'work-wtg-laptop.jpg', 'work-wtg-videos.jpg', 'work-wtg-channel.png', 'apna-logo-white.png', 'apna-logo-color.png']
    .map(name => 'public/images/' + name),
  ...['why-frames', 'lift-frames'].flatMap(folder => Array.from({ length: 30 }, (_, index) =>
    'public/videos/' + folder + '/sheet-' + String(index + 1).padStart(2, '0') + '.jpg'))
]);

function json(res, status, value) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(value));
}
async function saveLead(req, res) {
  let body = '';
  for await (const chunk of req) {
    body += chunk.toString();
    if (Buffer.byteLength(body) > 8192) return json(res, 413, { saved: false });
  }
  let input;
  try { input = JSON.parse(body); } catch { return json(res, 400, { saved: false }); }
  const name = typeof input?.name === 'string' ? input.name.trim() : '';
  const whatsapp = typeof input?.whatsapp === 'string' ? input.whatsapp : '';
  const sourcePage = typeof input?.sourcePage === 'string' ? input.sourcePage.slice(0, 500) : '';
  const timestamp = typeof input?.timestamp === 'string' ? input.timestamp : '';
  if (!name || name.length > 100 || !/^\+91\d{10}$/.test(whatsapp) ||
      !services.has(input?.service) || !budgets.has(input?.budget) ||
      !sourcePage || !Number.isFinite(Date.parse(timestamp))) {
    return json(res, 400, { saved: false });
  }
  const lead = { name, whatsapp, service: input.service, budget: input.budget, sourcePage, timestamp };
  await fs.promises.mkdir(path.dirname(leadsFile), { recursive: true });
  await fs.promises.appendFile(leadsFile, JSON.stringify(lead) + '\n', { encoding: 'utf8', mode: 0o600 });
  json(res, 201, { saved: true });
}
async function serveFile(req, res, pathname) {
  const name = pathname === '/' ? 'Apna-Digi-Preview.html' : pathname.slice(1);
  if ((!/^[a-zA-Z0-9._-]+$/.test(name) && !bundledAssets.has(name)) || !types[path.extname(name).toLowerCase()]) {
    res.writeHead(404).end(); return;
  }
  const file = path.join(root, name);
  let stat;
  try { stat = await fs.promises.stat(file); } catch { res.writeHead(404).end(); return; }
  if (!stat.isFile()) { res.writeHead(404).end(); return; }
  const headers = { 'Content-Type': types[path.extname(name).toLowerCase()], 'Accept-Ranges': 'bytes' };
  let start = 0, end = stat.size - 1, status = 200;
  if (req.headers.range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range);
    if (!match || (!match[1] && !match[2])) {
      res.writeHead(416, { 'Content-Range': 'bytes */' + stat.size }).end(); return;
    }
    if (!match[1]) start = Math.max(0, stat.size - Number(match[2]));
    else {
      start = Number(match[1]);
      if (match[2]) end = Math.min(end, Number(match[2]));
    }
    if (start > end || start >= stat.size) {
      res.writeHead(416, { 'Content-Range': 'bytes */' + stat.size }).end(); return;
    }
    status = 206;
    headers['Content-Range'] = 'bytes ' + start + '-' + end + '/' + stat.size;
  }
  headers['Content-Length'] = Math.max(0, end - start + 1);
  res.writeHead(status, headers);
  if (req.method === 'HEAD' || stat.size === 0) { res.end(); return; }
  fs.createReadStream(file, { start, end }).pipe(res);
}

http.createServer(async (req, res) => {
  try {
    const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    if (pathname === '/api/leads' && req.method === 'POST') return await saveLead(req, res);
    if (req.method === 'GET' || req.method === 'HEAD') return await serveFile(req, res, pathname);
    res.writeHead(405).end();
  } catch {
    if (!res.headersSent) json(res, 500, { saved: false });
    else res.end();
  }
}).listen(port, host, function () {
  console.log('Apna Digi preview: http://' + host + ':' + this.address().port + '/');
  console.log('Lead storage: ' + leadsFile);
});
