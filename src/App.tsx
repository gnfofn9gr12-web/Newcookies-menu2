import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Search, Shield, X } from 'lucide-react';
import { BRAND_LOGO_DATA_URL } from './data/brandLogo';
import type { MenuCategory, MenuItem, StoreSettings } from './data/defaultCatalog';
import {
  buildBookPages,
  buildDesktopSpreads,
  findPageIndexForItem,
  findPageIndexForTab,
  findSpreadIndexForPage,
  normalizeRedHearts,
  planDesktopFlip,
  sanitizeBrandLogoUrl,
  type FlipDirection,
} from './utils/menuHelpers';
import {
  initFirebaseRealtime,
  loadLocalState,
  mergeSettingsPatch,
  pushAllDataToFirebase,
  saveLocalAdminHash,
  saveLocalMenu,
  saveLocalSettings,
  syncCatalogToFirebase,
  syncSettingsToFirebase,
  syncSingleItemToFirebase,
  type FirebaseConnectionState,
} from './utils/firebaseSync';
import { BookStage, type ActiveFlipState } from './components/BookStage';
import { applySocialMetaToDocument } from './utils/socialMeta';
import { RichHeartText } from './components/RichHeartText';
import { SearchModal } from './components/SearchModal';
import { AdminModal } from './components/AdminModal';
import { ConfirmModal } from './components/ConfirmModal';
import { ToastContainer, type ToastItem } from './components/ToastContainer';

const DESKTOP_BREAKPOINT = 1024;
const DESKTOP_LEAF_DURATION_MS = 690;
const COVER_OR_MOBILE_DURATION_MS = 570;

export default function App() {
  const initialState = useMemo(() => loadLocalState(), []);

  const [categories, setCategories] = useState<MenuCategory[]>(initialState.categories);
  const [menuItems, setMenuItems] = useState<MenuItem[]>(initialState.menuItems);
  const [settings, setSettings] = useState<StoreSettings>(initialState.settings);
  const [adminHash, setAdminHash] = useState<string>(initialState.adminHash);
  const [announcementDismissed, setAnnouncementDismissed] = useState(false);

  const [fbState, setFbState] = useState<FirebaseConnectionState>({
    ready: false,
    readyText: 'جاري تجهيز الاتصال السحابي بـ Firebase...',
    connected: false,
    statusText: 'جاري الاتصال بـ Firebase...',
    user: null,
  });

  const [currentPageIdx, setCurrentPageIdx] = useState(0);
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= DESKTOP_BREAKPOINT : true,
  );
  const [activeFlip, setActiveFlip] = useState<ActiveFlipState | null>(null);

  // Modals & UI feedback
  const [searchOpen, setSearchOpen] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);
  const [isAdminAuth, setIsAdminAuth] = useState(false);
  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    title: string;
    message: string;
    onConfirm: (() => void) | null;
  }>({ open: false, title: '', message: '', onConfirm: null });
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const flipIdRef = useRef(0);
  const flipTimerRef = useRef<number | null>(null);
  const tabsContainerRef = useRef<HTMLDivElement>(null);
  const latestCatalogRef = useRef({ categories, menuItems });

  useEffect(() => {
    latestCatalogRef.current = { categories, menuItems };
  }, [categories, menuItems]);

  useEffect(() => {
    applySocialMetaToDocument(settings.shareTitle, settings.shareDescription);
  }, [settings.shareTitle, settings.shareDescription]);

  // Live Firebase Realtime Database & Auth subscription (exact original behavior)
  useEffect(() => {
    const unsubscribe = initFirebaseRealtime({
      onStatusChange: (patch) => {
        setFbState((prev) => ({ ...prev, ...patch }));
        if (patch.user) {
          setIsAdminAuth(true);
        }
      },
      onCloudData: (cloud) => {
        const nextCats = cloud.categories || latestCatalogRef.current.categories;
        const nextItems = cloud.menuItems || latestCatalogRef.current.menuItems;

        if (cloud.categories) {
          setCategories(cloud.categories);
        }
        if (cloud.menuItems) {
          setMenuItems(cloud.menuItems);
        }
        if (cloud.categories || cloud.menuItems) {
          saveLocalMenu(nextCats, nextItems);
        }
        if (cloud.settingsPatch) {
          setSettings((prev) => {
            const merged = mergeSettingsPatch(prev, cloud.settingsPatch);
            saveLocalSettings(merged);
            return merged;
          });
        }
      },
    });
    return unsubscribe;
  }, []);

  const bookPages = useMemo(
    () =>
      buildBookPages(categories, menuItems, {
        itemsPerPage: settings.itemsPerPage,
        categoryItemsPerPage: settings.categoryItemsPerPage,
      }),
    [categories, menuItems, settings.itemsPerPage, settings.categoryItemsPerPage],
  );
  const desktopSpreads = useMemo(() => buildDesktopSpreads(bookPages), [bookPages]);

  const safePageIdx = Math.max(0, Math.min(bookPages.length - 1, currentPageIdx));
  const currentSpreadIdx = useMemo(
    () => findSpreadIndexForPage(desktopSpreads, safePageIdx),
    [desktopSpreads, safePageIdx],
  );

  // Keep currentPageIdx in bounds when catalog changes
  useEffect(() => {
    if (currentPageIdx !== safePageIdx) {
      setCurrentPageIdx(safePageIdx);
    }
  }, [currentPageIdx, safePageIdx]);

  // Track responsive viewport breakpoint
  useEffect(() => {
    const onResize = () => {
      const nextDesktop = window.innerWidth >= DESKTOP_BREAKPOINT;
      setIsDesktop((prev) => {
        if (prev !== nextDesktop) {
          if (flipTimerRef.current !== null) {
            window.clearTimeout(flipTimerRef.current);
            flipTimerRef.current = null;
          }
          setActiveFlip(null);
        }
        return nextDesktop;
      });
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Cleanup active flip timer on unmount
  useEffect(() => {
    return () => {
      if (flipTimerRef.current !== null) {
        window.clearTimeout(flipTimerRef.current);
      }
    };
  }, []);

  const addToast = useCallback((message: string, type: 'success' | 'error' | 'info' = 'success') => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev, { id, message, type }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  }, []);

  const triggerPageTransition = useCallback(
    (targetPageIdx: number, explicitDirection?: FlipDirection) => {
      const clampedTarget = Math.max(0, Math.min(bookPages.length - 1, targetPageIdx));
      if (clampedTarget === safePageIdx) return;

      const prefersReducedMotion =
        typeof window !== 'undefined' &&
        window.matchMedia &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      if (flipTimerRef.current !== null) {
        window.clearTimeout(flipTimerRef.current);
        flipTimerRef.current = null;
      }

      if (prefersReducedMotion) {
        setActiveFlip(null);
        setCurrentPageIdx(clampedTarget);
        return;
      }

      if (isDesktop) {
        const fromSpreadIdx = findSpreadIndexForPage(desktopSpreads, safePageIdx);
        const toSpreadIdx = findSpreadIndexForPage(desktopSpreads, clampedTarget);

        if (fromSpreadIdx === toSpreadIdx) {
          setActiveFlip(null);
          setCurrentPageIdx(clampedTarget);
          return;
        }

        const plan = planDesktopFlip(desktopSpreads, fromSpreadIdx, toSpreadIdx);
        if (!plan) {
          setActiveFlip(null);
          setCurrentPageIdx(clampedTarget);
          return;
        }

        const flipId = ++flipIdRef.current;
        setCurrentPageIdx(clampedTarget);
        setActiveFlip({
          id: flipId,
          mode: 'desktop',
          direction: plan.direction,
          fromPageIdx: safePageIdx,
          toPageIdx: clampedTarget,
          desktopPlan: plan,
        });

        const duration =
          plan.kind === 'spread-to-spread'
            ? DESKTOP_LEAF_DURATION_MS
            : COVER_OR_MOBILE_DURATION_MS;

        flipTimerRef.current = window.setTimeout(() => {
          setActiveFlip((cur) => (cur && cur.id === flipId ? null : cur));
          flipTimerRef.current = null;
        }, duration);
        return;
      }

      // Mobile single-page 3D turn
      const direction: FlipDirection =
        explicitDirection || (clampedTarget > safePageIdx ? 'next' : 'prev');
      const flipId = ++flipIdRef.current;
      setCurrentPageIdx(clampedTarget);
      setActiveFlip({
        id: flipId,
        mode: 'mobile',
        direction,
        fromPageIdx: safePageIdx,
        toPageIdx: clampedTarget,
      });

      flipTimerRef.current = window.setTimeout(() => {
        setActiveFlip((cur) => (cur && cur.id === flipId ? null : cur));
        flipTimerRef.current = null;
      }, COVER_OR_MOBILE_DURATION_MS);
    },
    [bookPages.length, desktopSpreads, isDesktop, safePageIdx],
  );

  const handleNextStep = useCallback(() => {
    if (isDesktop) {
      const nextSpread = desktopSpreads[currentSpreadIdx + 1];
      if (!nextSpread) return;
      triggerPageTransition(nextSpread.pageIndices[0], 'next');
    } else if (safePageIdx < bookPages.length - 1) {
      triggerPageTransition(safePageIdx + 1, 'next');
    }
  }, [bookPages.length, currentSpreadIdx, desktopSpreads, isDesktop, safePageIdx, triggerPageTransition]);

  const handlePrevStep = useCallback(() => {
    if (isDesktop) {
      const prevSpread = desktopSpreads[currentSpreadIdx - 1];
      if (!prevSpread) return;
      triggerPageTransition(prevSpread.pageIndices[0], 'prev');
    } else if (safePageIdx > 0) {
      triggerPageTransition(safePageIdx - 1, 'prev');
    }
  }, [currentSpreadIdx, desktopSpreads, isDesktop, safePageIdx, triggerPageTransition]);

  const handleGoToTab = useCallback(
    (tabId: string) => {
      const targetIdx = findPageIndexForTab(bookPages, tabId);
      triggerPageTransition(targetIdx);
    },
    [bookPages, triggerPageTransition],
  );

  const handleJumpToItem = useCallback(
    (itemId: string) => {
      const pageIdx = findPageIndexForItem(bookPages, itemId);
      setSearchOpen(false);
      if (pageIdx >= 0) {
        triggerPageTransition(pageIdx);
      }
    },
    [bookPages, triggerPageTransition],
  );

  // Keyboard navigation (RTL: ArrowLeft = Next, ArrowRight = Prev, Escape = close modal)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const activeTag = document.activeElement?.tagName || '';
      const isTyping = ['INPUT', 'TEXTAREA', 'SELECT'].includes(activeTag);

      if (e.key === 'Escape') {
        if (confirmState.open) {
          setConfirmState((prev) => ({ ...prev, open: false, onConfirm: null }));
        } else if (searchOpen) {
          setSearchOpen(false);
        } else if (adminOpen) {
          setAdminOpen(false);
        }
        return;
      }

      if (isTyping || searchOpen || adminOpen || confirmState.open) return;

      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handleNextStep();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handlePrevStep();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [adminOpen, confirmState.open, handleNextStep, handlePrevStep, searchOpen]);

  // Active tab set (highlights both tabs if a desktop spread spans two categories)
  const activeTabIds = useMemo(() => {
    if (isDesktop) {
      const spread = desktopSpreads[currentSpreadIdx];
      if (spread && spread.pageIndices.length) {
        return new Set(
          spread.pageIndices.map((idx) => bookPages[idx]?.tabId).filter(Boolean) as string[],
        );
      }
    }
    const tab = bookPages[safePageIdx]?.tabId || 'cover';
    return new Set([tab]);
  }, [bookPages, currentSpreadIdx, desktopSpreads, isDesktop, safePageIdx]);

  // Keep active section tab centered on horizontal ribbon
  useEffect(() => {
    const activeBtn = tabsContainerRef.current?.querySelector('[data-active-tab="true"]');
    if (activeBtn && 'scrollIntoView' in activeBtn) {
      activeBtn.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }, [currentPageIdx, isDesktop]);

  // Persistence handlers (LocalStorage + Firebase Realtime Database)
  const handleUpdateCatalog = useCallback(
    (nextCats: MenuCategory[], nextItems: MenuItem[], changedItem?: MenuItem) => {
      setCategories(nextCats);
      setMenuItems(nextItems);
      saveLocalMenu(nextCats, nextItems);

      if (fbState.connected && fbState.user) {
        const syncPromise = changedItem
          ? syncSingleItemToFirebase(changedItem, fbState.connected, fbState.user)
          : syncCatalogToFirebase(nextCats, nextItems, fbState.connected, fbState.user);

        void syncPromise.then((ok) => {
          if (!ok) {
            addToast('تعذر الحفظ على Firebase، تأكد من صلاحيات Rules.', 'error');
          }
        });
      }
    },
    [addToast, fbState.connected, fbState.user],
  );

  const handleUpdateSettings = useCallback(
    (nextSettings: StoreSettings) => {
      setSettings(nextSettings);
      saveLocalSettings(nextSettings);

      if (fbState.connected && fbState.user) {
        void syncSettingsToFirebase(nextSettings, fbState.connected, fbState.user).then((ok) => {
          if (!ok) {
            addToast('تعذر حفظ الإعدادات على Firebase، تأكد من صلاحيات Rules.', 'error');
          }
        });
      }
    },
    [addToast, fbState.connected, fbState.user],
  );

  const handleUpdateAdminHash = useCallback((nextHash: string) => {
    setAdminHash(nextHash);
    saveLocalAdminHash(nextHash);
  }, []);

  const handlePushAllToFirebase = useCallback(async () => {
    const result = await pushAllDataToFirebase(
      categories,
      menuItems,
      settings,
      fbState.connected,
    );
    addToast(result.message, result.type);
  }, [addToast, categories, fbState.connected, menuItems, settings]);

  const canGoPrev = isDesktop ? currentSpreadIdx > 0 : safePageIdx > 0;
  const canGoNext = isDesktop
    ? currentSpreadIdx < desktopSpreads.length - 1
    : safePageIdx < bookPages.length - 1;

  // Bottom bar page indicator text
  const indicatorText = useMemo(() => {
    if (isDesktop) {
      const spread = desktopSpreads[currentSpreadIdx];
      if (!spread) return '';
      const firstPage = bookPages[spread.pageIndices[0]];
      if (spread.type === 'single') {
        return firstPage?.type === 'cover' ? 'غلاف المنيو' : 'الفروع والتواصل';
      }
      const p1 = firstPage?.pageNumber ?? 1;
      const secondIdx = spread.pageIndices[1];
      const secondPage = secondIdx !== undefined ? bookPages[secondIdx] : undefined;
      const innerTotal = Math.max(1, bookPages.length - 2);
      if (secondPage && secondPage.type === 'category') {
        return `صفحة ${p1} – ${secondPage.pageNumber} من ${innerTotal}`;
      }
      return `صفحة ${p1} من ${innerTotal}`;
    }

    const activePage = bookPages[safePageIdx];
    if (!activePage) return '';
    if (activePage.type === 'cover') return 'غلاف المنيو';
    if (activePage.type === 'contact') return 'الفروع والتواصل';
    const innerTotal = Math.max(1, bookPages.length - 2);
    return `صفحة ${activePage.pageNumber} من ${innerTotal}`;
  }, [bookPages, currentSpreadIdx, desktopSpreads, isDesktop, safePageIdx]);

  const showAnnouncement =
    !announcementDismissed &&
    !settings.announcementHidden &&
    Boolean(settings.announcementText.trim());

  const tabs = [
    { id: 'cover', label: 'الغلاف' },
    ...categories.map((c) => ({ id: c.id, label: c.name })),
    { id: 'contact', label: 'الفروع والتواصل' },
  ];

  return (
    <div className="flex flex-col min-h-screen text-cream">
      {/* ==================== TOP ANNOUNCEMENT BAR ==================== */}
      {showAnnouncement && (
        <div
          id="top-announcement-bar"
          className="bg-brandPurple-deep/95 text-brandGold-light border-b border-brandGold/25 px-3 py-1.5 text-xs sm:text-sm"
        >
          <div className="max-w-6xl mx-auto flex items-center justify-between gap-3">
            <div className="flex-1 text-center font-medium leading-snug">
              <RichHeartText text={normalizeRedHearts(settings.announcementText)} />
            </div>
            <button
              type="button"
              onClick={() => setAnnouncementDismissed(true)}
              aria-label="إغلاق الشريط الإعلاني"
              className="w-6 h-6 rounded-md bg-white/10 hover:bg-brandGold hover:text-brandPurple-deep text-white flex items-center justify-center shrink-0 transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* ==================== BOOK HEADER & SECTION RIBBON ==================== */}
      <header className="sticky top-0 z-40 bg-brandPurple-deep/95 backdrop-blur-md border-b border-brandGold/25 shadow-lg">
        {/* Row 1: Brand + Clean Utility Actions (NO photo version link) */}
        <div className="max-w-6xl mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => handleGoToTab('cover')}
            className="flex items-center gap-2.5 text-right group shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-brandGold rounded-xl cursor-pointer"
            aria-label="العودة لغلاف كتاب New Cookies"
          >
            <div className="h-11 sm:h-12 w-auto max-w-[92px] sm:max-w-[108px] flex items-center justify-center shrink-0">
              <img
                id="header-brand-logo"
                src={sanitizeBrandLogoUrl(settings.brandLogoUrl) || BRAND_LOGO_DATA_URL}
                alt="شعار New Cookies"
                className="h-full w-auto max-w-full object-contain drop-shadow-[0_2px_8px_rgba(0,0,0,0.4)] transition-transform duration-200 group-hover:scale-[1.04]"
              />
            </div>
            <div className="leading-tight">
              <div className="font-heading text-base sm:text-lg font-bold text-brandGold-light group-hover:text-white transition-colors">
                New Cookies
              </div>
              {settings.headerSubtitle.trim() && (
                <div id="header-brand-subtitle" className="text-[11px] text-cream/70">
                  <RichHeartText text={normalizeRedHearts(settings.headerSubtitle)} />
                </div>
              )}
            </div>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="بحث سريع في المنيو"
              className="h-9 sm:h-10 px-3 sm:px-3.5 rounded-xl bg-white/10 hover:bg-brandPurple-light border border-brandGold/30 text-xs sm:text-sm font-bold text-cream flex items-center gap-2 transition-colors cursor-pointer"
            >
              <Search className="w-4 h-4 text-brandGold" />
              <span className="hidden sm:inline">بحث سريع</span>
            </button>

            <button
              type="button"
              onClick={() => setAdminOpen(true)}
              aria-label="لوحة تحكم المدير"
              title="لوحة تحكم المدير"
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-white/10 hover:bg-brandGold hover:text-brandPurple-deep text-brandGold-light border border-brandGold/35 flex items-center justify-center transition-colors shrink-0 cursor-pointer"
            >
              <Shield className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Row 2: Horizontal Category / Book Sections Tabs */}
        <nav aria-label="أقسام كتاب المنيو" className="border-t border-brandGold/15 bg-black/20">
          <div
            ref={tabsContainerRef}
            id="book-section-tabs"
            className="max-w-6xl mx-auto px-3 sm:px-6 py-2 flex items-center justify-start sm:justify-center gap-1.5 overflow-x-auto no-scrollbar"
          >
            {tabs.map((tab) => {
              const isActive = activeTabIds.has(tab.id);
              return (
                <button
                  key={tab.id}
                  type="button"
                  data-book-tab={tab.id}
                  data-active-tab={isActive ? 'true' : 'false'}
                  onClick={() => handleGoToTab(tab.id)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                    isActive
                      ? 'bg-brandGold text-brandPurple-deep shadow-gold'
                      : 'bg-white/[0.06] hover:bg-white/15 text-cream/85 border border-brandGold/20'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </nav>
      </header>

      {/* ==================== MAIN 3D FLIP-BOOK STAGE ==================== */}
      <main className="flex-1 flex flex-col items-center justify-center px-3 sm:px-6 py-3 sm:py-4">
        <p
          id="book-reading-hint"
          className="text-[11px] sm:text-xs text-brandGold-light/75 text-center mb-2.5 sm:mb-3 px-4"
        >
          <span className="hidden lg:inline">
            قلّب صفحات الكتاب بالأسهم أو بالضغط على زاوية الصفحة أو من أقسام المنيو بالأعلى
          </span>
          <span className="lg:hidden">
            اسحب يميناً أو يساراً لتقليب صفحات المنيو وتصفح جميع الأصناف
          </span>
        </p>

        {/* Book Stage Wrapper with Floating Desktop Side Arrows */}
        <div className="relative w-full max-w-[1080px] flex items-center justify-center">
          {/* Previous Page Side Arrow (Right side in RTL) */}
          <button
            type="button"
            id="prev-btn-side"
            disabled={!canGoPrev}
            onClick={handlePrevStep}
            aria-label="الصفحة السابقة"
            className="hidden lg:flex absolute -right-4 xl:-right-14 top-1/2 -translate-y-1/2 z-20 w-11 h-11 rounded-full bg-brandPurple-deep/90 hover:bg-brandGold border border-brandGold/45 text-brandGold-light hover:text-brandPurple-deep items-center justify-center shadow-xl transition-all hover:scale-105 active:scale-95 disabled:opacity-25 disabled:pointer-events-none cursor-pointer"
          >
            <ChevronRight className="w-5 h-5" />
          </button>

          <BookStage
            bookPages={bookPages}
            desktopSpreads={desktopSpreads}
            currentPageIdx={safePageIdx}
            isDesktop={isDesktop}
            categories={categories}
            totalItems={menuItems.length}
            settings={settings}
            activeFlip={activeFlip}
            onNext={handleNextStep}
            onPrev={handlePrevStep}
            onGoToTab={handleGoToTab}
          />

          {/* Next Page Side Arrow (Left side in RTL) */}
          <button
            type="button"
            id="next-btn-side"
            disabled={!canGoNext}
            onClick={handleNextStep}
            aria-label="الصفحة التالية"
            className="hidden lg:flex absolute -left-4 xl:-left-14 top-1/2 -translate-y-1/2 z-20 w-11 h-11 rounded-full bg-brandPurple-deep/90 hover:bg-brandGold border border-brandGold/45 text-brandGold-light hover:text-brandPurple-deep items-center justify-center shadow-xl transition-all hover:scale-105 active:scale-95 disabled:opacity-25 disabled:pointer-events-none cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
        </div>

        {/* Bottom Book Pagination Bar */}
        <div className="w-full max-w-[540px] mt-3 sm:mt-4 sticky bottom-2 lg:static z-30 bg-brandPurple-deep/95 backdrop-blur-md border border-brandGold/30 rounded-2xl px-3 py-2 flex items-center justify-between gap-2 shadow-xl">
          <button
            type="button"
            id="prev-btn-bottom"
            disabled={!canGoPrev}
            onClick={handlePrevStep}
            className="flex items-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-xl bg-white/10 hover:bg-brandPurple-light border border-brandGold/30 text-xs sm:text-sm font-bold text-brandGold-light transition-colors disabled:opacity-30 disabled:pointer-events-none whitespace-nowrap cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
            <span>السابق</span>
          </button>

          <div
            id="book-page-indicator"
            className="text-xs sm:text-sm font-bold text-cream/90 text-center truncate px-2 font-num tabular-nums"
          >
            {indicatorText}
          </div>

          <button
            type="button"
            id="next-btn-bottom"
            disabled={!canGoNext}
            onClick={handleNextStep}
            className="flex items-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-xl bg-brandGold hover:bg-brandGold-light text-brandPurple-deep text-xs sm:text-sm font-bold transition-colors disabled:opacity-30 disabled:pointer-events-none whitespace-nowrap shadow-gold cursor-pointer"
          >
            <span>التالي</span>
            <ChevronLeft className="w-4 h-4" />
          </button>
        </div>
      </main>

      {/* ==================== MODALS & TOASTS ==================== */}
      <SearchModal
        open={searchOpen}
        categories={categories}
        menuItems={menuItems}
        onClose={() => setSearchOpen(false)}
        onJumpToItem={handleJumpToItem}
      />

      <AdminModal
        open={adminOpen}
        isAuthenticated={isAdminAuth}
        adminHash={adminHash}
        fbState={fbState}
        categories={categories}
        menuItems={menuItems}
        settings={settings}
        onClose={() => setAdminOpen(false)}
        onLoginSuccess={() => setIsAdminAuth(true)}
        onLogout={() => {
          setIsAdminAuth(false);
          addToast('تم تسجيل الخروج من لوحة التحكم', 'info');
        }}
        onUpdateCatalog={handleUpdateCatalog}
        onUpdateSettings={handleUpdateSettings}
        onUpdateAdminHash={handleUpdateAdminHash}
        onPushAllToFirebase={handlePushAllToFirebase}
        onRequestConfirm={(title, message, onConfirm) =>
          setConfirmState({ open: true, title, message, onConfirm })
        }
        onToast={addToast}
      />

      <ConfirmModal
        open={confirmState.open}
        title={confirmState.title}
        message={confirmState.message}
        onConfirm={() => {
          const cb = confirmState.onConfirm;
          setConfirmState({ open: false, title: '', message: '', onConfirm: null });
          cb?.();
        }}
        onCancel={() => setConfirmState({ open: false, title: '', message: '', onConfirm: null })}
      />

      <ToastContainer toasts={toasts} />
    </div>
  );
}
