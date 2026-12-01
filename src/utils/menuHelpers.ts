import {
  DEFAULT_BRANCHES,
  type ItemStatus,
  type MenuCategory,
  type MenuItem,
  type StoreBranch,
} from '../data/defaultCatalog';

export const VALID_STATUSES: readonly ItemStatus[] = ['available', 'unavailable', 'soon'];

export interface StatusMeta {
  value: ItemStatus;
  label: string;
  badgeClass: string;
  selectClass: string;
}

export interface StoreHoursLabels {
  openHour: number;
  closeHour: number;
  shortRange: string;
  longRange: string;
  openLabel: string;
}

export interface WeightedPrices {
  quarter: string;
  half: string;
  kilo: string;
}

export interface CoverBookPage {
  type: 'cover';
  id: 'cover';
  tabId: 'cover';
  title: string;
  subtitle: string;
  pageNumber: number;
}

export interface CategoryBookPage {
  type: 'category';
  id: string;
  tabId: string;
  categoryId: string;
  title: string;
  subtitle: string;
  items: MenuItem[];
  partIndex: number;
  totalParts: number;
  totalCategoryItems: number;
  pageNumber: number;
}

export interface ContactBookPage {
  type: 'contact';
  id: 'contact';
  tabId: 'contact';
  title: string;
  subtitle: string;
  pageNumber: number;
}

export type BookPage = CoverBookPage | CategoryBookPage | ContactBookPage;

export interface DesktopSpread {
  type: 'single' | 'spread' | 'spread-end';
  pageIndices: number[];
}

export type FlipDirection = 'next' | 'prev';

export interface DesktopFlipPlan {
  kind: 'spread-to-spread' | 'cover-open' | 'cover-close' | 'single-to-single';
  direction: FlipDirection;
  fromSpreadIndex: number;
  toSpreadIndex: number;
}

export function normalizeItemStatus(item: Partial<MenuItem> | null | undefined): ItemStatus {
  if (!item) return 'available';
  if (item.status && VALID_STATUSES.includes(item.status)) {
    return item.status;
  }
  return item.available === false ? 'unavailable' : 'available';
}

export function getStatusMeta(status: ItemStatus): StatusMeta {
  if (status === 'unavailable') {
    return {
      value: 'unavailable',
      label: 'غير متاح',
      badgeClass: 'bg-red-600 text-white border border-red-300/60',
      selectClass: 'bg-red-100 text-red-800 border-red-300',
    };
  }
  if (status === 'soon') {
    return {
      value: 'soon',
      label: 'قريباً',
      badgeClass: 'bg-amber-500 text-white border border-amber-200/70',
      selectClass: 'bg-amber-50 text-amber-800 border-amber-300',
    };
  }
  return {
    value: 'available',
    label: 'متاح',
    badgeClass: 'bg-emerald-600 text-white border border-emerald-300/60',
    selectClass: 'bg-green-100 text-green-800 border-green-300',
  };
}

export function clampHour(value: unknown, fallback: number, allow24: boolean): number {
  const num = Number(value);
  const max = allow24 ? 24 : 23;
  if (!Number.isFinite(num)) return fallback;
  const rounded = Math.round(num);
  if (rounded < 0 || rounded > max) return fallback;
  return rounded;
}

export function formatHourShortAr(hour: number): string {
  const h = Number(hour);
  if (h === 24 || h === 0) return '12 م';
  if (h === 12) return '12 ظ';
  if (h < 12) return `${h} ص`;
  return `${h - 12} م`;
}

export function formatHourLongAr(hour: number): string {
  const h = Number(hour);
  if (h === 24 || h === 0) return '12 منتصف الليل';
  if (h === 12) return '12 ظهراً';
  if (h < 12) return `${h} صباحاً`;
  return `${h - 12} مساءً`;
}

export function isStoreOpenAt(currentHour: number, openHour: number, closeHour: number): boolean {
  const now = ((Math.floor(Number(currentHour) || 0) % 24) + 24) % 24;
  const open = clampHour(openHour, 9, false);
  const close = clampHour(closeHour, 24, true);

  if (open === close || (open === 0 && close === 24)) {
    return true;
  }
  if (close === 24) {
    return now >= open;
  }
  if (close > open) {
    return now >= open && now < close;
  }
  return now >= open || now < close;
}

export function getStoreHoursLabels(openHour: number, closeHour: number): StoreHoursLabels {
  const open = clampHour(openHour, 9, false);
  const close = clampHour(closeHour, 24, true);

  if (open === close || (open === 0 && close === 24)) {
    return {
      openHour: open,
      closeHour: close,
      shortRange: '24 ساعة',
      longRange: 'مفتوح يومياً على مدار 24 ساعة',
      openLabel: '24 ساعة',
    };
  }

  const openShort = formatHourShortAr(open);
  const closeShort = formatHourShortAr(close);
  const openLong = formatHourLongAr(open);
  const closeLong = formatHourLongAr(close);

  return {
    openHour: open,
    closeHour: close,
    shortRange: `${openShort} – ${closeShort}`,
    longRange: `يومياً من ${openLong} حتى ${closeLong}`,
    openLabel: openShort,
  };
}

export function reorderCategories(
  categories: MenuCategory[],
  index: number,
  direction: number,
): MenuCategory[] {
  const list = Array.isArray(categories) ? categories.slice() : [];
  const target = index + direction;
  if (index < 0 || index >= list.length || target < 0 || target >= list.length) {
    return list;
  }
  const tmp = list[index];
  list[index] = list[target];
  list[target] = tmp;
  return list;
}

export function createCategoryEntry(
  categories: MenuCategory[],
  payload: { name?: string; subtitle?: string; image?: string },
  fallbackImage = '__BUILTIN_CAT__',
): { ok: true; category: MenuCategory; categories: MenuCategory[] } | { ok: false; error: string; categories: MenuCategory[] } {
  const list = Array.isArray(categories) ? categories.slice() : [];
  const name = String(payload?.name || '').trim();
  if (!name) {
    return { ok: false, error: 'يرجى إدخال اسم القسم', categories: list };
  }
  const duplicate = list.some((c) => c.name.trim().toLowerCase() === name.toLowerCase());
  if (duplicate) {
    return { ok: false, error: 'يوجد قسم بنفس الاسم بالفعل', categories: list };
  }
  const baseSlug = `cat_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const subtitle = String(payload?.subtitle || '').trim() || `تشكيلة مميزة من ${name}`;
  const image = String(payload?.image || '').trim() || fallbackImage;

  const entry: MenuCategory = {
    id: baseSlug,
    name,
    subtitle,
    image,
  };
  list.push(entry);
  return { ok: true, category: entry, categories: list };
}

export function deleteCategoryEntry(
  categories: MenuCategory[],
  catId: string,
): { ok: true; categories: MenuCategory[] } | { ok: false; error: string; categories: MenuCategory[] } {
  const list = Array.isArray(categories) ? categories.slice() : [];
  if (list.length <= 1) {
    return { ok: false, error: 'لا يمكن حذف آخر قسم متبقٍ في المنيو', categories: list };
  }
  const exists = list.some((c) => c.id === catId);
  if (!exists) {
    return { ok: false, error: 'القسم غير موجود', categories: list };
  }
  return {
    ok: true,
    categories: list.filter((c) => c.id !== catId),
  };
}

function normalizeCakeNameForRank(name: string): string {
  return String(name || '')
    .trim()
    .toLowerCase()
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[×*xX]/g, 'x')
    .replace(/\s+/g, ' ');
}

export function getCakeDisplayRank(name: string): number {
  const n = normalizeCakeNameForRank(name);
  if (!n) return 999;
  if (/(?:^|\s|مقاس\s*)20(?:\s*سم|$|\s)/.test(n) && !/x/.test(n)) return 0;
  if (/(?:^|\s|مقاس\s*)22(?:\s*سم|$|\s)/.test(n) && !/x/.test(n)) return 1;
  if (/مدور[ةه]?\s*وسط/.test(n)) return 2;
  if (/مدور[ةه]?\s*كبير[ةه]?/.test(n)) return 3;
  if (/قلب\s*وسط/.test(n)) return 4;
  if (/قلب\s*كبير[ةه]?/.test(n)) return 5;
  if (/فادج/.test(n)) return 6;
  if (/25\s*x\s*25/.test(n)) return 7;
  if (/30\s*x\s*30/.test(n)) return 8;
  if (/(?:30\s*x\s*40|40\s*x\s*30)/.test(n)) return 9;
  if (/40\s*x\s*40/.test(n)) return 10;
  if (/(?:40\s*x\s*60|60\s*x\s*40)/.test(n)) return 11;
  return 999;
}

export function extractNumericItemOrder(id: string): number {
  const match = String(id || '').match(/(\d+)$/);
  return match ? Number(match[1]) : Number.MAX_SAFE_INTEGER;
}

function hasExplicitSortOrder(item: MenuItem): boolean {
  return (
    item.sortOrder !== undefined &&
    item.sortOrder !== null &&
    Number.isFinite(Number(item.sortOrder))
  );
}

export function sortMenuItemsDefault(
  items: MenuItem[],
  categories: MenuCategory[],
): MenuItem[] {
  const list = Array.isArray(items) ? items : [];
  const catOrder = new Map(
    (Array.isArray(categories) ? categories : []).map((c, idx) => [c.id, idx]),
  );

  return list
    .map((item, idx) => ({ item, idx }))
    .sort((a, b) => {
      const ai = catOrder.has(a.item.category) ? (catOrder.get(a.item.category) as number) : 999;
      const bi = catOrder.has(b.item.category) ? (catOrder.get(b.item.category) as number) : 999;
      if (ai !== bi) return ai - bi;

      const aHas = hasExplicitSortOrder(a.item);
      const bHas = hasExplicitSortOrder(b.item);
      if (aHas && bHas) {
        const diff = Number(a.item.sortOrder) - Number(b.item.sortOrder);
        if (diff !== 0) return diff;
      } else if (aHas !== bHas) {
        return aHas ? -1 : 1;
      }

      if (a.item.category === 'cakes' && b.item.category === 'cakes') {
        const ar = getCakeDisplayRank(a.item.name);
        const br = getCakeDisplayRank(b.item.name);
        if (ar !== br) return ar - br;
      }
      const an = extractNumericItemOrder(a.item.id);
      const bn = extractNumericItemOrder(b.item.id);
      if (an !== bn) return an - bn;
      return a.idx - b.idx;
    })
    .map((entry) => entry.item);
}

export function reorderItemInCategory(
  items: MenuItem[],
  categories: MenuCategory[],
  itemId: string,
  direction: number,
): { ok: boolean; items: MenuItem[]; movedItem?: MenuItem; newPosition?: number; totalInCategory?: number } {
  const list = Array.isArray(items) ? items.slice() : [];
  const target = list.find((i) => i && i.id === itemId);
  if (!target) {
    return { ok: false, items: list };
  }
  const catId = target.category;
  const catItems = sortMenuItemsDefault(
    list.filter((i) => i && i.category === catId),
    categories,
  );
  const idx = catItems.findIndex((i) => i.id === itemId);
  const newIdx = idx + Number(direction || 0);
  if (idx < 0 || newIdx < 0 || newIdx >= catItems.length) {
    return { ok: false, items: list };
  }
  const swapped = catItems.slice();
  const tmp = swapped[idx];
  swapped[idx] = swapped[newIdx];
  swapped[newIdx] = tmp;

  const orderById = new Map(swapped.map((item, pos) => [item.id, pos]));
  const updated = list.map((item) =>
    orderById.has(item.id) ? { ...item, sortOrder: orderById.get(item.id) } : item,
  );
  return {
    ok: true,
    items: sortMenuItemsDefault(updated, categories),
    movedItem: { ...tmp, sortOrder: newIdx },
    newPosition: newIdx + 1,
    totalInCategory: swapped.length,
  };
}

export function moveItemToPositionInCategory(
  items: MenuItem[],
  categories: MenuCategory[],
  itemId: string,
  targetPosition1Based: number,
): { ok: boolean; items: MenuItem[]; movedItem?: MenuItem; newPosition?: number; totalInCategory?: number } {
  const list = Array.isArray(items) ? items.slice() : [];
  const target = list.find((i) => i && i.id === itemId);
  if (!target) {
    return { ok: false, items: list };
  }
  const catId = target.category;
  const catItems = sortMenuItemsDefault(
    list.filter((i) => i && i.category === catId),
    categories,
  );
  const idx = catItems.findIndex((i) => i.id === itemId);
  if (idx < 0) {
    return { ok: false, items: list };
  }
  const parsed = Math.round(Number(targetPosition1Based));
  if (!Number.isFinite(parsed)) {
    return { ok: false, items: list };
  }
  const clampedIdx = Math.max(0, Math.min(catItems.length - 1, parsed - 1));
  if (clampedIdx === idx) {
    return { ok: false, items: list };
  }
  const reordered = catItems.slice();
  const [moved] = reordered.splice(idx, 1);
  reordered.splice(clampedIdx, 0, moved);

  const orderById = new Map(reordered.map((item, pos) => [item.id, pos]));
  const updated = list.map((item) =>
    orderById.has(item.id) ? { ...item, sortOrder: orderById.get(item.id) } : item,
  );
  return {
    ok: true,
    items: sortMenuItemsDefault(updated, categories),
    movedItem: { ...moved, sortOrder: clampedIdx },
    newPosition: clampedIdx + 1,
    totalInCategory: reordered.length,
  };
}

export function normalizeRedHearts(text: string): string {
  return String(text || '').replace(/\u2764(?!\uFE0F)/g, '\u2764\uFE0F');
}

export interface HeartSegment {
  type: 'red-heart' | 'text';
  value: string;
}

export function splitHeartEmojiSegments(text: string): HeartSegment[] {
  const raw = String(text || '');
  if (!raw) return [];
  const parts = raw.split(/(\u2764\uFE0F?(?!\u200D)|\u2665\uFE0F?(?!\u200D))/g);
  const segments: HeartSegment[] = [];
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    if (!part) continue;
    if (/^(?:\u2764|\u2665)\uFE0F?$/.test(part)) {
      segments.push({ type: 'red-heart', value: '\u2764\uFE0F' });
    } else {
      segments.push({ type: 'text', value: part });
    }
  }
  return segments;
}

export function formatCompactNumber(num: number): string {
  const rounded = Math.round((Number(num) || 0) * 100) / 100;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1).replace(/\.0$/, '');
}

export function computeWeightedPrices(price: number): WeightedPrices {
  const kilo = Math.max(1, Number(price) || 1);
  return {
    quarter: formatCompactNumber(kilo * 0.25),
    half: formatCompactNumber(kilo * 0.5),
    kilo: formatCompactNumber(kilo),
  };
}

export function clampItemsPerPage(val: unknown, fallback = 10): number {
  const n = Math.round(Number(val));
  if (!Number.isFinite(n) || n < 1) return fallback;
  return Math.max(1, Math.min(30, n));
}

export function sanitizeCategoryItemsPerPage(raw: unknown): Record<string, number> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const result: Record<string, number> = {};
  Object.entries(raw as Record<string, unknown>).forEach(([catId, count]) => {
    const cleanId = String(catId || '').trim();
    const num = Math.round(Number(count));
    if (cleanId && Number.isFinite(num) && num >= 1) {
      result[cleanId] = Math.max(1, Math.min(30, num));
    }
  });
  return result;
}

export function sanitizeBranches(raw: unknown): StoreBranch[] {
  if (!Array.isArray(raw)) {
    return DEFAULT_BRANCHES.map((b) => ({ ...b }));
  }
  const seen = new Set<string>();
  const cleaned: StoreBranch[] = [];
  raw.forEach((entry, idx) => {
    if (!entry || typeof entry !== 'object') return;
    const rec = entry as Record<string, unknown>;
    const name = String(rec.name || '').trim();
    const address = String(rec.address || '').trim();
    const badge = String(rec.badge || '').trim();
    const rawMapUrl = typeof rec.mapUrl === 'string' ? rec.mapUrl.trim() : '';
    if (!name && !address) return;
    let id = String(rec.id || '').trim() || `branch_${idx + 1}`;
    if (seen.has(id)) {
      id = `${id}_${idx + 1}`;
    }
    seen.add(id);
    const branch: StoreBranch = {
      id,
      badge,
      name: name || address,
      address,
    };
    if (/^https?:\/\//i.test(rawMapUrl)) {
      branch.mapUrl = rawMapUrl;
    }
    cleaned.push(branch);
  });
  return cleaned;
}

export function resolveBranchMapUrl(
  branch: Pick<StoreBranch, 'name' | 'address' | 'mapUrl'>,
): string {
  const custom = (branch.mapUrl || '').trim();
  if (/^https?:\/\//i.test(custom)) {
    return custom;
  }
  const query = (branch.address || branch.name || 'New Cookies').trim();
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

export function normalizeTelHref(phone: string): string {
  const cleaned = String(phone || '')
    .trim()
    .replace(/[^\d+]/g, '');
  return `tel:${cleaned || '01200051912'}`;
}

export function buildBookPages(
  categories: MenuCategory[],
  menuItems: MenuItem[],
  options?: {
    itemsPerPage?: number;
    categoryItemsPerPage?: Record<string, number>;
  },
): BookPage[] {
  const globalLimit = clampItemsPerPage(options?.itemsPerPage, 10);
  const perCategoryMap = sanitizeCategoryItemsPerPage(options?.categoryItemsPerPage);
  const cats = Array.isArray(categories) ? categories : [];
  const sorted = sortMenuItemsDefault(Array.isArray(menuItems) ? menuItems : [], cats);

  const pages: BookPage[] = [
    {
      type: 'cover',
      id: 'cover',
      tabId: 'cover',
      title: 'غلاف المنيو',
      subtitle: 'New Cookies .. Since 2017',
      pageNumber: 0,
    },
  ];

  let innerNum = 0;

  cats.forEach((cat) => {
    if (!cat || !cat.id) return;
    const catItems = sorted.filter((item) => item && item.category === cat.id);

    if (catItems.length === 0) {
      innerNum += 1;
      pages.push({
        type: 'category',
        id: `cat_${cat.id}_1`,
        tabId: cat.id,
        categoryId: cat.id,
        title: cat.name,
        subtitle: cat.subtitle || '',
        items: [],
        partIndex: 1,
        totalParts: 1,
        totalCategoryItems: 0,
        pageNumber: innerNum,
      });
      return;
    }

    const catLimit = perCategoryMap[cat.id]
      ? clampItemsPerPage(perCategoryMap[cat.id], globalLimit)
      : globalLimit;
    const numPages = Math.max(1, Math.ceil(catItems.length / catLimit));

    for (let p = 0; p < numPages; p++) {
      const chunk = catItems.slice(p * catLimit, (p + 1) * catLimit);
      if (!chunk.length) continue;
      innerNum += 1;
      pages.push({
        type: 'category',
        id: `cat_${cat.id}_${p + 1}`,
        tabId: cat.id,
        categoryId: cat.id,
        title: cat.name,
        subtitle: cat.subtitle || '',
        items: chunk,
        partIndex: p + 1,
        totalParts: numPages,
        totalCategoryItems: catItems.length,
        pageNumber: innerNum,
      });
    }
  });

  pages.push({
    type: 'contact',
    id: 'contact',
    tabId: 'contact',
    title: 'الفروع والتواصل',
    subtitle: 'أرقام الطلب والعناوين والفروع',
    pageNumber: innerNum + 1,
  });

  return pages;
}

export function buildDesktopSpreads(pages: BookPage[]): DesktopSpread[] {
  const list = Array.isArray(pages) ? pages : [];
  if (list.length === 0) return [];
  if (list.length === 1) return [{ type: 'single', pageIndices: [0] }];

  const spreads: DesktopSpread[] = [{ type: 'single', pageIndices: [0] }];
  const lastIdx = list.length - 1;

  for (let i = 1; i < lastIdx; i += 2) {
    if (i + 1 < lastIdx) {
      spreads.push({ type: 'spread', pageIndices: [i, i + 1] });
    } else {
      spreads.push({ type: 'spread-end', pageIndices: [i] });
    }
  }

  spreads.push({ type: 'single', pageIndices: [lastIdx] });
  return spreads;
}

export function findPageIndexForTab(pages: BookPage[], tabId: string): number {
  const list = Array.isArray(pages) ? pages : [];
  const idx = list.findIndex((p) => p && p.tabId === tabId);
  return idx >= 0 ? idx : 0;
}

export function findSpreadIndexForPage(spreads: DesktopSpread[], pageIndex: number): number {
  const list = Array.isArray(spreads) ? spreads : [];
  const idx = list.findIndex(
    (s) => s && Array.isArray(s.pageIndices) && s.pageIndices.includes(pageIndex),
  );
  return idx >= 0 ? idx : 0;
}

export function findPageIndexForItem(pages: BookPage[], itemId: string): number {
  return pages.findIndex(
    (p) => p.type === 'category' && p.items.some((item) => item.id === itemId),
  );
}

/**
 * Classifies a desktop spread transition so the 3D book animation engine chooses
 * the right physical choreography:
 * - spread-to-spread: full two-sided leaf flipping over the central spine
 * - cover-open: single cover opening into a 2-page spread
 * - cover-close: 2-page spread closing into front or back cover
 * - single-to-single: direct cover-to-back-cover flip
 */
export function planDesktopFlip(
  spreads: DesktopSpread[],
  fromSpreadIndex: number,
  toSpreadIndex: number,
): DesktopFlipPlan | null {
  if (
    fromSpreadIndex === toSpreadIndex ||
    fromSpreadIndex < 0 ||
    toSpreadIndex < 0 ||
    fromSpreadIndex >= spreads.length ||
    toSpreadIndex >= spreads.length
  ) {
    return null;
  }

  const fromSpread = spreads[fromSpreadIndex];
  const toSpread = spreads[toSpreadIndex];
  const direction: FlipDirection = toSpreadIndex > fromSpreadIndex ? 'next' : 'prev';

  const fromIsSingle = fromSpread.type === 'single';
  const toIsSingle = toSpread.type === 'single';

  let kind: DesktopFlipPlan['kind'];
  if (!fromIsSingle && !toIsSingle) {
    kind = 'spread-to-spread';
  } else if (fromIsSingle && !toIsSingle) {
    kind = 'cover-open';
  } else if (!fromIsSingle && toIsSingle) {
    kind = 'cover-close';
  } else {
    kind = 'single-to-single';
  }

  return {
    kind,
    direction,
    fromSpreadIndex,
    toSpreadIndex,
  };
}

export function applyBulkPricePercentage(
  items: MenuItem[],
  categoryId: string,
  percentage: number,
): { updatedItems: MenuItem[]; changedCount: number } {
  let changedCount = 0;
  const updatedItems = items.map((m) => {
    if (categoryId === 'all' || m.category === categoryId) {
      changedCount += 1;
      const rounded = Math.max(5, Math.round((Number(m.price) * (1 + percentage / 100)) / 5) * 5);
      return { ...m, price: rounded };
    }
    return m;
  });
  return { updatedItems, changedCount };
}

export function updateCategoryEntry(
  categories: MenuCategory[],
  categoryId: string,
  patch: { name?: string; subtitle?: string },
): { ok: true; categories: MenuCategory[]; category: MenuCategory } | { ok: false; error: string } {
  const idx = categories.findIndex((c) => c.id === categoryId);
  if (idx < 0) {
    return { ok: false, error: 'القسم غير موجود.' };
  }

  const current = categories[idx];
  const nextName =
    patch.name !== undefined ? String(patch.name).trim() : current.name;
  if (!nextName) {
    return { ok: false, error: 'يرجى إدخال اسم القسم.' };
  }

  const duplicate = categories.some(
    (c) => c.id !== categoryId && c.name.trim().toLowerCase() === nextName.toLowerCase(),
  );
  if (duplicate) {
    return { ok: false, error: 'يوجد قسم آخر بنفس الاسم.' };
  }

  const nextSubtitle =
    patch.subtitle !== undefined ? String(patch.subtitle).trim() : current.subtitle;

  const updatedCat: MenuCategory = {
    ...current,
    name: nextName,
    subtitle: nextSubtitle,
  };

  const nextCategories = categories.map((c) => (c.id === categoryId ? updatedCat : c));
  return { ok: true, categories: nextCategories, category: updatedCat };
}

export function updateMenuItemEntry(
  items: MenuItem[],
  categories: MenuCategory[],
  itemId: string,
  patch: { name?: string; category?: string; isByWeight?: boolean },
):
  | { ok: true; items: MenuItem[]; item: MenuItem; categoryChanged: boolean }
  | { ok: false; error: string } {
  const idx = items.findIndex((i) => i.id === itemId);
  if (idx < 0) {
    return { ok: false, error: 'الصنف غير موجود.' };
  }

  const current = items[idx];
  const nextName =
    patch.name !== undefined ? String(patch.name).trim() : current.name;
  if (!nextName) {
    return { ok: false, error: 'يرجى إدخال اسم الصنف.' };
  }

  const validCatIds = new Set(categories.map((c) => c.id));
  const nextCategory =
    patch.category !== undefined && validCatIds.has(patch.category)
      ? patch.category
      : current.category;
  const categoryChanged = nextCategory !== current.category;

  const updatedItem: MenuItem = {
    ...current,
    name: nextName,
    category: nextCategory,
    isByWeight: patch.isByWeight !== undefined ? Boolean(patch.isByWeight) : current.isByWeight,
  };

  if (categoryChanged) {
    const targetCount = items.filter((i) => i.category === nextCategory).length;
    updatedItem.sortOrder = targetCount + 1;
  }

  const rawUpdated = items.map((i) => (i.id === itemId ? updatedItem : i));
  const sorted = categoryChanged ? sortMenuItemsDefault(rawUpdated, categories) : rawUpdated;
  return { ok: true, items: sorted, item: updatedItem, categoryChanged };
}

export function sanitizeBrandLogoUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^https?:\/\/\S+$/i.test(trimmed)) return trimmed;
  if (/^\/(?!\/)[^\s"'<>]+$/.test(trimmed)) return trimmed;
  if (/^data:image\/(png|jpe?g|webp|gif);base64,[a-z0-9+/=\s]+$/i.test(trimmed)) {
    return trimmed;
  }
  return '';
}

