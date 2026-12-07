import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '../..');
const FRONTEND_DIR = path.join(REPO_ROOT, 'frontend');
const BACKEND_DIR = path.join(REPO_ROOT, 'backend');
const OUT_DIR = path.join(REPO_ROOT, 'docs', 'spacing');
fs.mkdirSync(OUT_DIR, { recursive: true });

const phase = process.argv[2] || 'before';
const PAGES = [
  { name: 'home', path: '/' },
  { name: 'service-l2', path: '/services/homebuyer-survey-level-2' },
  { name: 'location-london', path: '/locations/london' },
  { name: 'contact', path: '/contact' },
  { name: 'resources', path: '/buyer-resources' },
  { name: 'login', path: '/login' },
];
const WIDTHS = [375, 768, 1440];

async function isUp(url) {
  try {
    const r = await fetch(url);
    return r.status < 500;
  } catch {
    return false;
  }
}

async function waitForUrl(url, ms = 25000) {
  const start = Date.now();
  while (Date.now() - start < ms) {
    if (await isUp(url)) return;
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

async function main() {
  let backend = null;
  let frontend = null;
  if (!(await isUp('http://127.0.0.1:5000/api/v1/public/company-settings'))) {
    backend = spawn('node', ['src/server.js'], { cwd: BACKEND_DIR, stdio: 'ignore' });
    await waitForUrl('http://127.0.0.1:5000/api/v1/public/company-settings');
  }
  if (!(await isUp('http://127.0.0.1:5173'))) {
    frontend = spawn('npx.cmd', ['vite', '--port', '5173', '--host', '127.0.0.1'], {
      cwd: FRONTEND_DIR,
      stdio: 'ignore',
      shell: true,
    });
    await waitForUrl('http://127.0.0.1:5173');
  }

  const browser = await chromium.launch();
  const report = {};
  try {
    for (const w of WIDTHS) {
      const ctx = await browser.newContext({ viewport: { width: w, height: 900 } });
      const page = await ctx.newPage();
      for (const p of PAGES) {
        await page.goto(`http://127.0.0.1:5173${p.path}`, { waitUntil: 'networkidle' });
        await page.waitForTimeout(300);
        const h = await page.evaluate(() => document.documentElement.scrollHeight);
        report[`${p.name}@${w}`] = h;
        if (w === 1440 || (w === 375 && p.name === 'home')) {
          await page.screenshot({
            path: path.join(OUT_DIR, `${phase}-${p.name}-${w}.png`),
            fullPage: true,
          });
        }
      }
      await ctx.close();
    }
    fs.writeFileSync(path.join(OUT_DIR, `heights-${phase}.json`), JSON.stringify(report, null, 2));
    console.log(`Heights (${phase}):`, JSON.stringify(report));
  } finally {
    await browser.close();
    if (frontend) frontend.kill();
    if (backend) backend.kill();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
