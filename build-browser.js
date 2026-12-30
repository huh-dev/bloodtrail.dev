// Self-contained copies for apps without a bundler: <script type="module"> can import them as they are.
import { build } from 'esbuild';

// One at a time: together, the little they share would be one more file for every visitor to fetch.
for (const [name, from] of [['recorder', 'dist/recorder.js'], ['player', 'dist/ui/index.js']]) {
  await build({
    entryPoints: { [name]: from },
    outdir: 'dist/browser',
    bundle: true,
    splitting: true,
    format: 'esm',
    minify: true,
    target: 'es2022',
    legalComments: 'none',
  });
}
