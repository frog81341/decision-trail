// Bundles the Custom UI. `--demo` swaps @forge/bridge for a local mock so the
// exact same UI can be opened in a normal browser for screenshots and the demo video.
import { build } from 'esbuild';
import { cpSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const demo = process.argv.includes('--demo');
const out = demo ? join(here, '..', '..', 'demo', 'site') : join(here, 'build');
mkdirSync(out, { recursive: true });
await build({
  entryPoints: [join(here, 'src', 'main.js')],
  bundle: true,
  minify: !demo,
  format: 'iife',
  target: 'es2020',
  outfile: join(out, 'main.js'),
  alias: demo ? { '@forge/bridge': join(here, '..', '..', 'demo', 'mock-bridge.js') } : {},
});
for (const f of ['index.html', 'styles.css', 'icon.svg']) cpSync(join(here, f), join(out, f));
console.log(`built ${demo ? 'demo' : 'panel'} -> ${out}`);
