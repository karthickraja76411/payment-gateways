import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const distDir = fileURLToPath(new URL('../dist', import.meta.url));

async function* walk(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) yield* walk(path);
    else yield path;
  }
}

// Relative specifiers end in .js (-> .d.ts); the .d.cts copies must point at .cjs (-> .d.cts).
const rewrite = (source) =>
  source.replace(/(from\s+|import\(\s*)(['"])(\.{1,2}\/[^'"]*?)\.js\2/g, '$1$2$3.cjs$2');

let count = 0;
for await (const file of walk(distDir)) {
  if (!file.endsWith('.d.ts')) continue;
  const source = await readFile(file, 'utf8');
  await writeFile(file.slice(0, -'.d.ts'.length) + '.d.cts', rewrite(source));
  count++;
}

console.log(`Generated ${count} .d.cts files`);
