import { getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  browserLocalPersistence,
  browserSessionPersistence,
  EmailAuthProvider,
  getAuth,
  initializeAuth,
  inMemoryPersistence,
  onAuthStateChanged,
  reauthenticateWithCredential,
  signInWithEmailAndPassword,
  signOut,
  updatePassword,
  type Auth,
  type User,
} from 'firebase/auth';
import {
  getDatabase,
  onValue,
  ref,
  set,
  update,
  type Database,
  type Unsubscribe,
} from 'firebase/database';
import {
  DEFAULT_CATEGORIES,
  DEFAULT_CONTACT_PHONE,
  DEFAULT_HERO_DESCRIPTION,
  DEFAULT_SHARE_DESCRIPTION,
  DEFAULT_SHARE_TITLE,
  DEFAULT_STORE_SETTINGS,
  buildDefaultBookMenu,
  type MenuCategory,
  type MenuItem,
  type StoreSettings,
} from '../data/defaultCatalog';
import {
  clampHour,
  clampItemsPerPage,
  normalizeItemStatus,
  sanitizeBranches,
  sanitizeBrandLogoUrl,
  sanitizeCategoryItemsPerPage,
  sortMenuItemsDefault,
} from './menuHelpers';

/* =====================================================================
   SHARED FIREBASE CONFIG & CONSTANTS (EXACT MATCH WITH ORIGINAL HTML)
   ===================================================================== */
export const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyD8kXhnjZgD13SzyHrTe9OBuW4Uiugnrm0',
  authDomain: 'new-cookies.firebaseapp.com',
  databaseURL: 'https://new-cookies-default-rtdb.europe-west1.firebasedatabase.app',
  projectId: 'new-cookies',
  storageBucket: 'new-cookies.firebasestorage.app',
  messagingSenderId: '267272386294',
  appId: '1:267272386294:web:b8f3fa3d44448556e3ded7',
  measurementId: 'G-PMR2YCC2RT',
} as const;

export const STORAGE_KEY_DATA = 'new_cookies_store_v7';
export const STORAGE_KEY_SETTINGS = 'new_cookies_settings_v7';
export const STORAGE_KEY_ADMIN_HASH = 'new_cookies_admin_hash_v7';
export const DEFAULT_ADMIN_PASSWORD_HASH =
  '46e67c525617663b392a53c0e94ba79e62db62a851fb175ae87756d4e73c9718';

export interface FirebaseConnectionState {
  ready: boolean;
  readyText: string;
  connected: boolean;
  statusText: string;
  user: User | null;
}

let fbApp: FirebaseApp | null = null;
let fbDb: Database | null = null;
let fbAuth: Auth | null = null;

function withTimeout<T>(promise: Promise<T>, ms: number, timeoutCode = 'auth/timeout'): Promise<T> {
  let timerId: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timerId = setTimeout(() => {
      const err = new Error('Operation timed out') as Error & { code?: string };
      err.code = timeoutCode;
      reject(err);
    }, ms);
  });
  return Promise.race([promise, timeoutPromise]).finally(() => {
    if (timerId !== undefined) clearTimeout(timerId);
  });
}

function sha256Fallback(ascii: string): string {
  function rightRotate(v: number, a: number) {
    return (v >>> a) | (v << (32 - a));
  }
  const maxWord = Math.pow(2, 32);
  let result = '';
  const words: number[] = [];
  const asciiBitLength = ascii.length * 8;
  const hash: number[] = [];
  const k: number[] = [];
  let primeCounter = 0;
  const isComposite: Record<number, number> = {};

  for (let candidate = 2; primeCounter < 64; candidate++) {
    if (!isComposite[candidate]) {
      for (let i = 0; i < 313; i += candidate) isComposite[i] = candidate;
      hash[primeCounter] = (Math.pow(candidate, 0.5) * maxWord) | 0;
      k[primeCounter++] = (Math.pow(candidate, 1 / 3) * maxWord) | 0;
    }
  }
  let input = ascii + '\x80';
  while ((input.length % 64) - 56) input += '\x00';
  for (let i = 0; i < input.length; i++) {
    const j = input.charCodeAt(i);
    if (j >> 8) return '';
    words[i >> 2] |= j << (((3 - i) % 4) * 8);
  }
  words[words.length] = (asciiBitLength / maxWord) | 0;
  words[words.length] = asciiBitLength;

  for (let j = 0; j < words.length; ) {
    const w = words.slice(j, (j += 16));
    const oldHash = hash.slice(0);
    for (let i = 0; i < 64; i++) {
      const w15 = w[i - 15];
      const w2 = w[i - 2];
      const a = hash[0];
      const e = hash[4];
      const temp1 =
        hash[7] +
        (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25)) +
        ((e & hash[5]) ^ (~e & hash[6])) +
        k[i] +
        (w[i] =
          i < 16
            ? w[i]
            : (w[i - 16] +
                (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3)) +
                w[i - 7] +
                (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))) |
              0);
      const temp2 =
        (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22)) +
        ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));
      hash.unshift((temp1 + temp2) | 0);
      hash[4] = (hash[4] + temp1) | 0;
      hash.pop();
    }
    for (let i = 0; i < 8; i++) hash[i] = (hash[i] + oldHash[i]) | 0;
  }
  for (let i = 0; i < 8; i++) {
    for (let j = 3; j + 1; j--) {
      const b = (hash[i] >> (j * 8)) & 255;
      result += (b < 16 ? '0' : '') + b.toString(16);
    }
  }
  return result;
}

export async function hashPassword(str: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle && typeof TextEncoder !== 'undefined') {
    try {
      const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
      return Array.from(new Uint8Array(buf))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    } catch {
      return sha256Fallback(str);
    }
  }
  return sha256Fallback(str);
}

export function hydrateCategories(rawCats: unknown): MenuCategory[] {
  if (!Array.isArray(rawCats) || rawCats.length === 0) {
    return DEFAULT_CATEGORIES.map((c) => ({ ...c }));
  }
  const seen = new Set<string>();
  const cleaned: MenuCategory[] = [];
  rawCats.forEach((c) => {
    if (!c || typeof c !== 'object') return;
    const rec = c as Record<string, unknown>;
    const id = String(rec.id || '').trim();
    const name = String(rec.name || '').trim();
    if (!id || !name || seen.has(id)) return;
    seen.add(id);
    cleaned.push({
      id,
      name,
      subtitle:
        typeof rec.subtitle === 'string'
          ? rec.subtitle.trim()
          : `تشكيلة مميزة من ${name}`,
      // Preserve original image field verbatim so shared RTDB never loses custom images
      image:
        typeof rec.image === 'string' && rec.image.trim() ? rec.image.trim() : '__BUILTIN_CAT__',
    });
  });
  return cleaned.length ? cleaned : DEFAULT_CATEGORIES.map((c) => ({ ...c }));
}

export function hydrateMenuItems(rawItems: unknown, categories: MenuCategory[]): MenuItem[] {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    return sortMenuItemsDefault(buildDefaultBookMenu(), categories);
  }
  const catMap = new Set(categories.map((c) => c.id));
  const fallbackCat = categories[0]?.id || 'oriental';

  const hydrated: MenuItem[] = [];
  rawItems.forEach((raw) => {
    if (!raw || typeof raw !== 'object') return;
    const rec = raw as Record<string, unknown>;
    const name = String(rec.name || '').trim();
    if (!name) return;
    const rawCat = String(rec.category || '');
    const resolvedCat = catMap.has(rawCat) ? rawCat : fallbackCat;
    const normalizedStatus = normalizeItemStatus({
      status: rec.status as MenuItem['status'],
      available: rec.available as boolean | undefined,
    });
    const item: MenuItem = {
      id: String(rec.id || `item_${Math.random().toString(36).slice(2, 8)}`),
      name,
      category: resolvedCat,
      price: Math.max(1, Number(rec.price) || 1),
      isByWeight: Boolean(rec.isByWeight),
      bestseller: Boolean(rec.bestseller),
      status: normalizedStatus,
      available: normalizedStatus === 'available',
      // Preserve original image field verbatim for shared RTDB
      image: typeof rec.image === 'string' && rec.image.trim() ? rec.image.trim() : '__BUILTIN__',
    };
    if (
      rec.sortOrder !== undefined &&
      rec.sortOrder !== null &&
      rec.sortOrder !== '' &&
      Number.isFinite(Number(rec.sortOrder))
    ) {
      item.sortOrder = Number(rec.sortOrder);
    }
    hydrated.push(item);
  });

  return hydrated.length
    ? sortMenuItemsDefault(hydrated, categories)
    : sortMenuItemsDefault(buildDefaultBookMenu(), categories);
}

export function mergeSettingsPatch(base: StoreSettings, patch: unknown): StoreSettings {
  if (!patch || typeof patch !== 'object') return base;
  const rec = patch as Record<string, unknown>;
  const nextCategoryPerPage =
    rec.categoryItemsPerPage !== undefined
      ? sanitizeCategoryItemsPerPage(rec.categoryItemsPerPage)
      : sanitizeCategoryItemsPerPage(base.categoryItemsPerPage);

  return {
    announcementText:
      typeof rec.announcementText === 'string' ? rec.announcementText : base.announcementText,
    announcementHidden:
      typeof rec.announcementHidden === 'boolean'
        ? rec.announcementHidden
        : base.announcementHidden,
    heroDescription:
      typeof rec.heroDescription === 'string' && rec.heroDescription.trim()
        ? rec.heroDescription.trim()
        : base.heroDescription || DEFAULT_HERO_DESCRIPTION,
    headerSubtitle:
      typeof rec.headerSubtitle === 'string' ? rec.headerSubtitle : base.headerSubtitle,
    coverTopTagline:
      typeof rec.coverTopTagline === 'string' ? rec.coverTopTagline : base.coverTopTagline,
    coverTitle: typeof rec.coverTitle === 'string' ? rec.coverTitle : base.coverTitle,
    coverSummaryText:
      typeof rec.coverSummaryText === 'string' ? rec.coverSummaryText : base.coverSummaryText,
    coverItemsCountText:
      typeof rec.coverItemsCountText === 'string'
        ? rec.coverItemsCountText
        : base.coverItemsCountText,
    coverSummaryHidden:
      typeof rec.coverSummaryHidden === 'boolean'
        ? rec.coverSummaryHidden
        : base.coverSummaryHidden,
    shareTitle:
      typeof rec.shareTitle === 'string' && rec.shareTitle.trim()
        ? rec.shareTitle.trim()
        : base.shareTitle || DEFAULT_SHARE_TITLE,
    shareDescription:
      typeof rec.shareDescription === 'string' && rec.shareDescription.trim()
        ? rec.shareDescription.trim()
        : base.shareDescription || DEFAULT_SHARE_DESCRIPTION,
    contactEyebrow:
      typeof rec.contactEyebrow === 'string' ? rec.contactEyebrow : base.contactEyebrow,
    contactTitle: typeof rec.contactTitle === 'string' ? rec.contactTitle : base.contactTitle,
    contactPhoneLabel:
      typeof rec.contactPhoneLabel === 'string'
        ? rec.contactPhoneLabel
        : base.contactPhoneLabel,
    contactPhone:
      typeof rec.contactPhone === 'string' ? rec.contactPhone : base.contactPhone,
    branches:
      rec.branches !== undefined ? sanitizeBranches(rec.branches) : sanitizeBranches(base.branches),
    qrTitleText: typeof rec.qrTitleText === 'string' ? rec.qrTitleText : base.qrTitleText,
    qrSubtitleText:
      typeof rec.qrSubtitleText === 'string' ? rec.qrSubtitleText : base.qrSubtitleText,
    brandLogoUrl:
      typeof rec.brandLogoUrl === 'string'
        ? sanitizeBrandLogoUrl(rec.brandLogoUrl)
        : sanitizeBrandLogoUrl(base.brandLogoUrl),
    openHour:
      rec.openHour !== undefined && rec.openHour !== null
        ? clampHour(rec.openHour, base.openHour, false)
        : base.openHour,
    closeHour:
      rec.closeHour !== undefined && rec.closeHour !== null
        ? clampHour(rec.closeHour, base.closeHour, true)
        : base.closeHour,
    itemsPerPage:
      rec.itemsPerPage !== undefined && rec.itemsPerPage !== null
        ? clampItemsPerPage(rec.itemsPerPage, base.itemsPerPage)
        : clampItemsPerPage(base.itemsPerPage, 10),
    categoryItemsPerPage: nextCategoryPerPage,
  };
}

export function buildCompactMenuPayload(categories: MenuCategory[], menuItems: MenuItem[]) {
  const menuById: Record<string, MenuItem> = {};
  menuItems.forEach((item) => {
    menuById[item.id] = { ...item };
  });
  return {
    categories: categories.map((c) => ({
      id: c.id,
      name: c.name,
      subtitle: c.subtitle || '',
      image: c.image || '__BUILTIN_CAT__',
    })),
    menuItems: menuItems.map((i) => ({ ...i })),
    menuById,
    updatedAt: Date.now(),
  };
}

export function loadLocalState(): {
  categories: MenuCategory[];
  menuItems: MenuItem[];
  settings: StoreSettings;
  adminHash: string;
} {
  let categories = DEFAULT_CATEGORIES.map((c) => ({ ...c }));
  let menuItems = sortMenuItemsDefault(buildDefaultBookMenu(), categories);
  let settings: StoreSettings = { ...DEFAULT_STORE_SETTINGS };
  let adminHash = DEFAULT_ADMIN_PASSWORD_HASH;

  try {
    const rawData = localStorage.getItem(STORAGE_KEY_DATA);
    if (rawData) {
      const parsed = JSON.parse(rawData) as Record<string, unknown>;
      if (Array.isArray(parsed.categories) && parsed.categories.length) {
        categories = hydrateCategories(parsed.categories);
      }
      if (Array.isArray(parsed.menuItems) && parsed.menuItems.length) {
        menuItems = hydrateMenuItems(parsed.menuItems, categories);
      } else if (parsed.menuById && typeof parsed.menuById === 'object') {
        menuItems = hydrateMenuItems(
          Object.values(parsed.menuById as Record<string, unknown>),
          categories,
        );
      }
      if (parsed.storeSettings) {
        settings = mergeSettingsPatch(settings, parsed.storeSettings);
      }
    }
  } catch {
    // Fallback to defaults if storage is unavailable or corrupted
  }

  try {
    const rawSettings = localStorage.getItem(STORAGE_KEY_SETTINGS);
    if (rawSettings) {
      settings = mergeSettingsPatch(settings, JSON.parse(rawSettings));
    }
  } catch {
    // Fallback to default settings
  }

  try {
    const storedHash = localStorage.getItem(STORAGE_KEY_ADMIN_HASH);
    if (storedHash && /^[a-f0-9]{64}$/i.test(storedHash)) {
      adminHash = storedHash;
    }
  } catch {
    // Ignore storage read error
  }

  return { categories, menuItems, settings, adminHash };
}

export function saveLocalMenu(categories: MenuCategory[], menuItems: MenuItem[]): void {
  try {
    const payload = buildCompactMenuPayload(categories, menuItems);
    const existingRaw = localStorage.getItem(STORAGE_KEY_DATA);
    const existing = existingRaw ? (JSON.parse(existingRaw) as Record<string, unknown>) : {};
    localStorage.setItem(STORAGE_KEY_DATA, JSON.stringify({ ...existing, ...payload }));
  } catch {
    // Ignore quota errors
  }
}

function buildSettingsSnapshot(settings: StoreSettings): StoreSettings {
  return {
    announcementText: settings.announcementText,
    announcementHidden: settings.announcementHidden,
    heroDescription: settings.heroDescription,
    headerSubtitle: settings.headerSubtitle,
    coverTopTagline: settings.coverTopTagline,
    coverTitle: settings.coverTitle,
    coverSummaryText: settings.coverSummaryText,
    coverItemsCountText: settings.coverItemsCountText,
    coverSummaryHidden: Boolean(settings.coverSummaryHidden),
    shareTitle: (settings.shareTitle || '').trim() || DEFAULT_SHARE_TITLE,
    shareDescription: (settings.shareDescription || '').trim() || DEFAULT_SHARE_DESCRIPTION,
    contactEyebrow: settings.contactEyebrow,
    contactTitle: settings.contactTitle,
    contactPhoneLabel: settings.contactPhoneLabel,
    contactPhone: (settings.contactPhone || '').trim() || DEFAULT_CONTACT_PHONE,
    branches: sanitizeBranches(settings.branches),
    qrTitleText: settings.qrTitleText,
    qrSubtitleText: settings.qrSubtitleText,
    brandLogoUrl: sanitizeBrandLogoUrl(settings.brandLogoUrl),
    openHour: settings.openHour,
    closeHour: settings.closeHour,
    itemsPerPage: clampItemsPerPage(settings.itemsPerPage, 10),
    categoryItemsPerPage: sanitizeCategoryItemsPerPage(settings.categoryItemsPerPage),
  };
}

export function saveLocalSettings(settings: StoreSettings): void {
  const snapshot = buildSettingsSnapshot(settings);
  try {
    const prev = JSON.parse(localStorage.getItem(STORAGE_KEY_SETTINGS) || '{}') as Record<
      string,
      unknown
    >;
    localStorage.setItem(STORAGE_KEY_SETTINGS, JSON.stringify({ ...prev, ...snapshot }));
  } catch {
    // Ignore
  }
  try {
    const existingRaw = localStorage.getItem(STORAGE_KEY_DATA);
    const existing = existingRaw ? (JSON.parse(existingRaw) as Record<string, unknown>) : {};
    localStorage.setItem(
      STORAGE_KEY_DATA,
      JSON.stringify({ ...existing, storeSettings: snapshot }),
    );
  } catch {
    // Ignore
  }
}

export function saveLocalAdminHash(hash: string): void {
  try {
    localStorage.setItem(STORAGE_KEY_ADMIN_HASH, hash);
  } catch {
    // Ignore
  }
}

/* =====================================================================
   FIREBASE REALTIME DATABASE + AUTH CLIENT (EXACT ORIGINAL BEHAVIOR)
   ===================================================================== */
function ensureFirebaseInstances(): { db: Database; auth: Auth } {
  if (!fbApp) {
    fbApp = getApps().length ? getApps()[0] : initializeApp(FIREBASE_CONFIG);
  }
  if (!fbDb) {
    fbDb = getDatabase(fbApp);
  }
  if (!fbAuth) {
    const isHttp =
      typeof window !== 'undefined' &&
      (window.location.protocol === 'http:' || window.location.protocol === 'https:');
    const persistenceList = isHttp
      ? [browserLocalPersistence, browserSessionPersistence, inMemoryPersistence]
      : [inMemoryPersistence];
    try {
      fbAuth = initializeAuth(fbApp, { persistence: persistenceList });
    } catch {
      fbAuth = getAuth(fbApp);
    }
  }
  return { db: fbDb, auth: fbAuth };
}

export interface FirebaseSubscriptionCallbacks {
  onStatusChange: (patch: Partial<FirebaseConnectionState>) => void;
  onCloudData: (cloud: {
    categories?: MenuCategory[];
    menuItems?: MenuItem[];
    settingsPatch?: unknown;
  }) => void;
}

export function initFirebaseRealtime(callbacks: FirebaseSubscriptionCallbacks): () => void {
  const hasDbUrl =
    typeof FIREBASE_CONFIG.databaseURL === 'string' &&
    FIREBASE_CONFIG.databaseURL.trim().startsWith('https://');

  if (!hasDbUrl) {
    callbacks.onStatusChange({
      ready: false,
      readyText: 'Firebase غير مُعد — الدخول محلي فقط.',
      connected: false,
      statusText: 'وضع الحفظ المحلي مؤقتاً.',
    });
    return () => {};
  }

  callbacks.onStatusChange({
    ready: false,
    readyText: 'جاري تجهيز الاتصال السحابي بـ Firebase...',
    connected: false,
    statusText: 'جاري الاتصال بـ Firebase...',
  });

  const unsubs: Unsubscribe[] = [];
  let unsubAuth: (() => void) | null = null;

  try {
    const { db, auth } = ensureFirebaseInstances();

    callbacks.onStatusChange({
      ready: true,
      readyText: 'الاتصال السحابي بـ Firebase جاهز لتسجيل الدخول ✓',
    });

    unsubAuth = onAuthStateChanged(auth, (user) => {
      callbacks.onStatusChange({ user: user || null });
    });

    const unsubConn = onValue(ref(db, '.info/connected'), (snap) => {
      const connected = Boolean(snap.val());
      callbacks.onStatusChange({
        connected,
        statusText: connected
          ? 'متصل بالسحابة — أي تعديل سيظهر فوراً على Firebase.'
          : 'غير متصل بالإنترنت — يتم الحفظ مؤقتاً في المتصفح.',
      });
    });
    unsubs.push(unsubConn);

    const unsubData = onValue(
      ref(db, 'newCookiesData'),
      (snapshot) => {
        const cloud = snapshot.val() as Record<string, unknown> | null;
        if (!cloud || typeof cloud !== 'object') return;

        let nextCategories: MenuCategory[] | undefined;
        if (Array.isArray(cloud.categories) && cloud.categories.length) {
          nextCategories = hydrateCategories(cloud.categories);
        }

        const rawCloudItems =
          cloud.menuById && typeof cloud.menuById === 'object'
            ? Object.values(cloud.menuById as Record<string, unknown>)
            : Array.isArray(cloud.menuItems)
              ? cloud.menuItems
              : null;

        let nextItems: MenuItem[] | undefined;
        if (rawCloudItems && rawCloudItems.length) {
          nextItems = hydrateMenuItems(
            rawCloudItems,
            nextCategories || DEFAULT_CATEGORIES.map((c) => ({ ...c })),
          );
        }

        callbacks.onCloudData({
          categories: nextCategories,
          menuItems: nextItems,
          settingsPatch:
            cloud.storeSettings && typeof cloud.storeSettings === 'object'
              ? cloud.storeSettings
              : undefined,
        });
      },
      () => {
        callbacks.onStatusChange({
          connected: false,
          statusText: 'تعذر الاتصال بـ Firebase — يتم استخدام الحفظ المحلي حالياً.',
        });
      },
    );
    unsubs.push(unsubData);
  } catch {
    callbacks.onStatusChange({
      ready: false,
      readyText: 'تعذر تحميل خدمة Firebase — جرّب الدخول المحلي.',
      connected: false,
      statusText: 'تعذر تحميل Firebase — تأكد من الاتصال بالإنترنت.',
    });
  }

  return () => {
    if (unsubAuth) unsubAuth();
    unsubs.forEach((fn) => fn());
  };
}

export async function syncSingleItemToFirebase(
  item: MenuItem,
  connected: boolean,
  user: User | null,
): Promise<boolean> {
  if (!connected || !fbDb || !user || !item) return false;
  try {
    await update(ref(fbDb, `newCookiesData/menuById/${item.id}`), { ...item });
    await set(ref(fbDb, 'newCookiesData/updatedAt'), Date.now()).catch(() => {});
    return true;
  } catch {
    return false;
  }
}

export async function syncCatalogToFirebase(
  categories: MenuCategory[],
  menuItems: MenuItem[],
  connected: boolean,
  user: User | null,
): Promise<boolean> {
  if (!connected || !fbDb || !user) return false;
  try {
    const payload = buildCompactMenuPayload(categories, menuItems);
    await update(ref(fbDb, 'newCookiesData'), payload);
    return true;
  } catch {
    return false;
  }
}

export async function syncSettingsToFirebase(
  settings: StoreSettings,
  connected: boolean,
  user: User | null,
): Promise<boolean> {
  if (!connected || !fbDb || !user) return false;
  try {
    await update(ref(fbDb, 'newCookiesData/storeSettings'), buildSettingsSnapshot(settings));
    return true;
  } catch {
    return false;
  }
}

export async function pushAllDataToFirebase(
  categories: MenuCategory[],
  menuItems: MenuItem[],
  settings: StoreSettings,
  connected: boolean,
): Promise<{ ok: boolean; message: string; type: 'success' | 'error' | 'info' }> {
  if (!connected || !fbDb) {
    return {
      ok: false,
      message: 'تأكد من الاتصال بالإنترنت وإعدادات Firebase أولاً.',
      type: 'info',
    };
  }
  try {
    const payload = buildCompactMenuPayload(categories, menuItems);
    await update(ref(fbDb, 'newCookiesData'), payload);
    await update(ref(fbDb, 'newCookiesData/storeSettings'), buildSettingsSnapshot(settings));
    return {
      ok: true,
      message: 'تم رفع ومزامنة جميع البيانات إلى Firebase بنجاح!',
      type: 'success',
    };
  } catch {
    return {
      ok: false,
      message: 'فشل الرفع — تأكد من تسجيل الدخول بحساب المدير.',
      type: 'error',
    };
  }
}

export async function firebaseSignInAdmin(email: string, password: string): Promise<User> {
  const { auth } = ensureFirebaseInstances();
  const cred = await withTimeout(
    signInWithEmailAndPassword(auth, email, password),
    12000,
    'auth/timeout',
  );
  return cred.user;
}

export async function firebaseSignOutAdmin(): Promise<void> {
  if (!fbAuth) return;
  try {
    await withTimeout(signOut(fbAuth), 4000);
  } catch {
    // Ignore sign-out timeout
  }
}

export async function firebaseUpdateAdminPassword(
  user: User,
  oldPassword: string,
  newPassword: string,
): Promise<void> {
  if (!user.email) {
    throw new Error('Missing user email');
  }
  const cred = EmailAuthProvider.credential(user.email, oldPassword);
  await withTimeout(reauthenticateWithCredential(user, cred), 10000);
  await withTimeout(updatePassword(user, newPassword), 10000);
}
