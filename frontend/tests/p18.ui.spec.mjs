import { chromium } from 'playwright';
import { spawn } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const frontendRoot = path.resolve(__dirname, '..');
const PORT = 4179;
const BASE_URL = process.env.FRONTEND_URL || `http://127.0.0.1:${PORT}`;

async function waitForServer(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

function assert(cond, msg) {
  if (!cond) throw new Error(`Assertion failed: ${msg}`);
}

async function runUiChecks() {
  let serverProc = null;
  if (!process.env.FRONTEND_URL) {
    serverProc = spawn(
      process.platform === 'win32' ? 'npx.cmd' : 'npx',
      ['vite', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'],
      { cwd: frontendRoot, stdio: 'pipe', shell: true }
    );
    await waitForServer(BASE_URL);
  }

  const browser = await chromium.launch({ headless: true });
  const pageErrors = [];

  try {
    // 1. Desktop checks
    const desktop = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await desktop.newPage();
    page.on('pageerror', (err) => pageErrors.push(err.message));

    const publicRoutes = ['/', '/services', '/about', '/contact', '/privacy-policy', '/login'];
    for (const route of publicRoutes) {
      await page.goto(`${BASE_URL}${route}`, { waitUntil: 'networkidle', timeout: 20000 });
      const text = await page.locator('body').innerText();
      assert(text && text.trim().length > 20, `Route ${route} rendered empty body`);
      const lower = text.toLowerCase();
      assert(!lower.includes('e.surv') && !lower.includes('esurv'), `Route ${route} contains e.surv reference`);
      assert(!text.includes('084920') && !text.includes('048291'), `Route ${route} contains unverified/fake RICS/old number`);
    }

    // Check /rent renders 404 (not damp survey redirect)
    await page.goto(`${BASE_URL}/rent`, { waitUntil: 'networkidle', timeout: 20000 });
    const rentText = (await page.locator('body').innerText()).toLowerCase();
    assert(rentText.includes('404') || rentText.includes('not found'), `/rent should render 404 page, got: ${rentText.slice(0, 120)}`);

    // Check footer links on /
    await page.goto(`${BASE_URL}/`, { waitUntil: 'networkidle', timeout: 20000 });
    const footer = page.locator('footer');
    const privacyLink = footer.locator('a[href="/privacy-policy"]');
    assert((await privacyLink.count()) > 0, 'Footer should link to /privacy-policy');
    const publicTermsLink = footer.locator('a[href*="terms-of-engagement"]');
    assert((await publicTermsLink.count()) === 0, 'Footer must not have public Terms of Engagement link');

    // Check viewport meta tag has no maximum-scale=1 / user-scalable=no lock
    const viewportMeta = await page.locator('meta[name="viewport"]').getAttribute('content');
    assert(viewportMeta && !viewportMeta.includes('maximum-scale=1') && !viewportMeta.includes('user-scalable=no'),
      `Viewport meta should not lock zoom: ${viewportMeta}`);

    await desktop.close();

    // 2. Mobile 375px checks (overflow + quote form input font-size >= 16px)
    const mobile = await browser.newContext({ viewport: { width: 375, height: 812 } });
    const mPage = await mobile.newPage();
    mPage.on('pageerror', (err) => pageErrors.push(err.message));

    for (const route of ['/', '/services', '/contact', '/privacy-policy']) {
      await mPage.goto(`${BASE_URL}${route}`, { waitUntil: 'networkidle', timeout: 20000 });
      const overflow = await mPage.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      }));
      assert(
        overflow.scrollWidth <= overflow.innerWidth + 2,
        `Mobile 375px horizontal overflow on ${route}: scrollWidth=${overflow.scrollWidth}, innerWidth=${overflow.innerWidth}`
      );
    }

    // Check inputs on / and /contact have computed font-size >= 16px on mobile
    for (const route of ['/', '/contact']) {
      await mPage.goto(`${BASE_URL}${route}`, { waitUntil: 'networkidle', timeout: 20000 });
      const smallInputs = await mPage.evaluate(() => {
        const els = Array.from(document.querySelectorAll('input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]), select, textarea'));
        return els
          .filter((el) => el.offsetParent !== null)
          .map((el) => ({
            tag: el.tagName,
            name: el.getAttribute('name') || el.getAttribute('placeholder') || '',
            fontSize: parseFloat(getComputedStyle(el).fontSize),
          }))
          .filter((item) => item.fontSize < 16);
      });
      assert(
        smallInputs.length === 0,
        `Mobile 375px inputs with font-size < 16px on ${route}: ${JSON.stringify(smallInputs)}`
      );
    }

    await mobile.close();
    assert(pageErrors.length === 0, `Uncaught page errors: ${pageErrors.join('; ')}`);
    console.log('[P18 UI] All desktop, 404, footer, mobile 375px overflow & >=16px input checks PASSED');
  } finally {
    await browser.close();
    if (serverProc) {
      serverProc.kill();
    }
  }
}

runUiChecks().catch((err) => {
  console.error('[P18 UI] FAILED:', err);
  process.exit(1);
});
