// Server only. Builds one day's 15 Current Affairs cards + quiz with no human step:
// read news feeds -> AI picks and writes the cards -> free-licence image per card -> save.
import { askAI, extractJson } from '@/lib/olq-ai';
import {
  CA_CARDS_PER_DAY,
  CA_CATEGORIES,
  CA_PUBLISH_HOUR_IST,
  CA_QUIZ_SIZE,
  CaQuizQuestion,
  istDay,
  istTime,
} from '@/lib/current-affairs';

const UA = 'SSBArenaBot/1.0 (daily current affairs; +https://ssbarena.onrender.com)';

type NewsItem = { title: string; snippet: string; link: string; source: string; published: number; hint: string };

const gnews = (q: string) =>
  `https://news.google.com/rss/search?q=${encodeURIComponent(`${q} when:1d`)}&hl=en-IN&gl=IN&ceid=IN:en`;

// A wide mix so a bad feed never empties the day. hint = the category it usually belongs to.
const FEEDS: { url: string; hint: string; source?: string }[] = [
  { url: gnews('Indian Army OR Indian Navy OR Indian Air Force'), hint: 'Defence' },
  { url: gnews('DRDO OR "defence ministry" OR Rajnath Singh OR "military exercise" India'), hint: 'Defence' },
  { url: gnews('"Chief of Defence Staff" OR Agniveer OR "Coast Guard" OR BSF OR ITBP'), hint: 'Defence' },
  { url: gnews('India foreign policy OR MEA OR Jaishankar OR bilateral'), hint: 'International' },
  { url: gnews('United Nations OR G20 OR BRICS OR QUAD India'), hint: 'International' },
  { url: gnews('Union Cabinet approves OR "Government of India" scheme launched'), hint: 'National' },
  { url: gnews('ISRO OR "space mission" OR "science and technology" India'), hint: 'Sci-Tech' },
  { url: gnews('RBI OR GDP OR "Union Budget" OR economy India'), hint: 'Economy' },
  { url: gnews('India wins medal OR award OR championship'), hint: 'Sports & Awards' },
  { url: 'https://www.thehindu.com/news/national/feeder/default.rss', hint: 'National', source: 'The Hindu' },
  { url: 'https://www.thehindu.com/news/international/feeder/default.rss', hint: 'International', source: 'The Hindu' },
  { url: 'https://www.thehindu.com/sci-tech/feeder/default.rss', hint: 'Sci-Tech', source: 'The Hindu' },
  { url: 'https://pib.gov.in/RssMain.aspx?ModId=6&Lang=1&Regid=3', hint: 'National', source: 'PIB' },
];

function decode(s: string): string {
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/\s+/g, ' ')
    .trim();
}

const tag = (xml: string, name: string) => {
  const m = xml.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`, 'i'));
  return m ? decode(m[1]) : '';
};

async function fetchText(url: string, ms = 12000): Promise<string> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    const res = await fetch(url, { headers: { 'user-agent': UA }, signal: ctrl.signal, cache: 'no-store' });
    if (!res.ok) throw new Error(`${res.status}`);
    return await res.text();
  } finally {
    clearTimeout(t);
  }
}

async function readFeed(feed: { url: string; hint: string; source?: string }): Promise<NewsItem[]> {
  try {
    const xml = await fetchText(feed.url);
    const items = xml.match(/<item[\s>][\s\S]*?<\/item>/gi) || [];
    return items.slice(0, 25).map((it) => {
      let title = tag(it, 'title');
      let source = feed.source || tag(it, 'source');
      // Google News titles end with " - Publisher".
      const dash = title.lastIndexOf(' - ');
      if (!feed.source && dash > 20) {
        source = source || title.slice(dash + 3);
        title = title.slice(0, dash);
      }
      const snippet = tag(it, 'description');
      return {
        title,
        snippet: snippet && !snippet.startsWith(title.slice(0, 30)) ? snippet.slice(0, 140) : '',
        link: tag(it, 'link'),
        source: source || 'News',
        published: Date.parse(tag(it, 'pubDate')) || Date.now(),
        hint: feed.hint,
      };
    });
  } catch (err) {
    console.error('CA feed failed', feed.url, String(err));
    return [];
  }
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]/g, '').split(' ').filter((w) => w.length > 3).slice(0, 7).join(' ');

async function collectNews(): Promise<NewsItem[]> {
  const lists = await Promise.all(FEEDS.map(readFeed));
  const cutoff = Date.now() - 36 * 3600_000;
  const seen = new Set<string>();
  const out: NewsItem[] = [];
  // Interleave the feeds so every category gets a fair share of the list sent to the AI.
  for (let i = 0; i < 25; i++) {
    for (const list of lists) {
      const it = list[i];
      if (!it || !it.title || it.published < cutoff) continue;
      const key = norm(it.title);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      out.push(it);
    }
  }
  return out.slice(0, 60); // keeps the AI request inside free-tier token limits
}

const CARD_PROMPT = `You write the daily "Current Affairs" swipe cards for SSB Arena, an app for Indian defence aspirants (NDA, CDS, AFCAT, SSB interview).

From the numbered news list, pick the ${CA_CARDS_PER_DAY} stories most useful for a defence aspirant. Rules:
- At least 6 Defence stories (armed forces, exercises, DRDO, security, veterans), then the most important National, International, Sci-Tech, Economy and Sports & Awards stories. No crime, celebrity, politics-party fights or gossip.
- One card per real event; skip duplicates of the same event.
- Use ONLY facts in the given headline/snippet. Never invent numbers, names, dates or places. If unsure, stay general.
- headline: plain English, max 80 characters.
- points: exactly 3 short lines (max 95 characters each): what happened, the key fact, and why it matters for India.
- ssb_angle: ONE line (max 100 characters) on how to use it at SSB: a GD/lecturette point or a likely interview question. Start with "GD:", "Lecturette:" or "IO may ask:".
- category: one of ${CA_CATEGORIES.join(', ')}.
- image_query: 2-4 words naming a concrete, photographable subject for an encyclopedia image search (e.g. "INS Vikrant", "Agni-V missile", "ISRO PSLV", "Parliament of India"). No dates.
- ref: the number of the story you used.

Respond with ONLY JSON: {"cards":[{"ref":1,"category":"Defence","headline":"...","points":["...","...","..."],"ssb_angle":"...","image_query":"..."}]}`;

const QUIZ_PROMPT = `You write a ${CA_QUIZ_SIZE}-question daily current affairs quiz for Indian defence aspirants, using ONLY the facts in the given cards.
- Each question has exactly 4 short options and one correct answer (0-based index in "answer").
- Mix the cards; at least 4 questions from Defence cards. Make wrong options plausible.
- explain: one short sentence with the fact.
Respond with ONLY JSON: {"quiz":[{"q":"...","options":["...","...","...","..."],"answer":0,"explain":"..."}]}`;

const clip = (v: any, n: number) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);

async function askJson(system: string, user: string, tries = 3, onFail?: (note: string) => void): Promise<any> {
  let last: any;
  for (let i = 0; i < tries; i++) {
    try {
      // A stuck AI request must not hold the day forever.
      const reply = await Promise.race([
        askAI(system, user, 6000),
        new Promise<string>((_, rej) => setTimeout(() => rej(new Error('AI took over 100s')), 100_000)),
      ]);
      return extractJson(reply);
    } catch (err) {
      last = err;
      console.error('CA AI attempt failed', i + 1, String(err).slice(0, 300));
      onFail?.(`AI attempt ${i + 1} failed: ${String(err).slice(0, 240)}`);
      await new Promise((r) => setTimeout(r, 25000 * (i + 1))); // free tiers limit tokens per minute
    }
  }
  throw last;
}

type Img = { url: string; credit: string; link: string };

async function wikiImage(query: string, used: Set<string>): Promise<Img | null> {
  if (!query) return null;
  try {
    // Lead images of matching Wikipedia articles; pilicense=free keeps only freely licensed files.
    const api =
      'https://en.wikipedia.org/w/api.php?action=query&format=json&generator=search&gsrlimit=5&prop=pageimages&piprop=thumbnail|name&pithumbsize=900&pilicense=free&gsrsearch=' +
      encodeURIComponent(query);
    const data = JSON.parse(await fetchText(api, 8000));
    const pages = Object.values<any>(data?.query?.pages || {}).sort((a, b) => (a.index || 0) - (b.index || 0));
    for (const p of pages) {
      const url = p?.thumbnail?.source;
      if (!url || used.has(url) || /\.svg/i.test(p.pageimage || '') || /logo|flag|emblem|seal/i.test(p.pageimage || '')) continue;
      used.add(url);
      return { url, credit: 'Wikimedia Commons', link: `https://en.wikipedia.org/wiki/File:${encodeURIComponent(p.pageimage)}` };
    }
  } catch (err) {
    console.error('CA wiki image failed', query, String(err));
  }
  return null;
}

async function commonsImage(query: string, used: Set<string>): Promise<Img | null> {
  if (!query) return null;
  try {
    const api =
      'https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search&gsrnamespace=6&gsrlimit=6&prop=imageinfo&iiprop=url|mime&iiurlwidth=900&gsrsearch=' +
      encodeURIComponent(`${query} filetype:bitmap`);
    const data = JSON.parse(await fetchText(api, 8000));
    const pages = Object.values<any>(data?.query?.pages || {}).sort((a, b) => (a.index || 0) - (b.index || 0));
    for (const p of pages) {
      const info = p?.imageinfo?.[0];
      const url = info?.thumburl;
      if (!url || used.has(url) || !/jpe?g|png|webp/i.test(info?.mime || '')) continue;
      used.add(url);
      return { url, credit: 'Wikimedia Commons', link: info.descriptionurl };
    }
  } catch (err) {
    console.error('CA commons image failed', query, String(err));
  }
  return null;
}

const CATEGORY_IMAGE_QUERY: Record<string, string> = {
  Defence: 'Indian Army soldiers',
  National: 'Parliament of India',
  International: 'Ministry of External Affairs India',
  'Sci-Tech': 'ISRO rocket launch',
  Economy: 'Reserve Bank of India',
  'Sports & Awards': 'India national sports',
};

async function findImage(query: string, category: string, used: Set<string>): Promise<Img | null> {
  return (
    (await wikiImage(query, used)) ||
    (await commonsImage(query, used)) ||
    (await wikiImage(query.split(' ').slice(0, 2).join(' '), used)) ||
    (await commonsImage(CATEGORY_IMAGE_QUERY[category] || '', used))
  );
}

export type GenerateResult = { day: string; status: string; cards?: number; message?: string };

/**
 * Makes the set for `day` (IST date) once. Safe to call many times: a ready day is left alone
 * and a day being built is not started twice. force=true rebuilds it (admin only).
 */
export async function generateCaDay(admin: any, day = istDay(), force = false): Promise<GenerateResult> {
  const { data: existing } = await admin.from('ca_days').select('status, updated_at, error, item_count, quiz').eq('day', day).maybeSingle();
  if (existing && !force) {
    if (existing.status === 'ready')
      return { day, status: 'ready', cards: existing.item_count, message: `already made, quiz has ${Array.isArray(existing.quiz) ? existing.quiz.length : 0} questions` };
    // A run updates updated_at at every step, so a quiet row means the server restarted mid-run.
    const age = Date.now() - Date.parse(existing.updated_at);
    if (existing.status === 'generating' && age < 6 * 60_000)
      return { day, status: 'generating', message: `running: ${existing.error || 'starting'} (${Math.round(age / 1000)}s since last step)` };
  }

  // Claim the day (a second caller sees "generating" and stops).
  const publishAt = istTime(day, CA_PUBLISH_HOUR_IST).toISOString();
  const now = new Date().toISOString();
  if (existing) {
    await admin.from('ca_days').update({ status: 'generating', error: null, updated_at: now }).eq('day', day);
  } else {
    const { error } = await admin.from('ca_days').insert({ day, status: 'generating', publish_at: publishAt, updated_at: now });
    if (error) return { day, status: 'generating', message: 'another run claimed it' };
  }

  // Progress goes in the error column while running, so the cron URL can show where a run is.
  const step = (note: string) =>
    admin.from('ca_days').update({ error: note, updated_at: new Date().toISOString() }).eq('day', day).then(() => {}, () => {});

  try {
    await step('reading news feeds');
    const news = await collectNews();
    await step(`AI writing cards from ${news.length} news items`);
    if (news.length < 20) throw new Error(`Only ${news.length} news items found`);

    const list = news.map((n, i) => `[${i + 1}] (${n.hint}; ${n.source}) ${n.title}${n.snippet ? ` — ${n.snippet}` : ''}`).join('\n');
    const parsed = await askJson(CARD_PROMPT, `Date: ${day}\n\nNews list:\n${list}`, 3, step);

    const used = new Set<number>();
    const picked: any[] = [];
    for (const c of Array.isArray(parsed?.cards) ? parsed.cards : []) {
      const ref = Number(c?.ref) - 1;
      const src = news[ref];
      const points = (Array.isArray(c?.points) ? c.points : []).map((p: any) => clip(p, 130)).filter(Boolean).slice(0, 3);
      if (!src || used.has(ref) || !clip(c?.headline, 5) || points.length < 2) continue;
      used.add(ref);
      picked.push({
        category: CA_CATEGORIES.includes(c.category) ? c.category : src.hint,
        headline: clip(c.headline, 110),
        points,
        ssb_angle: clip(c.ssb_angle, 140),
        image_query: clip(c.image_query, 60),
        source_name: clip(src.source, 60),
        source_url: src.link.startsWith('http') ? src.link : null,
      });
      if (picked.length >= CA_CARDS_PER_DAY) break;
    }
    if (picked.length < 8) throw new Error(`AI returned only ${picked.length} usable cards`);

    // Defence first, then the rest in the AI's order.
    picked.sort((a, b) => Number(b.category === 'Defence') - Number(a.category === 'Defence'));

    await step(`finding images for ${picked.length} cards`);
    const usedImages = new Set<string>();
    const imgs: (Img | null)[] = new Array(picked.length).fill(null);
    // 3 at a time: quick, and gentle on Wikimedia.
    for (let i = 0; i < picked.length; i += 3) {
      const part = await Promise.all(
        picked.slice(i, i + 3).map((p) => findImage(p.image_query || p.headline, p.category, usedImages).catch(() => null))
      );
      part.forEach((img, k) => (imgs[i + k] = img));
    }
    const rows: any[] = [];
    for (let i = 0; i < picked.length; i++) {
      const p = picked[i];
      const img = imgs[i];
      rows.push({
        day,
        position: i + 1,
        category: p.category,
        headline: p.headline,
        points: p.points,
        ssb_angle: p.ssb_angle,
        image_url: img?.url || null,
        image_credit: img?.credit || null,
        image_link: img?.link || null,
        source_name: p.source_name,
        source_url: p.source_url,
      });
    }

    await step('AI writing the quiz');
    let quiz: CaQuizQuestion[] = [];
    try {
      const cardsText = rows
        .map((r, i) => `${i + 1}. [${r.category}] ${r.headline}\n- ${r.points.join('\n- ')}`)
        .join('\n\n');
      const q = await askJson(QUIZ_PROMPT, cardsText, 2, step);
      quiz = (Array.isArray(q?.quiz) ? q.quiz : [])
        .map((x: any) => ({
          q: clip(x?.q, 220),
          options: (Array.isArray(x?.options) ? x.options : []).map((o: any) => clip(o, 90)).slice(0, 4),
          answer: Number(x?.answer),
          explain: clip(x?.explain, 220),
        }))
        .filter((x: CaQuizQuestion) => x.q && x.options.length === 4 && x.options.every(Boolean) && x.answer >= 0 && x.answer < 4)
        .slice(0, CA_QUIZ_SIZE);
    } catch (err) {
      console.error('CA quiz failed; cards still go live', String(err));
    }

    await admin.from('ca_items').delete().eq('day', day);
    const { error: insErr } = await admin.from('ca_items').insert(rows);
    if (insErr) throw new Error(insErr.message);
    await admin
      .from('ca_days')
      .update({ status: 'ready', quiz, item_count: rows.length, error: null, updated_at: new Date().toISOString() })
      .eq('day', day);
    return { day, status: 'ready', cards: rows.length };
  } catch (err: any) {
    const message = String(err?.message || err).slice(0, 500);
    console.error('CA generate failed', day, message);
    await admin.from('ca_days').update({ status: 'failed', error: message, updated_at: new Date().toISOString() }).eq('day', day);
    return { day, status: 'failed', message };
  }
}
