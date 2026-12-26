import path from 'path';
import { createRequire } from 'module';
import { fileURLToPath } from 'url';
import { defineConfig, loadEnv } from 'vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
import react from '@vitejs/plugin-react';

const require = createRequire(import.meta.url);
const vitePrerender = require('vite-plugin-prerender');
const { PuppeteerRenderer } = require('vite-plugin-prerender');

const { blogPaths } = require('./scripts/blog-posts.mjs');
const { withoutRobotCheck } = require('./scripts/prerender-clean.mjs');

const PRERENDER_ROUTES = [
  ...blogPaths,
  '/',
  '/services',
  '/services/business-plan',
  '/services/risk-scan',
  '/services/systems-builder',
  '/services/certified-care',
  '/services/export-ready',
  '/services/qhse-control',
  '/guides',
  '/guides/haccp-certification-guyana',
  '/guides/iso-9001-cost-guyana',
  '/guides/export-food-from-guyana',
  '/guides/guyana-development-bank-loan',
  '/resources',
  '/contact',
  '/business-growth-assessment',
  '/preqal-not-prequel',
  '/privacy-policy',
  '/terms-of-service',
];

export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, '.', '');
    return {
      base: '/',
      server: {
        port: 3000,
        host: '0.0.0.0',
      },
      plugins: [
        react(),
        vitePrerender({
          staticDir: path.join(__dirname, 'dist'),
          routes: PRERENDER_ROUTES,
          postProcess: (page: { html: string }) => ({ ...page, html: withoutRobotCheck(page.html) }),
          renderer: new PuppeteerRenderer({
            headless: true,
            // Snapshot when <SEO> says the head is complete — a timer raced
            // Helmet's JSON-LD and dropped it on most pages.
            renderAfterDocumentEvent: 'prerender-ready',
            executablePath: process.env.PUPPETEER_EXECUTABLE_PATH
              || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
          }),
        }),
      ],
      define: {
        'process.env.API_KEY': JSON.stringify(env.GEMINI_API_KEY),
        'process.env.GEMINI_API_KEY': JSON.stringify(env.GEMINI_API_KEY)
      },
      resolve: {
        alias: {
          '@': path.resolve(__dirname, '.'),
        },
        // Ensure single React instance across all dependencies
        dedupe: ['react', 'react-dom', 'react-is'],
      },
      build: {
        // The blog review watcher runs in a cloud machine whose only browser is
        // puppeteer's bundled Chromium 78, which cannot parse `??` or `?.`.
        // There it sets PRERENDER_LEGACY_CHROME=1 so the check build is lowered
        // to Chrome 78 syntax. CI's deploy build leaves it unset (default target).
        ...(process.env.PRERENDER_LEGACY_CHROME ? { target: 'chrome78' } : {}),
        minify: 'esbuild',
        cssMinify: true,
        chunkSizeWarningLimit: 600,
        rollupOptions: {
          output: {
            manualChunks: (id) => {
              // Only manually chunk truly large libraries
              // Let Vite/Rollup handle React and React ecosystem automatically
              if (id.includes('node_modules/recharts')) {
                return 'charts';
              }
              // Otherwise let Rollup decide chunking automatically
            }
          }
        }
      }
    };
});
