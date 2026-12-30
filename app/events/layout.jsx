// Page title and description for /events (the page itself is a client
// component, so its metadata lives here).
export const metadata = {
  title: 'Club runs',
  description: 'Upcoming Sunday runs in Delhi and the run log: date, place, distance and what happens after. Request a spot for free.',
  alternates: { canonical: '/events' },
  openGraph: { title: 'Club runs · The Chase Club', description: 'Upcoming Sunday runs in Delhi and the run log: date, place, distance and what happens after. Request a spot for free.', url: 'https://thechaseclub.in/events', siteName: 'The Chase Club', locale: 'en_IN', type: 'website' }
};

export default function Layout({ children }) {
  return children;
}
