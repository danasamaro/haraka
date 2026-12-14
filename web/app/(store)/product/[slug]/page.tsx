import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { getProduct, getSettings } from '@/lib/server';
import { ProductView } from '@/components/ProductView';
type Props = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> { const p = await getProduct((await params).slug); return { title: p?.name ?? 'Not found', description: p?.description?.slice(0, 150) }; }
export default async function Page({ params }: Props) {
  const p = await getProduct((await params).slug);
  if (!p) notFound();
  return <ProductView p={p} whatsapp={(await getSettings()).whatsapp} />;
}
