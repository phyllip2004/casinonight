import { cloudflareTest } from '@cloudflare/vitest-plugin';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [cloudflareTest({
    wrangler: { configPath: './wrangler.jsonc' },
    miniflare: { bindings: { EARLY_RESET: '', MAX_SIGNUPS_PER_IP: '3', X_CLIENT_ID: 'id', X_CLIENT_SECRET: 'secret', X_USERNAME: '@Owner', TEST_ACCOUNTS: 'Robot', X_API_BASE: 'https://x.test' } },
  })],
  // The package mixes module formats in a way the test loader cannot follow; bundling it first fixes that.
  test: { include: ['test/**/*.test.ts'], deps: { optimizer: { ssr: { enabled: true, include: ['obscenity'] } } } },
});
