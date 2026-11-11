import './globals.css';
import { ThemeProvider } from '../context/ThemeContext';
import { LiveSyncProvider } from '../context/LiveSyncContext';
import { AuthProvider } from '../context/AuthContext';
import { EventProvider } from '../context/EventContext';
import ContentGuard from '../components/ContentGuard';

export const metadata = {
  title: "The Chase Club — Delhi's Running & Fitness Crew",
  description: "Delhi's community running crew. 3 to 6 km runs followed by games, fitness challenges, raves and coffee. Run, sweat, connect, belong.",
  applicationName: 'The Chase Club',
  appleWebApp: {
    capable: true,
    title: 'Chase Club',
    statusBarStyle: 'black-translucent'
  },
  formatDetection: { telephone: false },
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
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#eef0f4' },
    { media: '(prefers-color-scheme: dark)', color: '#0d0f13' }
  ]
};

// Applies the saved (or system) theme before first paint so there is no
// light→dark flash when the app opens.
const themeBootScript = `(function(){try{var t=localStorage.getItem('chase_theme');if(t!=='dark'&&t!=='logo'){t=window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'logo';}document.documentElement.setAttribute('data-theme',t);}catch(e){}})();`;

export default function RootLayout({ children }) {
  return (
    <html lang="en" data-theme="logo" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootScript }} />
      </head>
      <body>
        <ContentGuard />
        <ThemeProvider>
          <LiveSyncProvider>
            <AuthProvider>
              <EventProvider>
                {children}
              </EventProvider>
            </AuthProvider>
          </LiveSyncProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
