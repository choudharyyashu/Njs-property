import fs from 'node:fs';
import path from 'node:path';
import { preview } from 'vite';
import { chromium } from 'playwright';
import { PRERENDER_ROUTES } from '../scripts/prerender.mjs';

const FRONTEND_DIR = path.resolve(import.meta.dirname, '..');
const DIST_DIR = path.join(FRONTEND_DIR, 'dist');
const PORT = 4175;
const BASE_URL = `http://127.0.0.1:${PORT}`;

function extractMatch(html, regex) {
  const m = html.match(regex);
  return m ? m[1].trim() : '';
}

async function runSeoAudit() {
  // 1. Verify sitemap.xml contains all routes (including 5 location pages)
  const sitemapPath = path.join(DIST_DIR, 'sitemap.xml');
  if (!fs.existsSync(sitemapPath)) {
    throw new Error('dist/sitemap.xml not found');
  }
  const sitemapXml = fs.readFileSync(sitemapPath, 'utf8');
  for (const r of PRERENDER_ROUTES) {
    const loc = `https://njspropertygroup.com${r.path}`;
    if (!sitemapXml.includes(`<loc>${loc}</loc>`)) {
      throw new Error(`sitemap.xml missing URL: ${loc}`);
    }
  }

  // 2. Verify prerendered HTML files have unique titles/descriptions, canonical, OG, valid JSON-LD, and H1
  const seenTitles = new Set();
  const seenDescriptions = new Set();

  for (const r of PRERENDER_ROUTES) {
    const htmlPath =
      r.path === '/'
        ? path.join(DIST_DIR, 'index.html')
        : path.join(DIST_DIR, r.path.replace(/^\//, ''), 'index.html');

    if (!fs.existsSync(htmlPath)) {
      throw new Error(`Missing prerendered HTML for ${r.path}: ${htmlPath}`);
    }

    const html = fs.readFileSync(htmlPath, 'utf8');
    const title = extractMatch(html, /<title>([^<]+)<\/title>/i);
    const description = extractMatch(html, /<meta\s+name="description"\s+content="([^"]*)"/i);
    const canonical = extractMatch(html, /<link\s+rel="canonical"\s+href="([^"]*)"/i);

    if (!title || !title.endsWith('| NJS Property Group')) {
      throw new Error(`Invalid prerendered title on ${r.path}: "${title}"`);
    }
    if (seenTitles.has(title)) {
      throw new Error(`Duplicate prerendered title on ${r.path}: "${title}"`);
    }
    seenTitles.add(title);

    if (!description || description.length < 20) {
      throw new Error(`Missing/short meta description on ${r.path}`);
    }
    if (seenDescriptions.has(description)) {
      throw new Error(`Duplicate meta description on ${r.path}: "${description}"`);
    }
    seenDescriptions.add(description);

    const expectedCanonical = `https://njspropertygroup.com${r.path === '/' ? '/' : r.path}`;
    if (canonical !== expectedCanonical) {
      throw new Error(`Canonical mismatch on ${r.path}: expected ${expectedCanonical}, got ${canonical}`);
    }

    if (!/<h1[\s>]/i.test(html)) {
      throw new Error(`Missing prerendered <h1> in view-source HTML for ${r.path}`);
    }

    // Validate all JSON-LD blocks parse cleanly
    const ldMatches = [...html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)];
    if (ldMatches.length === 0) {
      throw new Error(`No JSON-LD structured data found on ${r.path}`);
    }
    for (const m of ldMatches) {
      JSON.parse(m[1]);
    }
  }

  // 3. Verify 404.html exists
  if (!fs.existsSync(path.join(DIST_DIR, '404.html'))) {
    throw new Error('Missing prerendered 404.html');
  }

  // 4. Verify analytics consent gating in live browser
  const server = await preview({
    root: FRONTEND_DIR,
    preview: { port: PORT, strictPort: true, host: '127.0.0.1' },
  });

  try {
    const browser = await chromium.launch({ headless: true });
    const page = await browser.newPage();

    await page.goto(`${BASE_URL}/`, { waitUntil: 'domcontentloaded', timeout: 20000 });
    await page.getByRole('dialog', { name: /Cookie and Analytics Preferences/i }).waitFor({ state: 'visible', timeout: 5000 });

    const preConsentEvents = await page.evaluate(() => ({
      consent: window.localStorage.getItem('njs_cookie_consent'),
      events: window.__njsAnalyticsEvents || [],
    }));
    if (preConsentEvents.consent !== null || preConsentEvents.events.length !== 0) {
      throw new Error('Analytics should not fire before user consent');
    }

    await page.getByRole('button', { name: /Accept Analytics/i }).click();
    const postConsent = await page.evaluate(() => window.localStorage.getItem('njs_cookie_consent'));
    if (postConsent !== 'accepted') {
      throw new Error(`Expected consent 'accepted', got '${postConsent}'`);
    }

    await browser.close();
    console.log(`[P28 SEO Audit] PASSED (${PRERENDER_ROUTES.length} prerendered routes, sitemap.xml, JSON-LD, and consent-gated analytics)`);
  } finally {
    await server.close();
  }
}

runSeoAudit().catch((err) => {
  console.error('[P28 SEO Audit] FAILED:', err);
  process.exit(1);
});
