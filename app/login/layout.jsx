// Page title and description for /login (the page itself is a client
// component, so its metadata lives here).
export const metadata = {
  title: 'Sign in',
  description: 'Sign in or join The Chase Club for free.',
  robots: { index: false, follow: false }
};

export default function Layout({ children }) {
  return children;
}
