/**
 * Renders the brand SVGs in assets/brand into the PNG sizes required by Expo and the web.
 * Run: pnpm --filter @pickuply/design-tokens icons
 */
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const brand = (file: string) => readFileSync(resolve(root, 'assets/brand', file));
const outDir = resolve(root, 'assets/png');
mkdirSync(outDir, { recursive: true });

const targets: { source: string; out: string; size: number }[] = [
  { source: 'app-icon.svg', out: 'icon.png', size: 1024 },
  { source: 'adaptive-foreground.svg', out: 'adaptive-foreground.png', size: 1024 },
  { source: 'monochrome.svg', out: 'monochrome.png', size: 1024 },
  { source: 'logo-mark.svg', out: 'splash-icon.png', size: 512 },
  { source: 'logo-mark.svg', out: 'favicon-32.png', size: 32 },
  { source: 'logo-mark.svg', out: 'favicon-192.png', size: 192 },
  { source: 'logo-mark.svg', out: 'favicon-512.png', size: 512 },
];

for (const t of targets) {
  await sharp(brand(t.source), { density: 72 * (t.size / 128) })
    .resize(t.size, t.size)
    .png({ compressionLevel: 9 })
    .toFile(resolve(outDir, t.out));
  console.warn(`${t.out} (${t.size}px)`);
}
