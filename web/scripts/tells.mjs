// Scans src/ for the "made by a template" tells banned in REDESIGN_BRIEF §6. Stands in for
// impeccable's detector hook. A line can opt out with a `tells-ok: reason` comment.
// node scripts/tells.mjs        (exit 1 when anything is found)
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../src/', import.meta.url));
const RULES = [
  ['blur or glass', /backdrop-filter|backdrop-blur|(?<!\.)\bblur\(|\bglass\b/],
  ['gradient', /(linear|radial|conic)-gradient|bg-gradient|from-\w+-\d|bg-clip-text/],
  ['glow or soft shadow', /(?<!--)\bshadow-(sm|md|lg|xl|2xl)\b|drop-shadow|0 \d+px \d+px rgb/],
  ['big rounded corners or pills', /rounded-(xl|2xl|3xl)|border-radius:\s*(999|[1-9]\d*rem|[5-9]px|\d\dpx)|radius=\{?(?:[3-9]|\d\d)/],
  ['pill shape on a control', /rounded-full[^"'`]*\b(btn|px-\d)/],
  ['Inter or default fonts', /Inter Variable|fontsource-variable\/inter|font-family:\s*Inter/],
  ['filler copy', /Welcome back|Unlock|Supercharge|Seamless|Effortless|Get started today/i],
  ['emoji', /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u],
  ['ad-hoc type size', /text-\[\d/],
  ['hover lift', /whileHover=\{\{\s*y:/],
];

const walk = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : /\.(tsx?|css)$/.test(name) ? [path] : [];
  });

const found = [];
for (const file of walk(root)) {
  readFileSync(file, 'utf8')
    .split('\n')
    .forEach((line, i) => {
      if (/tells-ok/.test(line)) return;
      for (const [name, re] of RULES) if (re.test(line)) found.push(`${relative(root, file)}:${i + 1}  ${name}: ${line.trim().slice(0, 110)}`);
    });
}
if (found.length) {
  console.log(found.join('\n'));
  console.log(`\n${found.length} tell(s) found.`);
  process.exit(1);
}
console.log('No section 6 tells found.');
