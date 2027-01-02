import { redirect } from 'next/navigation';
import '../pill.css';
import { CONNECT_ENABLED } from '../../lib/connect';

// Page title and description for /connect (the page itself is a client
// component, so its metadata lives here).
export const metadata = {
  title: 'Chase Club Connect',
  description: 'Meet people from the Sunday runs: verified members, run buddies and plans, with safety tools built in.',
  alternates: { canonical: '/connect' },
  openGraph: { title: 'Chase Club Connect · The Chase Club', description: 'Meet people from the Sunday runs: verified members, run buddies and plans, with safety tools built in.', url: 'https://thechaseclub.in/connect', siteName: 'The Chase Club', locale: 'en_IN', type: 'website' }
};

// Connect is paused (lib/connect.js CONNECT_ENABLED): send visitors home.
export default function Layout({ children }) {
  if (!CONNECT_ENABLED) redirect('/');
  return children;
}
