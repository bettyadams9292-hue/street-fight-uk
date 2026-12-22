import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    target: 'es2022',
    // No source maps in the deployed build: they would publish the game's source (docs/SECURITY.md). Set
    // VITE_SOURCEMAP=true for a local build that needs them.
    sourcemap: process.env.VITE_SOURCEMAP === 'true',
    chunkSizeWarningLimit: 1200,
  },
  server: {
    host: true,
  },
});
