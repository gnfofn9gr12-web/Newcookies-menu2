import type { IncomingMessage, ServerResponse } from 'node:http';

const FIREBASE_LOGO_URL =
  'https://new-cookies-default-rtdb.europe-west1.firebasedatabase.app/newCookiesData/storeSettings/brandLogoUrl.json';

export default async function handler(_req: IncomingMessage, res: ServerResponse): Promise<void> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2500);
  try {
    const response = await fetch(FIREBASE_LOGO_URL, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    if (response.ok) {
      const raw = (await response.json()) as unknown;
      if (typeof raw === 'string') {
        const trimmed = raw.trim();
        const dataMatch = trimmed.match(/^data:image\/(png|jpe?g|webp|gif);base64,([a-z0-9+/=\s]+)$/i);
        if (dataMatch) {
          const ext = dataMatch[1].toLowerCase();
          const mime = ext === 'jpg' ? 'image/jpeg' : `image/${ext}`;
          const buf = Buffer.from(dataMatch[2].replace(/\s+/g, ''), 'base64');
          res.statusCode = 200;
          res.setHeader('Content-Type', mime);
          res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=300');
          res.end(buf);
          return;
        }
        if (/^https?:\/\/\S+$/i.test(trimmed)) {
          res.statusCode = 302;
          res.setHeader('Location', trimmed);
          res.end();
          return;
        }
      }
    }
  } catch {
    // Fall through to default logo
  } finally {
    clearTimeout(timer);
  }

  res.statusCode = 302;
  res.setHeader('Location', '/og-logo.jpg?v=2');
  res.end();
}
