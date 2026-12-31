const test = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const ADMIN_TOKEN = 'test-admin-token-123';
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'apna-unit-'));
const leadsFile = path.join(tmpDir, 'leads.jsonl');

let serverProc;
let baseUrl;

function startServer() {
  return new Promise((resolve, reject) => {
    const proc = spawn(process.execPath, ['server.cjs'], {
      cwd: ROOT,
      env: {
        ...process.env,
        PORT: '0',
        HOST: '127.0.0.1',
        LEADS_FILE: leadsFile,
        ADMIN_TOKEN
      },
      stdio: ['ignore', 'pipe', 'pipe']
    });
    let out = '';
    const timer = setTimeout(() => reject(new Error('Server start timeout: ' + out)), 8000);
    proc.stdout.on('data', chunk => {
      out += chunk.toString();
      const match = /http:\/\/127\.0\.0\.1:(\d+)\//.exec(out);
      if (match) {
        clearTimeout(timer);
        resolve({ proc, url: 'http://127.0.0.1:' + match[1] });
      }
    });
    proc.stderr.on('data', chunk => { out += chunk.toString(); });
    proc.on('exit', code => {
      clearTimeout(timer);
      reject(new Error('Server exited early with code ' + code + ': ' + out));
    });
  });
}

test.before(async () => {
  const started = await startServer();
  serverProc = started.proc;
  baseUrl = started.url;
});

test.after(() => {
  if (serverProc && !serverProc.killed) serverProc.kill();
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test('Health endpoints return 200 and security headers', async () => {
  for (const p of ['/api/health', '/healthz']) {
    const res = await fetch(baseUrl + p);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(res.headers.get('x-frame-options'), 'SAMEORIGIN');
    assert.equal(res.headers.get('cache-control'), 'no-store');
    const data = await res.json();
    assert.equal(data.ok, true);
    assert.equal(data.service, 'apna-digi-web');
  }
});

test('All 12 HTML pages and key bundled assets return 200 OK', async () => {
  const pages = [
    '/', '/Apna-Digi-Preview.html', '/contact.html',
    '/social-media-marketing.html', '/website-design-development.html',
    '/content-creation.html', '/business-automation.html',
    '/seo-services.html', '/digital-advertising.html',
    '/work-wtg-gaming.html', '/work-visual-storytelling.html',
    '/privacy.html', '/terms.html'
  ];
  for (const p of pages) {
    const res = await fetch(baseUrl + p);
    assert.equal(res.status, 200, p + ' should return 200');
    assert.match(res.headers.get('content-type') || '', /text\/html/);
  }

  const assets = [
    '/robots.txt', '/sitemap.xml',
    '/public/images/prashant-founder.jpg',
    '/public/images/vishesh-founder.jpg',
    '/public/images/apna-logo-white.png',
    '/public/images/apna-logo-color.png',
    '/public/images/work-wtg-laptop.jpg'
  ];
  for (const a of assets) {
    const res = await fetch(baseUrl + a);
    assert.equal(res.status, 200, a + ' should return 200');
  }
});

test('Path traversal and sensitive files are blocked with 404', async () => {
  for (const p of ['/../server.cjs', '/data/leads.jsonl', '/.env.example', '/package.json']) {
    const res = await fetch(baseUrl + p);
    assert.equal(res.status, 404, p + ' should be 404');
  }
});

test('POST /api/leads validates input and rejects bad payloads', async () => {
  const invalidPayloads = [
    { body: 'not-json', expected: 400 },
    { body: JSON.stringify({ name: '', whatsapp: '+919876543210', service: 'Business Automation', budget: 'Growth (₹10,000 – ₹20,000)', sourcePage: '/contact.html', timestamp: new Date().toISOString() }), expected: 400 },
    { body: JSON.stringify({ name: 'Test', whatsapp: '12345', service: 'Business Automation', budget: 'Growth (₹10,000 – ₹20,000)', sourcePage: '/contact.html', timestamp: new Date().toISOString() }), expected: 400 },
    { body: JSON.stringify({ name: 'Test', whatsapp: '+919876543210', service: 'Invalid Service', budget: 'Growth (₹10,000 – ₹20,000)', sourcePage: '/contact.html', timestamp: new Date().toISOString() }), expected: 400 },
    { body: JSON.stringify({ name: 'Test', whatsapp: '+919876543210', service: 'Business Automation', budget: 'Invalid Budget', sourcePage: '/contact.html', timestamp: new Date().toISOString() }), expected: 400 },
    { body: JSON.stringify({ name: 'A'.repeat(9000) }), expected: 413 }
  ];

  for (const item of invalidPayloads) {
    const res = await fetch(baseUrl + '/api/leads', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: item.body
    });
    assert.equal(res.status, item.expected);
  }

  const putRes = await fetch(baseUrl + '/api/leads', { method: 'PUT' });
  assert.equal(putRes.status, 405);
});

test('POST /api/leads saves valid lead and GET /api/leads requires ADMIN_TOKEN', async () => {
  const unauth = await fetch(baseUrl + '/api/leads');
  assert.equal(unauth.status, 401);

  const wrongAuth = await fetch(baseUrl + '/api/leads', {
    headers: { Authorization: 'Bearer wrong-token' }
  });
  assert.equal(wrongAuth.status, 401);

  const payload = {
    name: 'Rohan Unit Test',
    whatsapp: '+919876543210',
    service: 'Business Automation',
    budget: 'Growth (₹10,000 – ₹20,000)',
    sourcePage: '/contact.html',
    timestamp: new Date().toISOString()
  };
  const postRes = await fetch(baseUrl + '/api/leads', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  assert.equal(postRes.status, 201);
  const postJson = await postRes.json();
  assert.equal(postJson.saved, true);

  const listRes = await fetch(baseUrl + '/api/leads', {
    headers: { Authorization: 'Bearer ' + ADMIN_TOKEN }
  });
  assert.equal(listRes.status, 200);
  const listJson = await listRes.json();
  assert.equal(listJson.leads.length, 1);
  assert.equal(listJson.leads[0].name, 'Rohan Unit Test');
  assert.equal(listJson.leads[0].service, 'Business Automation');
});

test('Vercel serverless handlers (api/health.js and api/leads.js) work standalone', async () => {
  const healthHandler = require(path.join(ROOT, 'api', 'health.js'));
  const leadsHandler = require(path.join(ROOT, 'api', 'leads.js'));

  const mockRes = () => {
    const res = { statusCode: 200, headers: {}, body: null };
    res.setHeader = (k, v) => { res.headers[k.toLowerCase()] = v; };
    res.status = code => { res.statusCode = code; return res; };
    res.json = obj => { res.body = obj; return res; };
    return res;
  };

  const hRes = mockRes();
  healthHandler({ method: 'GET' }, hRes);
  assert.equal(hRes.statusCode, 200);
  assert.equal(hRes.body.ok, true);

  const badRes = mockRes();
  await leadsHandler({ method: 'GET' }, badRes);
  assert.equal(badRes.statusCode, 405);

  const okRes = mockRes();
  await leadsHandler({
    method: 'POST',
    body: {
      name: 'Vercel Handler Test',
      whatsapp: '+919876543210',
      service: 'Search Engine Optimization (SEO)',
      budget: 'Starter (Under ₹10,000)',
      sourcePage: '/seo-services.html',
      timestamp: new Date().toISOString()
    }
  }, okRes);
  assert.equal(okRes.statusCode, 201);
  assert.equal(okRes.body.saved, true);
});
