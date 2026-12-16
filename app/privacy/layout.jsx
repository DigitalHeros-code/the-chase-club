// Page title and description for /privacy (the page itself is a client
// component, so its metadata lives here).
export const metadata = {
  title: 'Privacy Policy',
  description: 'What The Chase Club collects, why, how long it keeps it and your rights under the DPDP Act, 2023.',
  alternates: { canonical: '/privacy' },
  openGraph: { title: 'Privacy Policy · The Chase Club', description: 'What The Chase Club collects, why, how long it keeps it and your rights under the DPDP Act, 2023.', url: 'https://thechaseclub.in/privacy', siteName: 'The Chase Club', locale: 'en_IN', type: 'website' }
};

export default function Layout({ children }) {
  return children;
}
