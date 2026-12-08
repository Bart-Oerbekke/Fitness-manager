import { mkdir, copyFile, rm } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { assets } from './assets.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const output = resolve(root, 'dist');

await rm(output, { recursive: true, force: true });
for (const asset of assets) {
  const dest = resolve(output, asset);
  await mkdir(dirname(dest), { recursive: true });
  await copyFile(resolve(root, asset), dest);
}
console.log('Static preview prepared: ' + assets.length + ' files in dist/');
