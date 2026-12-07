import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { chromium } from 'playwright';

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '../..');
const BACKEND_DIR = path.join(REPO_ROOT, 'backend');
const FRONTEND_DIR = path.join(REPO_ROOT, 'frontend');

const jwt = require(path.join(BACKEND_DIR, 'node_modules/jsonwebtoken'));
require(path.join(BACKEND_DIR, 'node_modules/dotenv')).config({ path: path.join(BACKEND_DIR, '.env') });
const { PrismaClient } = require(path.join(BACKEND_DIR, 'node_modules/@prisma/client'));

const CUSTOMER_ROUTES = [
  '/customer/my-dashboard',
  '/customer/quotations',
  '/customer/my-bookings',
  '/customer/track-my-survey',
  '/customer/appointment-details',
  '/customer/assigned-surveyor',
  '/customer/terms-to-sign',
  '/customer/invoices-and-payments',
  '/customer/reports',
  '/customer/messages',
  '/customer/leave-review',
  '/customer/support',
  '/customer/my-details',
  '/customer/previous-surveys',
];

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
  const prisma = new PrismaClient();
  const customer = await prisma.user.findFirst({ where: { role: 'CUSTOMER', status: 'ACTIVE' } });
  await prisma.$disconnect();
  if (!customer) throw new Error('No ACTIVE CUSTOMER user found');

  const token = jwt.sign(
    { id: customer.id, email: customer.email, role: customer.role, name: customer.name, tokenVersion: customer.tokenVersion ?? 0 },
    process.env.JWT_SECRET,
    { expiresIn: '1h' }
  );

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
  const failures = [];
  try {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await ctx.newPage();
    await page.addInitScript(
      ({ t, u }) => {
        localStorage.setItem('property_group_auth_token', t);
        localStorage.setItem('property_group_user_session', JSON.stringify(u));
      },
      { t: token, u: { id: customer.id, email: customer.email, role: 'customer', name: customer.name } }
    );

    let currentRoute = '';
    page.on('response', (res) => {
      const url = res.url();
      if (url.includes('/api/v1/') && res.status() >= 400) {
        failures.push({ route: currentRoute, status: res.status(), url });
      }
    });

    for (const route of CUSTOMER_ROUTES) {
      currentRoute = route;
      await page.goto(`http://127.0.0.1:5173${route}`, { waitUntil: 'networkidle' });
      await page.waitForTimeout(200);
    }

    console.log(`Checked ${CUSTOMER_ROUTES.length} customer routes. 4xx/5xx API failures: ${failures.length}`);
    for (const f of failures) {
      console.log(`  - [${f.status}] ${f.route} -> ${f.url}`);
    }
    if (failures.length > 0) process.exit(1);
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
