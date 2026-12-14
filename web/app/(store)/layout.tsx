import './store.css';
import { getSettings, getZones } from '@/lib/server';
import { StoreShell } from '@/components/StoreShell';
export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  const [settings, zones] = await Promise.all([getSettings(), getZones()]);
  return <StoreShell settings={settings} hasZones={zones.length > 0}>{children}</StoreShell>;
}
