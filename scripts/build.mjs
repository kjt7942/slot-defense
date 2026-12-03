import { copyFile, mkdir, readFile } from 'node:fs/promises';
import { build } from 'esbuild';

const release = JSON.parse(await readFile('release.json', 'utf8'));
await mkdir('dist', { recursive: true });
await Promise.all([
  copyFile('web/index.html', 'dist/index.html'),
  copyFile('web/style.css', 'dist/style.css'),
  build({
    entryPoints: ['web/main.mjs'],
    bundle: true,
    format: 'esm',
    outfile: 'dist/main.js',
    target: 'chrome80',
    define: { WEB_VERSION: JSON.stringify(release.webVersion) },
  }),
]);
