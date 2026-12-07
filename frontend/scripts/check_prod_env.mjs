import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FRONTEND_DIR = path.resolve(__dirname, '..');

function readEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return {};
  const out = {};
  for (const line of fs.readFileSync(filePath, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq > 0) {
      out[trimmed.slice(0, eq).trim()] = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
    }
  }
  return out;
}

const isProdMode =
  String(process.env.NODE_ENV || '').toLowerCase() === 'production' ||
  String(process.env.NETLIFY || '').toLowerCase() === 'true';

if (isProdMode) {
  const fileEnv = {
    ...readEnvFile(path.join(FRONTEND_DIR, '.env')),
    ...readEnvFile(path.join(FRONTEND_DIR, '.env.production')),
  };
  const apiUrl = (process.env.VITE_API_URL || fileEnv.VITE_API_URL || '').trim();
  if (!apiUrl || !/^https?:\/\/[^/]+/i.test(apiUrl)) {
    console.error(
      `[check_prod_env] ERROR: VITE_API_URL must be an absolute http(s) URL in production mode (received: "${apiUrl || '(missing)'}").`
    );
    process.exit(1);
  }
  console.log(`[check_prod_env] OK: VITE_API_URL=${apiUrl}`);
} else {
  console.log('[check_prod_env] Skipping strict VITE_API_URL check (non-production build).');
}
