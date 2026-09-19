import './globals.css';
import { ThemeProvider } from '../context/ThemeContext';
import { LiveSyncProvider } from '../context/LiveSyncContext';
import { AuthProvider } from '../context/AuthContext';
import { EventProvider } from '../context/EventContext';

export const metadata = {
  title: "The Chase Club — Delhi's Running & Fitness Crew",
  description: "Weekly paced runs, track intervals, race-day support, and morning community coffee across Delhi."
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#000000' }
  ]
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" data-theme="logo">
      <body>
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
