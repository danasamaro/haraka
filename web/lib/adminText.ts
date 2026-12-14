import { ApiError } from './api';
// The admin is Arabic only. Server error codes -> Arabic messages.
const M: Record<string, string> = {
  BAD_CREDENTIALS: 'الإيميل أو كلمة السر غير صحيحة', ZONE_REQUIRED: 'اختاري منطقة توصيل', RATE_LIMITED: 'محاولات كثيرة. جرّب بعد شوي', FORBIDDEN: 'ما عندك صلاحية لهالإجراء', AUTH_REQUIRED: 'انتهت الجلسة. سجّل دخول من جديد',
  BAD_CODE: 'الكود غير صحيح', '2FA_ALREADY_ON': 'التحقق بخطوتين مفعّل أصلاً', DUPLICATE: 'قيمة مكررة (الرابط أو SKU أو نفس المقاس واللون)', NOT_FOUND: 'مش موجود',
  ORDER_CLOSED: 'الطلب الملغي أو المرتجع ما بينفتح من جديد. أنشئ طلب جديد', INVALID_INPUT: 'في حقول مش صحيحة (رقم الواتساب لازم يحتوي مفتاح الدولة)', ORDER_LOCKED: 'الطلب انأكد أو تغيّرت حالته: ما عاد ينعدّل', ORDER_EMPTY: 'الطلب لازم يكون فيه قطعة وحدة على الأقل (للإلغاء استخدمي حالة "ملغي")', OUT_OF_STOCK: 'الكمية المطلوبة مش متوفرة بالمخزون', ITEM_UNAVAILABLE: 'قطعة ما عادت متوفرة', STALE: 'شخص ثاني عدّل هذا قبلك. حدّثنا البيانات وجرّب من جديد (ما انحفظ شي من تعديلك)', STOCK_CHANGED: 'المخزون نقص بسبب طلبات جديدة وما بيسمح بهالتخفيض. افتحي المنتج من جديد', SERVER_ERROR: 'صار خطأ بالسيرفر', CATEGORY_REQUIRED: 'اختاري كاتيجوري للمنتج', CATEGORY_HAS_PRODUCTS: 'ما بتنحذف: فيها منتجات. انقلي المنتجات لكاتيجوري ثانية أو أخفي الكاتيجوري',
};
export const aerr = (e: unknown) => {
  if (e instanceof TypeError) return 'ما في اتصال بالسيرفر';
  const x = e as ApiError; const base = (x.code && M[x.code]) || x.message || M.SERVER_ERROR;
  return x.details?.length ? `${base}: ${x.details.slice(0, 3).join(' · ')}` : base;
};
export const STATUS_AR: Record<string, string> = { PENDING: 'جديد', CONFIRMED: 'مؤكد', PROCESSING: 'قيد التجهيز', SHIPPED: 'تم الشحن', DELIVERED: 'تم التوصيل', CANCELLED: 'ملغي', RETURNED: 'مرتجع' };
export const ROLE_AR: Record<string, string> = { SUPER_ADMIN: 'مدير عام', CONTENT: 'محتوى ومنتجات', FULFILLMENT: 'طلبات وشحن' };
export const dt = (s: string) => new Date(s).toLocaleString('ar', { dateStyle: 'short', timeStyle: 'short' });
