import { chromium } from 'playwright';

const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:4173';

const PUBLIC_ROUTES = [
  '/',
  '/services/homebuyer-survey-level-2',
  '/services/building-survey-level-3',
  '/services/snagging-report',
  '/services/valuation-report',
  '/services/damp-survey',
  '/expert-witness',
  '/what-survey-do-i-need',
  '/sample-reports',
  '/sample-reports/level-2',
  '/sample-reports/level-3',
  '/buyer-resources',
  '/about-us',
  '/contact',
  '/request-quote',
  '/professional-standards-notice',
];

const FORBIDDEN_CLAIMS = [
  'zero contractor bias',
  'zero contractor sales',
  'contractor sales bias',
  '3–5 days turnaround',
  '3 – 5 business day turnaround',
  'delivered within 3 – 5 business days',
];

async function runP27PublicAudit() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  const pageErrors = [];
  page.on('pageerror', (err) => pageErrors.push(err.message));

  try {
    // 1. Check all public routes render, have consistent title format, and no forbidden claims
    for (const route of PUBLIC_ROUTES) {
      await page.goto(`${FRONTEND_URL}${route}`, { waitUntil: 'domcontentloaded', timeout: 20000 });
      await page.locator('h1').first().waitFor({ state: 'visible', timeout: 10000 });
      await page.waitForTimeout(100);

      const title = await page.title();
      if (!title.endsWith('| NJS Property Group')) {
        throw new Error(`Title format mismatch on ${route}: "${title}"`);
      }
      if (title.includes('| NJS Property Group | NJS Property Group')) {
        throw new Error(`Double title suffix on ${route}: "${title}"`);
      }

      const bodyText = (await page.locator('body').innerText()).toLowerCase();
      if (!bodyText || bodyText.length < 50) {
        throw new Error(`Empty body on ${route}`);
      }
      if (bodyText.includes('404') && bodyText.includes('page not found')) {
        throw new Error(`Unexpected 404 on ${route}`);
      }
      for (const claim of FORBIDDEN_CLAIMS) {
        if (bodyText.includes(claim)) {
          throw new Error(`Forbidden claim "${claim}" found on ${route}`);
        }
      }
    }

    // 2. Verify Homepage key sections (coverage towns + team placeholders + instant quote)
    await page.goto(`${FRONTEND_URL}/`, { waitUntil: 'domcontentloaded', timeout: 20000 });
    const homeText = await page.locator('body').innerText();
    for (const town of ['Ealing', 'Hillingdon', 'Barnet', 'Ilford', 'Iver', 'Langley']) {
      if (!homeText.includes(town)) {
        throw new Error(`Homepage missing coverage town: ${town}`);
      }
    }
    if (!homeText.includes('Awaiting Client Portrait Photo')) {
      throw new Error('Homepage team placeholder label missing');
    }

    // 3. Verify Which Survey tool -> Quote pre-fill CTA
    await page.goto(`${FRONTEND_URL}/what-survey-do-i-need`, { waitUntil: 'domcontentloaded', timeout: 20000 });
    await page.getByRole('button', { name: /Pre-1930/i }).click();
    const quoteCta = page.locator('a[href*="/request-quote?service=building-survey-level-3"]').first();
    await quoteCta.waitFor({ state: 'visible', timeout: 5000 });
    await quoteCta.click();
    await page.waitForURL('**/request-quote?service=building-survey-level-3', { timeout: 10000 });

    const selectedService = await page.locator('select[name="serviceId"]').inputValue();
    if (selectedService !== 'building-survey-level-3') {
      throw new Error(`Expected prefilled service building-survey-level-3, got "${selectedService}"`);
    }

    if (pageErrors.length > 0) {
      throw new Error(`Console/page errors detected: ${pageErrors.join('; ')}`);
    }

    console.log('[P27 Public Audit] PASSED across all', PUBLIC_ROUTES.length, 'routes');
  } finally {
    await browser.close();
  }
}

runP27PublicAudit().catch((err) => {
  console.error('[P27 Public Audit] FAILED:', err);
  process.exit(1);
});
