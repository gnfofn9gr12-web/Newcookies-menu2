import fs from 'node:fs';
import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';

const FIREBASE_SETTINGS_URL =
  'https://new-cookies-default-rtdb.europe-west1.firebasedatabase.app/newCookiesData/storeSettings.json';
const DEFAULT_ORIGIN = 'https://newcookies-menu2.vercel.app';
const DEFAULT_TITLE = 'New Cookies | كتاب المنيو - منذ 2017';
const DEFAULT_DESCRIPTION =
  'تصفح كتاب المنيو لحلواني New Cookies منذ 2017 بالأسعار المحدثة للأصناف الشرقية والغربية والمخبوزات والتورت والنواعم.';

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeHtmlText(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function replaceMetaContent(
  html: string,
  attrName: 'name' | 'property' | 'itemprop',
  attrValue: string,
  nextContent: string,
): string {
  const escapedKey = attrValue.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const escapedContent = escapeHtmlAttr(nextContent);
  const pattern = new RegExp(
    `(<meta\\b[^>]*\\b${attrName}=["']${escapedKey}["'][^>]*\\bcontent=)(["'])[^"']*\\2`,
    'i',
  );
  return html.replace(pattern, (_match, prefix) => `${prefix}"${escapedContent}"`);
}

function computeShortHash(input: string): string {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

function injectMeta(
  html: string,
  origin: string,
  shareUrl: string,
  title: string,
  description: string,
  brandLogoUrl: string,
): string {
  let shareImage = `${origin}/og-share.jpg?v=2`;
  let logoImage = `${origin}/og-logo.jpg?v=2`;

  if (brandLogoUrl) {
    if (/^https?:\/\/\S+$/i.test(brandLogoUrl)) {
      shareImage = brandLogoUrl;
      logoImage = brandLogoUrl;
    } else if (/^data:image\/(png|jpe?g|webp|gif);base64,/i.test(brandLogoUrl)) {
      const ver = computeShortHash(brandLogoUrl);
      shareImage = `${origin}/api/logo?v=${ver}`;
      logoImage = `${origin}/api/logo?v=${ver}`;
    }
  }

  let out = html.replace(/%APP_PUBLIC_URL%/g, origin);

  out = out.replace(/<title>[\s\S]*?<\/title>/i, () => `<title>${escapeHtmlText(title)}</title>`);
  out = replaceMetaContent(out, 'name', 'description', description);
  out = replaceMetaContent(out, 'itemprop', 'name', title);
  out = replaceMetaContent(out, 'itemprop', 'description', description);
  out = replaceMetaContent(out, 'itemprop', 'image', shareImage);

  out = replaceMetaContent(out, 'property', 'og:url', shareUrl);
  out = replaceMetaContent(out, 'property', 'og:title', title);
  out = replaceMetaContent(out, 'property', 'og:description', description);

  out = replaceMetaContent(out, 'name', 'twitter:title', title);
  out = replaceMetaContent(out, 'name', 'twitter:description', description);
  out = replaceMetaContent(out, 'name', 'twitter:image', shareImage);

  out = out.replace(
    /(<link\b[^>]*\brel=["']canonical["'][^>]*\bhref=)(["'])[^"']*\2/i,
    (_m, prefix) => `${prefix}"${escapeHtmlAttr(`${origin}/`)}"`,
  );

  out = out.replace(
    /(<meta\b[^>]*\bproperty=["']og:image(?::secure_url)?["'][^>]*\bcontent=)(["'])[^"']*\/(og-(?:share|logo)\.jpg(?:\?[^"']*)?)\2/gi,
    (_m, prefix, _q, fileName: string) => {
      const targetUrl = fileName.startsWith('og-logo') ? logoImage : shareImage;
      return `${prefix}"${escapeHtmlAttr(targetUrl)}"`;
    },
  );

  out = out.replace(
    /(<script\b[^>]*type=["']application\/ld\+json["'][^>]*>)([\s\S]*?)(<\/script>)/i,
    (fullMatch, openTag, rawJson, closeTag) => {
      try {
        const parsed = JSON.parse(rawJson) as Record<string, unknown>;
        parsed.url = `${origin}/`;
        parsed.logo = logoImage;
        parsed.image = shareImage;
        parsed.description = description;
        const safeJson = JSON.stringify(parsed).replace(/</g, '\\u003c');
        return `${openTag}${safeJson}${closeTag}`;
      } catch {
        return fullMatch;
      }
    },
  );

  return out;
}

async function fetchStoreShareMeta(): Promise<{
  title: string;
  description: string;
  brandLogoUrl: string;
}> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2500);
  try {
    const res = await fetch(FIREBASE_SETTINGS_URL, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) {
      return { title: DEFAULT_TITLE, description: DEFAULT_DESCRIPTION, brandLogoUrl: '' };
    }
    const data = (await res.json()) as Record<string, unknown> | null;
    const title =
      data && typeof data.shareTitle === 'string' && data.shareTitle.trim()
        ? data.shareTitle.trim()
        : DEFAULT_TITLE;
    const description =
      data && typeof data.shareDescription === 'string' && data.shareDescription.trim()
        ? data.shareDescription.trim()
        : DEFAULT_DESCRIPTION;
    const brandLogoUrl =
      data && typeof data.brandLogoUrl === 'string' && data.brandLogoUrl.trim()
        ? data.brandLogoUrl.trim()
        : '';
    return { title, description, brandLogoUrl };
  } catch {
    return { title: DEFAULT_TITLE, description: DEFAULT_DESCRIPTION, brandLogoUrl: '' };
  } finally {
    clearTimeout(timer);
  }
}

async function loadIndexHtml(origin: string): Promise<string> {
  const candidatePaths = [
    path.join(process.cwd(), 'dist', '_shell.html'),
    path.join(process.cwd(), 'dist', 'index.html'),
  ];
  for (const filePath of candidatePaths) {
    try {
      if (fs.existsSync(filePath)) {
        return fs.readFileSync(filePath, 'utf8');
      }
    } catch {
      // Try next fallback
    }
  }
  const res = await fetch(`${origin}/_shell.html`);
  if (res.ok) {
    return await res.text();
  }
  throw new Error('Could not locate built index.html');
}

function resolveRequestOrigin(req: IncomingMessage): string {
  const forwardedHost = req.headers['x-forwarded-host'];
  const host = (Array.isArray(forwardedHost) ? forwardedHost[0] : forwardedHost) || req.headers.host;
  const forwardedProto = req.headers['x-forwarded-proto'];
  const proto =
    (Array.isArray(forwardedProto) ? forwardedProto[0] : forwardedProto) || 'https';
  if (host && typeof host === 'string' && !host.includes('localhost')) {
    return `${proto}://${host}`.replace(/\/+$/, '');
  }
  return DEFAULT_ORIGIN;
}

function resolveShareUrl(req: IncomingMessage, origin: string): string {
  try {
    const parsed = new URL(req.url || '/', origin);
    const vParam = parsed.searchParams.get('v');
    if (vParam && /^[a-zA-Z0-9_-]{1,32}$/.test(vParam)) {
      return `${origin}/?v=${encodeURIComponent(vParam)}`;
    }
  } catch {
    // Fallback to root origin
  }
  return `${origin}/`;
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const origin = resolveRequestOrigin(req);
  const shareUrl = resolveShareUrl(req, origin);
  try {
    const [rawHtml, meta] = await Promise.all([loadIndexHtml(origin), fetchStoreShareMeta()]);
    const renderedHtml = injectMeta(
      rawHtml,
      origin,
      shareUrl,
      meta.title,
      meta.description,
      meta.brandLogoUrl,
    );
    res.statusCode = 200;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
    res.end(renderedHtml);
  } catch {
    res.statusCode = 302;
    res.setHeader('Location', '/_shell.html');
    res.end();
  }
}
