import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_CATEGORIES, buildDefaultBookMenu } from '../data/defaultCatalog.ts';
import {
  applyBulkPricePercentage,
  buildBookPages,
  buildDesktopSpreads,
  clampItemsPerPage,
  computeWeightedPrices,
  createCategoryEntry,
  deleteCategoryEntry,
  findPageIndexForItem,
  findPageIndexForTab,
  findSpreadIndexForPage,
  getStoreHoursLabels,
  isStoreOpenAt,
  moveItemToPositionInCategory,
  normalizeItemStatus,
  normalizeTelHref,
  planDesktopFlip,
  reorderCategories,
  reorderItemInCategory,
  resolveBranchMapUrl,
  sanitizeBranches,
  sanitizeBrandLogoUrl,
  splitHeartEmojiSegments,
  updateCategoryEntry,
  updateMenuItemEntry,
} from './menuHelpers.ts';

test('buildBookPages paginates full catalog with cover, categories, and contact back cover', () => {
  const items = buildDefaultBookMenu();
  const pages = buildBookPages(DEFAULT_CATEGORIES, items, { itemsPerPage: 12 });

  assert.equal(pages[0].type, 'cover');
  assert.equal(pages[pages.length - 1].type, 'contact');
  // 119 items across 6 categories (including empty chocolate category placeholder page)
  assert.equal(items.length, 119);
  const chocolatePage = pages.find((p) => p.type === 'category' && p.categoryId === 'chocolate');
  assert.ok(chocolatePage && chocolatePage.type === 'category');
  assert.equal(chocolatePage.items.length, 0);

  // Every item from default catalog appears exactly once
  const renderedIds = new Set<string>();
  for (const p of pages) {
    if (p.type === 'category') {
      for (const item of p.items) {
        assert.ok(!renderedIds.has(item.id), `Duplicate item ${item.id}`);
        renderedIds.add(item.id);
      }
    }
  }
  assert.equal(renderedIds.size, items.length);
});

test('buildBookPages strictly respects custom global and per-category itemsPerPage', () => {
  const items = buildDefaultBookMenu();

  // Clamping edge cases
  assert.equal(clampItemsPerPage(0, 10), 10);
  assert.equal(clampItemsPerPage(-5, 10), 10);
  assert.equal(clampItemsPerPage(1), 1);
  assert.equal(clampItemsPerPage(50), 30);

  // Global itemsPerPage = 6 -> bakery (8 items) splits into 6 + 2
  const pagesGlobal6 = buildBookPages(DEFAULT_CATEGORIES, items, { itemsPerPage: 6 });
  const bakeryPages = pagesGlobal6.filter(
    (p): p is Extract<typeof p, { type: 'category' }> =>
      p.type === 'category' && p.categoryId === 'bakery',
  );
  assert.equal(bakeryPages.length, 2);
  assert.equal(bakeryPages[0].items.length, 6);
  assert.equal(bakeryPages[1].items.length, 2);

  // Per-category override: bakery = 8 (1 page) while global = 6 -> oriental still uses 6
  const pagesWithOverride = buildBookPages(DEFAULT_CATEGORIES, items, {
    itemsPerPage: 6,
    categoryItemsPerPage: { bakery: 8 },
  });
  const bakeryOverridePages = pagesWithOverride.filter(
    (p): p is Extract<typeof p, { type: 'category' }> =>
      p.type === 'category' && p.categoryId === 'bakery',
  );
  const orientalPages = pagesWithOverride.filter(
    (p): p is Extract<typeof p, { type: 'category' }> =>
      p.type === 'category' && p.categoryId === 'oriental',
  );
  assert.equal(bakeryOverridePages.length, 1);
  assert.equal(bakeryOverridePages[0].items.length, 8);
  assert.equal(orientalPages[0].items.length, 6);
});

test('buildDesktopSpreads groups inner pages into 2-page spreads with single covers', () => {
  const items = buildDefaultBookMenu();
  const pages = buildBookPages(DEFAULT_CATEGORIES, items, { itemsPerPage: 12 });
  const spreads = buildDesktopSpreads(pages);

  assert.equal(spreads[0].type, 'single');
  assert.deepEqual(spreads[0].pageIndices, [0]);
  assert.equal(spreads[spreads.length - 1].type, 'single');
  assert.deepEqual(spreads[spreads.length - 1].pageIndices, [pages.length - 1]);

  // Every page index maps back to a valid spread
  for (let i = 0; i < pages.length; i++) {
    const sIdx = findSpreadIndexForPage(spreads, i);
    assert.ok(spreads[sIdx].pageIndices.includes(i));
  }
});

test('planDesktopFlip classifies cover-open, spread-to-spread, and cover-close transitions', () => {
  const pages = buildBookPages(DEFAULT_CATEGORIES, buildDefaultBookMenu(), { itemsPerPage: 12 });
  const spreads = buildDesktopSpreads(pages);

  const openPlan = planDesktopFlip(spreads, 0, 1);
  assert.deepEqual(openPlan, {
    kind: 'cover-open',
    direction: 'next',
    fromSpreadIndex: 0,
    toSpreadIndex: 1,
  });

  const nextSpreadPlan = planDesktopFlip(spreads, 1, 2);
  assert.deepEqual(nextSpreadPlan, {
    kind: 'spread-to-spread',
    direction: 'next',
    fromSpreadIndex: 1,
    toSpreadIndex: 2,
  });

  const prevSpreadPlan = planDesktopFlip(spreads, 2, 1);
  assert.deepEqual(prevSpreadPlan, {
    kind: 'spread-to-spread',
    direction: 'prev',
    fromSpreadIndex: 2,
    toSpreadIndex: 1,
  });

  const closePlan = planDesktopFlip(spreads, spreads.length - 2, spreads.length - 1);
  assert.deepEqual(closePlan, {
    kind: 'cover-close',
    direction: 'next',
    fromSpreadIndex: spreads.length - 2,
    toSpreadIndex: spreads.length - 1,
  });

  assert.equal(planDesktopFlip(spreads, 1, 1), null);
});

test('tab and item lookups locate exact pages', () => {
  const items = buildDefaultBookMenu();
  const pages = buildBookPages(DEFAULT_CATEGORIES, items, { itemsPerPage: 12 });

  const cakesPageIdx = findPageIndexForTab(pages, 'cakes');
  assert.ok(cakesPageIdx > 0);
  assert.equal(pages[cakesPageIdx].tabId, 'cakes');

  const kunafa = items.find((i) => i.name.includes('كنافة بستاشيو'));
  assert.ok(kunafa);
  const kunafaPageIdx = findPageIndexForItem(pages, kunafa.id);
  assert.ok(kunafaPageIdx > 0);
  const foundPage = pages[kunafaPageIdx];
  assert.equal(foundPage.type, 'category');
  assert.ok(foundPage.items.some((i) => i.id === kunafa.id));
});

test('computeWeightedPrices calculates quarter, half, and kilo cleanly', () => {
  assert.deepEqual(computeWeightedPrices(200), {
    quarter: '50',
    half: '100',
    kilo: '200',
  });
  assert.deepEqual(computeWeightedPrices(130), {
    quarter: '32.5',
    half: '65',
    kilo: '130',
  });
});

test('store hours open/close calculation handles daytime, midnight, 24h, and overnight', () => {
  assert.equal(isStoreOpenAt(14, 9, 24), true);
  assert.equal(isStoreOpenAt(8, 9, 24), false);
  assert.equal(isStoreOpenAt(1, 9, 2), true);
  assert.equal(isStoreOpenAt(4, 9, 2), false);
  assert.equal(isStoreOpenAt(3, 0, 24), true);

  const labels = getStoreHoursLabels(9, 24);
  assert.equal(labels.shortRange, '9 ص – 12 م');
  assert.equal(getStoreHoursLabels(0, 24).shortRange, '24 ساعة');
});

test('category CRUD, item reordering, status normalization, and bulk pricing work deterministically', () => {
  const reorderedCats = reorderCategories(DEFAULT_CATEGORIES, 0, 1);
  assert.equal(reorderedCats[0].id, 'oriental');
  assert.equal(reorderedCats[1].id, 'bakery');

  const created = createCategoryEntry(DEFAULT_CATEGORIES, { name: 'مشروبات' });
  assert.equal(created.ok, true);
  if (created.ok) {
    const dup = createCategoryEntry(created.categories, { name: 'مشروبات' });
    assert.equal(dup.ok, false);

    const edited = updateCategoryEntry(created.categories, created.category.id, {
      name: 'مشروبات باردة',
      subtitle: 'عصائر طازجة وميلك شيك',
    });
    assert.equal(edited.ok, true);
    if (edited.ok) {
      assert.equal(edited.category.name, 'مشروبات باردة');
      assert.equal(edited.category.subtitle, 'عصائر طازجة وميلك شيك');

      const clearedSub = updateCategoryEntry(edited.categories, edited.category.id, {
        subtitle: '',
      });
      assert.equal(clearedSub.ok, true);
      if (clearedSub.ok) {
        assert.equal(clearedSub.category.subtitle, '');
      }
    }

    const deleted = deleteCategoryEntry(created.categories, created.category.id);
    assert.equal(deleted.ok, true);
  }

  const items = buildDefaultBookMenu();
  const movedDown = reorderItemInCategory(items, DEFAULT_CATEGORIES, 'item_1', 1);
  assert.equal(movedDown.ok, true);
  assert.equal(movedDown.newPosition, 2);

  const jumped = moveItemToPositionInCategory(items, DEFAULT_CATEGORIES, 'item_1', 4);
  assert.equal(jumped.ok, true);
  assert.equal(jumped.newPosition, 4);

  assert.equal(normalizeItemStatus({ available: false }), 'unavailable');
  assert.equal(normalizeItemStatus({ status: 'soon' }), 'soon');

  const bulk = applyBulkPricePercentage(items, 'bakery', 10);
  assert.equal(bulk.changedCount, 8);
  const firstBakery = bulk.updatedItems.find((i) => i.id === 'item_1');
  assert.ok(firstBakery && firstBakery.price === 20); // 20 * 1.1 = 22 -> rounded to nearest 5 = 20

  const segments = splitHeartEmojiSegments('أهلاً ❤️ بكم');
  assert.equal(segments.length, 3);
  assert.equal(segments[1].type, 'red-heart');
});

test('branch sanitization, Google Maps URL resolution, and tel href normalization work safely', () => {
  const fallback = sanitizeBranches(undefined);
  assert.equal(fallback.length, 2);
  assert.equal(fallback[0].name, 'المحمودية');

  const custom = sanitizeBranches([
    {
      id: 'b1',
      badge: 'فرع جديد',
      name: 'دمنهور',
      address: 'شارع الجمهورية - دمنهور',
      mapUrl: 'javascript:alert(1)',
    },
    { id: 'empty', badge: '', name: '   ', address: '' },
  ]);
  assert.equal(custom.length, 1);
  assert.equal(custom[0].mapUrl, undefined);

  const generatedMap = resolveBranchMapUrl(custom[0]);
  assert.ok(generatedMap.startsWith('https://www.google.com/maps/search/?api=1&query='));
  assert.ok(generatedMap.includes(encodeURIComponent('شارع الجمهورية - دمنهور')));

  assert.equal(
    resolveBranchMapUrl({
      name: 'فرع',
      address: 'عنوان',
      mapUrl: 'https://maps.app.goo.gl/example',
    }),
    'https://maps.app.goo.gl/example',
  );

  assert.equal(normalizeTelHref('012 0005-1912'), 'tel:01200051912');
  assert.equal(normalizeTelHref('+20 100 123 4567'), 'tel:+201001234567');

  const items = buildDefaultBookMenu();
  const badRename = updateMenuItemEntry(items, DEFAULT_CATEGORIES, 'item_1', { name: '   ' });
  assert.equal(badRename.ok, false);

  const renamed = updateMenuItemEntry(items, DEFAULT_CATEGORIES, 'item_1', {
    name: 'ميني بوكس فاخر',
    isByWeight: true,
  });
  assert.equal(renamed.ok, true);
  if (renamed.ok) {
    assert.equal(renamed.categoryChanged, false);
    assert.equal(renamed.item.name, 'ميني بوكس فاخر');
    assert.equal(renamed.item.isByWeight, true);
  }

  const movedCat = updateMenuItemEntry(items, DEFAULT_CATEGORIES, 'item_1', {
    name: 'ميني بوكس شوكولاتة',
    category: 'chocolate',
  });
  assert.equal(movedCat.ok, true);
  if (movedCat.ok) {
    assert.equal(movedCat.categoryChanged, true);
    assert.equal(movedCat.item.category, 'chocolate');
  }

  assert.equal(sanitizeBrandLogoUrl('https://example.com/logo.png'), 'https://example.com/logo.png');
  assert.equal(sanitizeBrandLogoUrl('/brand-logo.png'), '/brand-logo.png');
  assert.equal(
    sanitizeBrandLogoUrl('data:image/webp;base64,UklGRh4AAABXRUJQ'),
    'data:image/webp;base64,UklGRh4AAABXRUJQ',
  );
  assert.equal(sanitizeBrandLogoUrl('javascript:alert(1)'), '');
  assert.equal(sanitizeBrandLogoUrl('data:text/html;base64,PHNjcmlwdD4='), '');
});
