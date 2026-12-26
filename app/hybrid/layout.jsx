import './race.css';

const description = 'Find your partner for HYROX, Yoddha, Devils Circuit and more. See every upcoming race in India, who is planning to go, and ask to join them.';

export const metadata = {
  title: 'Hybrid: find a HYROX and race partner',
  description,
  alternates: { canonical: '/hybrid' },
  openGraph: { title: 'Hybrid · The Chase Club', description, url: 'https://thechaseclub.in/hybrid', siteName: 'The Chase Club', locale: 'en_IN', type: 'website' }
};

// The "hy" class turns the whole page (header, tab bar and sheets included)
// black and red; see "HYBRID" at the end of globals.css.
export default function Layout({ children }) {
  return <div className="hy">{children}</div>;
}
