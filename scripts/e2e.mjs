import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdir, mkdtemp, access } from 'node:fs/promises';
import path from 'node:path';
import { setTimeout } from 'node:timers/promises';

const next = path.resolve('node_modules/next/dist/bin/next');
const playwright = path.resolve('node_modules/@playwright/test/cli.js');
const port = process.env.SHASPER_TEST_PORT ?? '3200';
const origin = 'http://127.0.0.1:' + port;
const root = path.resolve('.data/test-runs');
await mkdir(root, { recursive: true });
const database = await mkdtemp(path.join(root, 'run-'));
const env = {
  ...process.env,
  DATABASE_URL: '',
  SUPABASE_URL: '',
  SUPABASE_PUBLISHABLE_KEY: '',
  SUPABASE_SERVICE_ROLE_KEY: '',
  SECURE_COOKIES: '0',
  SHASPER_TEST_PORT: port,
  SHASPER_ORIGIN: origin,
  SHASPER_DEMO: '1',
  SHASPER_LIVE_PAYMENTS_ENABLED: '0',
  SHASPER_SEED: '1',
  SHASPER_DATA_DIR: database,
  SHASPER_SECRET: randomBytes(32).toString('hex'),
  SHASPER_ADMIN_PASSWORD: 'local-demo-test-password',
  NEXT_TELEMETRY_DISABLED: '1',
  TELEGRAM_BOT_TOKEN: '',
  TELEGRAM_CHAT_ID: '',
  RESEND_API_KEY: '',
};

function start(script, args) {
  const child = spawn(process.execPath, [script, ...args], { env, stdio: 'inherit', windowsHide: true });
  const done = new Promise((resolve, reject) => {
    child.once('error', reject);
    child.once('exit', (code) => resolve(code ?? 1));
  });
  return { child, done };
}

try {
  await access(path.resolve(process.env.SHASPER_V3_BUILD==='1'?'.next-v3/BUILD_ID':process.env.SHASPER_STAGED_BUILD==='1'?'.next-candidate/BUILD_ID':'.next/BUILD_ID'));
} catch {
  if (await start(next, ['build']).done !== 0) process.exit(1);
}

const server = start(next, ['start', '--hostname', '127.0.0.1', '--port', port]);
const stop = () => server.child.kill();
process.once('SIGINT', stop);
process.once('SIGTERM', stop);

try {
  const ready = await Promise.race([
    server.done.then(() => false),
    (async () => {
      for (let attempt = 0; attempt < 90 && !server.child.killed && server.child.exitCode === null; attempt++) {
        try {
          const response = await fetch(origin, { signal: AbortSignal.timeout(1500) });
          await response.body?.cancel();
          if (response.ok) return true;
        } catch { /* The embedded database can take a moment to open. */ }
        await setTimeout(500);
      }
      return false;
    })()
  ]);
  if (!ready || server.child.exitCode !== null) throw new Error('The isolated test server did not start on port ' + port);
  process.exitCode = await start(playwright, ['test', ...process.argv.slice(2)]).done;
} finally {
  stop();
  await server.done;
}
