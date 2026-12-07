import fs from 'fs';
import path from 'path';
import { spawn } from 'child_process';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';
import { chromium } from 'playwright';

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '../..');
const BACKEND_DIR = path.join(REPO_ROOT, 'backend');
const FRONTEND_DIR = path.join(REPO_ROOT, 'frontend');
const SHOTS_DIR = path.join(REPO_ROOT, 'docs/screens/responsive');

if (!fs.existsSync(SHOTS_DIR)) fs.mkdirSync(SHOTS_DIR, { recursive: true });

const jwt = require(path.join(BACKEND_DIR, 'node_modules/jsonwebtoken'));
require(path.join(BACKEND_DIR, 'node_modules/dotenv')).config({ path: path.join(BACKEND_DIR, '.env') });
const { PrismaClient } = require(path.join(BACKEND_DIR, 'node_modules/@prisma/client'));

async function waitForUrl(url, ms = 20000) {
  const start = Date.now();
  while (Date.now() - start < ms) {
    try {
      const r = await fetch(url);
      if (r.ok || r.status < 500) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

async function main() {
  const prisma = new PrismaClient();
  const admin = await prisma.user.findFirst({ where: { role: 'ADMIN', status: 'ACTIVE' } });
  const job = await prisma.job.findFirst({ orderBy: { id: 'desc' } });
  if (!admin) throw new Error('No active ADMIN user found in DB');
  const token = jwt.sign(
    {
      id: admin.id,
      email: admin.email,
      role: admin.role,
      adminLevel: admin.adminLevel || 'OWNER',
      name: admin.name,
      tokenVersion: admin.tokenVersion ?? 0,
    },
    process.env.JWT_SECRET,
    { expiresIn: '1h' }
  );
  await prisma.$disconnect();

  let backend = null;
  let reuseBackend = false;
  try {
    const h = await fetch('http://127.0.0.1:5000/api/v1/health');
    if (h.ok) reuseBackend = true;
  } catch {
    // start on 5000
  }
  if (!reuseBackend) {
    backend = spawn('node', ['src/server.js'], {
      cwd: BACKEND_DIR,
      env: { ...process.env, PORT: '5000', NODE_ENV: 'development', ENABLE_BOOKING_REMINDER_JOB: 'false' },
      stdio: 'ignore',
    });
  }
  const frontend = spawn('npx', ['vite', '--port', '4183', '--host', '127.0.0.1'], {
    cwd: FRONTEND_DIR,
    shell: true,
    stdio: 'ignore',
  });

  try {
    await waitForUrl('http://127.0.0.1:5000/api/v1/health');
    await waitForUrl('http://127.0.0.1:4183/login');

    const browser = await chromium.launch({ headless: true });
    const page = await browser.newPage();

    await page.goto('http://127.0.0.1:4183/login', { waitUntil: 'domcontentloaded' });
    await page.evaluate(
      ({ token: t, user: u }) => {
        localStorage.setItem('property_group_auth_token', t);
        localStorage.setItem('property_group_auth_user', JSON.stringify(u));
      },
      {
        token,
        user: {
          id: admin.id,
          email: admin.email,
          role: admin.role,
          adminLevel: admin.adminLevel || 'OWNER',
          name: admin.name,
        },
      }
    );

    const routes = [
      { name: 'dashboard', path: '/admin/dashboard' },
      { name: 'contacts', path: '/admin/contacts' },
      { name: 'quotes', path: '/admin/quotes' },
      { name: 'jobs', path: '/admin/jobs' },
      { name: 'job-file', path: `/admin/jobs/${job?.id || 1}` },
      { name: 'reports', path: '/admin/reports' },
      { name: 'support', path: '/admin/messages' },
      { name: 'settings', path: '/admin/settings' },
    ];
    const widths = [375, 768, 1024, 1440];
    const overflowFailures = [];

    for (const width of widths) {
      await page.setViewportSize({ width, height: 840 });
      for (const r of routes) {
        await page.goto(`http://127.0.0.1:4183${r.path}`, { waitUntil: 'networkidle' });
        await page.waitForTimeout(400);
        const dims = await page.evaluate(() => ({
          scrollWidth: document.documentElement.scrollWidth,
          innerWidth: window.innerWidth,
        }));
        if (dims.scrollWidth > dims.innerWidth) {
          overflowFailures.push(`${r.name} @ ${width}px: scrollWidth=${dims.scrollWidth} > innerWidth=${dims.innerWidth}`);
        }
        await page.screenshot({ path: path.join(SHOTS_DIR, `${r.name}_${width}.png`), fullPage: false });
      }
    }

    // Verify slide-over drawer opens below 1024px (e.g. 375px & 768px)
    await page.setViewportSize({ width: 768, height: 840 });
    await page.goto('http://127.0.0.1:4183/admin/settings', { waitUntil: 'networkidle' });
    const menuBtn = page.locator('button[aria-label="Open navigation menu"]');
    const isMenuVisible = await menuBtn.isVisible();
    if (!isMenuVisible) overflowFailures.push('Menu button not visible at 768px');
    await menuBtn.click();
    await page.waitForTimeout(300);
    const asideBox = await page.locator('aside[aria-label="Navigation Sidebar"]').boundingBox();
    if (!asideBox || asideBox.x < 0) overflowFailures.push('Sidebar drawer did not slide into view on click');

    await browser.close();

    if (overflowFailures.length > 0) {
      console.error('RESPONSIVE FAILURES:', overflowFailures);
      process.exitCode = 1;
    } else {
      console.log('ALL 8 ADMIN PAGES PASSED RESPONSIVE CHECK AT 375/768/1024/1440 + DRAWER CHECK');
    }
  } finally {
    if (backend) backend.kill();
    frontend.kill();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
