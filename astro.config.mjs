// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { SITE } from './src/config/site.js';

export default defineConfig({
  site: SITE.url,
  trailingSlash: 'always',
  integrations: [sitemap({ filter: (sayfa) => !sayfa.includes('/404') })],
  build: { format: 'directory', inlineStylesheets: 'always' },
});
