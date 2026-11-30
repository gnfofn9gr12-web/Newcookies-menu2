import { useRef, type ReactNode } from 'react';
import type { MenuCategory, StoreSettings } from '../data/defaultCatalog';
import {
  findSpreadIndexForPage,
  type BookPage,
  type DesktopFlipPlan,
  type DesktopSpread,
  type FlipDirection,
} from '../utils/menuHelpers';
import {
  CategoryPage,
  CompanionNotePage,
  ContactBackCoverPage,
  CoverPage,
} from './BookPages';

export interface ActiveFlipState {
  id: number;
  mode: 'desktop' | 'mobile';
  direction: FlipDirection;
  fromPageIdx: number;
  toPageIdx: number;
  desktopPlan?: DesktopFlipPlan | null;
}

interface BookStageProps {
  bookPages: BookPage[];
  desktopSpreads: DesktopSpread[];
  currentPageIdx: number;
  isDesktop: boolean;
  categories: MenuCategory[];
  totalItems: number;
  settings: StoreSettings;
  activeFlip: ActiveFlipState | null;
  onNext: () => void;
  onPrev: () => void;
  onGoToTab: (tabId: string) => void;
}

export function BookStage({
  bookPages,
  desktopSpreads,
  currentPageIdx,
  isDesktop,
  categories,
  totalItems,
  settings,
  activeFlip,
  onNext,
  onPrev,
  onGoToTab,
}: BookStageProps) {
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const handleTouchStart = (e: React.TouchEvent) => {
    if (!e.touches.length) return;
    touchStartRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
    };
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (!touchStartRef.current || !e.changedTouches.length) return;
    const dx = e.changedTouches[0].clientX - touchStartRef.current.x;
    const dy = e.changedTouches[0].clientY - touchStartRef.current.y;
    touchStartRef.current = null;
    if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy) * 1.25) return;
    // RTL Arabic book: dragging right (dx > 0) turns page forward; dragging left (dx < 0) turns back
    if (dx > 0) onNext();
    else onPrev();
  };

  const renderSinglePage = (page: BookPage | undefined, interactive = true): ReactNode => {
    if (!page) return null;
    if (page.type === 'cover') {
      return (
        <CoverPage
          categories={categories}
          totalItems={totalItems}
          settings={settings}
          onOpenBook={onNext}
          onGoToContact={() => onGoToTab('contact')}
        />
      );
    }
    if (page.type === 'contact') {
      return (
        <ContactBackCoverPage
          settings={settings}
          onGoToCover={() => onGoToTab('cover')}
        />
      );
    }
    return (
      <div className="w-full max-w-[540px] rounded-[24px] overflow-hidden shadow-book border border-brandGold/35 relative">
        {/* Mobile right-edge spine shadow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 w-3 bg-gradient-to-l from-plumText/20 to-transparent z-10"
        />
        <CategoryPage
          page={page}
          cornerAction={
            interactive
              ? { side: 'left', label: 'اقلب للصفحة التالية', onClick: onNext }
              : undefined
          }
        />
      </div>
    );
  };

  const renderSpreadHalf = (
    spread: DesktopSpread,
    side: 'right' | 'left',
    interactive = true,
  ): ReactNode => {
    const spineClass = side === 'right' ? 'book-spread-spine-right' : 'book-spread-spine-left';

    if (side === 'right') {
      const rightPage = bookPages[spread.pageIndices[0]];
      if (rightPage && rightPage.type === 'category') {
        return (
          <CategoryPage
            page={rightPage}
            spineClass={spineClass}
            cornerAction={
              interactive
                ? { side: 'right', label: 'اقلب للصفحة السابقة', onClick: onPrev }
                : undefined
            }
          />
        );
      }
      return (
        <CompanionNotePage
          settings={settings}
          spineClass={spineClass}
          onGoToContact={() => onGoToTab('contact')}
        />
      );
    }

    // Left half
    const leftIdx = spread.pageIndices[1];
    const leftPage = leftIdx !== undefined ? bookPages[leftIdx] : undefined;
    if (leftPage && leftPage.type === 'category') {
      return (
        <CategoryPage
          page={leftPage}
          spineClass={spineClass}
          cornerAction={
            interactive
              ? { side: 'left', label: 'اقلب للصفحة التالية', onClick: onNext }
              : undefined
          }
        />
      );
    }
    return (
      <CompanionNotePage
        settings={settings}
        spineClass={spineClass}
        onGoToContact={() => onGoToTab('contact')}
        cornerAction={
          interactive
            ? { side: 'left', label: 'اقلب لصفحة الفروع والتواصل', onClick: onNext }
            : undefined
        }
      />
    );
  };

  if (!bookPages.length) return null;

  // =========================================================================
  // DESKTOP 2-PAGE SPREAD + REALISTIC 3D TWO-SIDED LEAF FLIP
  // =========================================================================
  if (isDesktop) {
    const activeSpreadIdx = findSpreadIndexForPage(desktopSpreads, currentPageIdx);
    const activeSpread = desktopSpreads[activeSpreadIdx] || desktopSpreads[0];
    const desktopPlan = activeFlip?.mode === 'desktop' ? activeFlip.desktopPlan : null;

    // 1. Mid-flip Spread-to-Spread: TRUE 3D TWO-SIDED TURNING LEAF ACROSS CENTRAL SPINE
    if (activeFlip && desktopPlan && desktopPlan.kind === 'spread-to-spread') {
      const fromSpread = desktopSpreads[desktopPlan.fromSpreadIndex];
      const toSpread = desktopSpreads[desktopPlan.toSpreadIndex];
      const isNext = desktopPlan.direction === 'next';

      // Stationary base underneath the turning leaf:
      // - NEXT: right half stays `fromSpread.right` until covered; left half already reveals `toSpread.left`
      // - PREV: right half already reveals `toSpread.right`; left half stays `fromSpread.left` until covered
      const baseRightSpread = isNext ? fromSpread : toSpread;
      const baseLeftSpread = isNext ? toSpread : fromSpread;

      // Two-sided turning leaf faces:
      // - NEXT: lifts from physical LEFT (`fromSpread.left`), lands on physical RIGHT (`toSpread.right`)
      // - PREV: lifts from physical RIGHT (`fromSpread.right`), lands on physical LEFT (`toSpread.left`)
      const leafFront = isNext
        ? renderSpreadHalf(fromSpread, 'left', false)
        : renderSpreadHalf(fromSpread, 'right', false);
      const leafBack = isNext
        ? renderSpreadHalf(toSpread, 'right', false)
        : renderSpreadHalf(toSpread, 'left', false);

      return (
        <div
          id="book-stage"
          className="book-3d-scene w-full flex justify-center touch-pan-y select-none"
          data-flipping={desktopPlan.direction}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        >
          <div className="relative w-full max-w-[1000px] px-2">
            {/* Tactile stacked paper edges on left & right of open book */}
            <div
              aria-hidden="true"
              className="book-stack-edge-right pointer-events-none absolute top-3 bottom-3 right-0 w-2.5 rounded-r-lg border-y border-r border-brandGold/40"
            />
            <div
              aria-hidden="true"
              className="book-stack-edge-left pointer-events-none absolute top-3 bottom-3 left-0 w-2.5 rounded-l-lg border-y border-l border-brandGold/40"
            />

            {/* Main Open Book Container (3D Preserved) */}
            <div className="book-3d-preserve relative w-full rounded-[24px] shadow-book border border-brandGold/40 bg-creamPaper">
              {/* Stationary Base Spread Underneath */}
              <div className="grid grid-cols-2 w-full rounded-[23px] overflow-hidden relative">
                {/* Physical RIGHT half (column 1 in RTL) */}
                <div className="relative">
                  {renderSpreadHalf(baseRightSpread, 'right', false)}
                  {/* Landing cast shadow when NEXT leaf sweeps over right half, or reveal shadow on PREV */}
                  <div
                    aria-hidden="true"
                    className={`pointer-events-none absolute inset-0 bg-gradient-to-l from-plumText/30 via-plumText/10 to-transparent ${
                      isNext ? 'animate-under-land-shadow' : 'animate-under-reveal-shadow'
                    }`}
                  />
                </div>

                {/* Physical LEFT half (column 2 in RTL) */}
                <div className="relative">
                  {renderSpreadHalf(baseLeftSpread, 'left', false)}
                  {/* Reveal cast shadow when NEXT leaf lifts off left half, or landing shadow on PREV */}
                  <div
                    aria-hidden="true"
                    className={`pointer-events-none absolute inset-0 bg-gradient-to-r from-plumText/30 via-plumText/10 to-transparent ${
                      isNext ? 'animate-under-reveal-shadow' : 'animate-under-land-shadow'
                    }`}
                  />
                </div>

                {/* Central Binding Spine Crease */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 left-1/2 -translate-x-1/2 w-5 z-10 bg-gradient-to-r from-transparent via-plumText/25 to-transparent"
                />
              </div>

              {/* 3D Two-Sided Turning Leaf Overlay */}
              <div
                key={`leaf-${activeFlip.id}`}
                className={`book-3d-preserve pointer-events-none absolute top-0 bottom-0 w-1/2 z-30 ${
                  isNext ? 'left-0 animate-leaf-next' : 'right-0 animate-leaf-prev'
                }`}
              >
                {/* Front Face (visible 0deg -> 90deg) */}
                <div
                  className={`book-leaf-face absolute inset-0 overflow-hidden shadow-2xl ${
                    isNext
                      ? 'rounded-l-[23px] border-l border-brandGold/50'
                      : 'rounded-r-[23px] border-r border-brandGold/50'
                  }`}
                >
                  {leafFront}
                  <div
                    aria-hidden="true"
                    className={`pointer-events-none absolute inset-0 animate-leaf-front-shade ${
                      isNext
                        ? 'bg-gradient-to-r from-plumText/45 via-plumText/15 to-transparent'
                        : 'bg-gradient-to-l from-plumText/45 via-plumText/15 to-transparent'
                    }`}
                  />
                </div>

                {/* Back Face (visible 90deg -> 180deg) */}
                <div
                  className={`book-leaf-face absolute inset-0 overflow-hidden shadow-2xl ${
                    isNext
                      ? 'rounded-r-[23px] border-r border-brandGold/50'
                      : 'rounded-l-[23px] border-l border-brandGold/50'
                  }`}
                  style={{ transform: 'rotateY(180deg)' }}
                >
                  {leafBack}
                  <div
                    aria-hidden="true"
                    className={`pointer-events-none absolute inset-0 animate-leaf-back-shade ${
                      isNext
                        ? 'bg-gradient-to-l from-plumText/40 via-transparent to-white/25'
                        : 'bg-gradient-to-r from-plumText/40 via-transparent to-white/25'
                    }`}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      );
    }

    // 2. Resting Single Cover (Front Cover or Contact Back Cover) or Cover Close animation
    if (activeSpread.type === 'single') {
      const page = bookPages[activeSpread.pageIndices[0]];
      const animClass =
        desktopPlan?.kind === 'cover-close' || desktopPlan?.kind === 'single-to-single'
          ? desktopPlan.direction === 'next'
            ? 'animate-book-close-next'
            : 'animate-book-close-prev'
          : '';

      return (
        <div
          id="book-stage"
          className="book-3d-scene w-full flex justify-center touch-pan-y select-none"
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        >
          <div
            key={activeFlip ? `cover-${activeFlip.id}` : `cover-rest-${page?.id}`}
            className={`w-full flex justify-center ${animClass}`}
          >
            {renderSinglePage(page, true)}
          </div>
        </div>
      );
    }

    // 3. Resting Open 2-Page Spread (or Cover-Open entry animation)
    const openAnimClass =
      desktopPlan?.kind === 'cover-open'
        ? desktopPlan.direction === 'next'
          ? 'animate-book-open-next'
          : 'animate-book-open-prev'
        : '';

    return (
      <div
        id="book-stage"
        className="book-3d-scene w-full flex justify-center touch-pan-y select-none"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        <div
          key={activeFlip ? `open-${activeFlip.id}` : `spread-rest-${activeSpreadIdx}`}
          className={`relative w-full max-w-[1000px] px-2 ${openAnimClass}`}
        >
          {/* Tactile stacked paper thickness edges */}
          <div
            aria-hidden="true"
            className="book-stack-edge-right pointer-events-none absolute top-3 bottom-3 right-0 w-2.5 rounded-r-lg border-y border-r border-brandGold/40"
          />
          <div
            aria-hidden="true"
            className="book-stack-edge-left pointer-events-none absolute top-3 bottom-3 left-0 w-2.5 rounded-l-lg border-y border-l border-brandGold/40"
          />

          <div className="relative grid grid-cols-2 w-full rounded-[24px] overflow-hidden shadow-book border border-brandGold/40 bg-creamPaper">
            {renderSpreadHalf(activeSpread, 'right', true)}
            {renderSpreadHalf(activeSpread, 'left', true)}

            {/* Subtle Central Book Binding Spine */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-1/2 -translate-x-1/2 w-5 z-10 bg-gradient-to-r from-transparent via-plumText/22 to-transparent"
            />
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // MOBILE SINGLE-PAGE 3D BOOK TURN (HINGED ON RIGHT ARABIC SPINE)
  // =========================================================================
  if (activeFlip && activeFlip.mode === 'mobile' && activeFlip.fromPageIdx !== activeFlip.toPageIdx) {
    const fromPage = bookPages[activeFlip.fromPageIdx];
    const toPage = bookPages[activeFlip.toPageIdx];
    const isNext = activeFlip.direction === 'next';

    return (
      <div
        id="book-stage"
        className="book-3d-scene w-full flex justify-center touch-pan-y select-none"
        data-flipping={activeFlip.direction}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        <div className="book-3d-preserve relative w-full max-w-[540px]">
          {/* Base stationary page underneath */}
          <div className="relative z-0 w-full">
            {renderSinglePage(isNext ? toPage : fromPage, false)}
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute inset-0 rounded-[24px] bg-gradient-to-l from-plumText/30 via-plumText/10 to-transparent ${
                isNext ? 'animate-under-reveal-shadow' : 'animate-under-land-shadow'
              }`}
            />
          </div>

          {/* 3D Turning Page Overlay hinged on RIGHT Arabic binding spine */}
          <div
            key={`mobile-leaf-${activeFlip.id}`}
            className={`pointer-events-none absolute inset-0 z-20 ${
              isNext ? 'animate-mobile-flip-out-next' : 'animate-mobile-flip-in-prev'
            }`}
          >
            {renderSinglePage(isNext ? fromPage : toPage, false)}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 rounded-[24px] bg-gradient-to-r from-plumText/35 via-transparent to-transparent animate-leaf-front-shade"
            />
          </div>
        </div>
      </div>
    );
  }

  // Resting Mobile Single Page
  return (
    <div
      id="book-stage"
      className="book-3d-scene w-full flex justify-center touch-pan-y select-none"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {renderSinglePage(bookPages[currentPageIdx], true)}
    </div>
  );
}
