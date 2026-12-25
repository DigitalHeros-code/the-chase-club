const description = 'Find a partner for HYROX, Yoddha, training or your next run in Delhi NCR. Post a call, see who wants in, and pick your team.';

export const metadata = {
  title: 'Hybrid: find a HYROX and training partner',
  description,
  alternates: { canonical: '/hybrid' },
  openGraph: { title: 'Hybrid · The Chase Club', description, url: 'https://thechaseclub.in/hybrid', siteName: 'The Chase Club', locale: 'en_IN', type: 'website' }
};

// The "hy" class turns the whole page (header, tab bar and sheets included)
// black and red; see "HYBRID" at the end of globals.css.
export default function Layout({ children }) {
  return <div className="hy">{children}</div>;
}
