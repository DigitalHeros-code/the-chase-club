import './globals.css';
import { ThemeProvider } from '../context/ThemeContext';
import { LiveSyncProvider } from '../context/LiveSyncContext';
import { AuthProvider } from '../context/AuthContext';
import { EventProvider } from '../context/EventContext';
import ContentGuard from '../components/ContentGuard';

export const metadata = {
  title: "The Chase Club — Delhi's Running & Fitness Crew",
  description: 'Short community runs, games and treasure hunts in Delhi. We chase pace, not perfection. Run, sweat, connect, belong.',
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
  colorScheme: 'dark',
  themeColor: '#0b0c0f'
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" data-theme="dark" suppressHydrationWarning>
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
