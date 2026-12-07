import fs from 'node:fs';
import path from 'node:path';
import { preview } from 'vite';
import { chromium } from 'playwright';

const SITE_ORIGIN = 'https://njspropertygroup.com';
const FRONTEND_DIR = path.resolve(import.meta.dirname, '..');
const DIST_DIR = path.join(FRONTEND_DIR, 'dist');
const PUBLIC_DIR = path.join(FRONTEND_DIR, 'public');
const PORT = 4174;
const BASE_URL = `http://127.0.0.1:${PORT}`;

export const PRERENDER_ROUTES = [
  { path: '/', changefreq: 'weekly', priority: '1.0' },
  { path: '/services/homebuyer-survey-level-2', changefreq: 'monthly', priority: '0.9' },
  { path: '/services/building-survey-level-3', changefreq: 'monthly', priority: '0.9' },
  { path: '/services/snagging-report', changefreq: 'monthly', priority: '0.8' },
  { path: '/services/valuation-report', changefreq: 'monthly', priority: '0.8' },
  { path: '/services/damp-survey', changefreq: 'monthly', priority: '0.8' },
  { path: '/expert-witness', changefreq: 'monthly', priority: '0.9' },
  { path: '/what-survey-do-i-need', changefreq: 'monthly', priority: '0.8' },
  { path: '/sample-reports', changefreq: 'monthly', priority: '0.8' },
  { path: '/sample-reports/level-2', changefreq: 'monthly', priority: '0.8' },
  { path: '/sample-reports/level-3', changefreq: 'monthly', priority: '0.8' },
  { path: '/buyer-resources', changefreq: 'monthly', priority: '0.8' },
  { path: '/property-intelligence', changefreq: 'weekly', priority: '0.8' },
  { path: '/property-pulse', changefreq: 'daily', priority: '0.8' },
  { path: '/locations/london', changefreq: 'monthly', priority: '0.8' },
  { path: '/locations/surrey', changefreq: 'monthly', priority: '0.8' },
  { path: '/locations/oxfordshire', changefreq: 'monthly', priority: '0.8' },
  { path: '/locations/buckinghamshire', changefreq: 'monthly', priority: '0.8' },
  { path: '/locations/berkshire', changefreq: 'monthly', priority: '0.8' },
  { path: '/about-us', changefreq: 'monthly', priority: '0.7' },
  { path: '/team', changefreq: 'monthly', priority: '0.7' },
  { path: '/contact', changefreq: 'monthly', priority: '0.7' },
  { path: '/request-quote', changefreq: 'monthly', priority: '0.8' },
  { path: '/professional-standards-notice', changefreq: 'yearly', priority: '0.6' },
  { path: '/privacy-policy', changefreq: 'yearly', priority: '0.4' },
  { path: '/complaints-procedure', changefreq: 'yearly', priority: '0.4' },
  { path: '/terms-of-use', changefreq: 'yearly', priority: '0.4' },
];

function buildSitemapXml() {
  const urls = PRERENDER_ROUTES.map(
    (r) => `  <url>
    <loc>${SITE_ORIGIN}${r.path}</loc>
    <changefreq>${r.changefreq}</changefreq>
    <priority>${r.priority}</priority>
  </url>`
  ).join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`;
}

async function waitForServer(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Preview server did not start at ${url}`);
}

async function main() {
  if (!fs.existsSync(DIST_DIR)) {
    throw new Error('dist/ directory missing. Run vite build first.');
  }

  // Preserve clean SPA shell for authenticated portal routes
  const indexHtmlPath = path.join(DIST_DIR, 'index.html');
  const spaShellPath = path.join(DIST_DIR, 'app.html');
  fs.copyFileSync(indexHtmlPath, spaShellPath);

  // Generate sitemap.xml in both public/ and dist/
  const sitemapXml = buildSitemapXml();
  fs.writeFileSync(path.join(PUBLIC_DIR, 'sitemap.xml'), sitemapXml, 'utf8');
  fs.writeFileSync(path.join(DIST_DIR, 'sitemap.xml'), sitemapXml, 'utf8');

  const server = await preview({
    root: FRONTEND_DIR,
    preview: { port: PORT, strictPort: true, host: '127.0.0.1' },
  });

  try {
    await waitForServer(BASE_URL);
    const browser = await chromium.launch({ headless: true });
    const page = await browser.newPage();

    for (const route of PRERENDER_ROUTES) {
      await page.goto(`${BASE_URL}${route.path}`, { waitUntil: 'domcontentloaded', timeout: 20000 });
      await page.locator('h1').first().waitFor({ state: 'visible', timeout: 10000 });
      await page.waitForTimeout(80);
      const html = await page.content();

      if (route.path === '/') {
        fs.writeFileSync(indexHtmlPath, html, 'utf8');
      } else {
        const outDir = path.join(DIST_DIR, route.path.replace(/^\//, ''));
        fs.mkdirSync(outDir, { recursive: true });
        fs.writeFileSync(path.join(outDir, 'index.html'), html, 'utf8');
      }
    }

    // Prerender 404.html for Netlify 404 status on unknown routes
    await page.goto(`${BASE_URL}/404`, { waitUntil: 'domcontentloaded', timeout: 15000 });
    await page.locator('h1').first().waitFor({ state: 'visible', timeout: 10000 });
    fs.writeFileSync(path.join(DIST_DIR, '404.html'), await page.content(), 'utf8');

    await browser.close();
    console.log(`[Prerender] Generated ${PRERENDER_ROUTES.length} routes + 404.html + sitemap.xml`);
  } finally {
    await server.close();
  }
}

main().catch((err) => {
  console.error('[Prerender] FAILED:', err);
  process.exit(1);
});
