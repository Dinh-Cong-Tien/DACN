/**
 * SEO: sitemap.xml cho trang công khai (trang tĩnh + bài blog + chuyên mục + khoá học đã xuất bản).
 * Frontend là site tĩnh → robots.txt của frontend trỏ "Sitemap:" về URL này (Google chấp nhận sitemap khác host khi khai trong robots.txt).
 */
import { Router } from 'express';
import { prisma } from '../../lib/prisma';
import { env } from '../../config/env';

export const seoRouter = Router();

const STATIC: [string, string, number][] = [
  ['/', 'daily', 1],
  ['/toeic', 'weekly', 0.9],
  ['/vstep', 'weekly', 0.9],
  ['/mock-tests', 'daily', 0.9],
  ['/courses', 'weekly', 0.8],
  ['/practice', 'weekly', 0.8],
  ['/question-bank', 'weekly', 0.7],
  ['/score-converter', 'monthly', 0.7],
  ['/pricing', 'monthly', 0.7],
  ['/blog', 'daily', 0.8],
  ['/resources', 'monthly', 0.6],
  ['/leaderboard', 'daily', 0.5],
  ['/try', 'monthly', 0.6],
  ['/faq', 'monthly', 0.5],
  ['/about', 'yearly', 0.4],
  ['/contact', 'yearly', 0.4],
  ['/help', 'monthly', 0.4],
  ['/privacy', 'yearly', 0.2],
  ['/terms', 'yearly', 0.2],
];
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

let cache: { at: number; xml: string } | null = null;

export async function buildSitemap(base = env.FRONTEND_URL.replace(/\/+$/, '')) {
  const [posts, courses] = await Promise.all([
    prisma.post.findMany({ where: { status: 'PUBLISHED', deletedAt: null }, select: { slug: true, categorySlug: true, updatedAt: true }, orderBy: { publishedAt: 'desc' }, take: 5000 }),
    prisma.course.findMany({ where: { status: 'PUBLISHED', deletedAt: null }, select: { slug: true, updatedAt: true } }),
  ]);
  const cats = [...new Set(posts.map((p) => p.categorySlug).filter((x): x is string => !!x))];
  const url = (loc: string, freq: string, pri: number, mod?: Date) =>
    `  <url><loc>${esc(base + loc)}</loc>${mod ? `<lastmod>${mod.toISOString().slice(0, 10)}</lastmod>` : ''}<changefreq>${freq}</changefreq><priority>${pri.toFixed(1)}</priority></url>`;
  const rows = [
    ...STATIC.map(([p, f, pr]) => url(p, f, pr)),
    ...cats.map((c) => url(`/blog/category/${encodeURIComponent(c)}`, 'weekly', 0.5)),
    ...posts.map((p) => url(`/blog/${encodeURIComponent(p.slug)}`, 'monthly', 0.6, p.updatedAt)),
    ...courses.map((c) => url(`/courses/${encodeURIComponent(c.slug)}`, 'weekly', 0.7, c.updatedAt)),
  ];
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${rows.join('\n')}\n</urlset>\n`;
}

seoRouter.get('/sitemap.xml', async (_req, res, next) => {
  try {
    if (!cache || Date.now() - cache.at > 3600_000) cache = { at: Date.now(), xml: await buildSitemap() };
    res.type('application/xml').set('Cache-Control', 'public, max-age=3600').send(cache.xml);
  } catch (e) {
    next(e);
  }
});
