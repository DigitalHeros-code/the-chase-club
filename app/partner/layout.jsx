// Page title and description for /partner (the page itself is a client
// component, so its metadata lives here).
export const metadata = {
  title: 'Partner with us',
  description: 'Gyms, venues, cafés and brands: partner with The Chase Club, a Sunday running and park-games crew in Delhi.',
  alternates: { canonical: '/partner' },
  openGraph: { title: 'Partner with us · The Chase Club', description: 'Gyms, venues, cafés and brands: partner with The Chase Club, a Sunday running and park-games crew in Delhi.', url: 'https://thechaseclub.in/partner', siteName: 'The Chase Club', locale: 'en_IN', type: 'website' }
};

export default function Layout({ children }) {
  return children;
}
