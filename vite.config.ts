import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import builtins from 'builtin-modules';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

const __dirname = fileURLToPath(new URL('.', import.meta.url));
const isProd = process.env.NODE_ENV === 'production';

const outDir = resolve(__dirname, 'dist');

/** Copy the Obsidian manifest and styles into dist/ after the bundle is written. */
function copyPluginAssets(): Plugin {
  return {
    name: 'copy-plugin-assets',
    closeBundle() {
      for (const file of ['manifest.json', 'styles.css']) {
        const src = resolve(__dirname, file);
        const dest = resolve(outDir, file);
        if (!existsSync(src)) continue;
        mkdirSync(outDir, { recursive: true });
        copyFileSync(src, dest);
      }
    },
  };
}

export default defineConfig({
  // Library build → outputs main.js for Obsidian
  build: {
    lib: {
      entry: resolve(__dirname, 'src/main.ts'),
      formats: ['cjs'],
      fileName: () => 'main.js',
    },
    outDir: 'dist',
    emptyOutDir: true,
    sourcemap: isProd ? false : 'inline',
    minify: isProd ? 'esbuild' : false,
    target: 'es2020',
    rollupOptions: {
      external: ['obsidian', 'electron', /^@codemirror\//, /^@lezer\//, ...builtins],
      output: {
        format: 'cjs',
        exports: 'named',
        banner: '',
      },
    },
  },

  plugins: [copyPluginAssets()],

  // Vitest config (Vitest reuses this file automatically)
  test: {
    globals: false,
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
});
