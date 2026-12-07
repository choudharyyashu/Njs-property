import fs from 'fs';
import path from 'path';
import { spawn } from 'child_process';
import { fileURLToPath } from 'url';
import { chromium } from 'playwright';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FRONTEND_DIR = path.resolve(__dirname, '..');
const SCREENS_DIR = path.resolve(__dirname, '../../docs/screens');

if (!fs.existsSync(SCREENS_DIR)) {
  fs.mkdirSync(SCREENS_DIR, { recursive: true });
}

async function waitForServer(url, timeoutMs = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return true;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

async function main() {
  const port = 4179;
  const baseUrl = `http://127.0.0.1:${port}`;
  const preview = spawn('npx', ['vite', 'preview', '--port', String(port), '--host', '127.0.0.1'], {
    cwd: FRONTEND_DIR,
    shell: true,
    stdio: 'ignore',
  });

  try {
    await waitForServer(baseUrl);
    const browser = await chromium.launch({ headless: true });
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });

    const targets = [
      { route: '/login', file: 'login.png', caption: 'Step 1: Sign in with your Admin email, password, and 2FA code' },
      { route: '/admin/dashboard', file: 'dashboard.png', caption: 'Operations Dashboard: Click any coloured counter or workspace tile' },
      { route: '/admin/quotes', file: 'quotes.png', caption: 'Quotations & Payments: Click row for Client File, three-dots to Verify & Mark Paid' },
      { route: '/admin/leads', file: 'leads.png', caption: 'CRM & Leads: Review Website & LSD enquiries and click Send Quote' },
      { route: '/admin/jobs', file: 'jobs.png', caption: 'Survey Jobs: Add internal notes, keyholder access details, and release reports' },
      { route: '/admin/settings', file: 'settings.png', caption: 'Admin Settings: VAT status, RICS firm number, Terms mapping, and Email Logs' },
    ];

    for (const t of targets) {
      await page.goto(`${baseUrl}${t.route}`, { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(500);
      await page.evaluate((caption) => {
        const bar = document.createElement('div');
        bar.textContent = caption;
        bar.style.cssText =
          'position:fixed;bottom:12px;left:12px;right:12px;z-index:99999;background:#0B1F4D;color:#fff;padding:10px 16px;border-radius:10px;font:700 13px/1.4 system-ui,sans-serif;box-shadow:0 6px 20px rgba(0,0,0,0.25);border:2px solid #C5A059;';
        document.body.appendChild(bar);
      }, t.caption);
      await page.screenshot({ path: path.join(SCREENS_DIR, t.file), fullPage: false });
      console.log(`Saved ${t.file}`);
    }

    await browser.close();
  } finally {
    preview.kill();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
