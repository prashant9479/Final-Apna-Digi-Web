import fs from 'node:fs/promises';
import path from 'node:path';

const root = process.cwd();
const outRoot = path.join(root, '.cloudflare', 'output', 'v1');
const workerDir = path.join(outRoot, 'workers', 'default');
const bundleDir = path.join(workerDir, 'bundle');
const assetsDir = path.join(workerDir, 'assets');

const ROOT_EXTENSIONS = new Set(['.html', '.css', '.js', '.mp4', '.svg', '.png', '.jpg', '.webp', '.ico']);
const ROOT_EXACT = new Set(['robots.txt', 'sitemap.xml']);
const ROOT_EXCLUDED_JS = new Set(['server.cjs']);

async function copyDir(src, dest) {
  await fs.mkdir(dest, { recursive: true });
  const entries = await fs.readdir(src, { withFileTypes: true });
  for (const entry of entries) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      await copyDir(srcPath, destPath);
    } else if (entry.isFile()) {
      await fs.copyFile(srcPath, destPath);
    }
  }
}

async function main() {
  await fs.rm(path.join(root, '.cloudflare', 'output'), { recursive: true, force: true });
  await fs.mkdir(bundleDir, { recursive: true });
  await fs.mkdir(assetsDir, { recursive: true });

  await fs.writeFile(
    path.join(outRoot, 'config.json'),
    JSON.stringify({ buildContext: { mode: 'production', isPreview: false } }, null, 2)
  );

  await fs.writeFile(
    path.join(workerDir, 'worker.config.json'),
    JSON.stringify(
      {
        name: 'apna-digi-web',
        compatibilityDate: '2026-12-31',
        observability: {
          enabled: true,
          traces: { enabled: true }
        },
        env: {
          ASSETS: { type: 'assets' }
        },
        manifest: {
          type: 'complete',
          mainModule: 'worker.js',
          modules: {
            'worker.js': { type: 'esm' }
          }
        }
      },
      null,
      2
    )
  );

  await fs.copyFile(path.join(root, 'src', 'worker.js'), path.join(bundleDir, 'worker.js'));

  const rootEntries = await fs.readdir(root, { withFileTypes: true });
  let copiedCount = 0;
  for (const entry of rootEntries) {
    if (!entry.isFile()) continue;
    const ext = path.extname(entry.name).toLowerCase();
    if (ROOT_EXCLUDED_JS.has(entry.name)) continue;
    if (ROOT_EXTENSIONS.has(ext) || ROOT_EXACT.has(entry.name)) {
      await fs.copyFile(path.join(root, entry.name), path.join(assetsDir, entry.name));
      copiedCount++;
    }
  }

  for (const dir of ['public', 'vendor']) {
    const srcDir = path.join(root, dir);
    try {
      await fs.access(srcDir);
      await copyDir(srcDir, path.join(assetsDir, dir));
    } catch {
      // ignore if directory does not exist
    }
  }

  console.log(`Built .cloudflare/output/v1 (${copiedCount} root files + public/ & vendor/)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
