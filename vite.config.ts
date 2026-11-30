import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';
import {
  DEFAULT_PUBLIC_SITE_URL,
  applySocialMetaToHtml,
  normalizeShareOrigin,
} from './src/utils/socialMeta';

const FIREBASE_SETTINGS_URL =
  'https://new-cookies-default-rtdb.europe-west1.firebasedatabase.app/newCookiesData/storeSettings.json';

function resolvePublicAppUrl(): string {
  const vercelProd = (process.env.VERCEL_PROJECT_PRODUCTION_URL || '').trim();
  if (vercelProd) {
    return normalizeShareOrigin(`https://${vercelProd.replace(/^https?:\/\//i, '')}`);
  }
  const vercelUrl = (process.env.VERCEL_URL || '').trim();
  if (vercelUrl) {
    return normalizeShareOrigin(`https://${vercelUrl.replace(/^https?:\/\//i, '')}`);
  }
  const rawAppUrl = (process.env.APP_URL || '').trim();
  if (rawAppUrl && rawAppUrl !== 'MY_APP_URL') {
    return normalizeShareOrigin(rawAppUrl);
  }
  return DEFAULT_PUBLIC_SITE_URL;
}

async function fetchLiveShareMeta(): Promise<{title?: string; description?: string}> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 1500);
  try {
    const res = await fetch(FIREBASE_SETTINGS_URL, {signal: controller.signal});
    if (!res.ok) return {};
    const data = (await res.json()) as Record<string, unknown> | null;
    if (!data || typeof data !== 'object') return {};
    return {
      title: typeof data.shareTitle === 'string' ? data.shareTitle : undefined,
      description: typeof data.shareDescription === 'string' ? data.shareDescription : undefined,
    };
  } catch {
    return {};
  } finally {
    clearTimeout(timer);
  }
}

export default defineConfig(() => {
  const publicAppUrl = resolvePublicAppUrl();

  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'inject-social-meta-tags',
        async transformIndexHtml(html: string, ctx): Promise<string> {
          const liveMeta = ctx?.server ? await fetchLiveShareMeta() : {};
          return applySocialMetaToHtml(html, {
            origin: publicAppUrl,
            title: liveMeta.title,
            description: liveMeta.description,
          });
        },
      },
      // Copies src/assets into dist/ and creates dist/_shell.html for Vercel /api/og fallback.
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
          const distIndex = path.join(distDir, 'index.html');
          const distShell = path.join(distDir, '_shell.html');
          if (fs.existsSync(distIndex)) {
            fs.copyFileSync(distIndex, distShell);
            // On Vercel, static dist/index.html overrides rewrites for "/".
            // Removing it ONLY during Vercel builds ensures "/" always hits /api/og
            // for live Firebase-backed WhatsApp/Messenger OG tags, while /api/og
            // renders from dist/_shell.html. Local/AI Studio builds keep dist/index.html.
            if (process.env.VERCEL === '1') {
              fs.unlinkSync(distIndex);
            }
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
