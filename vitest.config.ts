import { cloudflareTest } from '@cloudflare/vitest-plugin';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [cloudflareTest({
    wrangler: { configPath: './wrangler.jsonc' },
    miniflare: { bindings: { X_API_KEY: 'k', X_API_SECRET: 's', X_ACCESS_TOKEN: 't', X_ACCESS_SECRET: 'ts', X_API_BASE: 'https://x.test' } },
  })],
  // The package mixes module formats in a way the test loader cannot follow; bundling it first fixes that.
  test: { deps: { optimizer: { ssr: { enabled: true, include: ['obscenity'] } } } },
});
