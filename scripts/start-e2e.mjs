import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const customerDataDir = path.join(root, 'data', 'e2e-customer-pglite');
const staffDataDir = path.join(root, 'data', 'e2e-staff-pglite');
fs.rmSync(customerDataDir, { recursive: true, force: true });
fs.rmSync(staffDataDir, { recursive: true, force: true });
fs.mkdirSync(customerDataDir, { recursive: true });
fs.mkdirSync(staffDataDir, { recursive: true });

const viteCandidates = [
  path.join(root, 'node_modules', 'vite', 'bin', 'vite.js'),
  path.join(root, 'frontend', 'node_modules', 'vite', 'bin', 'vite.js')
];
const viteBin = viteCandidates.find((p) => fs.existsSync(p));
if (!viteBin) {
  throw new Error('Vite CLI binary bulunamadi.');
}

async function waitForBackendReady(url, timeoutMs = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry until backend binds
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error(`Backend saglik kontrolu zaman asimina ugradi: ${url}`);
}

const backend = spawn(process.execPath, ['backend/dist/index.js'], {
  cwd: root,
  env: {
    ...process.env,
    PORT: '3001',
    HOST: '127.0.0.1',
    DATA_DIR: customerDataDir,
    STAFF_DATA_DIR: staffDataDir
  },
  stdio: 'inherit'
});

let frontend = null;
let staffConsole = null;

function shutdown() {
  backend.kill();
  if (frontend) frontend.kill();
  if (staffConsole) staffConsole.kill();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

backend.on('exit', (code) => {
  console.error(`Backend exited with code ${code}`);
  if (frontend) frontend.kill();
  if (staffConsole) staffConsole.kill();
  process.exit(code ?? 1);
});

waitForBackendReady('http://127.0.0.1:3001/api/v1/health')
  .then(() => {
    frontend = spawn(process.execPath, [viteBin, '--port', '5173', '--host', '127.0.0.1'], {
      cwd: path.join(root, 'frontend'),
      stdio: 'inherit'
    });
    frontend.on('exit', (code) => {
      console.error(`Customer Frontend exited with code ${code}`);
      backend.kill();
      if (staffConsole) staffConsole.kill();
      process.exit(code ?? 1);
    });

    staffConsole = spawn(process.execPath, [viteBin, '--port', '5174', '--host', '127.0.0.1'], {
      cwd: path.join(root, 'staff-console'),
      stdio: 'inherit'
    });
    staffConsole.on('exit', (code) => {
      console.error(`Staff Console exited with code ${code}`);
      backend.kill();
      if (frontend) frontend.kill();
      process.exit(code ?? 1);
    });
  })
  .catch((err) => {
    console.error(err);
    backend.kill();
    process.exit(1);
  });
