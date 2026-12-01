export type ItemStatus = 'available' | 'unavailable' | 'soon';

export interface MenuCategory {
  id: string;
  name: string;
  subtitle: string;
  image: string;
}

export interface MenuItem {
  id: string;
  name: string;
  category: string;
  price: number;
  bestseller: boolean;
  isByWeight: boolean;
  status: ItemStatus;
  available: boolean;
  image: string;
  sortOrder?: number;
}

export const DEFAULT_ITEMS_PER_PAGE = 10;
export const MIN_ITEMS_PER_PAGE = 1;
export const MAX_ITEMS_PER_PAGE = 30;
export const DEFAULT_HEADER_SUBTITLE = 'كتاب المنيو • منذ 2017';
export const DEFAULT_COVER_TOP_TAGLINE = 'حلواني ومخبوزات • Since 2017';
export const DEFAULT_COVER_TITLE = 'قائمة الأسعار والمنيو';
export const DEFAULT_SHARE_TITLE = 'New Cookies | كتاب المنيو - منذ 2017';
export const DEFAULT_SHARE_DESCRIPTION =
  'تصفح كتاب المنيو لحلواني New Cookies منذ 2017 بالأسعار المحدثة للأصناف الشرقية والغربية والمخبوزات والتورت والنواعم.';
export const DEFAULT_CONTACT_EYEBROW = 'تواصل مباشر وفروعنا';
export const DEFAULT_CONTACT_TITLE = 'نيو كوكيز .. منذ 2017';
export const DEFAULT_CONTACT_PHONE_LABEL = 'رقم التواصل والطلب';
export const DEFAULT_CONTACT_PHONE = '01200051912';
export const DEFAULT_QR_TITLE_TEXT = 'امسح الكود لتصفح المنيو والأسعار';

export interface StoreBranch {
  id: string;
  badge: string;
  name: string;
  address: string;
  mapUrl?: string;
}

export const DEFAULT_BRANCHES: StoreBranch[] = [
  {
    id: 'branch_1',
    badge: 'الفرع الرئيسي',
    name: 'المحمودية',
    address: 'المحمودية - بجوار برج سما',
    mapUrl:
      'https://www.google.com/maps/search/?api=1&query=%D8%A7%D9%84%D9%85%D8%AD%D9%85%D9%88%D8%AF%D9%8A%D8%A9+%D8%A8%D8%AC%D9%88%D8%A7%D8%B1+%D8%A8%D8%B1%D8%AC+%D8%B3%D9%85%D8%A7+%D8%A7%D9%84%D8%A8%D8%AD%D9%8A%D8%B1%D8%A9',
  },
  {
    id: 'branch_2',
    badge: 'الفرع الثاني',
    name: 'المنشية الجديدة',
    address: 'المنشية الجديدة - شارع برج الشروق',
    mapUrl:
      'https://www.google.com/maps/search/?api=1&query=%D8%A7%D9%84%D9%85%D9%86%D8%B4%D9%8A%D8%A9+%D8%A7%D9%84%D8%AC%D8%AF%D9%8A%D8%AF%D8%A9+%D8%B4%D8%A7%D8%B1%D8%B9+%D8%A8%D8%B1%D8%AC+%D8%A7%D9%84%D8%B4%D8%B1%D9%88%D9%82+%D8%A7%D9%84%D8%A8%D8%AD%D9%8A%D8%B1%D8%A9',
  },
];

export interface StoreSettings {
  announcementText: string;
  announcementHidden: boolean;
  heroDescription: string;
  headerSubtitle: string;
  coverTopTagline: string;
  coverTitle: string;
  coverSummaryText: string;
  coverItemsCountText: string;
  coverSummaryHidden: boolean;
  shareTitle: string;
  shareDescription: string;
  contactEyebrow: string;
  contactTitle: string;
  contactPhoneLabel: string;
  contactPhone: string;
  branches: StoreBranch[];
  qrTitleText: string;
  qrSubtitleText: string;
  brandLogoUrl: string;
  openHour: number;
  closeHour: number;
  itemsPerPage: number;
  categoryItemsPerPage?: Record<string, number>;
}

export const DEFAULT_HERO_DESCRIPTION =
  'تصفح المنيو الكامل بالأسعار المحدثة لمخبوزات وحلويات New Cookies منذ 2017 — استعرض أسعار الكيلو وتشكيلة التورت والمخبوزات والنواعم الطازجة.';

export const DEFAULT_STORE_SETTINGS: StoreSettings = {
  announcementText:
    'مخبوزات وحلويات طازجة يومياً من الفرن • أهلاً بكم في فروع حلواني New Cookies',
  announcementHidden: false,
  heroDescription: DEFAULT_HERO_DESCRIPTION,
  headerSubtitle: DEFAULT_HEADER_SUBTITLE,
  coverTopTagline: DEFAULT_COVER_TOP_TAGLINE,
  coverTitle: DEFAULT_COVER_TITLE,
  coverSummaryText: '',
  coverItemsCountText: '',
  coverSummaryHidden: false,
  shareTitle: DEFAULT_SHARE_TITLE,
  shareDescription: DEFAULT_SHARE_DESCRIPTION,
  contactEyebrow: DEFAULT_CONTACT_EYEBROW,
  contactTitle: DEFAULT_CONTACT_TITLE,
  contactPhoneLabel: DEFAULT_CONTACT_PHONE_LABEL,
  contactPhone: DEFAULT_CONTACT_PHONE,
  branches: DEFAULT_BRANCHES.map((b) => ({ ...b })),
  qrTitleText: DEFAULT_QR_TITLE_TEXT,
  qrSubtitleText: '',
  brandLogoUrl: '',
  openHour: 9,
  closeHour: 24,
  itemsPerPage: DEFAULT_ITEMS_PER_PAGE,
  categoryItemsPerPage: {},
};

export const DEFAULT_CATEGORIES: MenuCategory[] = [
  {
    id: 'bakery',
    name: 'المخبوزات',
    subtitle: 'كرواسون، باتيه، دنش ومولتن بيكري',
    image: '__BUILTIN_CAT__',
  },
  {
    id: 'oriental',
    name: 'الحلويات الشرقية',
    subtitle: 'بسبوسة، كنافة، بقلاوة، جلاش وبلح الشام',
    image: '__BUILTIN_CAT__',
  },
  {
    id: 'western',
    name: 'الحلويات الغربية',
    subtitle: 'جاتوه، تشيز كيك، مولتن كيك وسينابون',
    image: '__BUILTIN_CAT__',
  },
  {
    id: 'cakes',
    name: 'التورت',
    subtitle: 'مقاسات متنوعة من 20 سم حتى 60×40',
    image: '__BUILTIN_CAT__',
  },
  {
    id: 'nawaeem',
    name: 'النواعم والكوكيز',
    subtitle: 'كحك، بسكويت، بيتي فور، سابليه وكوكيز',
    image: '__BUILTIN_CAT__',
  },
  {
    id: 'chocolate',
    name: 'الشوكولاتة',
    subtitle: 'تشكيلة فاخرة من الشوكولاتة والهدايا',
    image: '__BUILTIN_CAT__',
  },
];

interface RawCatalogItem {
  name: string;
  category: string;
  price: number;
  bestseller: boolean;
  isByWeight: boolean;
}

const RAW_ITEMS: RawCatalogItem[] = [
  // المخبوزات (8)
  { name: 'علبة ميني بوكس', category: 'bakery', price: 20, bestseller: false, isByWeight: false },
  { name: 'قطعة باتيه حشو جبنة', category: 'bakery', price: 25, bestseller: true, isByWeight: false },
  { name: 'قطعة كرواسون سادة', category: 'bakery', price: 30, bestseller: false, isByWeight: false },
  { name: 'قطعة كرواسون حلو', category: 'bakery', price: 35, bestseller: false, isByWeight: false },
  { name: 'قطعة كرواسون حشو جبنة', category: 'bakery', price: 35, bestseller: true, isByWeight: false },
  { name: 'قطعة دنش', category: 'bakery', price: 35, bestseller: false, isByWeight: false },
  { name: 'قطعة مولتن بيكري', category: 'bakery', price: 40, bestseller: true, isByWeight: false },
  { name: 'كيلو مشكل حوادق', category: 'bakery', price: 190, bestseller: false, isByWeight: true },

  // الحلويات الشرقية (65)
  { name: 'بسبوسة سادة', category: 'oriental', price: 120, bestseller: false, isByWeight: true },
  { name: 'بسبوسة مكسرات', category: 'oriental', price: 160, bestseller: true, isByWeight: true },
  { name: 'بسبوسة قشطة', category: 'oriental', price: 180, bestseller: false, isByWeight: true },
  { name: 'بسبوسة تركي كريمة', category: 'oriental', price: 160, bestseller: false, isByWeight: true },
  { name: 'بسبوسة تركي نوتيلا', category: 'oriental', price: 200, bestseller: false, isByWeight: true },
  { name: 'هريسة حليب سادة', category: 'oriental', price: 130, bestseller: false, isByWeight: true },
  { name: 'هريسة حليب مكسرات', category: 'oriental', price: 170, bestseller: false, isByWeight: true },
  { name: 'هريسة دفر', category: 'oriental', price: 160, bestseller: false, isByWeight: true },
  { name: 'بسيمة سادة', category: 'oriental', price: 210, bestseller: false, isByWeight: true },
  { name: 'بسيمة مكسرات', category: 'oriental', price: 250, bestseller: false, isByWeight: true },
  { name: 'عزيزية', category: 'oriental', price: 100, bestseller: false, isByWeight: true },
  { name: 'لينزا', category: 'oriental', price: 140, bestseller: false, isByWeight: true },
  { name: 'شهد الملكة مكسرات', category: 'oriental', price: 170, bestseller: false, isByWeight: true },
  { name: 'شكلمة', category: 'oriental', price: 260, bestseller: false, isByWeight: true },
  { name: 'حبيبة كريز', category: 'oriental', price: 260, bestseller: false, isByWeight: true },
  { name: 'حبيبة سمسم', category: 'oriental', price: 260, bestseller: false, isByWeight: true },
  { name: 'جيرسي', category: 'oriental', price: 330, bestseller: false, isByWeight: true },
  { name: 'كنافة جوز هند وزبيب', category: 'oriental', price: 130, bestseller: false, isByWeight: true },
  { name: 'كنافة كريمة', category: 'oriental', price: 130, bestseller: false, isByWeight: true },
  { name: 'مدلعة كراميل', category: 'oriental', price: 200, bestseller: false, isByWeight: true },
  { name: 'مدلعة لوتس', category: 'oriental', price: 200, bestseller: false, isByWeight: true },
  { name: 'كنافة فادج', category: 'oriental', price: 200, bestseller: false, isByWeight: true },
  { name: 'كنافة فادج موز', category: 'oriental', price: 200, bestseller: false, isByWeight: true },
  { name: 'كنافة نوتيلا', category: 'oriental', price: 210, bestseller: false, isByWeight: true },
  { name: 'كنافة بستاشيو', category: 'oriental', price: 220, bestseller: true, isByWeight: true },
  { name: 'كنافة لوتس', category: 'oriental', price: 200, bestseller: false, isByWeight: true },
  { name: 'كنافة قشطة', category: 'oriental', price: 190, bestseller: false, isByWeight: true },
  { name: 'كنافة فاكهة', category: 'oriental', price: 190, bestseller: false, isByWeight: true },
  { name: 'كنافة مانجة', category: 'oriental', price: 200, bestseller: false, isByWeight: true },
  { name: 'كنافة تمر', category: 'oriental', price: 190, bestseller: false, isByWeight: true },
  { name: 'كنافة جيلي', category: 'oriental', price: 180, bestseller: false, isByWeight: true },
  { name: 'كنافة كورنيه', category: 'oriental', price: 200, bestseller: false, isByWeight: true },
  { name: 'كنافة عش كرسبي', category: 'oriental', price: 180, bestseller: false, isByWeight: true },
  { name: 'كنافة عش بندق', category: 'oriental', price: 300, bestseller: false, isByWeight: true },
  { name: 'كنافة عش لوز', category: 'oriental', price: 300, bestseller: false, isByWeight: true },
  { name: 'كنافة عش نوتيلا/ توفي/ جناش', category: 'oriental', price: 230, bestseller: false, isByWeight: true },
  { name: 'كنافة سيجار سادة', category: 'oriental', price: 170, bestseller: false, isByWeight: true },
  { name: 'كنافة سيجار بندق', category: 'oriental', price: 470, bestseller: false, isByWeight: true },
  { name: 'كنافة تركي شوكولاتة', category: 'oriental', price: 190, bestseller: false, isByWeight: true },
  { name: 'كنافة تركي لوز', category: 'oriental', price: 450, bestseller: false, isByWeight: true },
  { name: 'كنافة تركي بندق', category: 'oriental', price: 520, bestseller: false, isByWeight: true },
  { name: 'كنافة بصمة عجوة', category: 'oriental', price: 180, bestseller: false, isByWeight: true },
  { name: 'كنافة بصمة سوداني', category: 'oriental', price: 190, bestseller: false, isByWeight: true },
  { name: 'كنافة بصمة بندق', category: 'oriental', price: 410, bestseller: false, isByWeight: true },
  { name: 'كنافة بصمة لوز', category: 'oriental', price: 410, bestseller: false, isByWeight: true },
  { name: 'كنافة بورمة سوداني', category: 'oriental', price: 190, bestseller: false, isByWeight: true },
  { name: 'كنافة بورمة بندق', category: 'oriental', price: 480, bestseller: false, isByWeight: true },
  { name: 'كنافة بورمة لوز', category: 'oriental', price: 400, bestseller: false, isByWeight: true },
  { name: 'جلاش روتانا', category: 'oriental', price: 130, bestseller: false, isByWeight: true },
  { name: 'جلاش حشو', category: 'oriental', price: 150, bestseller: false, isByWeight: true },
  { name: 'جلاش كريمة', category: 'oriental', price: 150, bestseller: false, isByWeight: true },
  { name: 'بقلاوة سوداني', category: 'oriental', price: 190, bestseller: false, isByWeight: true },
  { name: 'بقلاوة بندق', category: 'oriental', price: 300, bestseller: false, isByWeight: true },
  { name: 'بقلاوة لوز', category: 'oriental', price: 300, bestseller: false, isByWeight: true },
  { name: 'بقلاوة ميلك كريمة', category: 'oriental', price: 160, bestseller: false, isByWeight: true },
  { name: 'بقلاوة ميلك مكسرات', category: 'oriental', price: 190, bestseller: false, isByWeight: true },
  { name: 'بلح الشام', category: 'oriental', price: 120, bestseller: false, isByWeight: true },
  { name: 'بلح الشام قشطة', category: 'oriental', price: 160, bestseller: false, isByWeight: true },
  { name: 'بلح الشام نوتيلا', category: 'oriental', price: 170, bestseller: false, isByWeight: true },
  { name: 'كيلو مشكل طري', category: 'oriental', price: 160, bestseller: false, isByWeight: true },
  { name: 'كيلو مشكل طري لوكس', category: 'oriental', price: 170, bestseller: false, isByWeight: true },
  { name: 'كيلو مشكل شرقي', category: 'oriental', price: 210, bestseller: true, isByWeight: true },
  { name: 'كيلو مشكل شرقي لوكس', category: 'oriental', price: 260, bestseller: false, isByWeight: true },
  { name: 'كيلو مشكل شرقي مكسرات', category: 'oriental', price: 370, bestseller: false, isByWeight: true },
  { name: 'كيلو مشكل فريشات', category: 'oriental', price: 200, bestseller: false, isByWeight: true },

  // الحلويات الغربية (23)
  { name: 'جاتوه لوكس', category: 'western', price: 15, bestseller: false, isByWeight: false },
  { name: 'جاتوه سوبر لوكس', category: 'western', price: 18, bestseller: false, isByWeight: false },
  { name: 'جاتوه سبيشيال', category: 'western', price: 35, bestseller: true, isByWeight: false },
  { name: 'هولز/ سويسرول', category: 'western', price: 25, bestseller: false, isByWeight: false },
  { name: 'بلاك فورست', category: 'western', price: 25, bestseller: false, isByWeight: false },
  { name: 'اكلير', category: 'western', price: 25, bestseller: false, isByWeight: false },
  { name: 'تارت', category: 'western', price: 30, bestseller: false, isByWeight: false },
  { name: 'كاس ترايفل', category: 'western', price: 17, bestseller: false, isByWeight: false },
  { name: 'قطعة تشيز كيك', category: 'western', price: 38, bestseller: true, isByWeight: false },
  { name: 'قطعة فادج', category: 'western', price: 45, bestseller: false, isByWeight: false },
  { name: 'قطعة ريد فيلفيت', category: 'western', price: 45, bestseller: false, isByWeight: false },
  { name: 'قطعة سلايس لوتس', category: 'western', price: 45, bestseller: false, isByWeight: false },
  { name: 'ديسباسيتو', category: 'western', price: 70, bestseller: false, isByWeight: false },
  { name: 'طاجن نوتيلا', category: 'western', price: 65, bestseller: false, isByWeight: false },
  { name: 'مولتن كيك', category: 'western', price: 60, bestseller: true, isByWeight: false },
  { name: 'دوناتس', category: 'western', price: 30, bestseller: false, isByWeight: false },
  { name: 'سينابون', category: 'western', price: 35, bestseller: false, isByWeight: false },
  { name: 'ميجا كيك', category: 'western', price: 40, bestseller: false, isByWeight: false },
  { name: 'ماجنم ميكس', category: 'western', price: 40, bestseller: false, isByWeight: false },
  { name: 'قشطوطة', category: 'western', price: 55, bestseller: true, isByWeight: false },
  { name: 'موس فاكهة', category: 'western', price: 50, bestseller: false, isByWeight: false },
  { name: 'شوكو نوتيلا', category: 'western', price: 50, bestseller: false, isByWeight: false },
  { name: 'ميني مانجو', category: 'western', price: 50, bestseller: false, isByWeight: false },

  // التورت (12)
  { name: 'تورتة مقاس 20', category: 'cakes', price: 225, bestseller: false, isByWeight: false },
  { name: 'تورتة مقاس 22', category: 'cakes', price: 265, bestseller: false, isByWeight: false },
  { name: 'تورتة مدورة وسط', category: 'cakes', price: 310, bestseller: true, isByWeight: false },
  { name: 'تورتة مدورة كبيرة', category: 'cakes', price: 385, bestseller: false, isByWeight: false },
  { name: 'تورتة قلب وسط', category: 'cakes', price: 310, bestseller: false, isByWeight: false },
  { name: 'تورتة قلب كبير', category: 'cakes', price: 410, bestseller: false, isByWeight: false },
  { name: 'تورتة فادج', category: 'cakes', price: 450, bestseller: true, isByWeight: false },
  { name: 'تورتة 25X25', category: 'cakes', price: 450, bestseller: false, isByWeight: false },
  { name: 'تورتة 30X30', category: 'cakes', price: 570, bestseller: false, isByWeight: false },
  { name: 'تورتة 40X30', category: 'cakes', price: 770, bestseller: false, isByWeight: false },
  { name: 'تورتة 40X40', category: 'cakes', price: 940, bestseller: false, isByWeight: false },
  { name: 'تورتة 60X40', category: 'cakes', price: 1350, bestseller: false, isByWeight: false },

  // النواعم والكوكيز (11)
  { name: 'بسكويت فانيليا', category: 'nawaeem', price: 220, bestseller: false, isByWeight: true },
  { name: 'بسكويت برتقال', category: 'nawaeem', price: 220, bestseller: false, isByWeight: true },
  { name: 'بسكويت شوكولاته', category: 'nawaeem', price: 220, bestseller: false, isByWeight: true },
  { name: 'كحك ملبن', category: 'nawaeem', price: 220, bestseller: false, isByWeight: true },
  { name: 'كحك عجوة', category: 'nawaeem', price: 220, bestseller: false, isByWeight: true },
  { name: 'كحك سادة', category: 'nawaeem', price: 230, bestseller: false, isByWeight: true },
  { name: 'كحك مكسرات', category: 'nawaeem', price: 280, bestseller: false, isByWeight: true },
  { name: 'غريبة', category: 'nawaeem', price: 250, bestseller: false, isByWeight: true },
  { name: 'بيتي فور', category: 'nawaeem', price: 250, bestseller: false, isByWeight: true },
  { name: 'سابليه', category: 'nawaeem', price: 250, bestseller: false, isByWeight: true },
  { name: 'كوكيز', category: 'nawaeem', price: 220, bestseller: true, isByWeight: true },
];

export function buildDefaultBookMenu(): MenuItem[] {
  return RAW_ITEMS.map((item, idx) => ({
    id: `item_${idx + 1}`,
    name: item.name,
    category: item.category,
    price: item.price,
    bestseller: Boolean(item.bestseller),
    isByWeight: Boolean(item.isByWeight),
    status: 'available',
    available: true,
    image: '__BUILTIN__',
  }));
}
