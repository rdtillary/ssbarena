import type { MetadataRoute } from 'next';
import { SITE_URL, SEO_PAGES } from '@/lib/seo';
import { SHOP_LIVE, TEES } from '@/lib/shop';

export const revalidate = 3600;

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  // Daily pages change every day at midnight IST; date them to today.
  const seo = SEO_PAGES.map((p) => ({
    url: `${SITE_URL}${p.path}`,
    lastModified: p.daily ? now : new Date('2026-12-09'),
    changeFrequency: (p.daily ? 'daily' : 'weekly') as 'daily' | 'weekly',
    priority: p.path === '/free-ssb-practice' ? 0.9 : 0.8,
  }));
  const plain = [...(SHOP_LIVE ? ['/shop', ...TEES.map((t) => `/shop/${t.slug}`)] : []), '/pricing', '/contact', '/collaborate', '/privacy', '/terms', '/refund-policy'].map((path) => ({
    url: `${SITE_URL}${path}`,
    changeFrequency: 'monthly' as const,
    priority: 0.3,
  }));
  return [{ url: `${SITE_URL}/`, changeFrequency: 'weekly', priority: 1 }, ...seo, ...plain];
}
