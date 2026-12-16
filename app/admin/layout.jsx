// Page title and description for /admin (the page itself is a client
// component, so its metadata lives here).
export const metadata = {
  title: 'Control Centre',
  description: 'Club Admin control centre.',
  robots: { index: false, follow: false }
};

export default function Layout({ children }) {
  return children;
}
