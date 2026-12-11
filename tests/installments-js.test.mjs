// node tests/installments-js.test.mjs
// Runs maxInstallments() from the block checkout script against tests/installments-cases.json,
// the same cases tests/run.php checks against Installments::max_for_amount().
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const dir = dirname(fileURLToPath(import.meta.url));
const { cases } = JSON.parse(readFileSync(join(dir, 'installments-cases.json'), 'utf8'));
const file = 'assets/js/blocks/checkout.js';
const src = readFileSync(join(dir, '..', file), 'utf8');
const match = src.match(/function maxInstallments\(amount, fixed, variation\) \{[\s\S]*?\n {4}\}/);

if (!match) {
	console.log(`FAIL: maxInstallments() not found in ${file}`);
	process.exit(1);
}

const maxInstallments = new Function(`${match[0]}; return maxInstallments;`)();
let failures = 0;

for (const [amount, fixed, variation, expected] of cases) {
	const got = maxInstallments(amount, fixed, variation);
	if (got !== expected) {
		failures++;
		console.log(`FAIL: maxInstallments(${amount}, ${fixed}, '${variation}') = ${got}, expected ${expected}`);
	}
}

console.log(`${cases.length} tests, ${failures} failures`);
process.exit(failures ? 1 : 0);
