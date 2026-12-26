// /sitemap.xml for search engines: the public pages only.
import { CONNECT_ENABLED } from '../lib/connect';
import { hybridV2, loadRaces, calendar } from '../lib/raceStore';

export const dynamic = 'force-dynamic';

const BASE = 'https://thechaseclub.in';
const PAGES = [
  { path: '/', priority: 1, changeFrequency: 'daily' },
  { path: '/events', priority: 0.9, changeFrequency: 'daily' },
  { path: '/games', priority: 0.7, changeFrequency: 'weekly' },
  { path: '/hybrid', priority: 0.8, changeFrequency: 'daily' },
  ...(CONNECT_ENABLED ? [{ path: '/connect', priority: 0.6, changeFrequency: 'weekly' }] : []),
  { path: '/partner', priority: 0.5, changeFrequency: 'monthly' },
  { path: '/privacy', priority: 0.2, changeFrequency: 'yearly' },
  { path: '/terms', priority: 0.2, changeFrequency: 'yearly' }
];

// Race pages: the ones in India, and every series.
async function racePages() {
  if (!hybridV2()) return [];
  try {
    const { series, races } = calendar(await loadRaces());
    return [
      ...series.map((s) => ({ path: `/hybrid/${s.slug}`, priority: 0.7, changeFrequency: 'daily' })),
      ...races.filter((r) => r.slug !== 'train' && r.region !== 'abroad').map((r) => ({ path: `/hybrid/${r.series}/${r.slug}`, priority: 0.6, changeFrequency: 'daily' }))
    ];
  } catch {
    return []; // storage down: the main pages still belong in the sitemap
  }
}

export default async function sitemap() {
  const now = new Date();
  return [...PAGES, ...(await racePages())].map((p) => ({ url: `${BASE}${p.path}`, lastModified: now, changeFrequency: p.changeFrequency, priority: p.priority }));
}
