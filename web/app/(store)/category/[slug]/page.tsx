import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { getCategories, getProducts } from '@/lib/server';
import { FilterProvider } from '@/lib/filters';
import { CategoryBanner } from '@/components/CategoryBanner';
import { Shop } from '@/components/Shop';

type Props = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const slug = (await params).slug, c = (await getCategories()).find(x => x.slug === slug); return { title: c ? c.nameAr && c.nameAr !== c.name ? `${c.nameAr} · ${c.name}` : c.name : 'Not found' };
}
export default async function CategoryPage({ params }: Props) {
  const slug = (await params).slug, cats = await getCategories(), cat = cats.find(c => c.slug === slug);
  if (!cat) notFound();
  const initial = await getProducts('cat=' + encodeURIComponent(slug));
  return (
    <FilterProvider cat={slug}>
      <CategoryBanner cat={cat} count={initial.total} />
      <Shop initial={initial} initialCats={cats} />
    </FilterProvider>
  );
}
