import { PACKS } from './packs';
import { NDA2_GUIDE_PATH, NDA2_GUIDE_PRICE_INR } from './nda2-guide-path';

// Small paid packs shown in the home page's "Mini Packs" tab, newest first.
// To add a pack: build its page, then add one entry here (cover image goes in /public).
export type MiniPack = {
  id: string;
  title: string;
  blurb: string;
  points: string[];
  priceInr: number;
  href: string;
  cover?: string;
  tag?: string;
};

export const MINI_PACKS: MiniPack[] = [
  ...PACKS.map((p) => ({
    id: p.id,
    title: p.title,
    blurb: p.tagline,
    points: p.bullets.slice(0, 3),
    priceInr: p.priceInr,
    href: `/packs/${p.id}`,
    tag: 'ENGLISH',
  })),
  {
    id: 'nda2-2027-class11',
    title: 'NDA 2 2027: 280-Day Plan for Class 11',
    blurb: 'A day-by-day plan that fits around your Class 11 exams, all the way to 19 Sep 2027.',
    points: [
      'Calendar plan built around school exams',
      'Chapter-wise analysis of 1,620 NDA questions',
      'Web + PDF, plus Ask the mentor chat',
    ],
    priceInr: NDA2_GUIDE_PRICE_INR,
    href: NDA2_GUIDE_PATH,
    cover: '/guides/nda2/cover.jpg',
    tag: 'NDA',
  },
];
