import { useEffect, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import type { MenuCategory, MenuItem } from '../data/defaultCatalog';
import {
  computeWeightedPrices,
  formatCompactNumber,
  normalizeItemStatus,
} from '../utils/menuHelpers';

interface SearchModalProps {
  open: boolean;
  categories: MenuCategory[];
  menuItems: MenuItem[];
  onClose: () => void;
  onJumpToItem: (itemId: string) => void;
}

export function SearchModal({
  open,
  categories,
  menuItems,
  onClose,
  onJumpToItem,
}: SearchModalProps) {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      const t = setTimeout(() => inputRef.current?.focus(), 60);
      return () => clearTimeout(t);
    }
  }, [open]);

  if (!open) return null;

  const catMap = categories.reduce<Record<string, string>>((acc, c) => {
    acc[c.id] = c.name;
    return acc;
  }, {});

  const q = query.trim().toLowerCase();
  const matches = q
    ? menuItems.filter((item) => {
        const catName = (catMap[item.category] || '').toLowerCase();
        return item.name.toLowerCase().includes(q) || catName.includes(q);
      })
    : menuItems.filter((i) => i.bestseller).slice(0, 14);

  return (
    <div
      id="search-modal"
      role="dialog"
      aria-modal="true"
      aria-label="بحث سريع في المنيو"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-black/70 backdrop-blur-sm p-3 sm:p-6 pt-12 sm:pt-6"
    >
      <div className="bg-creamPaper text-plumText w-full max-w-lg rounded-3xl shadow-2xl border-2 border-brandGold/45 overflow-hidden flex flex-col max-h-[82vh]">
        <div className="bg-brandPurple-deep text-white px-5 py-4 flex items-center justify-between border-b border-brandGold/30">
          <div className="flex items-center gap-2.5">
            <Search className="w-4 h-4 text-brandGold" />
            <h3 className="font-heading text-lg font-bold text-brandGold-light">
              بحث سريع في المنيو
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق البحث"
            className="w-8 h-8 rounded-lg bg-white/10 hover:bg-brandGold hover:text-brandPurple-deep flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 border-b border-brandGold/25 bg-cream">
          <div className="relative">
            <Search className="w-4 h-4 text-brandGold-dark absolute right-3.5 top-1/2 -translate-y-1/2" />
            <input
              ref={inputRef}
              id="quick-search-input"
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ابحث باسم الصنف أو القسم (مثال: كنافة، تورتة، كرواسون)..."
              className="w-full pr-10 pl-4 py-2.5 rounded-xl bg-white border border-brandGold/40 text-sm text-plumText focus:outline-none focus:ring-2 focus:ring-brandGold"
            />
          </div>
        </div>

        <div
          id="quick-search-results"
          className="flex-1 overflow-y-auto p-3 space-y-1.5 divide-y divide-brandGold/15"
        >
          {matches.length === 0 ? (
            <div className="text-center py-10 text-sm text-plumText/60">
              لم يتم العثور على أصناف مطابقة لـ &quot;{query.trim()}&quot;
            </div>
          ) : (
            <>
              <div className="text-[11px] font-bold text-brandGold-dark px-2 pb-1.5">
                {q ? `نتائج البحث (${matches.length})` : 'الأكثر مبيعاً — اضغط للانتقال للصفحة'}
              </div>
              {matches.slice(0, 35).map((item) => {
                const status = normalizeItemStatus(item);
                const weights = item.isByWeight ? computeWeightedPrices(item.price) : null;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onJumpToItem(item.id)}
                    className="w-full text-right px-3 py-2.5 rounded-xl hover:bg-cream transition-colors flex items-center justify-between gap-3 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-sm text-plumText truncate">
                        {item.name}
                        {item.bestseller && (
                          <span className="text-brandGold-dark text-xs ms-1">★</span>
                        )}
                        {status === 'unavailable' && (
                          <span className="text-[11px] text-red-700 ms-1">· غير متاح</span>
                        )}
                        {status === 'soon' && (
                          <span className="text-[11px] text-amber-700 ms-1">· قريباً</span>
                        )}
                      </div>
                      <div className="text-[11px] text-plumText/60 mt-0.5">
                        {catMap[item.category] || item.category}
                        {weights && (
                          <span className="font-num">
                            {' '}
                            · ربع {weights.quarter} · نص {weights.half} · كيلو {weights.kilo}
                          </span>
                        )}
                      </div>
                    </div>
                    <span className="font-num tabular-nums text-sm font-bold text-brandPurple shrink-0">
                      {formatCompactNumber(item.price)} ج.م
                    </span>
                  </button>
                );
              })}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
