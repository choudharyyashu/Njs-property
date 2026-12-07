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
    // start our own on 5000
  }

  if (!reuseBackend) {
    backend = spawn('node', ['src/server.js'], {
      cwd: BACKEND_DIR,
      env: { ...process.env, PORT: '5000', NODE_ENV: 'development', ENABLE_BOOKING_REMINDER_JOB: 'false' },
      stdio: 'ignore',
    });
  }
  const frontend = spawn('npx', ['vite', '--port', '4182', '--host', '127.0.0.1'], {
    cwd: FRONTEND_DIR,
    shell: true,
    stdio: 'ignore',
  });

  try {
    await waitForUrl('http://127.0.0.1:5000/api/v1/health');
    await waitForUrl('http://127.0.0.1:4182/login');

    const browser = await chromium.launch({ headless: true });
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });

    const consoleErrors = [];
    const pageErrors = [];
    const apiSnapshots = [];

    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
        console.log('CONSOLE_ERROR:', msg.text());
      }
    });
    page.on('pageerror', (err) => {
      pageErrors.push(err.stack || err.message);
      console.log('PAGE_ERROR:', err.stack || err.message);
    });
    page.on('response', async (res) => {
      if (res.status() >= 400) {
        const body = await res.text().catch(() => '');
        console.log('HTTP_ERR:', res.status(), res.url(), body.slice(0, 300));
      }
      if (res.url().includes('/api/v1/survey-jobs')) {
        const body = await res.text().catch(() => '');
        apiSnapshots.push({ status: res.status(), url: res.url(), body: body.slice(0, 600) });
        console.log('SURVEY_JOBS_API:', res.status(), res.url(), body.slice(0, 600));
      }
    });

    await page.goto('http://127.0.0.1:4182/login', { waitUntil: 'domcontentloaded' });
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

    const adminRoutes = [
      '/admin/dashboard',
      '/admin/leads',
      '/admin/quotes',
      '/admin/jobs',
      '/admin/contacts',
      '/admin/properties',
      '/admin/companies',
      '/admin/surveyors',
      '/admin/terms',
      '/admin/messages',
      '/admin/reports',
      '/admin/users',
      '/admin/settings',
    ];

    const failures = [];
    for (const route of adminRoutes) {
      await page.goto(`http://127.0.0.1:4182${route}`, { waitUntil: 'networkidle' });
      await page.waitForTimeout(800);
      const bodyText = await page.textContent('body');
      if (bodyText?.includes('Notice: Section Display Refresh')) {
        failures.push(`ErrorBoundary shown on ${route}`);
      }
      console.log(`CHECKED ${route} -> ErrorBoundary=${bodyText?.includes('Notice: Section Display Refresh')}`);
    }

    await browser.close();

    if (failures.length > 0 || consoleErrors.length > 0 || pageErrors.length > 0) {
      console.error('FAILURES:', { failures, consoleErrors, pageErrors });
      process.exitCode = 1;
    } else {
      console.log('ALL ADMIN PAGES PASSED WITH ZERO ERROR BOUNDARY OR CONSOLE ERRORS');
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
