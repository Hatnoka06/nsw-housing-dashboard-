// The last step of the build: fail it if any page scrolls sideways on a phone.
// It needs an installed Chrome, which Vercel's build machine does not have, so it is
// skipped there. Every local `npm run build` still runs it.
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

if (process.env.VERCEL) {
  console.log('Overflow check skipped on Vercel (no browser). Run `npm run build` locally before deploying.');
  process.exit(0);
}

const root = fileURLToPath(new URL('..', import.meta.url));
const cli = fileURLToPath(new URL('../node_modules/@playwright/test/cli.js', import.meta.url));
const result = spawnSync(process.execPath, [cli, 'test', 'overflow', '--project=phone', '--project=desktop'], { cwd: root, stdio: 'inherit' });
process.exit(result.status ?? 1);
