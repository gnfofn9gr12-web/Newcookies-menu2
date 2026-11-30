import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

const DEFAULT_PUBLIC_APP_URL =
  'https://ais-pre-jd4f6vstq25c62z6r6fz5c-755198990185.europe-west1.run.app';

function resolvePublicAppUrl(): string {
  const raw = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
  if (!raw || raw === 'MY_APP_URL') {
    return DEFAULT_PUBLIC_APP_URL;
  }
  // Never leak private ais-dev-* URLs into social crawler og:image tags;
  // WhatsApp & Messenger crawlers fetch from the public shared URL (ais-pre-*).
  if (raw.startsWith('https://ais-dev-')) {
    return raw.replace('https://ais-dev-', 'https://ais-pre-');
  }
  return raw;
}

export default defineConfig(() => {
  const publicAppUrl = resolvePublicAppUrl();

  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'inject-social-meta-base-url',
        transformIndexHtml(html: string): string {
          return html.replace(/%APP_PUBLIC_URL%/g, publicAppUrl);
        },
      },
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
