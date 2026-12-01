import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  DEFAULT_PUBLIC_SITE_URL,
  applySocialMetaToHtml,
  escapeHtmlAttr,
  normalizeShareOrigin,
} from './socialMeta';

const indexHtml = fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf8');

test('applySocialMetaToHtml replaces title, description, OG, Twitter, itemprop, and JSON-LD', () => {
  const customTitle = 'نيو كوكيز — عروض رمضان والعيد';
  const customDesc = 'اطلب أشهى الحلويات الشرقية والغربية والمخبوزات الطازجة الآن!';

  const result = applySocialMetaToHtml(indexHtml, {
    origin: 'https://newcookies-menu2.vercel.app',
    title: customTitle,
    description: customDesc,
  });

  assert.ok(result.includes(`<title>${customTitle}</title>`));
  assert.ok(result.includes(`property="og:title" content="${customTitle}"`));
  assert.ok(result.includes(`property="og:description"`));
  assert.ok(result.includes(`content="${customDesc}"`));
  assert.ok(result.includes(`name="twitter:title" content="${customTitle}"`));
  assert.ok(result.includes(`itemprop="name" content="${customTitle}"`));
  assert.ok(result.includes(`content="https://newcookies-menu2.vercel.app/og-share.jpg?v=2"`));
  assert.ok(result.includes(`content="https://newcookies-menu2.vercel.app/og-logo.jpg?v=2"`));
  assert.ok(!result.includes('%APP_PUBLIC_URL%'));

  const customLogoResult = applySocialMetaToHtml(indexHtml, {
    origin: 'https://newcookies-menu2.vercel.app',
    title: customTitle,
    description: customDesc,
    shareImageUrl: 'https://newcookies-menu2.vercel.app/api/logo?v=abc123',
    logoImageUrl: 'https://newcookies-menu2.vercel.app/api/logo?v=abc123',
  });
  assert.ok(
    customLogoResult.includes(`content="https://newcookies-menu2.vercel.app/api/logo?v=abc123"`),
  );
});

test('applySocialMetaToHtml safely escapes HTML/quote characters and handles $ replacements', () => {
  const maliciousTitle = 'New "Cookies" <script> & $1';
  const maliciousDesc = 'عرض خاص "50%" <tag> & $$';

  const result = applySocialMetaToHtml(indexHtml, {
    origin: 'https://newcookies-menu2.vercel.app/',
    title: maliciousTitle,
    description: maliciousDesc,
  });

  assert.ok(result.includes(escapeHtmlAttr(maliciousTitle)));
  assert.ok(result.includes(escapeHtmlAttr(maliciousDesc)));
  assert.ok(!result.includes('<script> &'));
  assert.ok(result.includes('https://newcookies-menu2.vercel.app/og-share.jpg?v=2'));
});

test('normalizeShareOrigin falls back to Vercel production URL and maps ais-dev to ais-pre', () => {
  assert.equal(normalizeShareOrigin(''), DEFAULT_PUBLIC_SITE_URL);
  assert.equal(normalizeShareOrigin('MY_APP_URL'), DEFAULT_PUBLIC_SITE_URL);
  assert.equal(
    normalizeShareOrigin('https://ais-dev-abc.run.app/'),
    'https://ais-pre-abc.run.app',
  );
  assert.equal(
    normalizeShareOrigin('https://newcookies-menu2.vercel.app/'),
    'https://newcookies-menu2.vercel.app',
  );
});
