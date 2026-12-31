const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');

const ROOT = path.resolve(__dirname, '..');
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'apna-stress-'));
const leadsFile = path.join(tmpDir, 'leads.jsonl');

function startServer() {
  return new Promise((resolve, reject) => {
    const proc = spawn(process.execPath, ['server.cjs'], {
      cwd: ROOT,
      env: { ...process.env, PORT: '0', HOST: '127.0.0.1', LEADS_FILE: leadsFile },
      stdio: ['ignore', 'pipe', 'pipe']
    });
    let out = '';
    const timer = setTimeout(() => reject(new Error('Server timeout: ' + out)), 8000);
    proc.stdout.on('data', chunk => {
      out += chunk.toString();
      const match = /http:\/\/127\.0\.0\.1:(\d+)\//.exec(out);
      if (match) {
        clearTimeout(timer);
        resolve({ proc, url: 'http://127.0.0.1:' + match[1] });
      }
    });
    proc.stderr.on('data', chunk => { out += chunk.toString(); });
  });
}

async function runPool(total, concurrency, fn) {
  const latencies = [];
  let ok = 0;
  let fail = 0;
  let cursor = 0;

  async function worker() {
    while (true) {
      const idx = cursor++;
      if (idx >= total) break;
      const t0 = performance.now();
      try {
        const passed = await fn(idx);
        const dt = performance.now() - t0;
        latencies.push(dt);
        if (passed) ok++;
        else fail++;
      } catch {
        latencies.push(performance.now() - t0);
        fail++;
      }
    }
  }

  const start = performance.now();
  await Promise.all(Array.from({ length: concurrency }, worker));
  const durationMs = performance.now() - start;
  latencies.sort((a, b) => a - b);
  const pct = p => latencies[Math.min(latencies.length - 1, Math.floor(latencies.length * p))] || 0;
  return {
    total,
    ok,
    fail,
    durationMs: Number(durationMs.toFixed(1)),
    rps: Number(((total / durationMs) * 1000).toFixed(1)),
    p50: Number(pct(0.5).toFixed(2)),
    p95: Number(pct(0.95).toFixed(2)),
    max: Number((latencies[latencies.length - 1] || 0).toFixed(2))
  };
}

(async () => {
  const { proc, url } = await startServer();
  try {
    console.log('Stress test target:', url);

    const phase1 = await runPool(200, 50, async i => {
      const pathStr = i % 2 === 0 ? '/' : '/api/health';
      const res = await fetch(url + pathStr);
      await res.arrayBuffer();
      return res.status === 200;
    });
    console.log('Phase 1 (200 GET / & /api/health @ 50 concurrency):', JSON.stringify(phase1));
    assert.equal(phase1.fail, 0, 'Phase 1 had failed requests');

    const phase2 = await runPool(100, 25, async i => {
      const res = await fetch(url + '/api/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Stress Lead ' + i,
          whatsapp: '+91987654' + String(1000 + i).slice(-4),
          service: 'Business Automation',
          budget: 'Growth (₹10,000 – ₹20,000)',
          sourcePage: '/contact.html',
          timestamp: new Date().toISOString()
        })
      });
      const json = await res.json();
      return res.status === 201 && json.saved === true;
    });
    console.log('Phase 2 (100 concurrent POST /api/leads @ 25 concurrency):', JSON.stringify(phase2));
    assert.equal(phase2.fail, 0, 'Phase 2 had failed lead saves');

    const lines = fs.readFileSync(leadsFile, 'utf8').trim().split('\n').filter(Boolean);
    const parsedCount = lines.filter(l => { try { return Boolean(JSON.parse(l).name); } catch { return false; } }).length;
    console.log('JSONL integrity:', parsedCount + '/' + lines.length + ' valid records');
    assert.equal(parsedCount, 100, 'Expected 100 valid JSONL records');

    const routes = ['/contact.html', '/business-automation.html', '/work-wtg-gaming.html', '/social-media-marketing.html', '/api/health'];
    const phase3 = await runPool(150, 30, async i => {
      const res = await fetch(url + routes[i % routes.length]);
      await res.arrayBuffer();
      return res.status === 200;
    });
    console.log('Phase 3 (150 mixed page/API burst @ 30 concurrency):', JSON.stringify(phase3));
    assert.equal(phase3.fail, 0, 'Phase 3 had failed requests');

    console.log('STRESS TEST PASSED: 450/450 requests succeeded, 100/100 JSONL writes intact.');
  } finally {
    if (proc && !proc.killed) proc.kill();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
})().catch(err => {
  console.error(err);
  process.exit(1);
});
