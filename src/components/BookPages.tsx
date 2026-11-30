import { ChevronLeft, MapPin, Phone, PhoneCall, Sparkles } from 'lucide-react';
import { BRAND_LOGO_DATA_URL } from '../data/brandLogo';
import type { MenuCategory, MenuItem, StoreSettings } from '../data/defaultCatalog';
import {
  formatCompactNumber,
  getStoreHoursLabels,
  isStoreOpenAt,
  normalizeItemStatus,
  normalizeRedHearts,
  type CategoryBookPage,
} from '../utils/menuHelpers';
import { RichHeartText } from './RichHeartText';

interface StoreHoursSummary {
  isOpen: boolean;
  labels: ReturnType<typeof getStoreHoursLabels>;
}

export function useStoreHoursSummary(settings: StoreSettings): StoreHoursSummary {
  const hr = new Date().getHours();
  const isOpen = isStoreOpenAt(hr, settings.openHour, settings.closeHour);
  const labels = getStoreHoursLabels(settings.openHour, settings.closeHour);
  return { isOpen, labels };
}

interface CoverPageProps {
  categories: MenuCategory[];
  totalItems: number;
  settings: StoreSettings;
  onOpenBook: () => void;
  onGoToContact: () => void;
}

export function CoverPage({
  categories,
  totalItems,
  settings,
  onOpenBook,
  onGoToContact,
}: CoverPageProps) {
  const { isOpen, labels } = useStoreHoursSummary(settings);
  const catNamesSummary = categories.map((c) => c.name).join(' · ');
  const resolvedSummaryText = settings.coverSummaryText.trim() || catNamesSummary;
  const resolvedItemsCountText = settings.coverItemsCountText.trim()
    ? settings.coverItemsCountText.trim().replace(/\{count\}/g, String(totalItems))
    : `${totalItems} صنف محدث بالأسعار`;

  return (
    <article className="book-cover-surface relative w-full max-w-[540px] min-h-[540px] sm:min-h-[580px] rounded-[24px] p-4 sm:p-5 shadow-book flex flex-col overflow-hidden">
      {/* Subtle Arabic RTL right-edge hardcover binding spine */}
      <div
        aria-hidden="true"
        className="book-cover-spine-rib pointer-events-none absolute inset-y-0 right-0 w-4 z-10"
      />

      {/* Inner Gold Double Border Frame */}
      <div className="flex-1 rounded-[18px] border border-brandGold/45 p-5 sm:p-6 flex flex-col items-center justify-between text-center relative overflow-hidden">
        {/* Top Ornamental Divider & Hours */}
        <div className="w-full space-y-1.5">
          {settings.coverTopTagline.trim() && (
            <div
              id="book-cover-tagline"
              className="flex items-center justify-center gap-3 text-[11px] sm:text-xs font-medium text-brandGold-light/90"
            >
              <span className="h-px w-8 bg-brandGold/45" />
              <span>
                <RichHeartText text={normalizeRedHearts(settings.coverTopTagline)} />
              </span>
              <span className="h-px w-8 bg-brandGold/45" />
            </div>
          )}
          <div className={`text-xs font-bold ${isOpen ? 'text-emerald-300' : 'text-amber-300'}`}>
            {isOpen
              ? `مفتوح الآن • ${labels.shortRange}`
              : `مغلق الآن • يفتح ${labels.openLabel} (${labels.shortRange})`}
          </div>
        </div>

        {/* Center Logo & Identity */}
        <div className="my-3 sm:my-4 flex flex-col items-center">
          <div className="w-28 h-28 sm:w-32 sm:h-32 rounded-3xl bg-white p-1.5 border-2 border-brandGold shadow-2xl flex items-center justify-center overflow-hidden mb-3.5">
            <img
              src={BRAND_LOGO_DATA_URL}
              alt="شعار حلواني New Cookies"
              className="w-full h-full object-contain scale-[1.35]"
            />
          </div>
          {settings.coverTitle.trim() && (
            <h1
              id="book-cover-title"
              className="font-heading text-3xl sm:text-4xl font-bold text-brandGold-light tracking-tight leading-snug"
            >
              <RichHeartText text={normalizeRedHearts(settings.coverTitle)} />
            </h1>
          )}
          <p className="font-script text-xl sm:text-2xl text-brandGold mt-0.5">New Cookies</p>
          <p
            id="book-cover-description"
            className="text-xs sm:text-sm text-cream/80 leading-relaxed max-w-sm mt-2.5"
          >
            <RichHeartText text={normalizeRedHearts(settings.heroDescription)} />
          </p>
        </div>

        {/* Category Summary + Open CTA + Direct Phone */}
        <div className="w-full space-y-3">
          {!settings.coverSummaryHidden && (
            <div
              id="book-cover-summary"
              className="text-[11px] sm:text-xs text-brandGold-light/80 leading-relaxed border-y border-brandGold/20 py-2 px-2"
            >
              <RichHeartText text={normalizeRedHearts(resolvedSummaryText)} />
              {resolvedItemsCountText && (
                <span className="block text-cream/55 mt-0.5 font-num tabular-nums">
                  <RichHeartText text={normalizeRedHearts(resolvedItemsCountText)} />
                </span>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={onOpenBook}
            className="w-full py-3 px-6 rounded-xl bg-brandGold hover:bg-brandGold-light text-brandPurple-deep font-bold text-sm sm:text-base shadow-gold transition-all active:scale-[0.99] flex items-center justify-center gap-2.5 cursor-pointer"
          >
            <span>افتح المنيو وتصفح القائمة</span>
            <ChevronLeft className="w-4 h-4" />
          </button>

          <div className="flex items-center justify-center gap-4 text-xs sm:text-sm text-cream/85 pt-0.5">
            <a
              href="tel:01200051912"
              className="hover:text-brandGold transition-colors flex items-center gap-1.5 font-num font-semibold"
              dir="ltr"
            >
              <Phone className="w-3.5 h-3.5 text-brandGold" />
              <span>01200051912</span>
            </a>
            <span className="text-brandGold/40">|</span>
            <button
              type="button"
              onClick={onGoToContact}
              className="hover:text-brandGold transition-colors text-xs font-bold cursor-pointer"
            >
              الفروع والعناوين
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}

function MenuRow({ item, compact = false }: { item: MenuItem; compact?: boolean }) {
  const status = normalizeItemStatus(item);
  const isUnavailable = status === 'unavailable';
  const isSoon = status === 'soon';
  const unitLabel = item.isByWeight ? 'ج.م / كيلو' : 'ج.م';

  return (
    <li className={`${compact ? 'py-1' : 'py-1.5'} ${isUnavailable ? 'opacity-65' : ''}`}>
      <div className="flex items-baseline gap-1">
        <span
          className={`${
            compact ? 'text-[12.5px] sm:text-[13.5px]' : 'text-[13.5px] sm:text-[14.5px]'
          } font-bold text-plumText leading-snug`}
        >
          {item.name}
          {item.bestseller && (
            <span
              className="text-brandGold-dark text-xs ms-1"
              title="الأكثر مبيعاً"
              aria-label="الأكثر مبيعاً"
            >
              ★
            </span>
          )}
          {isUnavailable && (
            <span className="text-[11px] font-bold text-red-700 ms-1.5">· غير متاح الآن</span>
          )}
          {isSoon && <span className="text-[11px] font-bold text-amber-700 ms-1.5">· قريباً</span>}
        </span>
        <span className="dotted-leader" aria-hidden="true" />
        {isUnavailable ? (
          <span className="font-num tabular-nums text-xs sm:text-sm font-semibold text-plumText/40 line-through whitespace-nowrap">
            {formatCompactNumber(item.price)} {unitLabel}
          </span>
        ) : (
          <span className="font-num tabular-nums text-sm sm:text-[14.5px] font-bold text-brandPurple whitespace-nowrap">
            {formatCompactNumber(item.price)}{' '}
            <span className="font-body text-[11px] font-bold text-brandGold-dark">{unitLabel}</span>
          </span>
        )}
      </div>
    </li>
  );
}

interface CategoryPageProps {
  page: CategoryBookPage;
  spineClass?: string;
  cornerAction?: {
    side: 'left' | 'right';
    label: string;
    onClick: () => void;
  };
}

export function CategoryPage({ page, spineClass = '', cornerAction }: CategoryPageProps) {
  return (
    <article
      className={`book-paper-surface ${spineClass} text-plumText relative w-full h-full min-h-[520px] sm:min-h-[550px] p-3 sm:p-3.5 flex flex-col select-none`}
    >
      <div className="flex-1 rounded-[16px] border border-brandGold/35 px-4 sm:px-5 py-3 flex flex-col relative">
        {/* Page Header */}
        <header className="border-b border-brandGold/30 pb-2 mb-1.5 flex items-end justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-heading text-xl sm:text-2xl font-bold text-brandPurple leading-tight truncate">
              {page.title}
            </h2>
            {page.subtitle && (
              <p className="text-[11px] sm:text-xs text-plumText/65 mt-0.5 truncate">
                <RichHeartText text={normalizeRedHearts(page.subtitle)} />
              </p>
            )}
          </div>
          <div className="shrink-0 text-left">
            {page.totalParts > 1 ? (
              <span className="font-num tabular-nums text-xs text-brandGold-dark font-semibold">
                {page.partIndex} / {page.totalParts}
              </span>
            ) : (
              <span className="text-xs text-brandGold-dark font-semibold font-num tabular-nums">
                {page.totalCategoryItems} صنف
              </span>
            )}
          </div>
        </header>

        {/* Stacked Product List */}
        <div className="flex-1 flex flex-col justify-start">
          {page.items.length > 0 ? (
            <ul className="divide-y divide-brandGold/15">
              {page.items.map((item) => (
                <MenuRow key={item.id} item={item} compact={page.items.length > 13} />
              ))}
            </ul>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-12 px-4">
              <div className="w-12 h-12 rounded-2xl bg-brandPurple/10 text-brandGold-dark flex items-center justify-center mb-3">
                <Sparkles className="w-5 h-5" />
              </div>
              <h3 className="font-heading text-xl font-bold text-brandPurple">
                قريباً في New Cookies
              </h3>
              <p className="text-xs sm:text-sm text-plumText/65 mt-1.5 max-w-xs leading-relaxed">
                نجهّز لكم تشكيلة مميزة في قسم {page.title} بأعلى جودة ومذاق فاخر.
              </p>
            </div>
          )}
        </div>

        {/* Page Footer */}
        <footer className="mt-2 pt-1.5 border-t border-brandGold/25 flex items-center justify-between text-[11px] text-plumText/55">
          <span>حلواني New Cookies</span>
          <span className="font-num tabular-nums font-semibold text-brandPurple/75">
            صفحة {page.pageNumber}
          </span>
        </footer>
      </div>

      {/* Tactile Interactive Corner Page-Peel Cue */}
      {cornerAction && (
        <button
          type="button"
          onClick={cornerAction.onClick}
          aria-label={cornerAction.label}
          title={cornerAction.label}
          className={`group absolute bottom-0 ${
            cornerAction.side === 'left' ? 'left-0 rounded-tr-xl' : 'right-0 rounded-tl-xl'
          } w-11 h-11 z-20 flex items-end ${
            cornerAction.side === 'left' ? 'justify-start' : 'justify-end'
          } cursor-pointer focus:outline-none`}
        >
          <span
            className={`block w-5 h-5 group-hover:w-9 group-hover:h-9 opacity-70 group-hover:opacity-100 ${
              cornerAction.side === 'left'
                ? 'page-corner-peel-left rounded-tr-lg'
                : 'page-corner-peel-right rounded-tl-lg'
            }`}
          />
        </button>
      )}
    </article>
  );
}

interface CompanionNotePageProps {
  settings: StoreSettings;
  spineClass?: string;
  onGoToContact: () => void;
  cornerAction?: {
    side: 'left' | 'right';
    label: string;
    onClick: () => void;
  };
}

export function CompanionNotePage({
  settings,
  spineClass = '',
  onGoToContact,
  cornerAction,
}: CompanionNotePageProps) {
  const { isOpen, labels } = useStoreHoursSummary(settings);

  return (
    <article
      className={`book-paper-surface ${spineClass} text-plumText relative w-full h-full min-h-[540px] sm:min-h-[580px] p-3.5 sm:p-4 flex flex-col select-none`}
    >
      <div className="flex-1 rounded-[16px] border border-brandGold/35 px-6 py-8 flex flex-col items-center justify-between text-center">
        <div className="space-y-1">
          <div className="text-xs font-bold text-brandGold-dark">دليل الطلب والأوزان</div>
          <h2 className="font-heading text-2xl font-bold text-brandPurple">في خدمتكم يومياً</h2>
        </div>

        <div className="w-full max-w-xs space-y-4 my-6">
          <div className="py-3 border-y border-brandGold/25 space-y-1.5 text-sm text-plumText/80">
            <div className="font-bold text-brandPurple">الأصناف بالوزن</div>
            <div className="text-xs text-plumText/70">السعر المكتوب بجانب كل صنف هو سعر الكيلو</div>
          </div>
          <div className="space-y-1 text-xs sm:text-sm text-plumText/80">
            <div className="font-bold text-brandPurple">مواعيد العمل</div>
            <div>{labels.longRange}</div>
            <div className={`font-bold text-xs ${isOpen ? 'text-emerald-700' : 'text-amber-700'}`}>
              {isOpen ? 'مفتوح الآن' : 'مغلق الآن'}
            </div>
          </div>
          <a
            href="tel:01200051912"
            className="w-full py-3 px-4 rounded-xl bg-brandPurple hover:bg-brandPurple-dark text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors"
          >
            <PhoneCall className="w-4 h-4 text-brandGold" />
            <span className="font-num tracking-wide" dir="ltr">
              01200051912
            </span>
          </a>
        </div>

        <button
          type="button"
          onClick={onGoToContact}
          className="text-xs font-bold text-brandPurple hover:text-brandGold-dark underline underline-offset-4 transition-colors cursor-pointer"
        >
          عرض تفاصيل الفروع والخرائط
        </button>
      </div>

      {cornerAction && (
        <button
          type="button"
          onClick={cornerAction.onClick}
          aria-label={cornerAction.label}
          title={cornerAction.label}
          className={`group absolute bottom-0 ${
            cornerAction.side === 'left' ? 'left-0 rounded-tr-xl' : 'right-0 rounded-tl-xl'
          } w-11 h-11 z-20 flex items-end ${
            cornerAction.side === 'left' ? 'justify-start' : 'justify-end'
          } cursor-pointer focus:outline-none`}
        >
          <span
            className={`block w-5 h-5 group-hover:w-9 group-hover:h-9 opacity-70 group-hover:opacity-100 ${
              cornerAction.side === 'left'
                ? 'page-corner-peel-left rounded-tr-lg'
                : 'page-corner-peel-right rounded-tl-lg'
            }`}
          />
        </button>
      )}
    </article>
  );
}

interface ContactBackCoverPageProps {
  settings: StoreSettings;
  onGoToCover: () => void;
}

export function ContactBackCoverPage({ settings, onGoToCover }: ContactBackCoverPageProps) {
  const { isOpen, labels } = useStoreHoursSummary(settings);

  return (
    <article className="book-cover-surface relative w-full max-w-[540px] min-h-[540px] sm:min-h-[580px] rounded-[24px] p-4 sm:p-5 shadow-book flex flex-col overflow-hidden">
      {/* Subtle left-edge back-cover binding spine */}
      <div
        aria-hidden="true"
        className="book-cover-spine-rib pointer-events-none absolute inset-y-0 left-0 w-4 z-10 rotate-180"
      />

      <div className="flex-1 rounded-[18px] border border-brandGold/45 p-5 sm:p-6 flex flex-col justify-between text-center">
        {/* Header */}
        <div className="space-y-1">
          <div className="text-xs font-bold text-brandGold">تواصل مباشر وفروعنا</div>
          <h2 className="font-heading text-3xl sm:text-4xl font-bold text-brandGold-light">
            نيو كوكيز .. منذ 2017
          </h2>
          <p className="text-xs text-cream/75">
            {labels.longRange} ·{' '}
            <span className={`font-bold ${isOpen ? 'text-emerald-300' : 'text-amber-300'}`}>
              {isOpen ? 'مفتوح الآن' : 'مغلق الآن'}
            </span>
          </p>
        </div>

        {/* Contact Details Blocks */}
        <div className="space-y-3 my-4 text-right">
          {/* Direct Phone Card */}
          <div className="rounded-2xl bg-black/25 border border-brandGold/30 p-3.5 space-y-2">
            <div className="text-xs font-bold text-brandGold flex items-center gap-2">
              <PhoneCall className="w-3.5 h-3.5" />
              <span>رقم التواصل والطلب</span>
            </div>
            <a
              href="tel:01200051912"
              className="w-full py-2.5 px-4 rounded-xl bg-brandGold hover:bg-brandGold-light text-brandPurple-deep font-bold text-lg flex items-center justify-center gap-2.5 shadow-gold transition-colors"
            >
              <Phone className="w-4 h-4" />
              <span className="font-num tracking-wider" dir="ltr">
                01200051912
              </span>
            </a>
          </div>

          {/* Branch 1 */}
          <div className="rounded-2xl bg-black/25 border border-brandGold/25 p-4 flex items-start justify-between gap-3">
            <div className="space-y-0.5">
              <div className="text-[11px] font-bold text-brandGold">الفرع الرئيسي</div>
              <h3 className="font-heading text-base font-bold text-white">المحمودية</h3>
              <p className="text-xs text-cream/80">المحمودية - بجوار برج سما</p>
            </div>
            <a
              href="https://www.google.com/maps/search/?api=1&query=%D8%A7%D9%84%D9%85%D8%AD%D9%85%D9%88%D8%AF%D9%8A%D8%A9+%D8%A8%D8%AC%D9%88%D8%A7%D8%B1+%D8%A8%D8%B1%D8%AC+%D8%B3%D9%85%D8%A7+%D8%A7%D9%84%D8%A8%D8%AD%D9%8A%D8%B1%D8%A9"
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-2 rounded-xl bg-white/10 hover:bg-brandGold hover:text-brandPurple-deep text-brandGold-light text-xs font-bold shrink-0 transition-colors flex items-center gap-1.5"
            >
              <MapPin className="w-3.5 h-3.5" />
              <span>الخريطة</span>
            </a>
          </div>

          {/* Branch 2 */}
          <div className="rounded-2xl bg-black/25 border border-brandGold/25 p-4 flex items-start justify-between gap-3">
            <div className="space-y-0.5">
              <div className="text-[11px] font-bold text-brandGold">الفرع الثاني</div>
              <h3 className="font-heading text-base font-bold text-white">المنشية الجديدة</h3>
              <p className="text-xs text-cream/80">المنشية الجديدة - شارع برج الشروق</p>
            </div>
            <a
              href="https://www.google.com/maps/search/?api=1&query=%D8%A7%D9%84%D9%85%D9%86%D8%B4%D9%8A%D8%A9+%D8%A7%D9%84%D8%AC%D8%AF%D9%8A%D8%AF%D8%A9+%D8%B4%D8%A7%D8%B1%D8%B9+%D8%A8%D8%B1%D8%AC+%D8%A7%D9%84%D8%B4%D8%B1%D9%88%D9%82+%D8%A7%D9%84%D8%A8%D8%AD%D9%8A%D8%B1%D8%A9"
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-2 rounded-xl bg-white/10 hover:bg-brandGold hover:text-brandPurple-deep text-brandGold-light text-xs font-bold shrink-0 transition-colors flex items-center gap-1.5"
            >
              <MapPin className="w-3.5 h-3.5" />
              <span>الخريطة</span>
            </a>
          </div>
        </div>

        {/* Bottom Action — clean full-width Return to Cover button (no photo version link) */}
        <div className="w-full">
          <button
            type="button"
            onClick={onGoToCover}
            className="w-full py-3 px-4 rounded-xl bg-brandGold hover:bg-brandGold-light text-brandPurple-deep font-bold text-xs sm:text-sm shadow-gold transition-colors cursor-pointer"
          >
            العودة لغلاف المنيو
          </button>
        </div>
      </div>
    </article>
  );
}
