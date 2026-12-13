import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { access, mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { createServer } from 'node:net';
import { parseEnv } from 'node:util';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
process.chdir(fileURLToPath(root));
const path = new URL('.env.local', root);
const reset = process.argv.includes('--reset-password');
let raw = await readFile(path, 'utf8').catch(error => {
  if (error.code !== 'ENOENT') throw error;
  return null;
});
const generate = bytes => randomBytes(bytes).toString('hex');
if (raw === null) {
  raw = ['SHASPER_DEMO=1','SHASPER_SEED=1', 'SHASPER_SECRET='+generate(32),
    'SHASPER_ADMIN_PASSWORD='+generate(18), 'SHASPER_LIVE_PAYMENTS_ENABLED=0', ''].join('\n');
  await writeFile(path, raw, { flag:'wx', mode:0o600 });
}
const local = parseEnv(raw.replace(/^\uFEFF/, ''));
if (local.SHASPER_DEMO !== '1' || local.DATABASE_URL) {
  throw new Error('The Windows launcher requires a local demo configuration. Use the hosted deployment instructions for Supabase.');
}
if (reset) {
  const lines = raw.split(/\r?\n/).filter(line => !/^\s*(?:export\s+)?SHASPER_ADMIN_PASSWORD\s*=/.test(line));
  lines.push('SHASPER_ADMIN_PASSWORD='+generate(18));
  await writeFile(path, lines.join('\n')+'\n',{ mode:0o600 });
  console.log('The local password was regenerated in .env.local. Restart SHASPER to use it.');
  process.exit(0);
}
if (!local.SHASPER_ADMIN_PASSWORD || local.SHASPER_ADMIN_PASSWORD.length < 12 || (local.SHASPER_SECRET??'').length < 32) {
  throw new Error('Check the demo settings in .env.local. Run START_SHASPER.bat --reset-password if the owner password is missing.');
}
const host = '127.0.0.1';
const stateDirectory = new URL('.data/', root);
const stateFile = new URL('local-preview.json', stateDirectory);
const preferredPort = 3000;
const lastPort = 3010;
const origin = port => `http://${host}:${port}`;

function openBrowser(port) {
  const args = ['scripts/open-local.mjs', String(port)];
  if(process.argv.includes('--admin'))args.push('--admin');
  const browser = spawn(process.execPath, args, { windowsHide:true, stdio:'ignore' });
  browser.on('error', () => console.log(`Open ${origin(port)} in your browser.`));
  return browser;
}

function canListen(port) {
  return new Promise((resolve, reject) => {
    const socket = createServer();
    socket.once('error', error => error.code === 'EADDRINUSE' ? resolve(false) : reject(error));
    socket.listen({ host, port, exclusive:true }, () => socket.close(error => error ? reject(error) : resolve(true)));
  });
}

async function readState() {
  try {
    return JSON.parse(await readFile(stateFile, 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    if (error instanceof SyntaxError) throw new Error('This SHASPER copy is starting. Try again in a few seconds.');
    throw error;
  }
}

async function launch() {
  await mkdir(stateDirectory, { recursive:true });
  const current = await readState();
  if (current) {
    if (!Number.isInteger(current.pid) || current.pid < 1 || !Number.isInteger(current.port) || current.port < preferredPort || current.port > lastPort) {
      throw new Error('The local preview record is invalid. Close the preview and remove .data/local-preview.json before reopening.');
    }
    try {
      process.kill(current.pid, 0);
    } catch (error) {
      if (error.code !== 'ESRCH') throw error;
      await unlink(stateFile);
      return launch();
    }
    console.log(`This SHASPER copy is already running at ${origin(current.port)}/`);
    openBrowser(current.port).unref();
    return;
  }

  let port = preferredPort;
  while (port <= lastPort && !await canListen(port)) port++;
  if (port > lastPort) throw new Error(`Local ports ${preferredPort}–${lastPort} are busy. Close one local preview and try again.`);
  try {
    await writeFile(stateFile, JSON.stringify({ pid:process.pid, port }), { flag:'wx', mode:0o600 });
  } catch (error) {
    if (error.code === 'EEXIST') return launch();
    throw error;
  }

  const env = { ...process.env, ...local, DATABASE_URL:'', SHASPER_DEMO:'1', SHASPER_ORIGIN:origin(port), SECURE_COOKIES:'0',
    SHASPER_LIVE_PAYMENTS_ENABLED:'0', SUPABASE_URL:'', SUPABASE_SERVICE_ROLE_KEY:'', SUPABASE_PUBLISHABLE_KEY:'',
    TELEGRAM_BOT_TOKEN:'', TELEGRAM_CHAT_ID:'', RESEND_API_KEY:'' };
  if (port !== preferredPort) console.log(`Port ${preferredPort} is in use. Opening this SHASPER copy on port ${port}.`);
  console.log(`Storefront ${origin(port)}/`);
  console.log(`Administrator ${origin(port)}/admin/login`);
  console.log('Open .env.local in this folder for the owner password. Press Ctrl+C to stop.');
  const mode = await access(new URL('.next/BUILD_ID',root)).then(()=> 'start',()=> 'dev');
  const app = spawn(process.execPath, ['node_modules/next/dist/bin/next',mode,'--hostname',host,'--port',String(port)], {env,stdio:'inherit'});
  const opener = openBrowser(port);
  const stop = () => app.kill();
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
  try {
    process.exitCode = await new Promise((resolve, reject) => {
      app.once('error', reject);
      app.once('exit', (code, signal) => resolve(code ?? (signal ? 0 : 1)));
    });
  } finally {
    opener.kill();
    process.off('SIGINT', stop);
    process.off('SIGTERM', stop);
    await unlink(stateFile);
  }
}

await launch().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
