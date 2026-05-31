#!/usr/bin/env node
/**
 * generate-icons.js — Creates PNG icons from the SVG source.
 *
 * Requires: npm install sharp
 * Usage:    node generate-icons.js
 *
 * This only needs to be run once before loading the extension.
 * The generated PNGs (icon16.png, icon48.png, icon128.png) are already
 * referenced in manifest.json.
 */

const sharp = require('sharp');
const path  = require('path');
const fs    = require('fs');

const src   = path.join(__dirname, 'icon.svg');
const dest  = __dirname;
const sizes = [16, 48, 128];

(async () => {
  const svg = fs.readFileSync(src);
  await Promise.all(
    sizes.map(size =>
      sharp(svg)
        .resize(size, size)
        .png()
        .toFile(path.join(dest, `icon${size}.png`))
        .then(() => console.log(`✓ icon${size}.png`))
    )
  );
  console.log('All icons generated.');
})().catch(err => { console.error(err); process.exit(1); });
