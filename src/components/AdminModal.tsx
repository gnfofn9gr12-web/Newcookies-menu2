import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Clock,
  Cloud,
  CloudUpload,
  Copy,
  Download,
  FolderPlus,
  KeyRound,
  Layers,
  ListChecks,
  Lock,
  LogOut,
  Megaphone,
  Percent,
  Plus,
  Printer,
  QrCode,
  RotateCcw,
  Settings,
  Shield,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  DEFAULT_CATEGORIES,
  DEFAULT_HERO_DESCRIPTION,
  buildDefaultBookMenu,
  type ItemStatus,
  type MenuCategory,
  type MenuItem,
  type StoreSettings,
} from '../data/defaultCatalog';
import {
  applyBulkPricePercentage,
  createCategoryEntry,
  deleteCategoryEntry,
  formatHourLongAr,
  getStatusMeta,
  getStoreHoursLabels,
  moveItemToPositionInCategory,
  normalizeItemStatus,
  normalizeRedHearts,
  reorderCategories,
  reorderItemInCategory,
  sortMenuItemsDefault,
} from '../utils/menuHelpers';
import {
  firebaseSignInAdmin,
  firebaseSignOutAdmin,
  firebaseUpdateAdminPassword,
  hashPassword,
  hydrateCategories,
  hydrateMenuItems,
  type FirebaseConnectionState,
} from '../utils/firebaseSync';

interface AdminModalProps {
  open: boolean;
  isAuthenticated: boolean;
  adminHash: string;
  fbState: FirebaseConnectionState;
  categories: MenuCategory[];
  menuItems: MenuItem[];
  settings: StoreSettings;
  onClose: () => void;
  onLoginSuccess: () => void;
  onLogout: () => void;
  onUpdateCatalog: (
    categories: MenuCategory[],
    menuItems: MenuItem[],
    changedItem?: MenuItem,
  ) => void;
  onUpdateSettings: (settings: StoreSettings) => void;
  onUpdateAdminHash: (hash: string) => void;
  onPushAllToFirebase: () => Promise<void>;
  onRequestConfirm: (title: string, message: string, onConfirm: () => void) => void;
  onToast: (message: string, type?: 'success' | 'error' | 'info') => void;
}

type AdminTab = 'menu' | 'categories' | 'settings';

export function AdminModal({
  open,
  isAuthenticated,
  adminHash,
  fbState,
  categories,
  menuItems,
  settings,
  onClose,
  onLoginSuccess,
  onLogout,
  onUpdateCatalog,
  onUpdateSettings,
  onUpdateAdminHash,
  onPushAllToFirebase,
  onRequestConfirm,
  onToast,
}: AdminModalProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('menu');
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [loginError, setLoginError] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [isPushingCloud, setIsPushingCloud] = useState(false);

  // Menu tab filters & add form
  const [searchTerm, setSearchTerm] = useState('');
  const [filterCat, setFilterCat] = useState('all');
  const [newItemName, setNewItemName] = useState('');
  const [newItemCat, setNewItemCat] = useState(categories[0]?.id || 'bakery');
  const [newItemPrice, setNewItemPrice] = useState('');
  const [newItemByWeight, setNewItemByWeight] = useState(false);

  // Categories tab
  const [newCatName, setNewCatName] = useState('');
  const [newCatSubtitle, setNewCatSubtitle] = useState('');

  // Settings tab
  const [heroDescDraft, setHeroDescDraft] = useState(settings.heroDescription);
  const [openHourDraft, setOpenHourDraft] = useState(settings.openHour);
  const [closeHourDraft, setCloseHourDraft] = useState(settings.closeHour);
  const [announcementDraft, setAnnouncementDraft] = useState(settings.announcementText);
  const [bulkCat, setBulkCat] = useState('all');
  const [bulkPct, setBulkPct] = useState('');
  const [qrUrl, setQrUrl] = useState(() =>
    typeof window !== 'undefined' &&
    (window.location.protocol === 'http:' || window.location.protocol === 'https:')
      ? window.location.origin + window.location.pathname
      : 'https://new-cookies-menu.vercel.app/',
  );
  const [oldPass, setOldPass] = useState('');
  const [newPass, setNewPass] = useState('');

  useEffect(() => {
    if (open) {
      setHeroDescDraft(settings.heroDescription);
      setOpenHourDraft(settings.openHour);
      setCloseHourDraft(settings.closeHour);
      setAnnouncementDraft(settings.announcementText);
      setLoginError('');
    }
  }, [open, settings]);

  if (!open) return null;

  const catMap = categories.reduce<Record<string, string>>((acc, c) => {
    acc[c.id] = c.name;
    return acc;
  }, {});

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    const email = emailInput.trim();
    const pass = passwordInput.trim();
    setLoginError('');

    if (email) {
      setIsLoggingIn(true);
      try {
        await firebaseSignInAdmin(email, pass);
        setPasswordInput('');
        onLoginSuccess();
        onToast('تم تسجيل الدخول بحساب المدير بنجاح!', 'success');
      } catch (err) {
        const code = (err as { code?: string })?.code || '';
        let msg = 'تعذر تسجيل الدخول عبر Firebase، تأكد من البيانات والإنترنت.';
        if (
          code === 'auth/wrong-password' ||
          code === 'auth/invalid-credential' ||
          code === 'auth/user-not-found'
        ) {
          msg = 'البريد الإلكتروني أو كلمة المرور غير صحيحة.';
        } else if (code === 'auth/invalid-email') {
          msg = 'صيغة البريد الإلكتروني غير صحيحة.';
        } else if (code === 'auth/too-many-requests') {
          msg = 'تم حظر المحاولات مؤقتاً — حاول بعد قليل.';
        }
        setLoginError(msg);
        onToast(msg, 'error');
      } finally {
        setIsLoggingIn(false);
      }
      return;
    }

    if (!pass) {
      setLoginError('يرجى إدخال كلمة المرور');
      return;
    }

    const enteredHash = await hashPassword(pass);
    if (enteredHash === adminHash) {
      setLoginError('');
      setPasswordInput('');
      onLoginSuccess();
      onToast('تم الدخول بالوضع المحلي (للحفظ السحابي سجّل بإيميل Firebase)', 'info');
    } else {
      setLoginError('كلمة المرور غير صحيحة.');
      onToast('كلمة المرور غير صحيحة', 'error');
    }
  };

  const handleLogoutClick = async () => {
    await firebaseSignOutAdmin();
    onLogout();
  };

  const handleCopyUid = () => {
    const uid = fbState.user?.uid;
    if (!uid) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard
        .writeText(uid)
        .then(() => onToast('تم نسخ الـ UID بنجاح!', 'success'))
        .catch(() => onToast(`UID: ${uid}`, 'info'));
    }
  };

  const handlePushCloudClick = async () => {
    if (isPushingCloud) return;
    setIsPushingCloud(true);
    try {
      await onPushAllToFirebase();
    } finally {
      setIsPushingCloud(false);
    }
  };

  const handleAddItem = (e: FormEvent) => {
    e.preventDefault();
    const name = newItemName.trim();
    const price = Number(newItemPrice);
    if (!name || !Number.isFinite(price) || price <= 0) {
      onToast('يرجى إدخال اسم وسعر صحيحين للصنف', 'error');
      return;
    }
    const targetCat = catMap[newItemCat] ? newItemCat : categories[0]?.id || 'bakery';
    const catCount = menuItems.filter((i) => i.category === targetCat).length;
    const item: MenuItem = {
      id: `item_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
      name,
      category: targetCat,
      price,
      isByWeight: newItemByWeight,
      bestseller: false,
      status: 'available',
      available: true,
      image: '__BUILTIN__',
      sortOrder: catCount,
    };
    const nextItems = sortMenuItemsDefault([...menuItems, item], categories);
    onUpdateCatalog(categories, nextItems);
    setNewItemName('');
    setNewItemPrice('');
    setNewItemByWeight(false);
    onToast(`تمت إضافة "${name}" إلى المنيو`, 'success');
  };

  const handleUpdatePrice = (itemId: string, rawVal: string) => {
    const val = Number(rawVal);
    if (!Number.isFinite(val) || val <= 0) return;
    let changed: MenuItem | undefined;
    const next = menuItems.map((i) => {
      if (i.id === itemId) {
        changed = { ...i, price: val };
        return changed;
      }
      return i;
    });
    onUpdateCatalog(categories, next, changed);
  };

  const handleToggleBestseller = (itemId: string) => {
    let changed: MenuItem | undefined;
    const next = menuItems.map((i) => {
      if (i.id === itemId) {
        changed = { ...i, bestseller: !i.bestseller };
        return changed;
      }
      return i;
    });
    onUpdateCatalog(categories, next, changed);
  };

  const handleStatusChange = (itemId: string, status: ItemStatus) => {
    let changed: MenuItem | undefined;
    const next = menuItems.map((i) => {
      if (i.id === itemId) {
        changed = { ...i, status, available: status === 'available' };
        return changed;
      }
      return i;
    });
    onUpdateCatalog(categories, next, changed);
  };

  const handleMoveItem = (itemId: string, dir: number) => {
    const res = reorderItemInCategory(menuItems, categories, itemId, dir);
    if (res.ok) {
      onUpdateCatalog(categories, res.items);
    }
  };

  const handleJumpItemOrder = (itemId: string, posStr: string) => {
    const res = moveItemToPositionInCategory(menuItems, categories, itemId, Number(posStr));
    if (res.ok) {
      onUpdateCatalog(categories, res.items);
    }
  };

  const handleDeleteItem = (item: MenuItem) => {
    onRequestConfirm('حذف الصنف', `هل أنت متأكد من حذف "${item.name}" من المنيو؟`, () => {
      const next = menuItems.filter((i) => i.id !== item.id);
      onUpdateCatalog(categories, next);
      onToast(`تم حذف "${item.name}"`, 'info');
    });
  };

  const handleAddCategory = (e: FormEvent) => {
    e.preventDefault();
    const res = createCategoryEntry(
      categories,
      { name: newCatName, subtitle: newCatSubtitle, image: '__BUILTIN_CAT__' },
      '__BUILTIN_CAT__',
    );
    if (!res.ok) {
      onToast(res.error, 'error');
      return;
    }
    onUpdateCatalog(res.categories, menuItems);
    setNewCatName('');
    setNewCatSubtitle('');
    onToast(`تمت إضافة قسم "${res.category.name}"`, 'success');
  };

  const handleMoveCategory = (idx: number, dir: number) => {
    const nextCats = reorderCategories(categories, idx, dir);
    const nextItems = sortMenuItemsDefault(menuItems, nextCats);
    onUpdateCatalog(nextCats, nextItems);
  };

  const handleDeleteCategory = (cat: MenuCategory) => {
    const affected = menuItems.filter((i) => i.category === cat.id).length;
    const msg =
      affected > 0
        ? `يحتوي قسم "${cat.name}" على ${affected} صنف. سيتم حذف القسم مع أصنافه، هل تريد المتابعة؟`
        : `هل أنت متأكد من حذف قسم "${cat.name}"؟`;
    onRequestConfirm('حذف القسم', msg, () => {
      const res = deleteCategoryEntry(categories, cat.id);
      if (!res.ok) {
        onToast(res.error, 'error');
        return;
      }
      const nextItems = menuItems.filter((i) => i.category !== cat.id);
      onUpdateCatalog(res.categories, nextItems);
      onToast(`تم حذف قسم "${cat.name}"`, 'info');
    });
  };

  const handleBulkAdjust = () => {
    const pct = Number(bulkPct);
    if (!Number.isFinite(pct) || pct === 0 || pct < -80 || pct > 300) {
      onToast('أدخل نسبة مئوية صحيحة بين -80 و 300', 'error');
      return;
    }
    const label = bulkCat === 'all' ? 'جميع الأقسام' : catMap[bulkCat] || bulkCat;
    onRequestConfirm(
      'تعديل الأسعار بالجملة',
      `سيتم تعديل أسعار (${label}) بنسبة ${pct > 0 ? `+${pct}` : pct}% وتقريبها لأقرب 5 ج.م.`,
      () => {
        const { updatedItems, changedCount } = applyBulkPricePercentage(menuItems, bulkCat, pct);
        onUpdateCatalog(categories, updatedItems);
        setBulkPct('');
        onToast(`تم تحديث أسعار ${changedCount} صنف بنجاح`, 'success');
      },
    );
  };

  const handleExportJson = () => {
    const payload = JSON.stringify(
      { categories, menuItems, settings, exportedAt: new Date().toISOString() },
      null,
      2,
    );
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `new-cookies-menu-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onToast('تم تصدير النسخة الاحتياطية بنجاح', 'success');
  };

  const handleImportJson = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}')) as Record<string, unknown>;
        const nextCats = hydrateCategories(parsed.categories);
        const nextItems = hydrateMenuItems(parsed.menuItems, nextCats);
        onUpdateCatalog(nextCats, nextItems);
        onToast('تم استيراد المنيو بنجاح', 'success');
      } catch {
        onToast('ملف النسخة الاحتياطية غير صالح', 'error');
      }
    };
    reader.readAsText(file);
  };

  const handleResetDefaults = () => {
    onRequestConfirm(
      'استعادة القائمة الافتراضية',
      'سيتم إعادة جميع الأقسام والأصناف والأسعار إلى الحالة الافتراضية. هل أنت متأكد؟',
      () => {
        const defaultCats = DEFAULT_CATEGORIES.map((c) => ({ ...c }));
        const defaultItems = sortMenuItemsDefault(buildDefaultBookMenu(), defaultCats);
        onUpdateCatalog(defaultCats, defaultItems);
        onUpdateSettings({ ...settings, heroDescription: DEFAULT_HERO_DESCRIPTION });
        setHeroDescDraft(DEFAULT_HERO_DESCRIPTION);
        onToast('تمت استعادة المنيو الافتراضي بنجاح', 'success');
      },
    );
  };

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    const trimmedOld = oldPass.trim();
    const trimmedNew = newPass.trim();

    if (fbState.user && fbState.user.email) {
      if (trimmedNew.length < 6) {
        onToast('كلمة مرور Firebase يجب أن تكون 6 أحرف على الأقل', 'error');
        return;
      }
      try {
        await firebaseUpdateAdminPassword(fbState.user, trimmedOld, trimmedNew);
        setOldPass('');
        setNewPass('');
        onToast('تم تحديث كلمة مرور Firebase بنجاح!', 'success');
      } catch {
        onToast('تعذر تحديث كلمة المرور — تأكد من كلمة المرور الحالية.', 'error');
      }
      return;
    }

    if (!trimmedOld || trimmedNew.length < 4) {
      onToast('يجب أن تكون كلمة المرور 4 أحرف على الأقل', 'error');
      return;
    }
    const enteredOldHash = await hashPassword(trimmedOld);
    if (enteredOldHash !== adminHash) {
      onToast('كلمة المرور الحالية غير صحيحة', 'error');
      return;
    }
    const nextHash = await hashPassword(trimmedNew);
    onUpdateAdminHash(nextHash);
    setOldPass('');
    setNewPass('');
    onToast('تم تغيير كلمة مرور المدير بنجاح!', 'success');
  };

  // Compute filtered items & per-category position maps
  const catOrderMap = new Map<string, { pos: number; total: number }>();
  categories.forEach((c) => {
    const list = menuItems.filter((i) => i.category === c.id);
    list.forEach((item, idx) => {
      catOrderMap.set(item.id, { pos: idx + 1, total: list.length });
    });
  });

  const q = searchTerm.trim().toLowerCase();
  const filteredItems = menuItems.filter((item) => {
    if (filterCat !== 'all' && item.category !== filterCat) return false;
    if (q && !item.name.toLowerCase().includes(q)) return false;
    return true;
  });

  const hoursPreview = getStoreHoursLabels(openHourDraft, closeHourDraft);
  const safeQrUrl = /^https?:\/\//i.test(qrUrl.trim())
    ? qrUrl.trim()
    : 'https://new-cookies-menu.vercel.app/';

  return (
    <div
      id="admin-modal"
      role="dialog"
      aria-modal="true"
      aria-label="لوحة تحكم المدير"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-5"
    >
      <div className="bg-creamPaper text-plumText w-full max-w-5xl rounded-3xl shadow-2xl border-2 border-brandGold/50 overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header with Firebase Live Sync Badge */}
        <div className="bg-brandPurple-deep text-white px-5 py-4 flex items-center justify-between gap-3 border-b border-brandGold/30 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-brandGold/15 border border-brandGold/40 text-brandGold flex items-center justify-center shrink-0">
              <Shield className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="font-heading text-lg font-bold text-brandGold-light truncate">
                لوحة إدارة New Cookies
              </h3>
              <div
                id="admin-sync-badge"
                className="text-[11px] text-cream/80 flex items-center gap-1.5 mt-0.5"
              >
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    fbState.connected ? 'bg-emerald-400' : 'bg-amber-400'
                  }`}
                />
                <span className="truncate">
                  {fbState.connected
                    ? 'متصل بـ Firebase (مزامنة لحظية مفعّلة)'
                    : 'وضع الحفظ المحلي (جاهز للربط بـ Firebase)'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isAuthenticated && (
              <button
                type="button"
                id="admin-logout-btn"
                onClick={handleLogoutClick}
                className="px-3 py-1.5 rounded-lg bg-red-500/20 hover:bg-red-500/35 text-red-200 border border-red-400/30 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>خروج</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق لوحة التحكم"
              className="w-9 h-9 rounded-xl bg-white/10 hover:bg-brandGold hover:text-brandPurple-deep flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          {!isAuthenticated ? (
            <form onSubmit={handleLogin} className="max-w-md mx-auto py-6 space-y-4">
              <div className="text-center space-y-1.5">
                <div className="w-14 h-14 rounded-2xl bg-brandPurple/10 text-brandPurple mx-auto flex items-center justify-center">
                  <Lock className="w-7 h-7" />
                </div>
                <h4 className="font-heading text-xl font-bold text-brandPurple">
                  تسجيل دخول الإدارة
                </h4>
                <p className="text-xs sm:text-sm text-plumText/70">
                  سجّل الدخول بحساب المدير على Firebase — أي تعديل هنا ينعكس فوراً على قاعدة البيانات
                </p>
              </div>

              <div
                id="admin-auth-ready-hint"
                className={`text-[11px] font-bold px-3 py-2 rounded-xl border text-center ${
                  fbState.ready
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : 'bg-amber-50 text-amber-800 border-amber-200'
                }`}
              >
                {fbState.readyText}
              </div>

              <div className="space-y-3">
                <div>
                  <label
                    htmlFor="admin-email-input"
                    className="block text-xs font-bold text-plumText/80 mb-1"
                  >
                    البريد الإلكتروني (Firebase Auth)
                  </label>
                  <input
                    id="admin-email-input"
                    type="email"
                    dir="ltr"
                    autoComplete="username"
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    placeholder="admin@newcookies.com (اتركه فارغاً للدخول المحلي)"
                    className="w-full px-4 py-2.5 rounded-xl bg-white border border-brandGold/45 text-sm focus:outline-none focus:ring-2 focus:ring-brandGold"
                  />
                </div>

                <div>
                  <label
                    htmlFor="admin-password-input"
                    className="block text-xs font-bold text-plumText/80 mb-1"
                  >
                    كلمة المرور
                  </label>
                  <input
                    id="admin-password-input"
                    type="password"
                    autoComplete="current-password"
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    placeholder="••••••••"
                    className="w-full px-4 py-2.5 rounded-xl bg-white border border-brandGold/45 text-sm focus:outline-none focus:ring-2 focus:ring-brandGold"
                  />
                </div>

                {loginError && (
                  <p
                    id="admin-login-error"
                    className="text-xs font-bold text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2"
                  >
                    {loginError}
                  </p>
                )}
              </div>

              <button
                type="submit"
                id="admin-login-btn"
                disabled={isLoggingIn}
                className="w-full py-2.5 rounded-xl bg-brandPurple hover:bg-brandPurple-dark disabled:opacity-60 text-white font-bold text-sm transition-colors cursor-pointer"
              >
                {isLoggingIn ? 'جاري التحقق...' : 'دخول للوحة التحكم'}
              </button>
            </form>
          ) : (
            <div className="space-y-5">
              {/* Tabs */}
              <div className="flex flex-wrap gap-2 border-b border-brandGold/25 pb-3">
                <button
                  type="button"
                  onClick={() => setActiveTab('menu')}
                  className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                    activeTab === 'menu'
                      ? 'bg-brandPurple text-white'
                      : 'bg-cream text-brandPurple border border-brandGold/30 hover:bg-creamDark'
                  }`}
                >
                  <ListChecks className="w-4 h-4" />
                  <span>الأصناف والأسعار ({menuItems.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('categories')}
                  className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                    activeTab === 'categories'
                      ? 'bg-brandPurple text-white'
                      : 'bg-cream text-brandPurple border border-brandGold/30 hover:bg-creamDark'
                  }`}
                >
                  <Layers className="w-4 h-4" />
                  <span>الأقسام ({categories.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('settings')}
                  className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                    activeTab === 'settings'
                      ? 'bg-brandPurple text-white'
                      : 'bg-cream text-brandPurple border border-brandGold/30 hover:bg-creamDark'
                  }`}
                >
                  <Settings className="w-4 h-4" />
                  <span>الإعدادات و Firebase</span>
                </button>
              </div>

              {/* TAB 1: MENU & PRICES */}
              {activeTab === 'menu' && (
                <div className="space-y-4">
                  {/* Add Item Form */}
                  <form
                    onSubmit={handleAddItem}
                    className="rounded-2xl bg-cream border border-brandGold/30 p-4 space-y-3"
                  >
                    <div className="text-xs font-bold text-brandPurple flex items-center gap-1.5">
                      <Plus className="w-4 h-4 text-brandGold-dark" />
                      <span>إضافة صنف جديد</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                      <input
                        type="text"
                        value={newItemName}
                        onChange={(e) => setNewItemName(e.target.value)}
                        placeholder="اسم الصنف..."
                        className="sm:col-span-2 px-3 py-2 rounded-xl bg-white border border-brandGold/35 text-sm"
                      />
                      <select
                        value={newItemCat}
                        onChange={(e) => setNewItemCat(e.target.value)}
                        className="px-3 py-2 rounded-xl bg-white border border-brandGold/35 text-sm"
                      >
                        {categories.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        min={1}
                        step="any"
                        value={newItemPrice}
                        onChange={(e) => setNewItemPrice(e.target.value)}
                        placeholder="السعر (ج.م)"
                        className="px-3 py-2 rounded-xl bg-white border border-brandGold/35 text-sm font-num"
                      />
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <label className="flex items-center gap-2 text-xs font-bold text-plumText/80 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={newItemByWeight}
                          onChange={(e) => setNewItemByWeight(e.target.checked)}
                          className="rounded accent-brandPurple"
                        />
                        <span>يُباع بالوزن (يعرض ربع / نص / كيلو تلقائياً)</span>
                      </label>
                      <button
                        type="submit"
                        className="px-4 py-2 rounded-xl bg-brandPurple hover:bg-brandPurple-dark text-white text-xs font-bold transition-colors cursor-pointer"
                      >
                        إضافة للمنيو
                      </button>
                    </div>
                  </form>

                  {/* Search & Filter */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <input
                      type="text"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      placeholder="ابحث لتعديل صنف..."
                      className="sm:col-span-2 px-3.5 py-2 rounded-xl bg-white border border-brandGold/35 text-sm"
                    />
                    <select
                      value={filterCat}
                      onChange={(e) => setFilterCat(e.target.value)}
                      className="px-3 py-2 rounded-xl bg-white border border-brandGold/35 text-sm"
                    >
                      <option value="all">كل الأقسام ({menuItems.length})</option>
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Table */}
                  <div className="overflow-x-auto rounded-2xl border border-brandGold/30 bg-white">
                    <table className="w-full text-right text-xs sm:text-sm">
                      <thead className="bg-cream text-brandPurple border-b border-brandGold/25">
                        <tr>
                          <th className="py-2.5 px-3">الترتيب</th>
                          <th className="py-2.5 px-3">الصنف</th>
                          <th className="py-2.5 px-3">السعر</th>
                          <th className="py-2.5 px-3">الحالة</th>
                          <th className="py-2.5 px-3 text-center">إجراءات</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-brandGold/15">
                        {filteredItems.map((item) => {
                          const posInfo = catOrderMap.get(item.id) || { pos: 1, total: 1 };
                          const status = normalizeItemStatus(item);
                          const statusMeta = getStatusMeta(status);
                          return (
                            <tr key={item.id} className="hover:bg-cream/60">
                              <td className="py-2 px-3 whitespace-nowrap">
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    disabled={posInfo.pos <= 1}
                                    onClick={() => handleMoveItem(item.id, -1)}
                                    aria-label="تحريك لأعلى"
                                    className="w-6 h-6 rounded-md bg-cream hover:bg-brandGold/30 disabled:opacity-30 flex items-center justify-center cursor-pointer"
                                  >
                                    <ArrowUp className="w-3 h-3" />
                                  </button>
                                  <input
                                    type="number"
                                    min={1}
                                    max={posInfo.total}
                                    defaultValue={posInfo.pos}
                                    key={`${item.id}-${posInfo.pos}`}
                                    onBlur={(e) => handleJumpItemOrder(item.id, e.target.value)}
                                    className="w-11 text-center py-0.5 rounded-md border border-brandGold/30 font-num text-xs"
                                  />
                                  <button
                                    type="button"
                                    disabled={posInfo.pos >= posInfo.total}
                                    onClick={() => handleMoveItem(item.id, 1)}
                                    aria-label="تحريك لأسفل"
                                    className="w-6 h-6 rounded-md bg-cream hover:bg-brandGold/30 disabled:opacity-30 flex items-center justify-center cursor-pointer"
                                  >
                                    <ArrowDown className="w-3 h-3" />
                                  </button>
                                </div>
                              </td>
                              <td className="py-2 px-3">
                                <div className="font-bold text-plumText">{item.name}</div>
                                <div className="text-[11px] text-plumText/60">
                                  {catMap[item.category] || item.category}
                                  {item.isByWeight ? ' · بالوزن' : ''}
                                </div>
                              </td>
                              <td className="py-2 px-3">
                                <input
                                  type="number"
                                  min={1}
                                  step="any"
                                  defaultValue={item.price}
                                  key={`${item.id}-price-${item.price}`}
                                  onBlur={(e) => handleUpdatePrice(item.id, e.target.value)}
                                  className="w-20 px-2 py-1 rounded-lg border border-brandGold/40 font-num font-bold text-brandPurple text-xs sm:text-sm"
                                />
                              </td>
                              <td className="py-2 px-3">
                                <select
                                  value={status}
                                  onChange={(e) =>
                                    handleStatusChange(item.id, e.target.value as ItemStatus)
                                  }
                                  className={`px-2 py-1 rounded-lg border text-xs font-bold ${statusMeta.selectClass}`}
                                >
                                  <option value="available">متاح</option>
                                  <option value="unavailable">غير متاح</option>
                                  <option value="soon">قريباً</option>
                                </select>
                              </td>
                              <td className="py-2 px-3">
                                <div className="flex items-center justify-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => handleToggleBestseller(item.id)}
                                    title="الأكثر مبيعاً"
                                    aria-label="تبديل الأكثر مبيعاً"
                                    className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                                      item.bestseller
                                        ? 'bg-brandGold text-brandPurple-deep'
                                        : 'bg-cream text-plumText/40 hover:text-brandGold-dark'
                                    }`}
                                  >
                                    <Star className="w-4 h-4" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteItem(item)}
                                    title="حذف الصنف"
                                    aria-label="حذف الصنف"
                                    className="w-8 h-8 rounded-lg bg-red-50 hover:bg-red-600 text-red-600 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* TAB 2: CATEGORIES */}
              {activeTab === 'categories' && (
                <div className="space-y-4">
                  <form
                    onSubmit={handleAddCategory}
                    className="rounded-2xl bg-cream border border-brandGold/30 p-4 space-y-3"
                  >
                    <div className="text-xs font-bold text-brandPurple flex items-center gap-1.5">
                      <FolderPlus className="w-4 h-4 text-brandGold-dark" />
                      <span>إضافة قسم جديد</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <input
                        type="text"
                        value={newCatName}
                        onChange={(e) => setNewCatName(e.target.value)}
                        placeholder="اسم القسم الجديد..."
                        className="px-3 py-2 rounded-xl bg-white border border-brandGold/35 text-sm"
                      />
                      <input
                        type="text"
                        value={newCatSubtitle}
                        onChange={(e) => setNewCatSubtitle(e.target.value)}
                        placeholder="وصف مختصر للقسم (اختياري)..."
                        className="px-3 py-2 rounded-xl bg-white border border-brandGold/35 text-sm"
                      />
                      <button
                        type="submit"
                        className="px-4 py-2 rounded-xl bg-brandPurple hover:bg-brandPurple-dark text-white text-xs sm:text-sm font-bold cursor-pointer"
                      >
                        إضافة القسم
                      </button>
                    </div>
                  </form>

                  <div className="space-y-2">
                    {categories.map((cat, idx) => {
                      const count = menuItems.filter((i) => i.category === cat.id).length;
                      return (
                        <div
                          key={cat.id}
                          className="rounded-2xl bg-white border border-brandGold/30 p-3.5 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="font-bold text-sm text-brandPurple truncate">
                              {cat.name}{' '}
                              <span className="font-num text-xs text-brandGold-dark">
                                ({count} صنف)
                              </span>
                            </div>
                            <div className="text-xs text-plumText/65 truncate">{cat.subtitle}</div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => handleMoveCategory(idx, -1)}
                              aria-label="نقل لأعلى"
                              className="w-8 h-8 rounded-lg bg-cream hover:bg-brandGold/30 disabled:opacity-30 flex items-center justify-center cursor-pointer"
                            >
                              <ArrowUp className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === categories.length - 1}
                              onClick={() => handleMoveCategory(idx, 1)}
                              aria-label="نقل لأسفل"
                              className="w-8 h-8 rounded-lg bg-cream hover:bg-brandGold/30 disabled:opacity-30 flex items-center justify-center cursor-pointer"
                            >
                              <ArrowDown className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              disabled={categories.length <= 1}
                              onClick={() => handleDeleteCategory(cat)}
                              aria-label="حذف القسم"
                              className="w-8 h-8 rounded-lg bg-red-50 hover:bg-red-600 text-red-600 hover:text-white disabled:opacity-30 flex items-center justify-center cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* TAB 3: SETTINGS & FIREBASE SYNC */}
              {activeTab === 'settings' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Firebase Cloud Sync Status & Push Card */}
                  <div className="md:col-span-2 rounded-2xl bg-cream border border-brandGold/35 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-3.5">
                      <div
                        id="fb-status-icon"
                        className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
                          fbState.connected
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-amber-100 text-amber-700'
                        }`}
                      >
                        <Cloud className="w-6 h-6" />
                      </div>
                      <div>
                        <h4 className="font-heading text-base sm:text-lg font-bold text-brandPurple">
                          حالة المزامنة السحابية (Firebase)
                        </h4>
                        <p
                          id="fb-status-text"
                          className={`text-xs sm:text-sm font-bold mt-0.5 ${
                            fbState.connected ? 'text-emerald-700' : 'text-amber-700'
                          }`}
                        >
                          {fbState.statusText}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      id="fb-push-btn"
                      disabled={isPushingCloud}
                      onClick={handlePushCloudClick}
                      className="px-4 py-2.5 rounded-xl bg-brandPurple hover:bg-brandPurple-dark disabled:opacity-60 text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 shrink-0 transition-colors cursor-pointer"
                    >
                      <CloudUpload className="w-4 h-4 text-brandGold" />
                      <span>رفع ومزامنة الكل لـ Firebase</span>
                    </button>
                  </div>

                  {/* Connected Firebase Admin UID Card */}
                  {fbState.user && (
                    <div
                      id="admin-uid-card"
                      className="md:col-span-2 rounded-2xl bg-emerald-50 border border-emerald-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-0.5 text-xs">
                        <div className="font-bold text-emerald-900">
                          حساب المدير المتصل:{' '}
                          <span id="admin-connected-email" className="font-num" dir="ltr">
                            {fbState.user.email}
                          </span>
                        </div>
                        <div className="text-emerald-800/80 font-num break-all" dir="ltr">
                          UID: <span id="admin-connected-uid">{fbState.user.uid}</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={handleCopyUid}
                        className="px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold flex items-center gap-1.5 self-start sm:self-center cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>نسخ UID</span>
                      </button>
                    </div>
                  )}

                  {/* Cover Description */}
                  <div className="rounded-2xl bg-cream border border-brandGold/30 p-4 space-y-3">
                    <div className="text-xs font-bold text-brandPurple">وصف غلاف المنيو</div>
                    <textarea
                      rows={3}
                      value={heroDescDraft}
                      onChange={(e) => setHeroDescDraft(e.target.value)}
                      className="emoji-safe-input w-full p-3 rounded-xl bg-white border border-brandGold/35 text-xs sm:text-sm"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          const val = heroDescDraft.trim() || DEFAULT_HERO_DESCRIPTION;
                          onUpdateSettings({ ...settings, heroDescription: val });
                          onToast('تم حفظ وصف الغلاف', 'success');
                        }}
                        className="flex-1 py-2 rounded-xl bg-brandPurple text-white text-xs font-bold cursor-pointer"
                      >
                        حفظ الوصف
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setHeroDescDraft(DEFAULT_HERO_DESCRIPTION);
                          onUpdateSettings({
                            ...settings,
                            heroDescription: DEFAULT_HERO_DESCRIPTION,
                          });
                          onToast('تمت استعادة النص الافتراضي', 'info');
                        }}
                        className="px-3 py-2 rounded-xl bg-white border border-brandGold/35 text-xs font-bold cursor-pointer"
                      >
                        افتراضي
                      </button>
                    </div>
                  </div>

                  {/* Store Hours */}
                  <div className="rounded-2xl bg-cream border border-brandGold/30 p-4 space-y-3">
                    <div className="text-xs font-bold text-brandPurple flex items-center gap-1.5">
                      <Clock className="w-4 h-4 text-brandGold-dark" />
                      <span>مواعيد العمل</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="text-[11px] font-bold text-plumText/70">يفتح الساعة</label>
                        <select
                          value={openHourDraft}
                          onChange={(e) => setOpenHourDraft(Number(e.target.value))}
                          className="w-full mt-1 px-2.5 py-2 rounded-xl bg-white border border-brandGold/35 text-xs"
                        >
                          {Array.from({ length: 24 }, (_, h) => (
                            <option key={h} value={h}>
                              {formatHourLongAr(h)}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="text-[11px] font-bold text-plumText/70">يغلق الساعة</label>
                        <select
                          value={closeHourDraft}
                          onChange={(e) => setCloseHourDraft(Number(e.target.value))}
                          className="w-full mt-1 px-2.5 py-2 rounded-xl bg-white border border-brandGold/35 text-xs"
                        >
                          {Array.from({ length: 24 }, (_, i) => i + 1).map((h) => (
                            <option key={h} value={h}>
                              {formatHourLongAr(h)}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                    <div className="text-xs text-brandPurple font-semibold">
                      المعاينة: {hoursPreview.longRange}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateSettings({
                          ...settings,
                          openHour: openHourDraft,
                          closeHour: closeHourDraft,
                        });
                        onToast('تم تحديث مواعيد العمل', 'success');
                      }}
                      className="w-full py-2 rounded-xl bg-brandPurple text-white text-xs font-bold cursor-pointer"
                    >
                      حفظ المواعيد
                    </button>
                  </div>

                  {/* Announcement Bar */}
                  <div className="rounded-2xl bg-cream border border-brandGold/30 p-4 space-y-3">
                    <div className="text-xs font-bold text-brandPurple flex items-center gap-1.5">
                      <Megaphone className="w-4 h-4 text-brandGold-dark" />
                      <span>الشريط الإعلاني العلوي</span>
                    </div>
                    <input
                      type="text"
                      value={announcementDraft}
                      onChange={(e) => setAnnouncementDraft(e.target.value)}
                      className="emoji-safe-input w-full px-3 py-2 rounded-xl bg-white border border-brandGold/35 text-xs sm:text-sm"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onUpdateSettings({
                            ...settings,
                            announcementText: normalizeRedHearts(announcementDraft.trim()),
                            announcementHidden: false,
                          });
                          onToast('تم تحديث الشريط الإعلاني', 'success');
                        }}
                        className="flex-1 py-2 rounded-xl bg-brandPurple text-white text-xs font-bold cursor-pointer"
                      >
                        حفظ وإظهار
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onUpdateSettings({ ...settings, announcementHidden: true });
                          onToast('تم إخفاء الشريط الإعلاني', 'info');
                        }}
                        className="px-3 py-2 rounded-xl bg-white border border-brandGold/35 text-xs font-bold cursor-pointer"
                      >
                        إخفاء
                      </button>
                    </div>
                  </div>

                  {/* Bulk Price Adjustment */}
                  <div className="rounded-2xl bg-cream border border-brandGold/30 p-4 space-y-3">
                    <div className="text-xs font-bold text-brandPurple flex items-center gap-1.5">
                      <Percent className="w-4 h-4 text-brandGold-dark" />
                      <span>تعديل الأسعار بنسبة مئوية</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <select
                        value={bulkCat}
                        onChange={(e) => setBulkCat(e.target.value)}
                        className="px-2.5 py-2 rounded-xl bg-white border border-brandGold/35 text-xs"
                      >
                        <option value="all">جميع الأقسام</option>
                        {categories.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        value={bulkPct}
                        onChange={(e) => setBulkPct(e.target.value)}
                        placeholder="مثال: 10 أو -5"
                        className="px-3 py-2 rounded-xl bg-white border border-brandGold/35 text-xs font-num"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleBulkAdjust}
                      className="w-full py-2 rounded-xl bg-brandGold text-brandPurple-deep text-xs font-bold cursor-pointer"
                    >
                      تطبيق التعديل
                    </button>
                  </div>

                  {/* Backup / Restore */}
                  <div className="rounded-2xl bg-cream border border-brandGold/30 p-4 space-y-3">
                    <div className="text-xs font-bold text-brandPurple">النسخ الاحتياطي والاستعادة</div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={handleExportJson}
                        className="flex-1 py-2 px-3 rounded-xl bg-brandPurple text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>تصدير JSON</span>
                      </button>
                      <label className="flex-1 py-2 px-3 rounded-xl bg-white border border-brandGold/40 text-brandPurple text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer">
                        <Upload className="w-3.5 h-3.5" />
                        <span>استيراد JSON</span>
                        <input
                          type="file"
                          accept="application/json"
                          className="hidden"
                          onChange={(e) => handleImportJson(e.target.files?.[0])}
                        />
                      </label>
                    </div>
                    <button
                      type="button"
                      onClick={handleResetDefaults}
                      className="w-full py-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>استعادة المنيو الافتراضي</span>
                    </button>
                  </div>

                  {/* QR Code */}
                  <div className="rounded-2xl bg-cream border border-brandGold/30 p-4 space-y-3">
                    <div className="text-xs font-bold text-brandPurple flex items-center gap-1.5">
                      <QrCode className="w-4 h-4 text-brandGold-dark" />
                      <span>باركود المنيو للطباعة</span>
                    </div>
                    <input
                      type="url"
                      value={qrUrl}
                      onChange={(e) => setQrUrl(e.target.value)}
                      dir="ltr"
                      className="w-full px-3 py-1.5 rounded-xl bg-white border border-brandGold/35 text-xs font-num"
                    />
                    <div
                      id="qr-print-stage"
                      className="bg-white rounded-2xl p-3 border border-brandGold/30 flex items-center justify-between gap-3"
                    >
                      <img
                        src={`https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(safeQrUrl)}`}
                        alt="رمز QR لكتاب منيو New Cookies"
                        className="w-20 h-20 rounded-xl border border-brandGold/30"
                      />
                      <div className="flex-1 text-right space-y-1">
                        <div className="font-heading text-sm font-bold text-brandPurple">
                          New Cookies Menu
                        </div>
                        <p className="text-[11px] text-plumText/65">
                          امسح الرمز لتصفح كتاب المنيو
                        </p>
                        <button
                          type="button"
                          onClick={() => window.print()}
                          className="mt-1 px-3 py-1.5 rounded-lg bg-brandPurple text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          <span>طباعة البطاقة</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Change Admin Password */}
                  <form
                    onSubmit={handleChangePassword}
                    className="md:col-span-2 rounded-2xl bg-cream border border-brandGold/30 p-4 space-y-3"
                  >
                    <div className="text-xs font-bold text-brandPurple flex items-center gap-1.5">
                      <KeyRound className="w-4 h-4 text-brandGold-dark" />
                      <span>
                        {fbState.user
                          ? 'تغيير كلمة مرور حساب Firebase'
                          : 'تغيير كلمة مرور الإدارة المحلية'}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <input
                        type="password"
                        value={oldPass}
                        onChange={(e) => setOldPass(e.target.value)}
                        placeholder="كلمة المرور الحالية"
                        className="px-3 py-2 rounded-xl bg-white border border-brandGold/35 text-xs sm:text-sm"
                      />
                      <input
                        type="password"
                        value={newPass}
                        onChange={(e) => setNewPass(e.target.value)}
                        placeholder="كلمة المرور الجديدة"
                        className="px-3 py-2 rounded-xl bg-white border border-brandGold/35 text-xs sm:text-sm"
                      />
                      <button
                        type="submit"
                        className="py-2 rounded-xl bg-brandPurple text-white text-xs sm:text-sm font-bold cursor-pointer"
                      >
                        تحديث كلمة المرور
                      </button>
                    </div>
                  </form>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
