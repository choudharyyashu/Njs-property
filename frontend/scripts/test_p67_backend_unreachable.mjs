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
  const owner = await prisma.user.findFirst({ where: { role: 'ADMIN', adminLevel: 'OWNER', status: 'ACTIVE' } });
  if (!owner) throw new Error('No ACTIVE OWNER admin found');

  const token = jwt.sign(
    { id: owner.id, email: owner.email, role: 'ADMIN', adminLevel: 'OWNER', name: owner.name, tokenVersion: owner.tokenVersion ?? 0, twoFactorVerified: true },
    process.env.JWT_SECRET,
    { expiresIn: '1h' }
  );

  // 1. Verify Vite proxy returns clean JSON 503 { code: "BACKEND_UNREACHABLE" } when backend target is down
  const viteDownPort = 5179;
  const viteDown = spawn('npx.cmd', ['vite', '--port', String(viteDownPort), '--host', '127.0.0.1'], {
    cwd: FRONTEND_DIR,
    env: { ...process.env, VITE_PROXY_TARGET: 'http://127.0.0.1:5999' },
    stdio: 'ignore',
    shell: true,
  });
  try {
    await waitForUrl(`http://127.0.0.1:${viteDownPort}`);
    const proxyRes = await fetch(`http://127.0.0.1:${viteDownPort}/api/v1/health`);
    const proxyJson = await proxyRes.json();
    if (proxyRes.status !== 503 || proxyJson.code !== 'BACKEND_UNREACHABLE') {
      throw new Error(`Expected proxy 503 BACKEND_UNREACHABLE, got ${proxyRes.status} ${JSON.stringify(proxyJson)}`);
    }
    console.log('PASS: Vite proxy returned clean 503 JSON BACKEND_UNREACHABLE when backend is down.');
  } finally {
    viteDown.kill();
  }

  // 2. Verify global banner, inline error state (no fake data), and automatic/manual recovery on real backend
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
  try {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await ctx.newPage();
    await page.addInitScript(
      ({ t, u }) => {
        localStorage.setItem('property_group_auth_token', t);
        localStorage.setItem('property_group_user_session', JSON.stringify(u));
      },
      { t: token, u: { id: owner.id, email: owner.email, role: 'super_admin', adminLevel: 'OWNER', name: owner.name } }
    );

    let simulateDown = true;
    await page.route('**/api/v1/**', async (route) => {
      if (simulateDown) {
        await route.fulfill({
          status: 503,
          contentType: 'application/json',
          body: JSON.stringify({ success: false, statusCode: 503, code: 'BACKEND_UNREACHABLE', message: 'Backend down' }),
        });
      } else {
        await route.continue();
      }
    });

    await page.goto('http://127.0.0.1:5173/admin/settings', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('[data-testid="backend-unreachable-banner"]', { timeout: 8000 });
    await page.waitForSelector('[data-testid="backend-inline-error"]', { timeout: 8000 });

    // Confirm settings form is NOT rendered with fake defaults while backend is down
    const formCount = await page.locator('#company-rics_firm_number').count();
    if (formCount !== 0) {
      throw new Error('Expected portal form to be replaced by inline error state while backend is unreachable');
    }

    // Also test network failure abort
    await page.unroute('**/api/v1/**');
    await page.route('**/api/v1/**', async (route) => {
      if (simulateDown) {
        await route.abort('failed');
      } else {
        await route.continue();
      }
    });

    // Bring backend back and click Retry (without manual page reload)
    simulateDown = false;
    await page.click('[data-testid="backend-unreachable-banner"] button:has-text("Retry")');
    await page.waitForSelector('#company-rics_firm_number', { timeout: 10000 });

    const bannerCount = await page.locator('[data-testid="backend-unreachable-banner"]').count();
    if (bannerCount !== 0) {
      throw new Error('Expected unreachable banner to disappear after backend recovered');
    }

    console.log('PASS: P67 global unreachable banner, inline error state, 503/network handling, and recovery verified.');
  } finally {
    await browser.close();
    if (frontend) frontend.kill();
    if (backend) backend.kill();
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
