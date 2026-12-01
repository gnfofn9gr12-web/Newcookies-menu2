export const DEFAULT_PUBLIC_SITE_URL = 'https://newcookies-menu2.vercel.app';
export const DEFAULT_SOCIAL_TITLE = 'New Cookies | كتاب المنيو - منذ 2017';
export const DEFAULT_SOCIAL_DESCRIPTION =
  'تصفح كتاب المنيو لحلواني New Cookies منذ 2017 بالأسعار المحدثة للأصناف الشرقية والغربية والمخبوزات والتورت والنواعم.';

export interface SocialMetaPayload {
  origin?: string;
  title?: string;
  description?: string;
  shareImageUrl?: string;
  logoImageUrl?: string;
}

export function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function escapeHtmlText(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function normalizeShareOrigin(rawOrigin?: string): string {
  const cleaned = String(rawOrigin || '').trim().replace(/\/+$/, '');
  if (!cleaned || cleaned === 'MY_APP_URL') {
    return DEFAULT_PUBLIC_SITE_URL;
  }
  if (cleaned.startsWith('https://ais-dev-')) {
    return cleaned.replace('https://ais-dev-', 'https://ais-pre-');
  }
  return cleaned;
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

export function applySocialMetaToHtml(html: string, payload: SocialMetaPayload): string {
  const origin = normalizeShareOrigin(payload.origin);
  const title = (payload.title || '').trim() || DEFAULT_SOCIAL_TITLE;
  const description = (payload.description || '').trim() || DEFAULT_SOCIAL_DESCRIPTION;
  const shareImage = (payload.shareImageUrl || '').trim() || `${origin}/og-share.jpg?v=2`;
  const logoImage = (payload.logoImageUrl || '').trim() || `${origin}/og-logo.jpg?v=2`;

  let out = html.replace(/%APP_PUBLIC_URL%/g, origin);

  // Replace <title>
  out = out.replace(/<title>[\s\S]*?<\/title>/i, () => `<title>${escapeHtmlText(title)}</title>`);

  // Replace meta tags for WhatsApp, Messenger, Facebook, Telegram, Twitter, Google
  out = replaceMetaContent(out, 'name', 'description', description);
  out = replaceMetaContent(out, 'itemprop', 'name', title);
  out = replaceMetaContent(out, 'itemprop', 'description', description);
  out = replaceMetaContent(out, 'itemprop', 'image', shareImage);

  out = replaceMetaContent(out, 'property', 'og:url', `${origin}/`);
  out = replaceMetaContent(out, 'property', 'og:title', title);
  out = replaceMetaContent(out, 'property', 'og:description', description);

  out = replaceMetaContent(out, 'name', 'twitter:title', title);
  out = replaceMetaContent(out, 'name', 'twitter:description', description);
  out = replaceMetaContent(out, 'name', 'twitter:image', shareImage);

  // Replace canonical URL
  out = out.replace(
    /(<link\b[^>]*\brel=["']canonical["'][^>]*\bhref=)(["'])[^"']*\2/i,
    (_m, prefix) => `${prefix}"${escapeHtmlAttr(`${origin}/`)}"`,
  );

  // Normalize og:image URLs (keep both og-share and og-logo pointing to resolved live URLs)
  out = out.replace(
    /(<meta\b[^>]*\bproperty=["']og:image(?::secure_url)?["'][^>]*\bcontent=)(["'])[^"']*\/(og-(?:share|logo)\.jpg(?:\?[^"']*)?)\2/gi,
    (_m, prefix, _q, fileName: string) => {
      const targetUrl = fileName.startsWith('og-logo') ? logoImage : shareImage;
      return `${prefix}"${escapeHtmlAttr(targetUrl)}"`;
    },
  );

  // Update JSON-LD description & URLs safely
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

export function applySocialMetaToDocument(title?: string, description?: string): void {
  if (typeof document === 'undefined') return;
  const resolvedTitle = (title || '').trim() || DEFAULT_SOCIAL_TITLE;
  const resolvedDesc = (description || '').trim() || DEFAULT_SOCIAL_DESCRIPTION;

  document.title = resolvedTitle;

  const setMeta = (selector: string, content: string) => {
    const el = document.querySelector<HTMLMetaElement>(selector);
    if (el) el.setAttribute('content', content);
  };

  setMeta('meta[name="description"]', resolvedDesc);
  setMeta('meta[itemprop="name"]', resolvedTitle);
  setMeta('meta[itemprop="description"]', resolvedDesc);
  setMeta('meta[property="og:title"]', resolvedTitle);
  setMeta('meta[property="og:description"]', resolvedDesc);
  setMeta('meta[name="twitter:title"]', resolvedTitle);
  setMeta('meta[name="twitter:description"]', resolvedDesc);
}
