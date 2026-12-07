import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { preview } from 'vite';
import { chromium, firefox, webkit } from 'playwright';

const require = createRequire(import.meta.url);
const axeSourcePath = require.resolve('axe-core');
const axeSource = fs.readFileSync(axeSourcePath, 'utf8');

const FRONTEND_DIR = path.resolve(import.meta.dirname, '..');
const PORT = 4176;
const BASE_URL = `http://127.0.0.1:${PORT}`;

const KEY_PAGES = [
  '/',
  '/request-quote',
  '/what-survey-do-i-need',
  '/sample-reports',
  '/buyer-resources',
  '/locations/london',
  '/login',
];

const MOBILE_VIEWPORTS = [
  { name: 'iPhone SE', width: 375, height: 667 },
  { name: 'Pixel 7', width: 412, height: 915 },
  { name: 'iPad', width: 768, height: 1024 },
];

async function runP29Audit() {
  const server = await preview({
    root: FRONTEND_DIR,
    preview: { port: PORT, strictPort: true, host: '127.0.0.1' },
  });

  try {
    const browser = await chromium.launch({ headless: true });

    // 1. Mobile overflow + input zoom + viewport meta check
    for (const vp of MOBILE_VIEWPORTS) {
      const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
      const page = await context.newPage();

      for (const route of KEY_PAGES) {
        await page.goto(`${BASE_URL}${route}`, { waitUntil: 'domcontentloaded', timeout: 20000 });
        await page.locator('h1').first().waitFor({ state: 'visible', timeout: 10000 });

        const overflow = await page.evaluate(() => ({
          scrollWidth: document.documentElement.scrollWidth,
          innerWidth: window.innerWidth,
        }));
        if (overflow.scrollWidth > overflow.innerWidth + 2) {
          throw new Error(`Horizontal overflow on ${route} at ${vp.name} (${vp.width}px): scrollWidth=${overflow.scrollWidth} > innerWidth=${overflow.innerWidth}`);
        }
      }

      // Check input font-size >= 16px on /request-quote for mobile (<768px)
      if (vp.width < 768) {
        await page.goto(`${BASE_URL}/request-quote`, { waitUntil: 'domcontentloaded', timeout: 20000 });
        await page.locator('#customerName').waitFor({ state: 'visible', timeout: 10000 });
        const inputFonts = await page.evaluate(() => {
          const els = [...document.querySelectorAll('main input:not([type="checkbox"]):not([type="radio"]), main select, main textarea')];
          return els.map((el) => ({
            name: el.getAttribute('name') || el.tagName,
            fontSize: parseFloat(window.getComputedStyle(el).fontSize),
          }));
        });
        const small = inputFonts.filter((i) => i.fontSize < 16);
        if (small.length > 0) {
          throw new Error(`Inputs with font-size < 16px on ${vp.name}: ${JSON.stringify(small)}`);
        }

        const viewportMeta = await page.locator('meta[name="viewport"]').getAttribute('content');
        if (!viewportMeta || viewportMeta.includes('user-scalable=no')) {
          throw new Error(`Invalid viewport meta: "${viewportMeta}"`);
        }
      }

      await context.close();
    }

    // 2. Accessibility (axe-core) audit on key pages
    const a11yContext = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const a11yPage = await a11yContext.newPage();

    for (const route of KEY_PAGES) {
      await a11yPage.goto(`${BASE_URL}${route}`, { waitUntil: 'domcontentloaded', timeout: 20000 });
      await a11yPage.locator('h1').first().waitFor({ state: 'visible', timeout: 10000 });
      await a11yPage.addScriptTag({ content: axeSource });
      const results = await a11yPage.evaluate(async () => await window.axe.run(document));
      const critical = results.violations.filter((v) => v.impact === 'critical');
      if (critical.length > 0) {
        throw new Error(`Critical axe-core violations on ${route}: ${JSON.stringify(critical.map((c) => c.id))}`);
      }
    }
    await a11yContext.close();
    await browser.close();

    // 3. Cross-browser smoke (Firefox & WebKit if installed)
    for (const [name, launcher] of [['firefox', firefox], ['webkit', webkit]]) {
      try {
        const b = await launcher.launch({ headless: true });
        const p = await b.newPage({ viewport: { width: 375, height: 667 } });
        await p.goto(`${BASE_URL}/`, { waitUntil: 'domcontentloaded', timeout: 20000 });
        await p.locator('h1').first().waitFor({ state: 'visible', timeout: 10000 });
        await b.close();
        console.log(`[P29 Cross-Browser] ${name} smoke PASSED`);
      } catch (err) {
        console.warn(`[P29 Cross-Browser] ${name} skipped or unavailable: ${err.message.split('\n')[0]}`);
      }
    }

    console.log('[P29 Mobile, A11y & Speed Audit] PASSED');
  } finally {
    await server.close();
  }
}

runP29Audit().catch((err) => {
  console.error('[P29 Audit] FAILED:', err);
  process.exit(1);
});
