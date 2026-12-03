import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildCss } from '../src/css';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = resolve(root, 'css/tokens.css');
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, buildCss());
console.warn(`wrote ${out}`);
