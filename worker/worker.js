// Cloudflare Worker "portfolio-matheus": serve o site a partir deste repositório.
// Publicar uma mudança = git push na branch main (cache de 5 min na borda).
const BASE = 'https://raw.githubusercontent.com/EngMatheusCardoso/portfolio/main/';
// caminho público -> [arquivo no repo, content-type, cache-control]
const ROUTES = {
  '/': ['index.html', 'text/html; charset=utf-8', 'public, max-age=300, stale-while-revalidate=86400'],
  '/og.jpg': ['og.jpg', 'image/jpeg', 'public, max-age=3600, stale-while-revalidate=86400'],
  '/robots.txt': ['robots.txt', 'text/plain; charset=utf-8', 'public, max-age=3600'],
  '/sitemap.xml': ['sitemap.xml', 'application/xml; charset=utf-8', 'public, max-age=3600'],
};
const SECURITY = {
  'content-security-policy':
    "default-src 'none'; style-src 'unsafe-inline' https://fonts.googleapis.com; " +
    "font-src https://fonts.gstatic.com; img-src data:; base-uri 'none'; " +
    "form-action 'none'; frame-ancestors 'none'",
  'strict-transport-security': 'max-age=31536000; includeSubDomains',
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'permissions-policy': 'camera=(), microphone=(), geolocation=()',
};

export default {
  async fetch(request) {
    const { pathname } = new URL(request.url);
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return new Response('Método não permitido.', {
        status: 405, headers: { ...SECURITY, allow: 'GET, HEAD' },
      });
    }
    if (pathname === '/index.html') {
      return Response.redirect(new URL('/', request.url), 301);
    }
    const route = ROUTES[pathname];
    if (!route) {
      return new Response(
        '<!DOCTYPE html><html lang="pt-BR"><meta charset="utf-8">' +
        '<title>Página não encontrada — Matheus Cardoso</title>' +
        '<body style="background:#0b0d0c;color:#e9ece8;font-family:sans-serif;text-align:center;padding:64px 22px">' +
        '<h1 style="color:#86E33A">404</h1><p>Esta página não existe.</p>' +
        '<p><a style="color:#86E33A" href="/">Voltar ao portfólio</a></p>',
        { status: 404, headers: { ...SECURITY, 'content-type': 'text/html; charset=utf-8', 'x-robots-tag': 'noindex' } },
      );
    }
    const [file, type, cache] = route;
    let upstream;
    try {
      upstream = await fetch(BASE + file, {
        cf: { cacheTtl: 300, cacheEverything: true, cacheTtlByStatus: { '200-299': 300, '404': 0, '500-599': 0 } },
      });
    } catch {
      return new Response('Indisponível no momento.', { status: 502, headers: SECURITY });
    }
    if (!upstream.ok) return new Response('Indisponível no momento.', { status: 502, headers: SECURITY });
    const headers = { ...SECURITY, 'content-type': type, 'cache-control': cache };
    const etag = upstream.headers.get('etag');
    if (etag) headers.etag = etag;
    return new Response(request.method === 'HEAD' ? null : upstream.body, { headers });
  },
};
