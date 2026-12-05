const isDev = process.env.NODE_ENV !== 'production';

// Only this site's own code, styles, images and API may load or be called
// from its pages. Blocks injected scripts, and stops any other website from
// embedding these pages in a frame.
const csp = [
  "default-src 'self'",
  // 'wasm-unsafe-eval': the Connect live selfie runs the face tracker
  // (public/mediapipe, served from this site) as WebAssembly.
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'${isDev ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  "img-src 'self' data: blob:",
  "media-src 'self' blob:",
  `connect-src 'self'${isDev ? ' ws: wss:' : ''}`,
  // Keyless Google Maps embed for the approved-runner map (lib/runs mapEmbedSrc),
  // and Instagram's own post embeds for the home page feed (lib/instagramPosts.js).
  "frame-src https://www.google.com https://maps.google.com https://www.instagram.com",
  "frame-ancestors 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  ...(isDev ? [] : ['upgrade-insecure-requests'])
].join('; ');

const securityHeaders = [
  { key: 'Content-Security-Policy', value: csp },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  // camera=(self): the Connect live selfie (this site only, never in frames).
  { key: 'Permissions-Policy', value: 'camera=(self), microphone=(), geolocation=(self), payment=(), usb=()' },
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' }
];

// API responses carry per-person data: never cached, never indexed.
const privateHeaders = [
  { key: 'Cache-Control', value: 'no-store, max-age=0' },
  { key: 'X-Robots-Tag', value: 'noindex, nofollow' }
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Lets a check build run beside `npm run dev` without the two fighting
  // over the same folder: NEXT_DIST_DIR=.next-check npx next build
  distDir: process.env.NEXT_DIST_DIR || '.next',
  reactStrictMode: true,
  poweredByHeader: false,
  productionBrowserSourceMaps: false,
  images: {
    unoptimized: true
  },
  async headers() {
    return [
      { source: '/:path*', headers: securityHeaders },
      { source: '/api/:path*', headers: privateHeaders },
      { source: '/admin/:path*', headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }] },
      { source: '/admin', headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }] }
    ];
  }
};

export default nextConfig;
