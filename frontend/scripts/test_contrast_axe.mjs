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
const AXE_PATH = require.resolve('axe-core', { paths: [FRONTEND_DIR] });

const jwt = require(path.join(BACKEND_DIR, 'node_modules/jsonwebtoken'));
require(path.join(BACKEND_DIR, 'node_modules/dotenv')).config({ path: path.join(BACKEND_DIR, '.env') });
const { PrismaClient } = require(path.join(BACKEND_DIR, 'node_modules/@prisma/client'));

async function waitForUrl(url, ms = 25000) {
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

async function isUp(url) {
  try {
    const r = await fetch(url);
    return r.status < 500;
  } catch {
    return false;
  }
}

async function main() {
  const prisma = new PrismaClient();
  const admin = await prisma.user.findFirst({ where: { role: 'ADMIN', status: 'ACTIVE' } });
  const surveyor = await prisma.user.findFirst({ where: { role: 'SURVEYOR', status: 'ACTIVE' } });
  const customer = await prisma.user.findFirst({ where: { role: 'CUSTOMER', status: 'ACTIVE' } });
  await prisma.$disconnect();

  const makeToken = (u) =>
    u
      ? jwt.sign(
          {
            id: u.id,
            email: u.email,
            role: u.role,
            adminLevel: u.adminLevel || undefined,
            name: u.name,
            tokenVersion: u.tokenVersion ?? 0,
            twoFactorVerified: true,
          },
          process.env.JWT_SECRET,
          { expiresIn: '1h' }
        )
      : null;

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

  const pagesToCheck = [
    { name: 'Home', url: '/', user: null },
    { name: 'RequestQuote', url: '/request-quote', user: null },
    { name: 'Login', url: '/login', user: null },
    ...(customer ? [{ name: 'CustomerDashboard', url: '/customer/my-dashboard', user: customer }] : []),
    ...(surveyor ? [{ name: 'SurveyorDashboard', url: '/surveyor/dashboard', user: surveyor }] : []),
    ...(admin ? [{ name: 'AdminDashboard', url: '/admin/dashboard', user: admin }] : []),
  ];

  const browser = await chromium.launch();
  let totalViolations = 0;

  try {
    for (const colorScheme of ['light', 'dark']) {
      for (const target of pagesToCheck) {
        const context = await browser.newContext({
          viewport: { width: 1440, height: 900 },
          colorScheme,
        });
        const page = await context.newPage();

        if (target.user) {
          const token = makeToken(target.user);
          await page.addInitScript(
            ({ t, u }) => {
              localStorage.setItem('property_group_auth_token', t);
              localStorage.setItem('property_group_user_session', JSON.stringify(u));
            },
            {
              t: token,
              u: {
                id: target.user.id,
                email: target.user.email,
                role: target.user.role === 'ADMIN' ? 'super_admin' : target.user.role.toLowerCase(),
                adminLevel: target.user.adminLevel || undefined,
                name: target.user.name,
              },
            }
          );
        }

        await page.goto(`http://127.0.0.1:5173${target.url}`, { waitUntil: 'networkidle' });
        await page.waitForTimeout(500);
        await page.addScriptTag({ path: AXE_PATH });

        if (target.name === 'Home') {
          const btnStyle = await page.evaluate(() => {
            const btn = document.querySelector('.widget-submit-btn');
            if (!btn) return null;
            const cs = getComputedStyle(btn);
            const span = btn.querySelector('span');
            const spanCs = span ? getComputedStyle(span) : null;
            return {
              btnColor: cs.color,
              btnBg: cs.backgroundImage || cs.backgroundColor,
              spanColor: spanCs?.color,
            };
          });
          console.log(`[${colorScheme}] Home .widget-submit-btn computed:`, JSON.stringify(btnStyle));
        }

        const results = await page.evaluate(async () => {
          return await window.axe.run(document, {
            runOnly: { type: 'rule', values: ['color-contrast'] },
          });
        });

        const contrastViolations = results.violations.filter((v) => v.id === 'color-contrast');
        if (contrastViolations.length > 0) {
          for (const v of contrastViolations) {
            const buttonOrLinkNodes = v.nodes.filter((n) => {
              const html = (n.html || '').toLowerCase();
              return html.includes('<button') || html.includes('<a') || html.includes('btn') || html.includes('span');
            });
            console.log(
              `[${colorScheme}] ${target.name} (${target.url}): ${v.nodes.length} contrast nodes (${buttonOrLinkNodes.length} button/link/span):`
            );
            for (const n of v.nodes.slice(0, 10)) {
              console.log(`  - ${n.target.join(' ')} | ${n.failureSummary?.replace(/\n/g, ' ')} | html: ${n.html.slice(0, 120)}`);
            }
            totalViolations += v.nodes.length;
          }
        } else {
          console.log(`[${colorScheme}] ${target.name} (${target.url}): 0 contrast violations`);
        }

        await context.close();
      }
    }
  } finally {
    await browser.close();
    if (frontend) frontend.kill();
    if (backend) backend.kill();
  }

  console.log(`Total color-contrast violation nodes: ${totalViolations}`);
  if (totalViolations > 0) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
