export type Variant = { id: string; size: string; color: string; colorAr: string; hex: string; stock: number; sku?: string };
export type Product = {
  id: string; slug: string; name: string; nameAr: string; description: string; descriptionAr: string; type: string; category: string; activity: string;
  fabric: string; fabricAr: string; price: number; compareAt: number | null; images: string[]; published: boolean; publishAt: string | null; sold: number; variants: Variant[]; categoryId?: string | null; version?: number;
};
export type Category = { image?: string; id?: string; slug: string; name: string; nameAr: string; description: string; descriptionAr: string; sizes: string; art?: string; sort?: number; active?: boolean; _count?: { products: number } };
export type ColorPreset = { id: string; name: string; nameAr: string; hex: string };
import type { HeroText, TrustText } from './defaults';
export type Settings = { hero: HeroText; trust: TrustText[]; font: string; storeName: string; storeNameAr: string; theme: string; accent: string; currency: string; currencyAfter: boolean; whatsapp: string; announcement: string; announcementAr: string; freeShipping: number; shippingFee: number; lowStock: number };
export type Role = 'SUPER_ADMIN' | 'FULFILLMENT' | 'CONTENT';
export type Me = { email: string; name: string; role: Role; totp: boolean };
export type CartLine = { variantId: string; qty: number; slug: string; name: string; nameAr: string; size: string; color: string; colorAr: string; hex: string; price: number; type: string; image: string | null; stock: number };
export type Zone = { id: string; name: string; nameAr: string; fee: number; freeAbove: number | null };
export type OrderEvent = { status: string; note: string; createdAt: string };
export type TrackedOrder = { number: string; status: string; editable?: boolean; createdAt: string; city: string; zone: string; payMethod: string; couponCode: string | null; subtotal: number; discount: number; shipping: number; total: number; items: { name: string; size: string; color: string; qty: number; unitPrice: number }[]; events: OrderEvent[] };
