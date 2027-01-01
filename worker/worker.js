// Cloudflare Worker "portfolio-matheus": serve o site a partir deste repositório.
// Publicar uma mudança = git push na branch main (cache de 5 min na borda).
const BASE = 'https://raw.githubusercontent.com/EngMatheusCardoso/portfolio/main/';
// caminho público -> [arquivo no repo, content-type, cache-control]
const ROUTES = {
  '/': ['index.html', 'text/html; charset=utf-8', 'public, max-age=300, stale-while-revalidate=86400'],
  '/rmm.webp': ['rmm.webp.b64', 'image/webp', 'public, max-age=86400, stale-while-revalidate=86400'],
  '/assets/site.css': ['assets/site.css', 'text/css; charset=utf-8', 'public, max-age=604800, stale-while-revalidate=86400'],
  '/og.jpg': ['og.jpg', 'image/jpeg', 'public, max-age=3600, stale-while-revalidate=86400'],
  '/robots.txt': ['robots.txt', 'text/plain; charset=utf-8', 'public, max-age=3600'],
  '/sitemap.xml': ['sitemap.xml', 'application/xml; charset=utf-8', 'public, max-age=3600'],
};
const SECURITY = {
  'content-security-policy':
    "default-src 'none'; style-src 'self' https://fonts.googleapis.com; " +
    "font-src https://fonts.gstatic.com; img-src 'self' data:; base-uri 'none'; " +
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
        '<body bgcolor="#0b0d0c" text="#e9ece8"><center><br><br>' +
        '<h1><font color="#86E33A">404</font></h1><p>Esta página não existe.</p>' +
        '<p><a href="/">Voltar ao portfólio</a></p></center>',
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
    if (pathname === '/rmm.webp' && request.method !== 'HEAD') {
      const b64 = (await upstream.text()).trim();
      const bin = atob(b64); const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return new Response(bytes, { headers });
    }
    return new Response(request.method === 'HEAD' ? null : upstream.body, { headers });
  },
};
