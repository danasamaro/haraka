import { getCategories, getProducts, getSettings, getZones } from '@/lib/server';
import { FilterProvider } from '@/lib/filters';
import { Hero } from '@/components/Hero';
import { Trust } from '@/components/Trust';
import { PopularRow } from '@/components/PopularRow';
import { Collections } from '@/components/Collections';
import { SaleBanner } from '@/components/SaleBanner';
import { Shop } from '@/components/Shop';
import { RecentlyViewed } from '@/components/RecentlyViewed';

export default async function Home() {
  // Same public API as before: nothing new on the server side, only different calls to existing endpoints.
  const [initial, best, cats, settings, zones] = await Promise.all([getProducts(), getProducts('sort=best'), getCategories(), getSettings(), getZones()]);
  // One tile per category that has products (up to 6), using its first product as the cover.
  const byCat = await Promise.all(cats.slice(0, 6).map(async cat => ({ cat, list: (await getProducts('cat=' + encodeURIComponent(cat.slug))).items })));
  const tiles = byCat.filter(x => x.list.length).map(x => ({ cat: x.cat, cover: x.list.find(p => p.images[0]) ?? x.list[0] }));
  return (
    <FilterProvider>
      <Hero products={initial.items} cats={cats} lowStock={settings.lowStock} brand={[settings.storeName, settings.storeNameAr]} copy={settings.hero ?? {}} />
      <Trust s={settings} hasZones={zones.length > 0} />
      <PopularRow products={best.items.slice(0, 8)} />
      <Collections items={tiles} />
      <SaleBanner products={initial.items} />
      <Shop initial={initial} initialCats={cats} />
      <RecentlyViewed />
    </FilterProvider>
  );
}
