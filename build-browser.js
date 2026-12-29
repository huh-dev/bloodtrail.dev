// Self-contained copies for apps without a bundler: <script type="module"> can import them as they are.
import { build } from 'esbuild';

await build({
  entryPoints: { recorder: 'dist/recorder.js', player: 'dist/ui/index.js' },
  outdir: 'dist/browser',
  bundle: true,
  splitting: true,
  format: 'esm',
  minify: true,
  target: 'es2022',
  legalComments: 'none',
});
