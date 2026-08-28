import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import builtins from 'builtin-modules';
import { defineConfig } from 'vitest/config';

const __dirname = fileURLToPath(new URL('.', import.meta.url));
const isProd = process.env.NODE_ENV === 'production';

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

  // Vitest config (Vitest reuses this file automatically)
  test: {
    globals: false,
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
});
