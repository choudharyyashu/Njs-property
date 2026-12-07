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
      twoFactorVerified: true,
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
    // start backend
  }
  if (!reuseBackend) {
    backend = spawn('node', ['src/server.js'], {
      cwd: BACKEND_DIR,
      env: { ...process.env, PORT: '5000', NODE_ENV: 'development', ENABLE_BOOKING_REMINDER_JOB: 'false' },
      stdio: 'ignore',
    });
  }
  const frontend = spawn('npx', ['vite', '--port', '4184', '--host', '127.0.0.1'], {
    cwd: FRONTEND_DIR,
    shell: true,
    stdio: 'ignore',
  });

  try {
    await waitForUrl('http://127.0.0.1:5000/api/v1/health');
    await waitForUrl('http://127.0.0.1:4184/login');

    const browser = await chromium.launch({ headless: true });
    const page = await browser.newPage();

    await page.goto('http://127.0.0.1:4184/login', { waitUntil: 'domcontentloaded' });
    await page.evaluate(
      ({ token: t, user: u }) => {
        localStorage.setItem('property_group_auth_token', t);
        localStorage.setItem('property_group_user_session', JSON.stringify(u));
      },
      {
        token,
        user: {
          id: `usr_${admin.id}`,
          email: admin.email,
          name: admin.name,
          role: 'super_admin',
          adminLevel: admin.adminLevel || 'OWNER',
          twoFactorVerified: true,
        },
      }
    );

    const widths = [375, 768, 1440];
    const routes = ['/admin/dashboard', '/admin/settings'];

    for (const width of widths) {
      await page.setViewportSize({ width, height: 900 });
      for (const route of routes) {
        await page.goto(`http://127.0.0.1:4184${route}`, { waitUntil: 'networkidle' });
        await page.waitForTimeout(400);

        const clipped = await page.evaluate(() => {
          const issues = [];
          const selectors = [
            'aside[aria-label="Navigation Sidebar"] a span',
            'section[aria-label="More Admin Tools"] button',
            'section[aria-label="More Admin Tools"] button span',
            'section[aria-label="Core workspaces"] button div',
            'main nav span',
          ];
          for (const sel of selectors) {
            document.querySelectorAll(sel).forEach((el) => {
              const style = window.getComputedStyle(el);
              if (style.display === 'none' || style.visibility === 'hidden' || el.clientWidth === 0) return;
              if (style.textOverflow === 'ellipsis' && el.scrollWidth > el.clientWidth + 1) {
                issues.push({
                  selector: sel,
                  text: el.textContent?.trim(),
                  scrollWidth: el.scrollWidth,
                  clientWidth: el.clientWidth,
                });
              }
            });
          }
          return issues;
        });

        if (clipped.length > 0) {
          throw new Error(`Truncated labels on ${route} at ${width}px: ${JSON.stringify(clipped)}`);
        }
      }
    }

    await browser.close();
    console.log('ALL ADMIN LABELS NON-TRUNCATED AT 375/768/1440 ON DASHBOARD & SETTINGS');
  } finally {
    frontend.kill();
    if (backend) backend.kill();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
