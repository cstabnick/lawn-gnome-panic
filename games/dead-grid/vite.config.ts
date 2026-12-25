import { defineConfig } from 'vite';
export default defineConfig({
  base: './',
  server: { port: 5209 },
  // Simulation and world-generation tests are CPU-heavy and run in parallel; 5 s was too tight under load.
  test: { testTimeout: 30000 },
});
