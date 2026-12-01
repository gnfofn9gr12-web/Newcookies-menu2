import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Cloud,
  CloudUpload,
  Copy,
  Download,
  FolderPlus,
  Image as ImageIcon,
  KeyRound,
  Layers,
  ListChecks,
  Lock,
  LogOut,
  MapPin,
  Megaphone,
  Minus,
  Pencil,
  Percent,
  PhoneCall,
  Plus,
  Printer,
  QrCode,
  RotateCcw,
  Settings,
  Share2,
  Shield,
  Star,
  Trash2,
  Type,
  Upload,
  X,
} from 'lucide-react';
import { BRAND_LOGO_DATA_URL } from '../data/brandLogo';
import {
  DEFAULT_BRANCHES,
  DEFAULT_CATEGORIES,
  DEFAULT_CONTACT_EYEBROW,
  DEFAULT_CONTACT_PHONE,
  DEFAULT_CONTACT_PHONE_LABEL,
  DEFAULT_CONTACT_TITLE,
  DEFAULT_COVER_TITLE,
  DEFAULT_COVER_TOP_TAGLINE,
  DEFAULT_HEADER_SUBTITLE,
  DEFAULT_HERO_DESCRIPTION,
  DEFAULT_ITEMS_PER_PAGE,
  DEFAULT_QR_TITLE_TEXT,
  DEFAULT_SHARE_DESCRIPTION,
  DEFAULT_SHARE_TITLE,
  MAX_ITEMS_PER_PAGE,
  MIN_ITEMS_PER_PAGE,
  buildDefaultBookMenu,
  type ItemStatus,
  type MenuCategory,
  type MenuItem,
  type StoreBranch,
  type StoreSettings,
} from '../data/defaultCatalog';
import {
  applyBulkPricePercentage,
  buildBookPages,
  clampItemsPerPage,
  createCategoryEntry,
  deleteCategoryEntry,
  getStatusMeta,
  moveItemToPositionInCategory,
  normalizeItemStatus,
  normalizeRedHearts,
  reorderCategories,
  reorderItemInCategory,
  sanitizeBranches,
  sanitizeBrandLogoUrl,
  sanitizeCategoryItemsPerPage,
  sortMenuItemsDefault,
  updateCategoryEntry,
  updateMenuItemEntry,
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

const DEFAULT_QR_URL = 'https://newcookies-menu2.vercel.app';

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
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [editItemNameDraft, setEditItemNameDraft] = useState('');
  const [editItemCatDraft, setEditItemCatDraft] = useState('');
  const [editItemByWeightDraft, setEditItemByWeightDraft] = useState(false);

  // Categories tab
  const [newCatName, setNewCatName] = useState('');
  const [newCatSubtitle, setNewCatSubtitle] = useState('');
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [editCatNameDraft, setEditCatNameDraft] = useState('');
  const [editCatSubtitleDraft, setEditCatSubtitleDraft] = useState('');

  // Settings tab
  const [heroDescDraft, setHeroDescDraft] = useState(settings.heroDescription);
  const [headerSubtitleDraft, setHeaderSubtitleDraft] = useState(settings.headerSubtitle);
  const [coverTopTaglineDraft, setCoverTopTaglineDraft] = useState(settings.coverTopTagline);
  const [coverTitleDraft, setCoverTitleDraft] = useState(settings.coverTitle);
  const [coverSummaryTextDraft, setCoverSummaryTextDraft] = useState(settings.coverSummaryText);
  const [coverItemsCountTextDraft, setCoverItemsCountTextDraft] = useState(
    settings.coverItemsCountText,
  );
  const [coverSummaryHiddenDraft, setCoverSummaryHiddenDraft] = useState(
    Boolean(settings.coverSummaryHidden),
  );
  const [shareTitleDraft, setShareTitleDraft] = useState(
    settings.shareTitle || DEFAULT_SHARE_TITLE,
  );
  const [shareDescDraft, setShareDescDraft] = useState(
    settings.shareDescription || DEFAULT_SHARE_DESCRIPTION,
  );
  const [contactEyebrowDraft, setContactEyebrowDraft] = useState(settings.contactEyebrow);
  const [contactTitleDraft, setContactTitleDraft] = useState(settings.contactTitle);
  const [contactPhoneLabelDraft, setContactPhoneLabelDraft] = useState(settings.contactPhoneLabel);
  const [contactPhoneDraft, setContactPhoneDraft] = useState(settings.contactPhone);
  const [branchesDraft, setBranchesDraft] = useState<StoreBranch[]>(() =>
    sanitizeBranches(settings.branches).map((b) => ({ ...b })),
  );
  const [announcementDraft, setAnnouncementDraft] = useState(settings.announcementText);
  const [itemsPerPageInput, setItemsPerPageInput] = useState(
    String(clampItemsPerPage(settings.itemsPerPage, DEFAULT_ITEMS_PER_PAGE)),
  );
  const [bulkCat, setBulkCat] = useState('all');
  const [bulkPct, setBulkPct] = useState('');
  const [qrUrl, setQrUrl] = useState(DEFAULT_QR_URL);
  const [qrTitleDraft, setQrTitleDraft] = useState(settings.qrTitleText);
  const [qrSubtitleDraft, setQrSubtitleDraft] = useState(settings.qrSubtitleText);
  const [brandLogoUrlDraft, setBrandLogoUrlDraft] = useState(settings.brandLogoUrl || '');
  const [isProcessingLogo, setIsProcessingLogo] = useState(false);
  const [oldPass, setOldPass] = useState('');
  const [newPass, setNewPass] = useState('');

  useEffect(() => {
    if (open) {
      setHeroDescDraft(settings.heroDescription);
      setHeaderSubtitleDraft(settings.headerSubtitle);
      setCoverTopTaglineDraft(settings.coverTopTagline);
      setCoverTitleDraft(settings.coverTitle);
      setCoverSummaryTextDraft(settings.coverSummaryText);
      setCoverItemsCountTextDraft(settings.coverItemsCountText);
      setCoverSummaryHiddenDraft(Boolean(settings.coverSummaryHidden));
      setShareTitleDraft(settings.shareTitle || DEFAULT_SHARE_TITLE);
      setShareDescDraft(settings.shareDescription || DEFAULT_SHARE_DESCRIPTION);
      setContactEyebrowDraft(settings.contactEyebrow);
      setContactTitleDraft(settings.contactTitle);
      setContactPhoneLabelDraft(settings.contactPhoneLabel);
      setContactPhoneDraft(settings.contactPhone);
      setBranchesDraft(sanitizeBranches(settings.branches).map((b) => ({ ...b })));
      setQrTitleDraft(settings.qrTitleText);
      setQrSubtitleDraft(settings.qrSubtitleText);
      setBrandLogoUrlDraft(settings.brandLogoUrl || '');
      setAnnouncementDraft(settings.announcementText);
      setItemsPerPageInput(
        String(clampItemsPerPage(settings.itemsPerPage, DEFAULT_ITEMS_PER_PAGE)),
      );
      setLoginError('');
    }
  }, [open, settings]);

  if (!open) return null;

  const currentItemsPerPage = clampItemsPerPage(settings.itemsPerPage, DEFAULT_ITEMS_PER_PAGE);
  const categoryPerPageMap = sanitizeCategoryItemsPerPage(settings.categoryItemsPerPage);

  const previewBookPages = buildBookPages(categories, menuItems, {
    itemsPerPage: currentItemsPerPage,
    categoryItemsPerPage: categoryPerPageMap,
  });
  const totalInnerPages = Math.max(1, previewBookPages.length - 2);
  const itemPageMap: Record<string, number> = {};
  previewBookPages.forEach((p) => {
    if (p.type === 'category') {
      p.items.forEach((it) => {
        itemPageMap[it.id] = p.pageNumber;
      });
    }
  });

  const applyGlobalItemsPerPage = (nextVal: number) => {
    const clamped = clampItemsPerPage(nextVal, currentItemsPerPage);
    setItemsPerPageInput(String(clamped));
    if (clamped === currentItemsPerPage) return;
    onUpdateSettings({
      ...settings,
      itemsPerPage: clamped,
      categoryItemsPerPage: categoryPerPageMap,
    });
    onToast(`تم تحديث عدد المنتجات في كل صفحة إلى ${clamped}`, 'success');
  };

  const commitGlobalItemsPerPageInput = () => {
    const parsed = Math.round(Number(itemsPerPageInput));
    if (!Number.isFinite(parsed) || parsed < MIN_ITEMS_PER_PAGE || parsed > MAX_ITEMS_PER_PAGE) {
      setItemsPerPageInput(String(currentItemsPerPage));
      onToast(
        `أدخل رقماً صحيحاً بين ${MIN_ITEMS_PER_PAGE} و ${MAX_ITEMS_PER_PAGE}`,
        'info',
      );
      return;
    }
    applyGlobalItemsPerPage(parsed);
  };

  const applyCategoryItemsPerPage = (catId: string, nextVal: number | null) => {
    const nextMap = { ...categoryPerPageMap };
    if (nextVal === null) {
      if (!(catId in nextMap)) return;
      delete nextMap[catId];
      onUpdateSettings({
        ...settings,
        itemsPerPage: currentItemsPerPage,
        categoryItemsPerPage: nextMap,
      });
      onToast(`تمت استعادة العدد الافتراضي لقسم ${catMap[catId] || catId}`, 'info');
      return;
    }
    const clamped = clampItemsPerPage(nextVal, currentItemsPerPage);
    if (nextMap[catId] === clamped) return;
    nextMap[catId] = clamped;
    onUpdateSettings({
      ...settings,
      itemsPerPage: currentItemsPerPage,
      categoryItemsPerPage: nextMap,
    });
    onToast(`تم ضبط قسم ${catMap[catId] || catId} على ${clamped} منتج لكل صفحة`, 'success');
  };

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

  const safeQrUrl = /^https?:\/\//i.test(qrUrl.trim())
    ? qrUrl.trim()
    : DEFAULT_QR_URL;
  const defaultQrBranchesLine =
    sanitizeBranches(settings.branches)
      .map((b) => b.name.trim())
      .filter(Boolean)
      .join(' • ') || 'المحمودية • المنشية الجديدة';
  const resolvedQrTitle = qrTitleDraft.trim();
  const resolvedQrSubtitle = qrSubtitleDraft.trim() || defaultQrBranchesLine;
  const resolvedBrandLogo = sanitizeBrandLogoUrl(settings.brandLogoUrl) || BRAND_LOGO_DATA_URL;

  const handleBrandLogoUpload = (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onToast('يرجى اختيار ملف صورة صالح (PNG / WebP / JPG).', 'error');
      return;
    }
    setIsProcessingLogo(true);
    const reader = new FileReader();
    reader.onload = () => {
      const rawDataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!rawDataUrl) {
        setIsProcessingLogo(false);
        onToast('تعذّر قراءة ملف الصورة.', 'error');
        return;
      }
      const img = new Image();
      img.onload = () => {
        try {
          const maxDim = 520;
          const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
          const targetW = Math.max(1, Math.round((img.width || maxDim) * scale));
          const targetH = Math.max(1, Math.round((img.height || maxDim) * scale));
          const canvas = document.createElement('canvas');
          canvas.width = targetW;
          canvas.height = targetH;
          const ctx = canvas.getContext('2d');
          if (!ctx) throw new Error('Canvas unavailable');
          ctx.clearRect(0, 0, targetW, targetH);
          ctx.drawImage(img, 0, 0, targetW, targetH);

          let optimized = canvas.toDataURL('image/webp', 0.9);
          if (!optimized.startsWith('data:image/webp')) {
            optimized = canvas.toDataURL('image/png');
          }
          const safeUrl = sanitizeBrandLogoUrl(optimized);
          if (!safeUrl) {
            throw new Error('Invalid image output');
          }
          setBrandLogoUrlDraft(safeUrl);
          onUpdateSettings({
            ...settings,
            brandLogoUrl: safeUrl,
          });
          onToast('تم تحديث شعار المحل بنجاح في الباركود والموقع ومعاينة الرابط', 'success');
        } catch {
          onToast('تعذّر تجهيز صورة اللوجو. جرّب صورة أخرى.', 'error');
        } finally {
          setIsProcessingLogo(false);
        }
      };
      img.onerror = () => {
        setIsProcessingLogo(false);
        onToast('تعذّر تحميل ملف الصورة المختار.', 'error');
      };
      img.src = rawDataUrl;
    };
    reader.onerror = () => {
      setIsProcessingLogo(false);
      onToast('تعذّر قراءة ملف الصورة.', 'error');
    };
    reader.readAsDataURL(file);
  };

  const handleSaveBrandLogoUrl = () => {
    const trimmed = brandLogoUrlDraft.trim();
    if (!trimmed) {
      onUpdateSettings({ ...settings, brandLogoUrl: '' });
      onToast('تمت استعادة الشعار الافتراضي بنجاح', 'info');
      return;
    }
    const safeUrl = sanitizeBrandLogoUrl(trimmed);
    if (!safeUrl) {
      onToast('يرجى إدخال رابط صورة صحيح يبدأ بـ https:// أو رفع صورة من الجهاز.', 'error');
      return;
    }
    setBrandLogoUrlDraft(safeUrl);
    onUpdateSettings({ ...settings, brandLogoUrl: safeUrl });
    onToast('تم حفظ شعار المحل الجديد بنجاح', 'success');
  };

  const handleResetBrandLogo = () => {
    setBrandLogoUrlDraft('');
    onUpdateSettings({ ...settings, brandLogoUrl: '' });
    onToast('تمت استعادة شعار New Cookies الافتراضي', 'info');
  };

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
                  {/* Quick Items-Per-Page Control Bar */}
                  <div className="rounded-2xl bg-cream border border-brandGold/35 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-brandPurple/10 text-brandPurple flex items-center justify-center shrink-0">
                        <BookOpen className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="text-xs sm:text-sm font-bold text-brandPurple">
                          عدد المنتجات في كل صفحة
                        </div>
                        <div className="text-[11px] text-plumText/65">
                          إجمالي صفحات الأصناف حالياً:{' '}
                          <strong className="font-num text-brandPurple">{totalInnerPages}</strong>{' '}
                          صفحة
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <div className="inline-flex items-center rounded-xl bg-white border border-brandGold/40 overflow-hidden">
                        <button
                          type="button"
                          id="menu-per-page-dec"
                          disabled={currentItemsPerPage <= MIN_ITEMS_PER_PAGE}
                          onClick={() => applyGlobalItemsPerPage(currentItemsPerPage - 1)}
                          aria-label="إنقاص منتج من كل صفحة"
                          title="إنقاص منتج"
                          className="w-9 h-9 flex items-center justify-center text-brandPurple hover:bg-cream disabled:opacity-35 transition-colors cursor-pointer"
                        >
                          <Minus className="w-4 h-4" />
                        </button>
                        <input
                          id="menu-per-page-input"
                          type="number"
                          min={MIN_ITEMS_PER_PAGE}
                          max={MAX_ITEMS_PER_PAGE}
                          value={itemsPerPageInput}
                          onChange={(e) => setItemsPerPageInput(e.target.value)}
                          onBlur={commitGlobalItemsPerPageInput}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              commitGlobalItemsPerPageInput();
                            }
                          }}
                          aria-label="عدد المنتجات في كل صفحة"
                          className="w-14 h-9 text-center font-num font-bold text-sm text-brandPurple border-x border-brandGold/25 focus:outline-none focus:bg-cream/50"
                        />
                        <button
                          type="button"
                          id="menu-per-page-inc"
                          disabled={currentItemsPerPage >= MAX_ITEMS_PER_PAGE}
                          onClick={() => applyGlobalItemsPerPage(currentItemsPerPage + 1)}
                          aria-label="زيادة منتج في كل صفحة"
                          title="زيادة منتج"
                          className="w-9 h-9 flex items-center justify-center text-brandPurple hover:bg-cream disabled:opacity-35 transition-colors cursor-pointer"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={commitGlobalItemsPerPageInput}
                        className="px-3.5 py-2 rounded-xl bg-brandPurple hover:bg-brandPurple-dark text-white text-xs font-bold transition-colors cursor-pointer"
                      >
                        تطبيق
                      </button>
                    </div>
                  </div>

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
                        <span>يُباع بالوزن (يُعرض السعر للكيلو)</span>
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
                          const isEditingItem = editingItemId === item.id;

                          const startItemEdit = () => {
                            setEditingItemId(item.id);
                            setEditItemNameDraft(item.name);
                            setEditItemCatDraft(item.category);
                            setEditItemByWeightDraft(Boolean(item.isByWeight));
                          };

                          const saveItemEdit = () => {
                            const res = updateMenuItemEntry(menuItems, categories, item.id, {
                              name: normalizeRedHearts(editItemNameDraft),
                              category: editItemCatDraft,
                              isByWeight: editItemByWeightDraft,
                            });
                            if (!res.ok) {
                              onToast(res.error, 'error');
                              return;
                            }
                            onUpdateCatalog(
                              categories,
                              res.items,
                              res.categoryChanged ? undefined : res.item,
                            );
                            setEditingItemId(null);
                            onToast(`تم تحديث صنف «${res.item.name}» بنجاح`, 'success');
                          };

                          return (
                            <tr key={item.id} data-item-row={item.id} className="hover:bg-cream/60">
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
                                {isEditingItem ? (
                                  <div className="space-y-2 min-w-[200px]">
                                    <input
                                      id="edit-item-name-input"
                                      type="text"
                                      value={editItemNameDraft}
                                      onChange={(e) => setEditItemNameDraft(e.target.value)}
                                      onKeyDown={(e) => {
                                        if (e.key === 'Enter') {
                                          e.preventDefault();
                                          saveItemEdit();
                                        } else if (e.key === 'Escape') {
                                          e.stopPropagation();
                                          setEditingItemId(null);
                                        }
                                      }}
                                      placeholder="اسم الصنف..."
                                      className="emoji-safe-input w-full px-2.5 py-1.5 rounded-lg bg-cream/70 border border-brandPurple/40 text-xs sm:text-sm font-bold text-plumText"
                                    />
                                    <div className="flex flex-wrap items-center gap-2">
                                      <select
                                        id="edit-item-cat-select"
                                        value={editItemCatDraft}
                                        onChange={(e) => setEditItemCatDraft(e.target.value)}
                                        className="px-2 py-1 rounded-lg bg-white border border-brandGold/35 text-[11px] font-bold text-brandPurple"
                                      >
                                        {categories.map((c) => (
                                          <option key={c.id} value={c.id}>
                                            {c.name}
                                          </option>
                                        ))}
                                      </select>
                                      <label className="flex items-center gap-1 text-[11px] font-bold text-plumText/80 cursor-pointer">
                                        <input
                                          type="checkbox"
                                          checked={editItemByWeightDraft}
                                          onChange={(e) =>
                                            setEditItemByWeightDraft(e.target.checked)
                                          }
                                          className="rounded accent-brandPurple"
                                        />
                                        <span>بالوزن</span>
                                      </label>
                                    </div>
                                    <div className="flex items-center gap-1.5">
                                      <button
                                        type="button"
                                        id="save-item-edit-btn"
                                        onClick={saveItemEdit}
                                        className="px-3 py-1 rounded-lg bg-brandPurple hover:bg-brandPurple-dark text-white text-[11px] font-bold cursor-pointer"
                                      >
                                        حفظ الاسم
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setEditingItemId(null)}
                                        className="px-2.5 py-1 rounded-lg bg-cream hover:bg-creamDark text-plumText/75 text-[11px] font-bold cursor-pointer"
                                      >
                                        إلغاء
                                      </button>
                                    </div>
                                  </div>
                                ) : (
                                  <>
                                    <div className="font-bold text-plumText">{item.name}</div>
                                    <div className="text-[11px] text-plumText/60">
                                      {catMap[item.category] || item.category}
                                      {item.isByWeight ? ' · بالوزن' : ''}
                                      {itemPageMap[item.id] ? (
                                        <span className="font-num text-brandGold-dark font-semibold">
                                          {' '}
                                          · صفحة {itemPageMap[item.id]}
                                        </span>
                                      ) : null}
                                    </div>
                                  </>
                                )}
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
                                    data-edit-item-btn={item.id}
                                    onClick={() =>
                                      isEditingItem ? setEditingItemId(null) : startItemEdit()
                                    }
                                    title="تعديل اسم الصنف والقسم"
                                    aria-label={`تعديل اسم صنف ${item.name}`}
                                    className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                                      isEditingItem
                                        ? 'bg-brandPurple text-white'
                                        : 'bg-cream hover:bg-brandGold/30 text-brandPurple'
                                    }`}
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>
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

                  <div className="space-y-2.5">
                    {categories.map((cat, idx) => {
                      const count = menuItems.filter((i) => i.category === cat.id).length;
                      const isEditing = editingCatId === cat.id;

                      const startEdit = () => {
                        setEditingCatId(cat.id);
                        setEditCatNameDraft(cat.name);
                        setEditCatSubtitleDraft(cat.subtitle || '');
                      };

                      const saveEdit = () => {
                        const res = updateCategoryEntry(categories, cat.id, {
                          name: editCatNameDraft,
                          subtitle: normalizeRedHearts(editCatSubtitleDraft),
                        });
                        if (!res.ok) {
                          onToast(res.error, 'error');
                          return;
                        }
                        onUpdateCatalog(res.categories, menuItems);
                        setEditingCatId(null);
                        onToast(`تم تحديث قسم «${res.category.name}» بنجاح`, 'success');
                      };

                      return (
                        <div
                          key={cat.id}
                          data-category-row={cat.id}
                          className="rounded-2xl bg-white border border-brandGold/30 p-3.5 space-y-3"
                        >
                          <div className="flex items-center justify-between gap-3">
                            <div className="min-w-0">
                              <div className="font-bold text-sm text-brandPurple truncate">
                                {cat.name}{' '}
                                <span className="font-num text-xs text-brandGold-dark">
                                  ({count} صنف)
                                </span>
                              </div>
                              <div className="text-xs text-plumText/65 truncate">
                                {cat.subtitle ? (
                                  cat.subtitle
                                ) : (
                                  <span className="italic text-plumText/40">بدون وصف فرعي</span>
                                )}
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                data-edit-cat-btn={cat.id}
                                onClick={() => (isEditing ? setEditingCatId(null) : startEdit())}
                                aria-label={`تعديل وصف واسم قسم ${cat.name}`}
                                title="تعديل الاسم والوصف الفرعي"
                                className={`px-2.5 h-8 rounded-lg text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer ${
                                  isEditing
                                    ? 'bg-brandPurple text-white'
                                    : 'bg-cream hover:bg-brandGold/30 text-brandPurple'
                                }`}
                              >
                                <Pencil className="w-3.5 h-3.5" />
                                <span>تعديل</span>
                              </button>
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

                          {isEditing && (
                            <div className="pt-2.5 border-t border-brandGold/20 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                              <div className="space-y-1">
                                <label className="block text-[11px] font-bold text-brandPurple">
                                  اسم القسم
                                </label>
                                <input
                                  id="edit-cat-name-input"
                                  type="text"
                                  value={editCatNameDraft}
                                  onChange={(e) => setEditCatNameDraft(e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                      e.preventDefault();
                                      saveEdit();
                                    }
                                  }}
                                  className="emoji-safe-input w-full px-3 py-1.5 rounded-xl bg-cream/60 border border-brandGold/35 text-xs sm:text-sm"
                                />
                              </div>

                              <div className="space-y-1">
                                <label className="block text-[11px] font-bold text-brandPurple">
                                  الوصف المختصر أسفل اسم القسم (اتركه فارغاً لإخفائه)
                                </label>
                                <input
                                  id="edit-cat-subtitle-input"
                                  type="text"
                                  value={editCatSubtitleDraft}
                                  onChange={(e) => setEditCatSubtitleDraft(e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                      e.preventDefault();
                                      saveEdit();
                                    }
                                  }}
                                  placeholder="مثال: بسبوسة، كنافة، بقلاوة، جلاش..."
                                  className="emoji-safe-input w-full px-3 py-1.5 rounded-xl bg-cream/60 border border-brandGold/35 text-xs sm:text-sm"
                                />
                              </div>

                              <div className="sm:col-span-2 flex items-center justify-end gap-2">
                                <button
                                  type="button"
                                  onClick={() => setEditingCatId(null)}
                                  className="px-3 py-1.5 rounded-xl bg-cream hover:bg-creamDark text-plumText/75 text-xs font-bold cursor-pointer"
                                >
                                  إلغاء
                                </button>
                                <button
                                  type="button"
                                  id="save-cat-edit-btn"
                                  onClick={saveEdit}
                                  className="px-4 py-1.5 rounded-xl bg-brandPurple hover:bg-brandPurple-dark text-white text-xs font-bold cursor-pointer"
                                >
                                  حفظ التعديل
                                </button>
                              </div>
                            </div>
                          )}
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

                  {/* Book Pagination Control Card (Global + Per-Category) */}
                  <div className="md:col-span-2 rounded-2xl bg-cream border border-brandGold/35 p-4 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-brandPurple/10 text-brandPurple flex items-center justify-center shrink-0">
                          <BookOpen className="w-5 h-5" />
                        </div>
                        <div>
                          <h4 className="font-heading text-base font-bold text-brandPurple">
                            التحكم في عدد المنتجات بكل صفحة
                          </h4>
                          <p className="text-xs text-plumText/65">
                            اكتب العدد مباشرة أو استخدم أزرار (+) و (-) — إجمالي صفحات الأصناف
                            حالياً:{' '}
                            <strong className="font-num text-brandPurple">{totalInnerPages}</strong>{' '}
                            صفحة
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <div className="inline-flex items-center rounded-xl bg-white border border-brandGold/40 overflow-hidden">
                          <button
                            type="button"
                            id="items-per-page-dec"
                            disabled={currentItemsPerPage <= MIN_ITEMS_PER_PAGE}
                            onClick={() => applyGlobalItemsPerPage(currentItemsPerPage - 1)}
                            aria-label="إنقاص عدد المنتجات في الصفحة"
                            className="w-9 h-9 flex items-center justify-center text-brandPurple hover:bg-cream disabled:opacity-35 transition-colors cursor-pointer"
                          >
                            <Minus className="w-4 h-4" />
                          </button>
                          <input
                            id="items-per-page-input"
                            type="number"
                            min={MIN_ITEMS_PER_PAGE}
                            max={MAX_ITEMS_PER_PAGE}
                            value={itemsPerPageInput}
                            onChange={(e) => setItemsPerPageInput(e.target.value)}
                            onBlur={commitGlobalItemsPerPageInput}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                commitGlobalItemsPerPageInput();
                              }
                            }}
                            aria-label="عدد المنتجات الافتراضي في كل صفحة"
                            className="w-16 h-9 text-center font-num font-bold text-sm text-brandPurple border-x border-brandGold/25 focus:outline-none focus:bg-cream/50"
                          />
                          <button
                            type="button"
                            id="items-per-page-inc"
                            disabled={currentItemsPerPage >= MAX_ITEMS_PER_PAGE}
                            onClick={() => applyGlobalItemsPerPage(currentItemsPerPage + 1)}
                            aria-label="زيادة عدد المنتجات في الصفحة"
                            className="w-9 h-9 flex items-center justify-center text-brandPurple hover:bg-cream disabled:opacity-35 transition-colors cursor-pointer"
                          >
                            <Plus className="w-4 h-4" />
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={commitGlobalItemsPerPageInput}
                          className="px-3.5 py-2 rounded-xl bg-brandPurple hover:bg-brandPurple-dark text-white text-xs font-bold transition-colors cursor-pointer"
                        >
                          حفظ العدد
                        </button>

                        {currentItemsPerPage !== DEFAULT_ITEMS_PER_PAGE && (
                          <button
                            type="button"
                            onClick={() => applyGlobalItemsPerPage(DEFAULT_ITEMS_PER_PAGE)}
                            className="px-3 py-2 rounded-xl bg-white border border-brandGold/35 hover:bg-creamDark text-brandPurple text-xs font-bold transition-colors cursor-pointer"
                          >
                            افتراضي ({DEFAULT_ITEMS_PER_PAGE})
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Optional Per-Category Custom Count */}
                    <details className="rounded-xl bg-white/80 border border-brandGold/25 p-3">
                      <summary className="text-xs font-bold text-brandPurple cursor-pointer select-none">
                        تخصيص عدد المنتجات لكل قسم على حدة (اختياري)
                      </summary>
                      <div className="mt-3 space-y-2">
                        {categories.map((cat) => {
                          const catTotalItems = menuItems.filter(
                            (it) => it.category === cat.id,
                          ).length;
                          const isCustom = cat.id in categoryPerPageMap;
                          const effectiveCount = isCustom
                            ? categoryPerPageMap[cat.id]
                            : currentItemsPerPage;
                          const catPageCount =
                            catTotalItems === 0
                              ? 1
                              : Math.max(1, Math.ceil(catTotalItems / effectiveCount));

                          return (
                            <div
                              key={cat.id}
                              className="flex flex-wrap items-center justify-between gap-2 py-2 px-2.5 rounded-xl bg-cream/60 border border-brandGold/20"
                            >
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-plumText">
                                  {cat.name}{' '}
                                  <span className="font-num text-brandGold-dark">
                                    ({catTotalItems} صنف · {catPageCount} صفحة)
                                  </span>
                                </div>
                              </div>

                              <div className="flex items-center gap-1.5">
                                <div className="inline-flex items-center rounded-lg bg-white border border-brandGold/35 overflow-hidden">
                                  <button
                                    type="button"
                                    disabled={effectiveCount <= MIN_ITEMS_PER_PAGE}
                                    onClick={() =>
                                      applyCategoryItemsPerPage(cat.id, effectiveCount - 1)
                                    }
                                    aria-label={`إنقاص عدد المنتجات في صفحة ${cat.name}`}
                                    className="w-7 h-7 flex items-center justify-center text-brandPurple hover:bg-cream disabled:opacity-35 cursor-pointer"
                                  >
                                    <Minus className="w-3.5 h-3.5" />
                                  </button>
                                  <input
                                    type="number"
                                    min={MIN_ITEMS_PER_PAGE}
                                    max={MAX_ITEMS_PER_PAGE}
                                    defaultValue={effectiveCount}
                                    key={`${cat.id}-limit-${effectiveCount}`}
                                    onBlur={(e) => {
                                      const parsed = Math.round(Number(e.target.value));
                                      if (
                                        Number.isFinite(parsed) &&
                                        parsed >= MIN_ITEMS_PER_PAGE &&
                                        parsed <= MAX_ITEMS_PER_PAGE
                                      ) {
                                        applyCategoryItemsPerPage(cat.id, parsed);
                                      } else {
                                        e.target.value = String(effectiveCount);
                                      }
                                    }}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter') {
                                        (e.target as HTMLInputElement).blur();
                                      }
                                    }}
                                    aria-label={`عدد المنتجات في صفحة ${cat.name}`}
                                    className="w-12 h-7 text-center font-num font-bold text-xs text-brandPurple border-x border-brandGold/20 focus:outline-none"
                                  />
                                  <button
                                    type="button"
                                    disabled={effectiveCount >= MAX_ITEMS_PER_PAGE}
                                    onClick={() =>
                                      applyCategoryItemsPerPage(cat.id, effectiveCount + 1)
                                    }
                                    aria-label={`زيادة عدد المنتجات في صفحة ${cat.name}`}
                                    className="w-7 h-7 flex items-center justify-center text-brandPurple hover:bg-cream disabled:opacity-35 cursor-pointer"
                                  >
                                    <Plus className="w-3.5 h-3.5" />
                                  </button>
                                </div>

                                {isCustom && (
                                  <button
                                    type="button"
                                    onClick={() => applyCategoryItemsPerPage(cat.id, null)}
                                    title="استعادة العدد العام"
                                    className="px-2 py-1 rounded-lg bg-white border border-brandGold/30 hover:bg-creamDark text-[11px] font-bold text-plumText/75 cursor-pointer"
                                  >
                                    افتراضي
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </details>
                  </div>

                  {/* Cover & Top Header Editable Texts Card */}
                  <div className="md:col-span-2 rounded-2xl bg-cream border border-brandGold/35 p-4 space-y-3.5">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-brandPurple/10 text-brandPurple flex items-center justify-center shrink-0">
                        <Type className="w-4 h-4" />
                      </div>
                      <div>
                        <h4 className="font-heading text-base font-bold text-brandPurple">
                          تعديل نصوص الغلاف والشريط العلوي
                        </h4>
                        <p className="text-xs text-plumText/65">
                          عدّل النصوص الظاهرة في الشريط العلوي وغلاف الكتاب وملخص الأقسام (اترك أي
                          حقل فارغاً لإخفائه أو العرض التلقائي)
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label
                          htmlFor="admin-header-subtitle-input"
                          className="block text-xs font-bold text-brandPurple"
                        >
                          النص الفرعي في الشريط العلوي (تحت New Cookies)
                        </label>
                        <input
                          id="admin-header-subtitle-input"
                          type="text"
                          value={headerSubtitleDraft}
                          onChange={(e) => setHeaderSubtitleDraft(e.target.value)}
                          placeholder={DEFAULT_HEADER_SUBTITLE}
                          className="emoji-safe-input w-full px-3 py-2 rounded-xl bg-white border border-brandGold/35 text-xs sm:text-sm"
                        />
                      </div>

                      <div className="space-y-1">
                        <label
                          htmlFor="admin-cover-tagline-input"
                          className="block text-xs font-bold text-brandPurple"
                        >
                          العبارة العلوية للغلاف (فوق اللوجو)
                        </label>
                        <input
                          id="admin-cover-tagline-input"
                          type="text"
                          value={coverTopTaglineDraft}
                          onChange={(e) => setCoverTopTaglineDraft(e.target.value)}
                          placeholder={DEFAULT_COVER_TOP_TAGLINE}
                          className="emoji-safe-input w-full px-3 py-2 rounded-xl bg-white border border-brandGold/35 text-xs sm:text-sm"
                        />
                      </div>

                      <div className="space-y-1">
                        <label
                          htmlFor="admin-cover-title-input"
                          className="block text-xs font-bold text-brandPurple"
                        >
                          العنوان الرئيسي للغلاف (تحت اللوجو)
                        </label>
                        <input
                          id="admin-cover-title-input"
                          type="text"
                          value={coverTitleDraft}
                          onChange={(e) => setCoverTitleDraft(e.target.value)}
                          placeholder={DEFAULT_COVER_TITLE}
                          className="emoji-safe-input w-full px-3 py-2 rounded-xl bg-white border border-brandGold/35 text-xs sm:text-sm"
                        />
                      </div>

                      <div className="space-y-1">
                        <label
                          htmlFor="admin-cover-count-input"
                          className="block text-xs font-bold text-brandPurple"
                        >
                          سطر عدد الأصناف (اختياري — اتركه فارغاً للتلقائي)
                        </label>
                        <input
                          id="admin-cover-count-input"
                          type="text"
                          value={coverItemsCountTextDraft}
                          onChange={(e) => setCoverItemsCountTextDraft(e.target.value)}
                          placeholder={`${menuItems.length} صنف محدث بالأسعار (أو اكتب {count})`}
                          className="emoji-safe-input w-full px-3 py-2 rounded-xl bg-white border border-brandGold/35 text-xs sm:text-sm"
                        />
                      </div>

                      <div className="sm:col-span-2 space-y-1">
                        <label
                          htmlFor="admin-cover-summary-input"
                          className="block text-xs font-bold text-brandPurple"
                        >
                          نص ملخص الأقسام أسفل الوصف (اتركه فارغاً لعرض أسماء الأقسام تلقائياً)
                        </label>
                        <input
                          id="admin-cover-summary-input"
                          type="text"
                          value={coverSummaryTextDraft}
                          onChange={(e) => setCoverSummaryTextDraft(e.target.value)}
                          placeholder={categories.map((c) => c.name).join(' · ')}
                          className="emoji-safe-input w-full px-3 py-2 rounded-xl bg-white border border-brandGold/35 text-xs sm:text-sm"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                      <label className="flex items-center gap-2 text-xs font-bold text-plumText/80 cursor-pointer">
                        <input
                          id="admin-cover-summary-hidden-checkbox"
                          type="checkbox"
                          checked={coverSummaryHiddenDraft}
                          onChange={(e) => setCoverSummaryHiddenDraft(e.target.checked)}
                          className="rounded accent-brandPurple"
                        />
                        <span>إخفاء صندوق ملخص الأقسام وعدد الأصناف من الغلاف</span>
                      </label>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          id="admin-save-cover-texts-btn"
                          onClick={() => {
                            onUpdateSettings({
                              ...settings,
                              headerSubtitle: normalizeRedHearts(headerSubtitleDraft.trim()),
                              coverTopTagline: normalizeRedHearts(coverTopTaglineDraft.trim()),
                              coverTitle: normalizeRedHearts(coverTitleDraft.trim()),
                              coverSummaryText: normalizeRedHearts(coverSummaryTextDraft.trim()),
                              coverItemsCountText: normalizeRedHearts(
                                coverItemsCountTextDraft.trim(),
                              ),
                              coverSummaryHidden: coverSummaryHiddenDraft,
                            });
                            onToast('تم حفظ نصوص الغلاف والشريط العلوي بنجاح', 'success');
                          }}
                          className="px-4 py-2 rounded-xl bg-brandPurple hover:bg-brandPurple-dark text-white text-xs font-bold transition-colors cursor-pointer"
                        >
                          حفظ نصوص الغلاف
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setHeaderSubtitleDraft(DEFAULT_HEADER_SUBTITLE);
                            setCoverTopTaglineDraft(DEFAULT_COVER_TOP_TAGLINE);
                            setCoverTitleDraft(DEFAULT_COVER_TITLE);
                            setCoverSummaryTextDraft('');
                            setCoverItemsCountTextDraft('');
                            setCoverSummaryHiddenDraft(false);
                            onUpdateSettings({
                              ...settings,
                              headerSubtitle: DEFAULT_HEADER_SUBTITLE,
                              coverTopTagline: DEFAULT_COVER_TOP_TAGLINE,
                              coverTitle: DEFAULT_COVER_TITLE,
                              coverSummaryText: '',
                              coverItemsCountText: '',
                              coverSummaryHidden: false,
                            });
                            onToast('تمت استعادة النصوص الافتراضية للغلاف', 'info');
                          }}
                          className="px-3 py-2 rounded-xl bg-white border border-brandGold/35 hover:bg-creamDark text-brandPurple text-xs font-bold transition-colors cursor-pointer"
                        >
                          افتراضي
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Link Share Preview (WhatsApp & Messenger) */}
                  <div className="md:col-span-2 rounded-2xl bg-cream border border-brandGold/35 p-4 space-y-4">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-brandPurple/10 text-brandPurple flex items-center justify-center shrink-0">
                        <Share2 className="w-4 h-4" />
                      </div>
                      <div>
                        <h4 className="font-heading text-base font-bold text-brandPurple">
                          معاينة الرابط عند المشاركة (واتساب وماسنجر)
                        </h4>
                        <p className="text-xs text-plumText/65">
                          عدّل العنوان والوصف اللذين يظهران تلقائياً أسفل الرابط عند إرساله في رسائل
                          واتساب أو ماسنجر
                        </p>
                      </div>
                    </div>

                    {/* Live WhatsApp-style Preview Card */}
                    <div className="rounded-2xl bg-[#1F2C34] text-white p-3 sm:p-3.5 border border-white/10 shadow-sm">
                      <div className="flex items-center gap-3">
                        <div className="w-16 h-16 rounded-xl bg-[#4C1046] border border-brandGold/70 overflow-hidden shrink-0 flex items-center justify-center p-1.5">
                          <img
                            src={resolvedBrandLogo}
                            alt="معاينة شعار New Cookies"
                            className="w-full h-full object-contain"
                          />
                        </div>
                        <div className="min-w-0 flex-1 space-y-0.5 text-right">
                          <div className="text-xs sm:text-sm font-bold text-white leading-snug line-clamp-2">
                            {shareTitleDraft.trim() || DEFAULT_SHARE_TITLE}
                          </div>
                          <div className="text-[11px] sm:text-xs text-white/75 leading-relaxed line-clamp-2">
                            {shareDescDraft.trim() || DEFAULT_SHARE_DESCRIPTION}
                          </div>
                          <div className="text-[11px] text-white/55 font-num pt-0.5" dir="ltr">
                            newcookies-menu2.vercel.app
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-3">
                      <div className="space-y-1">
                        <label
                          htmlFor="admin-share-title-input"
                          className="block text-xs font-bold text-brandPurple"
                        >
                          عنوان معاينة الرابط
                        </label>
                        <input
                          id="admin-share-title-input"
                          type="text"
                          value={shareTitleDraft}
                          onChange={(e) => setShareTitleDraft(e.target.value)}
                          placeholder={DEFAULT_SHARE_TITLE}
                          className="emoji-safe-input w-full px-3 py-2 rounded-xl bg-white border border-brandGold/35 text-xs sm:text-sm"
                        />
                      </div>

                      <div className="space-y-1">
                        <label
                          htmlFor="admin-share-desc-input"
                          className="block text-xs font-bold text-brandPurple"
                        >
                          وصف معاينة الرابط
                        </label>
                        <textarea
                          id="admin-share-desc-input"
                          rows={2}
                          value={shareDescDraft}
                          onChange={(e) => setShareDescDraft(e.target.value)}
                          placeholder={DEFAULT_SHARE_DESCRIPTION}
                          className="emoji-safe-input w-full p-3 rounded-xl bg-white border border-brandGold/35 text-xs sm:text-sm"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          id="admin-save-share-meta-btn"
                          onClick={() => {
                            const nextTitle =
                              shareTitleDraft.trim() || DEFAULT_SHARE_TITLE;
                            const nextDesc =
                              shareDescDraft.trim() || DEFAULT_SHARE_DESCRIPTION;
                            setShareTitleDraft(nextTitle);
                            setShareDescDraft(nextDesc);
                            onUpdateSettings({
                              ...settings,
                              shareTitle: nextTitle,
                              shareDescription: nextDesc,
                            });
                            onToast('تم حفظ نصوص معاينة الرابط بنجاح', 'success');
                          }}
                          className="px-4 py-2 rounded-xl bg-brandPurple hover:bg-brandPurple-dark text-white text-xs font-bold transition-colors cursor-pointer"
                        >
                          حفظ نصوص المشاركة
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setShareTitleDraft(DEFAULT_SHARE_TITLE);
                            setShareDescDraft(DEFAULT_SHARE_DESCRIPTION);
                            onUpdateSettings({
                              ...settings,
                              shareTitle: DEFAULT_SHARE_TITLE,
                              shareDescription: DEFAULT_SHARE_DESCRIPTION,
                            });
                            onToast('تمت استعادة نصوص المشاركة الافتراضية', 'info');
                          }}
                          className="px-3 py-2 rounded-xl bg-white border border-brandGold/35 hover:bg-creamDark text-brandPurple text-xs font-bold transition-colors cursor-pointer"
                        >
                          افتراضي
                        </button>
                      </div>

                      <button
                        type="button"
                        id="admin-copy-fresh-share-url-btn"
                        onClick={async () => {
                          const freshUrl = `${DEFAULT_QR_URL}/?v=${Math.floor(Date.now() / 1000)}`;
                          try {
                            await navigator.clipboard.writeText(freshUrl);
                            onToast(
                              'تم نسخ رابط محدّث يظهر النص الجديد فوراً في واتساب!',
                              'success',
                            );
                          } catch {
                            onToast(`انسخ الرابط: ${freshUrl}`, 'info');
                          }
                        }}
                        className="px-3.5 py-2 rounded-xl bg-brandGold/25 hover:bg-brandGold/40 border border-brandGold/50 text-brandPurple-deep text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>نسخ رابط محدّث لواتساب</span>
                      </button>
                    </div>
                  </div>

                  {/* Contact Header, Phone & Branches Editor */}
                  <div className="md:col-span-2 rounded-2xl bg-cream border border-brandGold/35 p-4 space-y-4">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-brandPurple/10 text-brandPurple flex items-center justify-center shrink-0">
                        <PhoneCall className="w-4 h-4" />
                      </div>
                      <div>
                        <h4 className="font-heading text-base font-bold text-brandPurple">
                          تعديل صفحة الفروع والتواصل ورقم الهاتف
                        </h4>
                        <p className="text-xs text-plumText/65">
                          عدّل عنوان صفحة التواصل ورقم الطلب (يُحدّث تلقائياً في الغلاف وكل
                          الصفحات) وعناوين الفروع وروابط الخرائط
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label
                          htmlFor="admin-contact-eyebrow-input"
                          className="block text-xs font-bold text-brandPurple"
                        >
                          السطر العلوي في صفحة التواصل
                        </label>
                        <input
                          id="admin-contact-eyebrow-input"
                          type="text"
                          value={contactEyebrowDraft}
                          onChange={(e) => setContactEyebrowDraft(e.target.value)}
                          placeholder={DEFAULT_CONTACT_EYEBROW}
                          className="emoji-safe-input w-full px-3 py-2 rounded-xl bg-white border border-brandGold/35 text-xs sm:text-sm"
                        />
                      </div>

                      <div className="space-y-1">
                        <label
                          htmlFor="admin-contact-title-input"
                          className="block text-xs font-bold text-brandPurple"
                        >
                          العنوان الرئيسي لصفحة التواصل
                        </label>
                        <input
                          id="admin-contact-title-input"
                          type="text"
                          value={contactTitleDraft}
                          onChange={(e) => setContactTitleDraft(e.target.value)}
                          placeholder={DEFAULT_CONTACT_TITLE}
                          className="emoji-safe-input w-full px-3 py-2 rounded-xl bg-white border border-brandGold/35 text-xs sm:text-sm"
                        />
                      </div>

                      <div className="space-y-1">
                        <label
                          htmlFor="admin-contact-phone-label-input"
                          className="block text-xs font-bold text-brandPurple"
                        >
                          عنوان خانة الرقم
                        </label>
                        <input
                          id="admin-contact-phone-label-input"
                          type="text"
                          value={contactPhoneLabelDraft}
                          onChange={(e) => setContactPhoneLabelDraft(e.target.value)}
                          placeholder={DEFAULT_CONTACT_PHONE_LABEL}
                          className="emoji-safe-input w-full px-3 py-2 rounded-xl bg-white border border-brandGold/35 text-xs sm:text-sm"
                        />
                      </div>

                      <div className="space-y-1">
                        <label
                          htmlFor="admin-contact-phone-input"
                          className="block text-xs font-bold text-brandPurple"
                        >
                          رقم التواصل والطلب
                        </label>
                        <input
                          id="admin-contact-phone-input"
                          type="tel"
                          dir="ltr"
                          value={contactPhoneDraft}
                          onChange={(e) => setContactPhoneDraft(e.target.value)}
                          placeholder={DEFAULT_CONTACT_PHONE}
                          className="w-full px-3 py-2 rounded-xl bg-white border border-brandGold/35 text-xs sm:text-sm font-num text-left"
                        />
                      </div>
                    </div>

                    {/* Editable Branches List */}
                    <div className="space-y-2.5 pt-1">
                      <div className="flex items-center justify-between gap-2">
                        <div className="text-xs font-bold text-brandPurple flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-brandGold-dark" />
                          <span>الفروع والعناوين ({branchesDraft.length})</span>
                        </div>
                        <button
                          type="button"
                          id="admin-add-branch-btn"
                          onClick={() => {
                            setBranchesDraft((prev) => [
                              ...prev,
                              {
                                id: `branch_${Date.now().toString(36)}`,
                                badge: `فرع ${prev.length + 1}`,
                                name: '',
                                address: '',
                                mapUrl: '',
                              },
                            ]);
                          }}
                          className="px-3 py-1.5 rounded-xl bg-white hover:bg-creamDark border border-brandGold/40 text-brandPurple text-xs font-bold inline-flex items-center gap-1 transition-colors cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>إضافة فرع</span>
                        </button>
                      </div>

                      <div className="space-y-2.5">
                        {branchesDraft.map((branch, idx) => (
                          <div
                            key={branch.id}
                            data-admin-branch-row={branch.id}
                            className="rounded-xl bg-white border border-brandGold/30 p-3 space-y-2.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11px] font-bold text-brandGold-dark">
                                فرع رقم {idx + 1}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  setBranchesDraft((prev) =>
                                    prev.filter((b) => b.id !== branch.id),
                                  )
                                }
                                aria-label={`حذف فرع ${branch.name || idx + 1}`}
                                className="px-2 py-1 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" />
                                <span>حذف</span>
                              </button>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                              <input
                                type="text"
                                data-branch-field="badge"
                                value={branch.badge}
                                onChange={(e) =>
                                  setBranchesDraft((prev) =>
                                    prev.map((b) =>
                                      b.id === branch.id ? { ...b, badge: e.target.value } : b,
                                    ),
                                  )
                                }
                                placeholder="التسمية (مثال: الفرع الرئيسي)"
                                className="emoji-safe-input w-full px-3 py-1.5 rounded-xl bg-cream/60 border border-brandGold/30 text-xs"
                              />
                              <input
                                type="text"
                                data-branch-field="name"
                                value={branch.name}
                                onChange={(e) =>
                                  setBranchesDraft((prev) =>
                                    prev.map((b) =>
                                      b.id === branch.id ? { ...b, name: e.target.value } : b,
                                    ),
                                  )
                                }
                                placeholder="اسم الفرع (مثال: المحمودية)"
                                className="emoji-safe-input w-full px-3 py-1.5 rounded-xl bg-cream/60 border border-brandGold/30 text-xs font-bold"
                              />
                              <input
                                type="text"
                                data-branch-field="address"
                                value={branch.address}
                                onChange={(e) =>
                                  setBranchesDraft((prev) =>
                                    prev.map((b) =>
                                      b.id === branch.id ? { ...b, address: e.target.value } : b,
                                    ),
                                  )
                                }
                                placeholder="العنوان التفصيلي للفرع"
                                className="emoji-safe-input sm:col-span-2 w-full px-3 py-1.5 rounded-xl bg-cream/60 border border-brandGold/30 text-xs"
                              />
                              <input
                                type="url"
                                dir="ltr"
                                data-branch-field="mapUrl"
                                value={branch.mapUrl || ''}
                                onChange={(e) =>
                                  setBranchesDraft((prev) =>
                                    prev.map((b) =>
                                      b.id === branch.id ? { ...b, mapUrl: e.target.value } : b,
                                    ),
                                  )
                                }
                                placeholder="رابط خرائط جوجل (اختياري — يُنشأ تلقائياً من العنوان لو فارغ)"
                                className="sm:col-span-2 w-full px-3 py-1.5 rounded-xl bg-cream/60 border border-brandGold/30 text-xs font-num text-left"
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        id="admin-save-contact-btn"
                        onClick={() => {
                          const cleanedBranches = sanitizeBranches(branchesDraft);
                          const nextPhone =
                            contactPhoneDraft.trim() || DEFAULT_CONTACT_PHONE;
                          setContactPhoneDraft(nextPhone);
                          setBranchesDraft(cleanedBranches.map((b) => ({ ...b })));
                          onUpdateSettings({
                            ...settings,
                            contactEyebrow: normalizeRedHearts(contactEyebrowDraft.trim()),
                            contactTitle: normalizeRedHearts(contactTitleDraft.trim()),
                            contactPhoneLabel: normalizeRedHearts(contactPhoneLabelDraft.trim()),
                            contactPhone: nextPhone,
                            branches: cleanedBranches,
                          });
                          onToast('تم حفظ بيانات التواصل والفروع بنجاح', 'success');
                        }}
                        className="px-4 py-2 rounded-xl bg-brandPurple hover:bg-brandPurple-dark text-white text-xs font-bold transition-colors cursor-pointer"
                      >
                        حفظ بيانات التواصل والفروع
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const defaultBranchesCopy = DEFAULT_BRANCHES.map((b) => ({ ...b }));
                          setContactEyebrowDraft(DEFAULT_CONTACT_EYEBROW);
                          setContactTitleDraft(DEFAULT_CONTACT_TITLE);
                          setContactPhoneLabelDraft(DEFAULT_CONTACT_PHONE_LABEL);
                          setContactPhoneDraft(DEFAULT_CONTACT_PHONE);
                          setBranchesDraft(defaultBranchesCopy);
                          onUpdateSettings({
                            ...settings,
                            contactEyebrow: DEFAULT_CONTACT_EYEBROW,
                            contactTitle: DEFAULT_CONTACT_TITLE,
                            contactPhoneLabel: DEFAULT_CONTACT_PHONE_LABEL,
                            contactPhone: DEFAULT_CONTACT_PHONE,
                            branches: defaultBranchesCopy,
                          });
                          onToast('تمت استعادة بيانات التواصل والفروع الافتراضية', 'info');
                        }}
                        className="px-3 py-2 rounded-xl bg-white border border-brandGold/35 hover:bg-creamDark text-brandPurple text-xs font-bold transition-colors cursor-pointer"
                      >
                        افتراضي
                      </button>
                    </div>
                  </div>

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

                  {/* QR Code Printable Card (Matching Reference Plum & Gold Design) */}
                  <div className="md:col-span-2 rounded-2xl bg-cream border border-brandGold/35 p-4 sm:p-5 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="text-sm font-bold text-brandPurple flex items-center gap-2">
                        <QrCode className="w-4 h-4 text-brandGold-dark" />
                        <span>باركود المنيو القابل للطباعة</span>
                      </div>
                      <div className="text-[11px] text-plumText/65">
                        يتم تحديث الباركود تلقائياً حسب الرابط أدناه
                      </div>
                    </div>

                    <div className="space-y-3">
                      <div className="space-y-1">
                        <label
                          htmlFor="qr-url-input"
                          className="block text-xs font-bold text-brandPurple"
                        >
                          رابط المنيو داخل الباركود
                        </label>
                        <input
                          id="qr-url-input"
                          type="url"
                          value={qrUrl}
                          onChange={(e) => setQrUrl(e.target.value)}
                          dir="ltr"
                          aria-label="رابط المنيو لرمز QR"
                          className="w-full px-3.5 py-2 rounded-xl bg-white border border-brandGold/35 text-xs sm:text-sm font-num text-plumText"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <label
                            htmlFor="qr-title-input"
                            className="block text-xs font-bold text-brandPurple"
                          >
                            العبارة الرئيسية أسفل الباركود
                          </label>
                          <input
                            id="qr-title-input"
                            type="text"
                            value={qrTitleDraft}
                            onChange={(e) => setQrTitleDraft(e.target.value)}
                            placeholder={DEFAULT_QR_TITLE_TEXT}
                            className="emoji-safe-input w-full px-3 py-2 rounded-xl bg-white border border-brandGold/35 text-xs sm:text-sm"
                          />
                        </div>

                        <div className="space-y-1">
                          <label
                            htmlFor="qr-subtitle-input"
                            className="block text-xs font-bold text-brandPurple"
                          >
                            السطر الفرعي أسفل الباركود (اتركه فارغاً لعرض الفروع تلقائياً)
                          </label>
                          <input
                            id="qr-subtitle-input"
                            type="text"
                            value={qrSubtitleDraft}
                            onChange={(e) => setQrSubtitleDraft(e.target.value)}
                            placeholder={defaultQrBranchesLine}
                            className="emoji-safe-input w-full px-3 py-2 rounded-xl bg-white border border-brandGold/35 text-xs sm:text-sm"
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          id="admin-save-qr-texts-btn"
                          onClick={() => {
                            const nextTitle = qrTitleDraft.trim();
                            const nextSubtitle = qrSubtitleDraft.trim();
                            onUpdateSettings({
                              ...settings,
                              qrTitleText: nextTitle,
                              qrSubtitleText: nextSubtitle,
                            });
                            onToast('تم حفظ النصوص أسفل الباركود بنجاح', 'success');
                          }}
                          className="px-4 py-1.5 rounded-xl bg-brandPurple hover:bg-brandPurple-dark text-white text-xs font-bold transition-colors cursor-pointer"
                        >
                          حفظ نصوص الباركود
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setQrTitleDraft(DEFAULT_QR_TITLE_TEXT);
                            setQrSubtitleDraft('');
                            onUpdateSettings({
                              ...settings,
                              qrTitleText: DEFAULT_QR_TITLE_TEXT,
                              qrSubtitleText: '',
                            });
                            onToast('تمت استعادة نصوص الباركود الافتراضية', 'info');
                          }}
                          className="px-3 py-1.5 rounded-xl bg-white border border-brandGold/35 hover:bg-creamDark text-brandPurple text-xs font-bold transition-colors cursor-pointer"
                        >
                          افتراضي
                        </button>
                      </div>
                    </div>

                    {/* Brand Logo Editor (Applies to QR Card, Top-Right Header, Cover & Link Preview) */}
                    <div className="rounded-2xl bg-white/80 border border-brandGold/30 p-3.5 sm:p-4 space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="text-xs sm:text-sm font-bold text-brandPurple flex items-center gap-2">
                          <ImageIcon className="w-4 h-4 text-brandGold-dark" />
                          <span>تعديل شعار المحل (اللوجو)</span>
                        </div>
                        <span className="text-[11px] text-plumText/65">
                          يتحدّث تلقائياً فوق الباركود، الشعار أعلى اليمين، الغلاف، ومعاينة الرابط
                        </span>
                      </div>

                      <div className="flex flex-col sm:flex-row items-center gap-3.5">
                        <div className="qr-card-surface w-28 h-20 rounded-2xl border-2 border-brandGold/80 p-2 flex items-center justify-center shrink-0 shadow-sm">
                          <img
                            id="admin-logo-preview-img"
                            src={resolvedBrandLogo}
                            alt="معاينة شعار المحل الحالي"
                            className="max-w-full max-h-full object-contain drop-shadow-[0_3px_8px_rgba(0,0,0,0.35)]"
                          />
                        </div>

                        <div className="flex-1 w-full space-y-2.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <label className="px-3.5 py-2 rounded-xl bg-brandPurple hover:bg-brandPurple-dark text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer">
                              <Upload className="w-3.5 h-3.5 text-brandGold" />
                              <span>
                                {isProcessingLogo ? 'جاري تجهيز الصورة...' : 'رفع لوجو جديد من الجهاز'}
                              </span>
                              <input
                                id="admin-logo-file-input"
                                type="file"
                                accept="image/png,image/webp,image/jpeg,image/gif"
                                className="hidden"
                                onChange={(e) => {
                                  const f = e.target.files?.[0];
                                  e.target.value = '';
                                  handleBrandLogoUpload(f);
                                }}
                              />
                            </label>

                            <button
                              type="button"
                              id="admin-reset-logo-btn"
                              onClick={handleResetBrandLogo}
                              className="px-3 py-2 rounded-xl bg-cream hover:bg-creamDark border border-brandGold/40 text-brandPurple text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              <span>استعادة اللوجو الافتراضي</span>
                            </button>
                          </div>

                          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                            <input
                              id="admin-logo-url-input"
                              type="text"
                              value={
                                brandLogoUrlDraft.startsWith('data:image/')
                                  ? ''
                                  : brandLogoUrlDraft
                              }
                              onChange={(e) => setBrandLogoUrlDraft(e.target.value)}
                              dir="ltr"
                              placeholder="أو الصق رابط صورة مباشر https://..."
                              aria-label="رابط صورة شعار المحل"
                              className="flex-1 px-3 py-1.5 rounded-xl bg-white border border-brandGold/35 text-xs font-num text-plumText"
                            />
                            <button
                              type="button"
                              id="admin-save-logo-url-btn"
                              onClick={handleSaveBrandLogoUrl}
                              className="px-3.5 py-1.5 rounded-xl bg-brandGold hover:bg-brandGold-light text-brandPurple-deep text-xs font-bold transition-colors cursor-pointer shrink-0"
                            >
                              حفظ الرابط
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Printable Stage (prints ONLY this clean card with exact plum & gold colors) */}
                    <div
                      id="qr-print-stage"
                      className="flex items-center justify-center py-3 sm:py-4"
                    >
                      <div
                        id="qr-print-card"
                        className="qr-card-surface w-[310px] sm:w-[348px] rounded-[30px] border-[3px] border-brandGold px-5 sm:px-6 pt-5 pb-8 shadow-[0_22px_50px_-14px_rgba(36,11,35,0.45)] flex flex-col items-center text-center"
                      >
                        {/* Top New Cookies Transparent Logo directly on Royal Plum Background */}
                        <div className="w-[186px] sm:w-[208px] h-[112px] sm:h-[124px] flex items-center justify-center">
                          <img
                            id="qr-card-logo-img"
                            src={resolvedBrandLogo}
                            alt="شعار New Cookies"
                            className="max-w-full max-h-full object-contain drop-shadow-[0_6px_14px_rgba(0,0,0,0.32)]"
                          />
                        </div>

                        {/* Live QR Code inside Crisp White Rounded Square */}
                        <div className="mt-4 w-[216px] h-[216px] sm:w-[236px] sm:h-[236px] rounded-[26px] bg-white p-3.5 sm:p-4 flex items-center justify-center shadow-sm">
                          <img
                            id="qr-card-image"
                            src={`https://api.qrserver.com/v1/create-qr-code/?size=600x600&margin=0&color=000000&bgcolor=FFFFFF&data=${encodeURIComponent(safeQrUrl)}`}
                            crossOrigin="anonymous"
                            alt="رمز QR لكتاب منيو New Cookies"
                            className="w-full h-full object-contain"
                          />
                        </div>

                        {/* Bottom Arabic Callout & Subtitle */}
                        <div className="mt-6 space-y-2.5 w-full">
                          {resolvedQrTitle && (
                            <div
                              id="qr-card-title-text"
                              className="font-body text-[15px] sm:text-[16.5px] font-bold text-brandGold-light leading-snug break-words"
                            >
                              {resolvedQrTitle}
                            </div>
                          )}
                          {resolvedQrSubtitle && (
                            <div
                              id="qr-card-subtitle-text"
                              className="font-body text-xs sm:text-[13.5px] font-medium text-brandGold-light/80 break-words"
                            >
                              {resolvedQrSubtitle}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Print & Download Controls (outside #qr-print-stage so buttons never print) */}
                    <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                      <button
                        type="button"
                        id="qr-print-btn"
                        onClick={() => window.print()}
                        className="px-5 py-2.5 rounded-xl bg-brandPurple hover:bg-brandPurple-dark text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 shadow-sm transition-colors cursor-pointer"
                      >
                        <Printer className="w-4 h-4 text-brandGold" />
                        <span>طباعة البطاقة</span>
                      </button>

                      <button
                        type="button"
                        id="qr-download-btn"
                        onClick={async () => {
                          try {
                            const W = 1080;
                            const H = 1480;
                            const canvas = document.createElement('canvas');
                            canvas.width = W;
                            canvas.height = H;
                            const ctx = canvas.getContext('2d');
                            if (!ctx) throw new Error('Canvas unavailable');

                            const drawRoundedRect = (
                              x: number,
                              y: number,
                              w: number,
                              h: number,
                              r: number,
                            ) => {
                              ctx.beginPath();
                              ctx.moveTo(x + r, y);
                              ctx.lineTo(x + w - r, y);
                              ctx.quadraticCurveTo(x + w, y, x + w, y + r);
                              ctx.lineTo(x + w, y + h - r);
                              ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
                              ctx.lineTo(x + r, y + h);
                              ctx.quadraticCurveTo(x, y + h, x, y + h - r);
                              ctx.lineTo(x, y + r);
                              ctx.quadraticCurveTo(x, y, x + r, y);
                              ctx.closePath();
                            };

                            // Crisp white outer margin
                            ctx.fillStyle = '#FFFFFF';
                            ctx.fillRect(0, 0, W, H);

                            // Plum card background
                            const pad = 44;
                            const cardW = W - pad * 2;
                            const cardH = H - pad * 2;
                            const grad = ctx.createRadialGradient(
                              pad + cardW * 0.28,
                              pad + cardH * 0.18,
                              40,
                              pad + cardW * 0.5,
                              pad + cardH * 0.5,
                              cardH * 0.85,
                            );
                            grad.addColorStop(0, '#5B2457');
                            grad.addColorStop(0.55, '#4A1B47');
                            grad.addColorStop(1, '#3D143B');

                            drawRoundedRect(pad, pad, cardW, cardH, 86);
                            ctx.fillStyle = grad;
                            ctx.fill();
                            ctx.lineWidth = 9;
                            ctx.strokeStyle = '#D4A373';
                            ctx.stroke();

                            // Helper to load image safely
                            const loadImg = (src: string, anonymous = false) =>
                              new Promise<HTMLImageElement>((resolve, reject) => {
                                const img = new Image();
                                if (anonymous) img.crossOrigin = 'anonymous';
                                img.onload = () => resolve(img);
                                img.onerror = reject;
                                img.src = src;
                              });

                            // Top Transparent Brand Logo directly on Plum Card (no white box)
                            const logoAreaY = pad + 54;
                            const logoMaxW = 540;
                            const logoMaxH = 315;
                            let logoImg: HTMLImageElement;
                            try {
                              const isRemote = /^https?:\/\//i.test(resolvedBrandLogo);
                              logoImg = await loadImg(resolvedBrandLogo, isRemote);
                            } catch {
                              logoImg = await loadImg(BRAND_LOGO_DATA_URL);
                            }
                            const imgW = logoImg.naturalWidth || logoImg.width || logoMaxW;
                            const imgH = logoImg.naturalHeight || logoImg.height || logoMaxH;
                            const fitScale = Math.min(logoMaxW / imgW, logoMaxH / imgH);
                            const drawW = imgW * fitScale;
                            const drawH = imgH * fitScale;
                            ctx.drawImage(
                              logoImg,
                              (W - drawW) / 2,
                              logoAreaY + (logoMaxH - drawH) / 2,
                              drawW,
                              drawH,
                            );

                            // Center White Rounded QR Box
                            const qrBoxSize = 680;
                            const qrBoxX = (W - qrBoxSize) / 2;
                            const qrBoxY = logoAreaY + logoMaxH + 46;
                            drawRoundedRect(qrBoxX, qrBoxY, qrBoxSize, qrBoxSize, 76);
                            ctx.fillStyle = '#FFFFFF';
                            ctx.fill();

                            const qrApiUrl = `https://api.qrserver.com/v1/create-qr-code/?size=600x600&margin=0&color=000000&bgcolor=FFFFFF&data=${encodeURIComponent(safeQrUrl)}`;
                            const qrImg = await loadImg(qrApiUrl, true);
                            const qrInnerPad = 48;
                            ctx.drawImage(
                              qrImg,
                              qrBoxX + qrInnerPad,
                              qrBoxY + qrInnerPad,
                              qrBoxSize - qrInnerPad * 2,
                              qrBoxSize - qrInnerPad * 2,
                            );

                            // Bottom Arabic Copy
                            ctx.textAlign = 'center';
                            ctx.direction = 'rtl';
                            if (resolvedQrTitle) {
                              ctx.fillStyle = '#EAD0B3';
                              ctx.font = '700 54px "Tajawal", sans-serif';
                              ctx.fillText(
                                resolvedQrTitle,
                                W / 2,
                                qrBoxY + qrBoxSize + 115,
                                W - 160,
                              );
                            }
                            if (resolvedQrSubtitle) {
                              ctx.fillStyle = 'rgba(234, 208, 179, 0.82)';
                              ctx.font = '500 38px "Tajawal", sans-serif';
                              ctx.fillText(
                                resolvedQrSubtitle,
                                W / 2,
                                qrBoxY + qrBoxSize + (resolvedQrTitle ? 190 : 140),
                                W - 160,
                              );
                            }

                            const link = document.createElement('a');
                            link.href = canvas.toDataURL('image/png');
                            link.download = 'new-cookies-menu-qr.png';
                            link.click();
                            onToast('تم تحميل بطاقة الباركود بجودة عالية للطباعة!', 'success');
                          } catch {
                            onToast('تعذر تحميل الصورة — يمكنك استخدام زر طباعة البطاقة مباشرة', 'error');
                          }
                        }}
                        className="px-5 py-2.5 rounded-xl bg-white hover:bg-creamDark text-brandPurple border border-brandGold/45 text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-colors cursor-pointer"
                      >
                        <Download className="w-4 h-4 text-brandGold-dark" />
                        <span>تحميل البطاقة كصورة PNG</span>
                      </button>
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
