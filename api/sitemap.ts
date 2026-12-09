import type { VercelRequest, VercelResponse } from '@vercel/node';

function slugify(text: string): string {
  return text
    .toString()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const BASE_URL = 'https://www.socalcos.pt';

const STATIC_ROUTES = [
  { path: '/', priority: '1.0', changefreq: 'weekly' },
  { path: '/loja', priority: '0.9', changefreq: 'daily' },
  { path: '/sobre', priority: '0.7', changefreq: 'monthly' },
  { path: '/galeria', priority: '0.7', changefreq: 'monthly' },
  { path: '/localizacao', priority: '0.8', changefreq: 'monthly' },
  { path: '/servicos', priority: '0.7', changefreq: 'monthly' },
];

export default async function handler(_req: VercelRequest, res: VercelResponse) {
  const supabaseUrl = process.env.VITE_SUPABASE_URL;
  const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY;

  let productUrls: string[] = [];

  if (supabaseUrl && supabaseKey) {
    try {
      const response = await fetch(
        `${supabaseUrl}/rest/v1/products?select=id,name,updated_at&order=name.asc`,
        {
          headers: {
            apikey: supabaseKey,
            Authorization: `Bearer ${supabaseKey}`,
          },
        }
      );

      if (response.ok) {
        const products: Array<{ id: string; name: string; updated_at?: string }> = await response.json();
        productUrls = products
          .filter((p) => p.name)
          .map((p) => {
            const slug = slugify(p.name) || p.id;
            const lastmod = p.updated_at ? `\n    <lastmod>${p.updated_at.split('T')[0]}</lastmod>` : '';
            return `  <url>\n    <loc>${BASE_URL}/produto/${slug}</loc>${lastmod}\n    <changefreq>weekly</changefreq>\n    <priority>0.8</priority>\n  </url>`;
          });
      }
    } catch (err) {
      console.error('Erro ao gerar sitemap de produtos:', err);
    }
  }

  const staticUrls = STATIC_ROUTES.map(
    (r) =>
      `  <url>\n    <loc>${BASE_URL}${r.path}</loc>\n    <changefreq>${r.changefreq}</changefreq>\n    <priority>${r.priority}</priority>\n  </url>`
  );

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${[
    ...staticUrls,
    ...productUrls,
  ].join('\n')}\n</urlset>`;

  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 's-maxage=3600, stale-while-revalidate=86400');
  return res.status(200).send(xml);
}
