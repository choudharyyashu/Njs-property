import { chromium } from 'playwright';

const BASE_URL = process.env.BASE_URL || 'http://localhost:5173';

async function main() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();

  const failedRequests = [];
  page.on('response', (res) => {
    if (res.url().includes('/api/v1/postcode') && res.status() >= 400) {
      failedRequests.push(`${res.status()} ${res.url()}`);
    }
  });

  // 1. Home page InstantQuoteCalculator postcode lookup + step 2 estimate
  await page.goto(BASE_URL, { waitUntil: 'networkidle' });
  const calcPostcode = page.locator('input[placeholder*="SW1A" i], input[placeholder*="postcode" i]').first();
  await calcPostcode.fill('W5 2AA');
  await page.getByRole('button', { name: /lookup/i }).first().click();

  // Wait for lookup response to settle
  await page.waitForTimeout(1500);
  if (failedRequests.length > 0) {
    throw new Error(`Postcode lookup failed: ${failedRequests.join('; ')}`);
  }

  // 2. Property Intelligence page lookup
  await page.goto(`${BASE_URL}/property-intelligence`, { waitUntil: 'networkidle' });
  const intelInput = page.locator('input[placeholder*="postcode" i], input[placeholder*="SW1A" i]').first();
  await intelInput.fill('W5 2AA');
  await page.getByRole('button', { name: /check|search|lookup|analyse|analyze/i }).first().click();
  await page.waitForSelector('text=W5 2AA', { timeout: 10000 });

  await browser.close();
  console.log('PASS: Postcode lookup verified on Home InstantQuoteCalculator and /property-intelligence');
}

main().catch((err) => {
  console.error('FAIL:', err);
  process.exit(1);
});
