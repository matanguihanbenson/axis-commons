import { readFileSync } from 'node:fs';

const decisions = readFileSync('DECISIONS.md', 'utf8');
const watermark = readFileSync('agents/decisions-one.txt', 'utf8').trim();

const ids = [...decisions.matchAll(/^### (D-\d{3})$/gm)].map(m => m[1]);
const unique = new Set(ids);

let ok = true;
const errors = [];

if (ids.length !== unique.size) {
  errors.push('Duplicate decision IDs found.');
}

const expected = Array.from({ length: ids.length }, (_, i) => `D-${String(i + 1).padStart(3, '0')}`);
if (ids.join(',') !== expected.join(',')) {
  errors.push(`Decision IDs are not sequential from D-001. Found: ${ids.join(', ')}`);
}

if (String(ids.length) !== watermark) {
  errors.push(`Watermark ${watermark} does not match entry count ${ids.length}.`);
}

if (errors.length) {
  console.error('check:decisions FAILED');
  for (const e of errors) console.error(' - ' + e);
  process.exit(1);
}

console.log(`check:decisions OK (${ids.length} entries)`);