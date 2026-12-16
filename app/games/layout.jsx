// Page title and description for /games (the page itself is a client
// component, so its metadata lives here).
export const metadata = {
  title: 'Club games',
  description: 'GPS chase, zombie infection, capture the flag and the treasure hunt: the park games The Chase Club plays after Sunday runs.',
  alternates: { canonical: '/games' },
  openGraph: { title: 'Club games · The Chase Club', description: 'GPS chase, zombie infection, capture the flag and the treasure hunt: the park games The Chase Club plays after Sunday runs.', url: 'https://thechaseclub.in/games', siteName: 'The Chase Club', locale: 'en_IN', type: 'website' }
};

export default function Layout({ children }) {
  return children;
}
