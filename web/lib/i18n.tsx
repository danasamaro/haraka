'use client';
import { createContext, useContext, useState, useCallback, type ReactNode } from 'react';
import { HERO } from './defaults';

export type Lang = 'en' | 'ar';
const D = {
  STALE: ['Your order was just changed. Please reopen it and try again.', 'الطلب تغيّر قبل شوي. افتحي التعديل من جديد وجرّبي.'],
  editOrder: ['Edit order', 'تعديل الطلب'], editOrderNote: ['You can change sizes, colours and quantities until we confirm your order.', 'بتقدر تغيّر المقاس واللون والكمية قبل ما نأكد الطلب.'],
  saveChanges: ['Save changes', 'حفظ التعديلات'], closeLbl: ['Close', 'إغلاق'], colorLbl: ['Colour', 'اللون'], qtyLbl: ['Qty', 'الكمية'], soldOutOpt: ['sold out', 'نفدت'], goneItem: ['No longer sold. Remove it to continue.', 'ما عادت متوفرة. احذفيها للمتابعة.'],
  orderUpdated: ['Your order was updated.', 'تم تعديل طلبك.'], ORDER_LOCKED: ['This order was already confirmed, so it can no longer be changed. Contact us if you need help.', 'الطلب انأكد وما عاد ينعدّل. تواصل معنا إذا بدك مساعدة.'], ORDER_EMPTY: ['An order needs at least one item.', 'الطلب لازم يكون فيه قطعة وحدة على الأقل.'],
  shop: ['Shop', 'المتجر'], track: ['Track order', 'تتبّع طلبك'], search: ['Search for a piece…', 'ابحث عن قطعة…'], bag: ['Bag', 'الحقيبة'],
  heroA: [HERO.a, HERO.aAr], heroB: [HERO.b, HERO.bAr],
  heroP: [HERO.p, HERO.pAr],
  shopNow: ['Shop now', 'تسوّق الآن'], dragHint: ['Drag to spin the cards, tap the front card to open it', 'اسحب لتلفّ الكاردس، واضغط على الكارد الأمامي لفتحه'],
  shopAll: ['Shop all', 'كل المنتجات'], all: ['All', 'الكل'], sort: ['Sort', 'ترتيب'], newest: ['Newest', 'الأحدث'], best: ['Best selling', 'الأكثر مبيعاً'], lo: ['Price: low to high', 'السعر: من الأقل للأعلى'], hi: ['Price: high to low', 'السعر: من الأعلى للأقل'],
  activity: ['Activity', 'النشاط'], category: ['Category', 'الفئة'], size: ['Size', 'المقاس'], noResults: ['Nothing matches. Try clearing a filter.', 'ما في نتائج. جرّب تشيل فلتر.'], loadMore: ['Show more', 'عرض المزيد'],
  Running: ['Running', 'ركض'], Gym: ['Gym', 'جيم'], Tennis: ['Tennis', 'تنس'], Yoga: ['Yoga', 'يوغا'],
  soldOut: ['Sold out', 'نفدت الكمية'], onlyLeft: ['Only {n} left', 'باقي {n} فقط'], sale: ['Sale', 'تخفيض'], fabric: ['Fabric', 'القماش'], colour: ['Colour', 'اللون'],
  addToBag: ['Add to bag', 'أضف للحقيبة'], pickSize: ['Pick a size', 'اختار المقاس'], added: ['Added to your bag', 'انضافت للحقيبة'], back: ['Back to shop', 'رجوع للمتجر'],
  yourBag: ['Your bag', 'حقيبتك'], empty: ['Your bag is empty.', 'الحقيبة فاضية.'], remove: ['Remove', 'حذف'], subtotal: ['Subtotal', 'المجموع الفرعي'], discount: ['Discount', 'الخصم'], shipping: ['Shipping', 'الشحن'], free: ['Free', 'مجاني'], total: ['Total', 'الإجمالي'],
  mix3: ['Buy 3 or more pieces and get 10% off automatically.', 'اشتري 3 قطع أو أكثر وخذ خصم 10% تلقائي.'], coupon: ['Discount code', 'كود الخصم'], apply: ['Apply', 'تطبيق'], checkout: ['Checkout', 'إتمام الشراء'], estimate: ['Estimate. The final total is confirmed by the server.', 'تقدير. الإجمالي النهائي بيتأكد من السيرفر.'],
  details: ['Delivery details', 'بيانات التوصيل'], email: ['Email', 'الإيميل'], name: ['Full name', 'الاسم الكامل'], phone: ['Phone', 'رقم الهاتف'], address: ['Address', 'العنوان'], city: ['City', 'المدينة'],
  yourContact: ['Your contact details', 'بيانات التواصل'], deliveryAddress: ['Delivery address', 'عنوان التوصيل'],
  myOrders: ['My orders', 'طلباتي'], myOrdersNote: ['Your orders are remembered on this device. You can also add an older order with its number and email.', 'طلباتك بتنحفظ على هالجهاز. وفيك تضيفي طلب أقدم برقمه وإيميله.'], myOrdersEmpty: ['No orders on this device yet.', 'ما في طلبات على هالجهاز لسا.'], addOrder: ['Add an order', 'أضف طلب'], orderAdded: ['Added to My orders.', 'انضاف لطلباتي.'], removeOrder: ['Remove from this device', 'شيل من هالجهاز'], showDetails: ['Details', 'التفاصيل'], hideDetails: ['Hide', 'إخفاء'], placedOn: ['Placed', 'تاريخ الطلب'], payment: ['Payment', 'الدفع'], areaLbl: ['Area', 'المنطقة'], timeline: ['Order progress', 'مسار الطلب'], itemsLbl: ['Items', 'القطع'], saveToMy: ['Save to My orders', 'احفظه بطلباتي'], loading: ['Loading…', 'جاري التحميل…'],
  recentlyViewed: ['Recently viewed', 'شاهدتها مؤخراً'],
  shareCart: ['Share my bag', 'شارك الحقيبة'], shareCopied: ['Link copied. Send it to anyone.', 'اننسخ الرابط. ابعتيه لأي حدا.'], shareWa: ['Send on WhatsApp', 'ابعتيه واتساب'], shareMsg: ['Look at what I picked:', 'شوفي شو اخترت:'], sharedTitle: ['A bag shared with you', 'حقيبة انشارت معك'], sharedIntro: ['Check the items, then add them all to your own bag.', 'شوفي القطع، وبعدين ضيفيها كلها لحقيبتك.'], addAll: ['Add all to my bag', 'أضف الكل لحقيبتي'], sharedEmpty: ['These items are no longer available.', 'هالقطع ما عادت متوفرة.'], sharedSome: ['Some items are no longer available and were left out.', 'بعض القطع ما عادت متوفرة وانشالت.'], sharedBad: ['This link is not valid.', 'هاد الرابط مش صالح.'],
  wa: ['WhatsApp', 'واتساب'], waHello: ['Hello, I have a question.', 'مرحبا، عندي سؤال.'], waProduct: ['Hello, I have a question about: {n}', 'مرحبا، عندي سؤال عن: {n}'], waOrder: ['Hello, my order number is {n}. I have a question.', 'مرحبا، رقم طلبي {n}. عندي سؤال.'], waAsk: ['Ask about this item on WhatsApp', 'اسأل عن هالمنتج على واتساب'], waOrderBtn: ['Message us about your order', 'راسلنا عن طلبك'],
  wishlist: ['Wishlist', 'المفضّلة'], save: ['Save to wishlist', 'أضف للمفضّلة'], unsave: ['Remove from wishlist', 'شيل من المفضّلة'], wishEmpty: ['Nothing saved yet. Tap the heart on any item.', 'ما حفظتي شي لسا. اضغطي على القلب عند أي منتج.'], wishNote: ['Saved on this device only.', 'محفوظة على هالجهاز بس.'],
  zone: ['Delivery area', 'منطقة التوصيل'], chooseZone: ['Choose your area', 'اختار منطقتك'], atCheckout: ['Calculated at checkout', 'بتنحسب عند الدفع'], freeFrom: ['Free delivery over {n}', 'توصيل مجاني فوق {n}'],
  ZONE_REQUIRED: ['Please choose your delivery area.', 'اختار منطقة التوصيل.'],
  cod: ['Cash on delivery', 'الدفع عند الاستلام'], codNote: ['You pay when the order arrives. Online card payment is not available yet.', 'بتدفع لما يوصلك الطلب. الدفع بالبطاقة مش متوفر حالياً.'], placeOrder: ['Place order', 'تأكيد الطلب'], placing: ['Placing…', 'جاري الإرسال…'],
  thanks: ['Thank you!', 'شكراً إلك!'], orderNo: ['Your order number', 'رقم طلبك'], keepNo: ['Keep this number. You need it with your email to track the order.', 'احتفظ بهالرقم. بتحتاجه مع إيميلك لتتبع الطلب.'], continue: ['Continue shopping', 'متابعة التسوق'],
  trackTitle: ['Track your order', 'تتبّع طلبك'], orderNumber: ['Order number', 'رقم الطلب'], find: ['Find order', 'ابحث عن الطلب'], notFound: ['We could not find that order. Check the number and email.', 'ما لقينا الطلب. تأكد من الرقم والإيميل.'],
  PENDING: ['Received', 'تم الاستلام'], CONFIRMED: ['Confirmed', 'مؤكد'], PROCESSING: ['Being prepared', 'قيد التجهيز'], SHIPPED: ['Shipped', 'تم الشحن'], DELIVERED: ['Delivered', 'تم التوصيل'], CANCELLED: ['Cancelled', 'ملغي'], RETURNED: ['Returned', 'مرتجع'],
  COUPON_INVALID: ['That code is not valid.', 'الكود مش صالح.'], COUPON_EXPIRED: ['That code has expired.', 'الكود منتهي.'], COUPON_MIN: ['Your order is below the minimum for this code.', 'طلبك أقل من الحد الأدنى لهالكود.'], COUPON_USED_UP: ['That code has been fully used.', 'الكود خلص استخدامه.'],
  OUT_OF_STOCK: ['One of the items just sold out. Update your bag.', 'قطعة من حقيبتك نفدت. عدّل الحقيبة.'], ITEM_UNAVAILABLE: ['An item is no longer available.', 'في قطعة ما عادت متوفرة.'], RATE_LIMITED: ['Too many attempts. Try again later.', 'محاولات كثيرة. جرّب بعد شوي.'], INVALID_INPUT: ['Please check the form fields.', 'تأكد من تعبئة الحقول.'], SERVER_ERROR: ['Something went wrong. Please try again.', 'صار خطأ. جرّب مرة ثانية.'], NETWORK: ['No connection. Please try again.', 'ما في اتصال. جرّب مرة ثانية.'],
  newCollection: [HERO.kicker, HERO.kickerAr], popularCats: ['Popular categories', 'الفئات الأكثر طلباً'], prev: ['Previous', 'السابق'], next: ['Next', 'التالي'],
  popular: ['Popular pieces', 'الأكثر طلباً'], popularSub: ['Our most loved pieces, chosen by the people who move.', 'قطعنا المفضّلة عند الناس اللي بتتحرك.'],
  collections: ['Collections', 'المجموعات'], collectionsSub: ['Browse by category.', 'تصفّحي حسب الفئة.'],
  trustMix: ['10% off 3+ pieces', 'خصم 10% على 3 قطع أو أكثر'], trustMixSub: ['Applied automatically', 'بينحسب تلقائياً'], trustShipSub: ['Delivered to your door', 'توصيل لباب البيت'], trustShipZones: ['Delivery to your area', 'توصيل لمنطقتك'], trustCodSub: ['Pay when it arrives', 'بتدفع لما يوصلك'],
  trustSupport: ['Questions? Chat with us', 'عندك سؤال؟ حكينا'], trustSupportSub: ['We reply on WhatsApp', 'بنرد عليك واتساب'], trustTrack: ['Track your order', 'تتبّع طلبك'], trustTrackSub: ['With your number and email', 'برقم الطلب والإيميل'],
  saleBanner: ['Sale · up to {n}% off', 'تخفيضات · لحد {n}% خصم'], saleSub: ['Limited pieces at lower prices.', 'قطع محدودة بأسعار أقل.'],
  footerTag: ['Made to move. Made to last.', 'للحركة. ومصنوعة لتدوم.'], footerHelp: ['Help', 'المساعدة'], footerContact: ['Contact', 'تواصل معنا'],
  footer: ['Placeholder images: upload your own photos in the admin.', 'الصور مؤقتة: ارفعي صورك من لوحة الأدمن.'],
} as const;
export type Key = keyof typeof D;
type Ctx = { lang: Lang; t: (k: Key, vars?: Record<string, string | number>) => string; setLang: (l: Lang) => void; err: (code?: string) => string };
const L = createContext<Ctx>(null as any);
export const useLang = () => useContext(L);
export function LangProvider({ initial, children }: { initial: Lang; children: ReactNode }) {
  const [lang, set] = useState<Lang>(initial);
  const setLang = useCallback((l: Lang) => {
    set(l); document.cookie = `hk_lang=${l}; path=/; max-age=31536000; samesite=lax`;
    document.documentElement.lang = l; document.documentElement.dir = l === 'ar' ? 'rtl' : 'ltr';
  }, []);
  const t = useCallback((k: Key, vars?: Record<string, string | number>) => {
    let s: string = D[k]?.[lang === 'ar' ? 1 : 0] ?? String(k);
    if (vars) for (const [a, b] of Object.entries(vars)) s = s.replace(`{${a}}`, String(b));
    return s;
  }, [lang]);
  const err = useCallback((code?: string) => (code && code in D ? t(code as Key) : t('SERVER_ERROR')), [t]);
  return <L.Provider value={{ lang, t, setLang, err }}>{children}</L.Provider>;
}
export const pick = (lang: Lang, en: string, ar: string) => (lang === 'ar' && ar ? ar : en);
