// Lets phones "Add to Home Screen" and open the site full-screen like an app.
export default function manifest() {
  return {
    name: 'The Chase Club',
    short_name: 'Chase Club',
    description: "Delhi's community running crew. Run, sweat, connect, belong.",
    start_url: '/',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#0b0c0f',
    theme_color: '#0b0c0f',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
    ]
  };
}
