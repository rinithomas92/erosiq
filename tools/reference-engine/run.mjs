#!/usr/bin/env node
// Runs a reference-engine script with whichever Python 3 works (python3 on CI, py on Windows; the
// Windows "python3" Store alias exists but fails, so each candidate is probed first).
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const [script, ...args] = process.argv.slice(2);
const candidates = process.platform === 'win32' ? ['py', 'python3', 'python'] : ['python3', 'python'];
for (const py of candidates) {
  const probe = spawnSync(py, ['-c', 'import sys; sys.exit(0 if sys.version_info >= (3, 10) else 1)']);
  if (probe.status !== 0) continue;
  const r = spawnSync(py, ['-I', path.join(here, script), ...args], { stdio: 'inherit' });
  process.exit(r.status ?? 1);
}
console.error('Python 3.10+ not found; install it to run the reference engine.');
process.exit(1);
