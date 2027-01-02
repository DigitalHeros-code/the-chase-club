import { notFound, redirect } from 'next/navigation';
import OldHybrid from '../../../components/hybrid/OldHybrid';
import RacePage from '../../../components/race/RacePage';
import { hybridV2, loadRaces, calendar, boardOf } from '../../../lib/raceStore';

export const dynamic = 'force-dynamic';

const OWN = ['id', 'plans', 'chats', 'me'];
/** What the address points at, or null for an address that does not exist. */
async function look(params) {
  const { path = [] } = await params;
  const s = await loadRaces();
  const cal = calendar(s);
  const [a, b] = path;
  if (!a) return { cal, plans: boardOf(s, null), view: { page: 'wall' } };
  if (OWN.includes(a)) return path.length === 1 ? { cal, view: { page: a } } : a === 'chats' && path.length === 2 ? { cal, view: { page: 'chat', id: b } } : null;
  const series = cal.series.find((x) => x.slug === a);
  if (!series || path.length > 2) return null;
  if (!b) return { cal, series, view: a === 'train' ? { page: 'race', series: a, race: 'train' } : { page: 'series', series: a } };
  const race = cal.races.find((r) => r.slug === b && r.series === a);
  return race ? { cal, series, race, view: { page: 'race', series: a, race: b } } : null;
}

export async function generateMetadata({ params }) {
  if (!hybridV2()) return {};
  const { path = [] } = await params;
  if (OWN.includes(path[0])) return { title: 'Hybrid', robots: { index: false } };
  const at = await look(params);
  if (!at?.series) return {};
  const url = `/hybrid/${path.join('/')}`;
  const title = at.race ? `${at.race.name}, ${at.race.when}: find a partner` : at.series.slug === 'train' ? 'Find a gym or run partner in Delhi NCR' : `${at.series.name} dates in India: find a partner`;
  const description = at.race
    ? `${at.race.name}, ${at.race.when} ${at.race.startDate.slice(0, 4)}${at.race.venue ? `, ${at.race.venue}` : ''}. See categories and who is looking for a partner.`
    : `${at.series.summary}. See dates, places and categories, and find someone to do it with.`;
  return { title, description, alternates: { canonical: url }, openGraph: { title, description, url: `https://thechaseclub.in${url}`, siteName: 'The Chase Club', locale: 'en_IN', type: 'website' } };
}

export default async function Page({ params }) {
  if (!hybridV2()) {
    // The earlier page has one address; the header links to /hybrid/me.
    const { path = [] } = await params;
    if (path.length) redirect(['me', 'id'].includes(path[0]) ? '/hybrid?view=id' : '/hybrid');
    return <OldHybrid />;
  }
  const at = await look(params);
  if (!at) notFound();
  return <RacePage view={at.view} calendar={at.cal} plans={at.plans} />;
}
