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
  const prevSettings = await prisma.systemSetting.findMany({
    where: { key: { in: ['rics_firm_number', 'vat_status', 'vat_number'] } },
  });
  const backup = Object.fromEntries(prevSettings.map((s) => [s.key, s.value]));

  // Start from unconfirmed VAT to verify VAT Number is STILL typeable and warning disappears on save
  await prisma.systemSetting.upsert({ where: { key: 'vat_status' }, update: { value: '' }, create: { key: 'vat_status', value: '', category: 'FINANCIAL' } });
  await prisma.systemSetting.upsert({ where: { key: 'vat_number' }, update: { value: '' }, create: { key: 'vat_number', value: '', category: 'FINANCIAL' } });
  await prisma.systemSetting.upsert({ where: { key: 'rics_firm_number' }, update: { value: '' }, create: { key: 'rics_firm_number', value: '', category: 'RICS' } });

  const token = jwt.sign(
    { id: owner.id, email: owner.email, role: 'ADMIN', adminLevel: 'OWNER', name: owner.name, tokenVersion: owner.tokenVersion ?? 0, twoFactorVerified: true },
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
  try {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await ctx.newPage();
    page.on('response', async (res) => {
      if (res.url().endsWith('/api/v1/settings')) {
        console.log('[HTTP]', res.request().method(), res.url(), res.status());
      }
    });
    await page.addInitScript(
      ({ t, u }) => {
        localStorage.setItem('property_group_auth_token', t);
        localStorage.setItem('property_group_user_session', JSON.stringify(u));
      },
      { t: token, u: { id: owner.id, email: owner.email, role: 'super_admin', adminLevel: 'OWNER', name: owner.name } }
    );

    await page.goto('http://127.0.0.1:5173/admin/settings', { waitUntil: 'networkidle' });
    await page.waitForSelector('#company-rics_firm_number');

    // Email status badge should resolve (never stay stuck on "Checking...")
    await page.waitForFunction(
      () => !document.body.innerText.includes('Checking...'),
      null,
      { timeout: 7000 }
    );

    // Invalid RICS firm number should be blocked with inline error
    await page.fill('#company-rics_firm_number', 'ABC');
    await page.click('button:has-text("Save Company Details")');
    await page.waitForSelector('text=RICS firm number must be 3 to 8 digits only.', { timeout: 3000 });

    // Type into VAT Number BEFORE changing VAT Status (proves input is never disabled by vat_status)
    await page.fill('#company-vat_number', 'GB 123 4567 89');
    await page.fill('#company-rics_firm_number', '084920');
    await page.selectOption('#company-vat_status', 'REGISTERED');

    await page.click('button:has-text("Save Company Details")');
    await page.waitForSelector('text=Saved at', { timeout: 8000 });

    // Yellow VAT warning must be gone without page reload
    const warnCount = await page.locator('text=VAT status not confirmed — sending new quotes is blocked').count();
    if (warnCount !== 0) throw new Error('VAT warning did not disappear immediately after saving');

    // Reload and assert persistence
    await Promise.all([
      page.waitForResponse((r) => r.url().includes('/api/v1/settings') && r.request().method() === 'GET'),
      page.reload({ waitUntil: 'networkidle' }),
    ]);
    await page.waitForSelector('#company-rics_firm_number');
    await page.waitForFunction(
      () => document.querySelector('#company-rics_firm_number')?.value === '084920',
      null,
      { timeout: 5000 }
    ).catch(() => {});
    const ricsVal = await page.inputValue('#company-rics_firm_number');
    const vatVal = await page.inputValue('#company-vat_number');
    if (ricsVal !== '084920' || vatVal !== 'GB123456789') {
      throw new Error(`Persistence mismatch after reload: rics=${ricsVal}, vat=${vatVal}`);
    }

    // Edit again and save again
    await page.fill('#company-rics_firm_number', '987654');
    await page.click('button:has-text("Save Company Details")');
    await page.waitForSelector('text=Saved at', { timeout: 8000 });

    await page.reload({ waitUntil: 'networkidle' });
    const ricsVal2 = await page.inputValue('#company-rics_firm_number');
    if (ricsVal2 !== '987654') {
      throw new Error(`Second edit did not persist: rics=${ricsVal2}`);
    }

    // Also verify NOT_REGISTERED clears VAT warning on both Settings and Quotations page
    await page.selectOption('#company-vat_status', 'NOT_REGISTERED');
    await page.fill('#company-vat_number', '');
    await page.click('button:has-text("Save Company Details")');
    await page.waitForSelector('text=Saved at', { timeout: 8000 });
    const warnSettings = await page.locator('text=VAT status not confirmed').count();
    if (warnSettings !== 0) throw new Error('VAT warning still visible on Settings after NOT_REGISTERED');

    await page.goto('http://127.0.0.1:5173/admin/quotations-and-payments', { waitUntil: 'networkidle' });
    await page.waitForTimeout(500);
    const warnQuotes = await page.locator('text=VAT status not confirmed').count();
    if (warnQuotes !== 0) throw new Error('VAT warning still visible on Quotations page after NOT_REGISTERED');

    console.log('PASS: P66 Settings UI typing, validation, normalization, VAT warning clear (REGISTERED & NOT_REGISTERED), and reload persistence verified.');
  } finally {
    await browser.close();
    if (frontend) frontend.kill();
    if (backend) backend.kill();
    for (const [key, value] of Object.entries(backup)) {
      await prisma.systemSetting.upsert({
        where: { key },
        update: { value },
        create: { key, value, category: 'COMPANY' },
      });
    }
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
