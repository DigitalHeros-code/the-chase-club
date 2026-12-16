// Search engines and well-behaved crawlers stay out of the admin panel and
// the data API.
export default function robots() {
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: ['/admin', '/api/', '/login'] }],
    sitemap: 'https://thechaseclub.in/sitemap.xml'
  };
}
