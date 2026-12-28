import './globals.css';
import { ThemeProvider } from '../context/ThemeContext';
import { LiveSyncProvider } from '../context/LiveSyncContext';
import { AuthProvider } from '../context/AuthContext';
import { EventProvider } from '../context/EventContext';
import { SiteDataProvider } from '../context/SiteDataContext';
import ContentGuard from '../components/ContentGuard';
import ChristmasTheme from '../components/ChristmasTheme';
import HybridWipe from '../components/hybrid/HybridWipe';
import { loadPublicSnapshot } from '../lib/publicData';
import { THEME_COLORS, THEME_SCRIPT } from '../lib/theme';

// Pages render on the server per request, so runs and club numbers are in
// the HTML for search engines and link previews. The data behind them is
// cached for 30 seconds (lib/publicData.js) and refreshed right after Club
// Admin changes a run, an approval or the site facts. (Static pages can't
// be used here: the Redis client's no-store requests are not allowed in a
// statically built page.)
// Saira Condensed Italic (headings) and Host Grotesk (text): the site. Anton and Archivo: Hybrid.
const FONTS = 'https://fonts.googleapis.com/css2?family=Anton&family=Archivo:wght@400;600;700&family=Host+Grotesk:wght@400..700&family=Saira:ital,wdth,wght@1,50,700&display=swap';

export const dynamic = 'force-dynamic';

export const metadata = {
  metadataBase: new URL('https://thechaseclub.in'),
  title: {
    default: 'The Chase Club: Sunday runs and park games in Delhi (Nehru Park, Lodhi Garden, Dwarka)',
    template: '%s · The Chase Club'
  },
  description: 'A Sunday-morning crew in Delhi: walk, jog or run 3 to 6 km, then GPS chase games, a treasure hunt and coffee after. Come solo, leave with friends. Joining is free.',
  openGraph: {
    title: 'The Chase Club: Sunday runs and park games in Delhi',
    description: 'Walk, jog or run 3 to 6 km, then chase games, a treasure hunt and coffee. Come solo, leave with friends.',
    url: 'https://thechaseclub.in',
    siteName: 'The Chase Club',
    locale: 'en_IN',
    type: 'website'
  },
  applicationName: 'The Chase Club',
  appleWebApp: {
    capable: true,
    title: 'Chase Club',
    statusBarStyle: 'black-translucent'
  },
  formatDetection: { telephone: false },
  // Next only writes the apple- tag for appleWebApp; Chrome logs a
  // deprecation warning unless the standard tag is there too.
  other: { 'mobile-web-app-capable': 'yes' },
  icons: {
    icon: [
      { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' }
    ],
    apple: [{ url: '/icons/apple-touch-icon.png', sizes: '180x180' }]
  }
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  viewportFit: 'cover',
  colorScheme: 'dark light',
  themeColor: THEME_COLORS.dark
};

export default async function RootLayout({ children }) {
  const { events, proof, site } = await loadPublicSnapshot();
  return (
    <html lang="en" data-theme="dark" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link rel="stylesheet" href={FONTS} />
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>
        <ContentGuard />
        <ThemeProvider>
          <LiveSyncProvider>
            <AuthProvider>
              <EventProvider initialEvents={events}>
                <SiteDataProvider proof={proof} site={site}>
                  {children}
                </SiteDataProvider>
              </EventProvider>
            </AuthProvider>
          </LiveSyncProvider>
        </ThemeProvider>
        <ChristmasTheme />
        <HybridWipe />
      </body>
    </html>
  );
}
