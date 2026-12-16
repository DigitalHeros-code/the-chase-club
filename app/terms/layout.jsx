// Page title and description for /terms (the page itself is a client
// component, so its metadata lives here).
export const metadata = {
  title: 'Terms of Use',
  description: 'The terms for thechaseclub.in, club runs, club games and Chase Club Connect.',
  alternates: { canonical: '/terms' },
  openGraph: { title: 'Terms of Use · The Chase Club', description: 'The terms for thechaseclub.in, club runs, club games and Chase Club Connect.', url: 'https://thechaseclub.in/terms', siteName: 'The Chase Club', locale: 'en_IN', type: 'website' }
};

export default function Layout({ children }) {
  return children;
}
