// Renders the LifeOps icon set from scripts/icon.svg with the installed Playwright Chromium.
// Usage: node scripts/generate-icons.mjs   (re-run after changing icon.svg)
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { chromium } from '@playwright/test';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const svg = readFileSync(join(root, 'scripts/icon.svg'), 'utf8');

// "maskable": full-bleed background, glyph scaled into the 80% safe zone.
const maskable = svg
  .replace('rx="112"', 'rx="0"')
  .replace(
    '<g id="glyph"',
    '<g id="glyph" transform="translate(256 256) scale(0.7) translate(-256 -272)"',
  );

const targets = [
  ...[72, 96, 128, 144, 152, 192, 384, 512].map((size) => ({
    size,
    svg,
    file: `icons/icon-${size}x${size}.png`,
  })),
  ...[192, 512].map((size) => ({
    size,
    svg: maskable,
    file: `icons/maskable-${size}x${size}.png`,
  })),
  { size: 180, svg: maskable, file: 'icons/apple-touch-icon.png' },
  { size: 32, svg, file: 'icons/favicon-32x32.png' },
];

const browser = await chromium.launch();
const page = await browser.newPage({ deviceScaleFactor: 1 });
for (const { size, svg: source, file } of targets) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(
    `<html><body style="margin:0;background:transparent">${source.replace('<svg ', `<svg width="${size}" height="${size}" `)}</body></html>`,
  );
  await page.screenshot({ path: join(root, 'public', file), omitBackground: true });
  console.log('wrote', file);
}
await browser.close();
writeFileSync(join(root, 'public/icons/icon.svg'), svg);
