import path from 'node:path';
import { spawn, execSync } from 'node:child_process';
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
  const testEmail = 'test.customer@njspropertygroup-test.co.uk';
  const oldLeads = await prisma.lead.findMany({ where: { clientEmail: testEmail }, select: { id: true } });
  const oldJobs = await prisma.job.findMany({ where: { clientEmail: testEmail }, select: { id: true } });
  const oldJobIds = oldJobs.map((j) => j.id);
  const oldLeadIds = oldLeads.map((l) => l.id);
  if (oldJobIds.length) {
    await prisma.term.deleteMany({ where: { jobId: { in: oldJobIds } } });
    await prisma.invoice.deleteMany({ where: { jobId: { in: oldJobIds } } });
    await prisma.quote.deleteMany({ where: { jobId: { in: oldJobIds } } });
    await prisma.job.deleteMany({ where: { id: { in: oldJobIds } } });
  }
  if (oldLeadIds.length) {
    await prisma.quote.deleteMany({ where: { leadId: { in: oldLeadIds } } });
    await prisma.lead.deleteMany({ where: { id: { in: oldLeadIds } } });
  }

  // Run seed_test_customer.js to create clean UK test customer + SENT quote
  const seedOut = execSync('node scripts/seed_test_customer.js', { cwd: BACKEND_DIR, encoding: 'utf8' });
  const seeded = JSON.parse(seedOut);

  const customer = await prisma.user.findUnique({ where: { id: seeded.customerId } });
  const token = jwt.sign(
    { id: customer.id, email: customer.email, role: 'CUSTOMER', name: customer.name, tokenVersion: customer.tokenVersion ?? 0 },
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
    await page.addInitScript(
      ({ t, u }) => {
        localStorage.setItem('property_group_auth_token', t);
        localStorage.setItem('property_group_user_session', JSON.stringify(u));
      },
      { t: token, u: { id: customer.id, email: customer.email, role: 'customer', name: customer.name } }
    );

    // 1. Simulate 404 on accept -> UI must show error and must NOT navigate or show Proposal Accepted!
    let failAccept = true;
    await page.route('**/api/v1/customer/quotations/*/accept', async (route) => {
      if (failAccept) {
        await route.fulfill({
          status: 404,
          contentType: 'application/json',
          body: JSON.stringify({ success: false, statusCode: 404, message: 'Quotation not found.' }),
        });
      } else {
        await route.continue();
      }
    });

    await page.goto('http://127.0.0.1:5173/customer/quotations', { waitUntil: 'networkidle' });
    await page.waitForSelector('text=14 Victoria Road, Farnborough', { timeout: 10000 });
    const acceptBtn = page.locator('button:has-text("Accept Proposal")').first();
    if (!(await acceptBtn.isVisible().catch(() => false))) {
      console.log('DEBUG buttons:', await page.locator('button').allInnerTexts());
    }
    await acceptBtn.click({ timeout: 5000 });
    await page.waitForSelector('button:has-text("Confirm & Accept Proposal")', { timeout: 5000 });
    await page.click('button:has-text("Confirm & Accept Proposal")');

    await page.waitForSelector('text=Quotation not found.', { timeout: 6000 });
    const acceptedToastCount = await page.locator('text=Proposal Accepted!').count();
    if (acceptedToastCount !== 0) {
      throw new Error('Proposal Accepted toast appeared even though accept API returned 404');
    }
    if (page.url().includes('terms-to-sign')) {
      throw new Error('Navigated to terms-to-sign even though accept API returned 404');
    }

    // 2. Now allow real accept -> succeeds and navigates to terms-to-sign with real UK property
    failAccept = false;
    await page.click('button:has-text("Confirm & Accept Proposal")');
    await page.waitForSelector('text=Proposal Accepted!', { timeout: 8000 });
    console.log('PASS: P68 UI shows error on 404 without fake success, and succeeds cleanly on real 200 accept.');
  } finally {
    await browser.close();
    if (frontend) frontend.kill();
    if (backend) backend.kill();
    await prisma.term.deleteMany({ where: { jobId: seeded.jobId } });
    await prisma.invoice.deleteMany({ where: { jobId: seeded.jobId } });
    await prisma.quote.deleteMany({ where: { id: seeded.quoteId } });
    await prisma.job.deleteMany({ where: { id: seeded.jobId } });
    await prisma.lead.deleteMany({ where: { id: seeded.leadId } });
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
