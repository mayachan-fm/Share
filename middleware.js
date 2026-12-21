// Middleware Vercel — jalan SEBELUM file statis disajikan.
// Tugas: jika crawler (WA/FB/Telegram/dll) membuka halaman detail, baik URL
// lama /detail.html?slug=xxx maupun URL bersih /xxx, rewrite internal ke
// /api/catalog?mode=og&slug=xxx agar mendapat meta OG dinamis.
// Browser biasa dilepas ke file statis (detail.html) atau rewrite vercel.json.
// TANPA import apapun (Web API murni) — aman untuk project tanpa Next.js.

const UA_CRAWLER = /facebookexternalhit|WhatsApp|Twitterbot|TelegramBot|LinkedInBot|Slackbot|Discordbot|redditbot|Googlebot|BingPreview|Applebot/i;
const SLUG_PATTERN = /^[a-z0-9_-]{1,80}$/i;
// Halaman statis bersih: jangan diperlakukan sebagai slug addon oleh crawler.
const HALAMAN_STATIS = new Set(['profil', 'game', 'admin', 'owner', 'toko', 'request', 'index', 'detail']);

export default function middleware(req) {
  const ua = req.headers.get('user-agent') || '';
  if (!UA_CRAWLER.test(ua)) return; // browser biasa → lanjut ke file statis / rewrite vercel.json

  const url = new URL(req.url);
  let slug = url.searchParams.get('slug') || '';
  if (!slug) {
    // URL bersih: /maximum_security → ambil segmen terakhir pathname.
    const seg = url.pathname.replace(/^\/+|\/+$/g, '').split('/').pop() || '';
    if (HALAMAN_STATIS.has(seg)) return; // /profil dll → lewat ke file statis, bukan OG addon
    if (SLUG_PATTERN.test(seg)) slug = seg;
  }
  if (!slug) return;

  const target = new URL(
    `/api/catalog?mode=og&slug=${encodeURIComponent(slug)}`,
    url.origin
  );

  // Header khusus Vercel Middleware: rewrite internal (URL di browser tidak berubah).
  return new Response(null, {
    headers: { 'x-middleware-rewrite': target.toString() },
  });
}

export const config = {
  matcher: ['/detail.html', '/:slug([a-z0-9_-]+)'],
};
