// /sitemap.xml for search engines: the public pages only.
import { CONNECT_ENABLED } from '../lib/connect';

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

export default function sitemap() {
  const now = new Date();
  return PAGES.map((p) => ({ url: `${BASE}${p.path}`, lastModified: now, changeFrequency: p.changeFrequency, priority: p.priority }));
}
