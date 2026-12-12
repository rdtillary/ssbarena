'use client';

import { useBrand } from '@/components/institute/BrandProvider';
import type { Branding } from '@/lib/institute';

import React, { useEffect, useMemo, useState } from 'react';
import { Download, Instagram, MessageCircle, Share2, Sparkles } from 'lucide-react';
import { OLQS } from '@/lib/olq';

/**
 * A branded result card (dark + gold) drawn on a canvas, so it can be saved as a PNG
 * and posted to an Instagram story, WhatsApp, or anywhere through the share sheet.
 * 9:16 for stories and statuses, 1:1 for feeds and chats.
 */

export type ScorecardData =
  | {
      kind: 'PPDT';
      olqAverage: number | null; // 0-100 average of the 15 OLQs, when the analysis exists
      olqScores?: Record<string, number>;
      totalScore: number; // out of 60
      storyScore: number;
      narrationScore: number;
      recommendationLevel?: string;
      title?: string;
    }
  | {
      kind: 'OIR';
      correct: number;
      total: number;
      secondsUsed: number;
      title?: string;
    };

type Format = 'story' | 'square';

const GOLD = '#F59E0B';
const GOLD_LIGHT = '#FCD34D';
const BG = '#020617';
const CARD = '#0F172A';
const LINE = '#1E293B';
const MUTED = '#94A3B8';
const WHITE = '#F8FAFC';
const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';

const LOGO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="88" height="68" viewBox="0 0 88 68" fill="none">
<path d="M12 10L2 2" stroke="#64748B" stroke-width="3" stroke-linecap="round"/>
<path d="M76 10L86 2" stroke="#64748B" stroke-width="3" stroke-linecap="round"/>
<path d="M12 58L2 66" stroke="#64748B" stroke-width="3" stroke-linecap="round"/>
<path d="M76 58L86 66" stroke="#64748B" stroke-width="3" stroke-linecap="round"/>
<rect x="8" y="6" width="72" height="56" rx="5" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="2"/>
<circle cx="14" cy="12" r="2.2" fill="#334155"/><circle cx="74" cy="12" r="2.2" fill="#334155"/>
<circle cx="14" cy="56" r="2.2" fill="#334155"/><circle cx="74" cy="56" r="2.2" fill="#334155"/>
<rect x="24" y="22" width="6" height="24" rx="1.5" fill="#DC2626"/>
<rect x="15" y="31" width="24" height="6" rx="1.5" fill="#DC2626"/>
<text x="43" y="46" fill="#0F172A" font-family="monospace, sans-serif" font-weight="900" font-size="30" letter-spacing="-1">14</text>
</svg>`;

let logoPromise: Promise<HTMLImageElement | null> | null = null;
function loadLogo(): Promise<HTMLImageElement | null> {
  if (!logoPromise) {
    logoPromise = new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(LOGO_SVG)}`;
    });
  }
  return logoPromise;
}

function loadBrandLogo(url: string | null): Promise<HTMLImageElement | null> {
  if (!url) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

/** The signed-in user's personal invite link, when the referral feature provides one. */
function useInviteLink(): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    fetch('/api/referral/invite', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (alive && j && typeof j.url === 'string' && j.url) setUrl(j.url);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  return url;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function fitText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, weight: number, size: number) {
  let s = size;
  ctx.font = `${weight} ${s}px ${FONT}`;
  while (ctx.measureText(text).width > maxWidth && s > 14) {
    s -= 2;
    ctx.font = `${weight} ${s}px ${FONT}`;
  }
  return s;
}

function shortLink(url: string) {
  return url.replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/$/, '');
}

function mmss(sec: number) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

/** Ring gauge with the big number in the middle. */
function drawRing(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, pct: number, big: string, small: string) {
  ctx.lineCap = 'round';
  ctx.lineWidth = r * 0.16;
  ctx.strokeStyle = LINE;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  const p = Math.max(0, Math.min(100, pct)) / 100;
  if (p > 0) {
    const grad = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
    grad.addColorStop(0, GOLD_LIGHT);
    grad.addColorStop(1, GOLD);
    ctx.strokeStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p);
    ctx.stroke();
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = WHITE;
  fitText(ctx, big, r * 1.45, 900, Math.round(r * 0.62));
  ctx.fillText(big, cx, cy + r * 0.16);
  ctx.fillStyle = MUTED;
  ctx.font = `800 ${Math.round(r * 0.13)}px ${FONT}`;
  ctx.fillText(small.toUpperCase(), cx, cy + r * 0.42);
}

/** Small 15-axis spider graph of the OLQ scores. */
function drawRadar(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, scores: Record<string, number>) {
  const n = OLQS.length;
  const pt = (i: number, v: number) => {
    const a = -Math.PI / 2 + (i / n) * Math.PI * 2;
    return [cx + Math.cos(a) * r * v, cy + Math.sin(a) * r * v];
  };
  ctx.lineWidth = 2;
  ctx.strokeStyle = LINE;
  for (const ring of [0.25, 0.5, 0.75, 1]) {
    ctx.beginPath();
    for (let i = 0; i <= n; i++) {
      const [x, y] = pt(i % n, ring);
      i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.beginPath();
  OLQS.forEach((q, i) => {
    const [x, y] = pt(i, Math.max(0.04, Math.min(100, scores[q] ?? 0) / 100));
    i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  });
  ctx.closePath();
  ctx.fillStyle = 'rgba(245, 158, 11, 0.28)';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = GOLD;
  ctx.stroke();
}

function topOlqs(scores: Record<string, number> | undefined, k: number) {
  if (!scores) return [] as [string, number][];
  return OLQS.map((q) => [q, Math.round(scores[q] ?? 0)] as [string, number])
    .sort((a, b) => b[1] - a[1])
    .slice(0, k);
}

async function drawCard(data: ScorecardData, format: Format, link: string, invite: boolean, brand: Branding | null = null): Promise<HTMLCanvasElement> {
  const W = 1080;
  const H = format === 'story' ? 1920 : 1080;
  const story = format === 'story';
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  // Background: near-black with a warm gold glow at the top and a faint grid.
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(W / 2, story ? 360 : 180, 40, W / 2, story ? 360 : 180, story ? 1100 : 760);
  glow.addColorStop(0, 'rgba(245, 158, 11, 0.22)');
  glow.addColorStop(1, 'rgba(245, 158, 11, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.05)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= W; x += 60) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
    ctx.stroke();
  }
  for (let y = 0; y <= H; y += 60) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }
  // Gold frame.
  ctx.strokeStyle = 'rgba(245, 158, 11, 0.55)';
  ctx.lineWidth = 4;
  roundRect(ctx, 28, 28, W - 56, H - 56, 36);
  ctx.stroke();

  const pad = 84;
  const fh = story ? 250 : 170;
  const fy = H - 28 - 56 - fh;

  // Header: logo + wordmark.
  const top = story ? 120 : 76;
  const logo = brand ? await loadBrandLogo(brand.logoUrl) : await loadLogo();
  const logoH = 70;
  const logoW = logo ? (brand ? Math.min(160, (logo.width / logo.height) * logoH) : (88 / 68) * logoH) : 0;
  if (logo) ctx.drawImage(logo, pad, top, logoW, logoH);
  const wx = pad + logoW + 22;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = `900 46px ${FONT}`;
  ctx.fillStyle = GOLD;
  if (brand) {
    fitText(ctx, brand.name, W - wx - pad - 280, 900, 40);
    ctx.fillStyle = brand.primary;
    ctx.fillText(brand.name, wx, top + logoH / 2);
  } else {
    ctx.fillText('SSB', wx, top + logoH / 2);
    const sw = ctx.measureText('SSB ').width;
    ctx.fillStyle = WHITE;
    ctx.fillText('ARENA', wx + sw, top + logoH / 2);
  }

  // Test badge on the right.
  const badge = data.kind === 'PPDT' ? 'PPDT RESULT' : 'OIR RESULT';
  ctx.font = `900 28px ${FONT}`;
  const bw = ctx.measureText(badge).width + 44;
  roundRect(ctx, W - pad - bw, top + logoH / 2 - 28, bw, 56, 28);
  ctx.fillStyle = 'rgba(245, 158, 11, 0.15)';
  ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = GOLD;
  ctx.textAlign = 'center';
  ctx.fillText(badge, W - pad - bw / 2, top + logoH / 2 + 1);

  let y = top + logoH + (story ? 120 : 56);

  // Headline.
  const headline = data.kind === 'PPDT' ? 'My OLQ score' : 'My OIR score';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = MUTED;
  ctx.font = `800 ${story ? 44 : 34}px ${FONT}`;
  ctx.fillText(headline.toUpperCase(), W / 2, y);

  if (data.kind === 'PPDT') {
    const pct = data.olqAverage ?? Math.round((data.totalScore / 60) * 100);
    const label = data.olqAverage != null ? 'OLQ average' : 'PPDT score';
    if (story) {
      drawRing(ctx, W / 2, y + 290, 240, pct, `${pct}%`, label);
      y += 290 + 240 + 90;
    } else {
      // Square: ring on the left, radar on the right.
      drawRing(ctx, 300, y + 230, 180, pct, `${pct}%`, label);
      if (data.olqScores) drawRadar(ctx, W - 300, y + 230, 185, data.olqScores);
      y += 230 + 180 + 70;
    }

    // Stat chips.
    const chips: [string, string][] = [
      ['Total', `${data.totalScore}/60`],
      ['Story', `${data.storyScore}/40`],
      ['Narration', `${data.narrationScore}/20`],
    ];
    const gap = 24;
    const cw = (W - pad * 2 - gap * 2) / 3;
    const ch = story ? 150 : 120;
    chips.forEach(([k, v], i) => {
      const x = pad + i * (cw + gap);
      roundRect(ctx, x, y, cw, ch, 24);
      ctx.fillStyle = CARD;
      ctx.fill();
      ctx.strokeStyle = LINE;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.fillStyle = WHITE;
      ctx.font = `900 ${story ? 58 : 46}px ${FONT}`;
      ctx.fillText(v, x + cw / 2, y + ch * 0.55);
      ctx.fillStyle = MUTED;
      ctx.font = `800 ${story ? 26 : 22}px ${FONT}`;
      ctx.fillText(k.toUpperCase(), x + cw / 2, y + ch * 0.82);
    });
    y += ch + (story ? 56 : 0);

    if (story) {
      if (data.recommendationLevel) {
        ctx.textAlign = 'center';
        ctx.fillStyle = MUTED;
        ctx.font = `800 30px ${FONT}`;
        ctx.fillText('CHANCE OF RECOMMENDATION', W / 2, y + 30);
        ctx.fillStyle = GOLD;
        fitText(ctx, data.recommendationLevel, W - pad * 2, 900, 64);
        ctx.fillText(data.recommendationLevel, W / 2, y + 104);
        y += 150;
      }
      const tops = topOlqs(data.olqScores, 3);
      if (tops.length) {
        ctx.textAlign = 'left';
        ctx.fillStyle = MUTED;
        ctx.font = `800 30px ${FONT}`;
        ctx.fillText('TOP QUALITIES', pad, y + 20);
        y += 48;
        tops.forEach(([q, s]) => {
          if (y + 80 > fy - 24) return;
          ctx.fillStyle = WHITE;
          ctx.font = `800 36px ${FONT}`;
          ctx.textAlign = 'left';
          ctx.fillText(q, pad, y + 36);
          ctx.textAlign = 'right';
          ctx.fillStyle = GOLD;
          ctx.fillText(String(s), W - pad, y + 36);
          roundRect(ctx, pad, y + 54, W - pad * 2, 14, 7);
          ctx.fillStyle = LINE;
          ctx.fill();
          roundRect(ctx, pad, y + 54, Math.max(14, ((W - pad * 2) * s) / 100), 14, 7);
          ctx.fillStyle = GOLD;
          ctx.fill();
          y += 96;
        });
      }
    }
  } else {
    const pct = data.total ? Math.round((data.correct / data.total) * 100) : 0;
    const r = story ? 270 : 175;
    const off = story ? 390 : 225;
    drawRing(ctx, W / 2, y + off, r, pct, `${data.correct}/${data.total}`, `${pct}% correct`);
    y += off + r + (story ? 150 : 52);

    const perQ = data.total ? Math.round(data.secondsUsed / data.total) : 0;
    const chips: [string, string][] = [
      ['Accuracy', `${pct}%`],
      ['Time', mmss(data.secondsUsed)],
      ['Per question', `${perQ}s`],
    ];
    const gap = 24;
    const cw = (W - pad * 2 - gap * 2) / 3;
    const ch = story ? 150 : 120;
    chips.forEach(([k, v], i) => {
      const x = pad + i * (cw + gap);
      roundRect(ctx, x, y, cw, ch, 24);
      ctx.fillStyle = CARD;
      ctx.fill();
      ctx.strokeStyle = LINE;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.fillStyle = WHITE;
      ctx.font = `900 ${story ? 58 : 46}px ${FONT}`;
      ctx.fillText(v, x + cw / 2, y + ch * 0.55);
      ctx.fillStyle = MUTED;
      ctx.font = `800 ${story ? 26 : 22}px ${FONT}`;
      ctx.fillText(k.toUpperCase(), x + cw / 2, y + ch * 0.82);
    });
    y += ch;
    if (story && data.title) {
      ctx.textAlign = 'center';
      ctx.fillStyle = MUTED;
      fitText(ctx, data.title, W - pad * 2, 700, 34);
      ctx.fillText(data.title, W / 2, y + 110);
    }
  }

  // Footer call to action with the link.
  roundRect(ctx, pad - 20, fy, W - (pad - 20) * 2, fh, 30);
  const fg = ctx.createLinearGradient(0, fy, W, fy + fh);
  fg.addColorStop(0, GOLD_LIGHT);
  fg.addColorStop(1, GOLD);
  ctx.fillStyle = fg;
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.fillStyle = BG;
  const cta = data.kind === 'PPDT' ? 'Can you beat my OLQ score?' : 'Can you beat my OIR score?';
  ctx.font = `900 ${story ? 50 : 40}px ${FONT}`;
  ctx.fillText(cta, W / 2, fy + (story ? 82 : 60));
  ctx.font = `700 ${story ? 32 : 26}px ${FONT}`;
  ctx.fillStyle = 'rgba(2, 6, 23, 0.75)';
  ctx.fillText(invite ? 'Join free with my invite link' : 'Practice PPDT and OIR free on', W / 2, fy + (story ? 136 : 100));
  ctx.fillStyle = BG;
  const ls = shortLink(link);
  fitText(ctx, ls, W - pad * 2 - 40, 900, story ? 52 : 40);
  ctx.fillText(ls, W / 2, fy + (story ? 206 : 148));

  return canvas;
}

function toBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob((b) => resolve(b), 'image/png'));
}

export function ResultScorecard({ data }: { data: ScorecardData }) {
  const [format, setFormat] = useState<Format>('story');
  const [preview, setPreview] = useState<string>('');
  const [blob, setBlob] = useState<Blob | null>(null);
  const [note, setNote] = useState('');
  const { brand, brandName } = useBrand();
  const friendLink = useInviteLink();
  const invite = brand ? null : friendLink;
  const siteLink = typeof window !== 'undefined' ? window.location.origin : 'https://ssbarena.in';
  const link = invite || siteLink;

  const key = useMemo(() => JSON.stringify([data, format, link, brand]), [data, format, link, brand]);

  useEffect(() => {
    let alive = true;
    (async () => {
      const canvas = await drawCard(data, format, link, !!invite, brand);
      const b = await toBlob(canvas);
      if (!alive) return;
      setBlob(b);
      setPreview((old) => {
        if (old) URL.revokeObjectURL(old);
        return b ? URL.createObjectURL(b) : '';
      });
    })();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const fileName = `${brand?.slug || 'ssb-arena'}-${data.kind.toLowerCase()}-${format === 'story' ? 'story' : 'square'}.png`;
  const scoreLine =
    data.kind === 'PPDT'
      ? data.olqAverage != null
        ? `My OLQ score on the ${brandName} PPDT: ${data.olqAverage}%`
        : `I scored ${data.totalScore}/60 on the ${brandName} PPDT`
      : `I scored ${data.correct}/${data.total} on the ${brandName} OIR drill in ${mmss(data.secondsUsed)}`;
  const shareText = `${scoreLine}. Can you beat me? ${invite ? 'Join free with my link' : 'Practice free'}: ${link}`;

  const file = () => (blob ? new File([blob], fileName, { type: 'image/png' }) : null);
  const canShareFile = () => {
    const f = file();
    return !!(f && typeof navigator !== 'undefined' && navigator.canShare && navigator.canShare({ files: [f] }));
  };

  const download = () => {
    if (!preview) return;
    const a = document.createElement('a');
    a.href = preview;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const shareImage = async (text: string) => {
    const f = file();
    if (!f) return false;
    try {
      await navigator.share({ files: [f], text });
      return true;
    } catch (e: any) {
      return e?.name === 'AbortError';
    }
  };

  const onInstagram = async () => {
    // Phones: the share sheet lists Instagram, which opens the story editor with the card.
    if (format === 'story' && canShareFile() && (await shareImage(shareText))) return;
    download();
    setNote('Card saved. In Instagram, tap + > Story and pick it from your gallery. Add a link sticker with ' + shortLink(link) + '.');
  };

  const onWhatsApp = async () => {
    if (canShareFile() && (await shareImage(shareText))) {
      setNote('Pick WhatsApp in the list to send the card with your score.');
      return;
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(shareText)}`, '_blank');
  };

  const onMore = async () => {
    if (canShareFile() && (await shareImage(shareText))) return;
    if (navigator.share) {
      try {
        await navigator.share({ title: brandName, text: shareText, url: link });
        return;
      } catch (e: any) {
        if (e?.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(shareText);
      setNote('Score and link copied. Paste it anywhere, or use Download to save the card.');
    } catch {
      download();
    }
  };

  return (
    <div className="p-5 rounded-2xl bg-slate-900 border border-amber-500/40 space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold uppercase text-amber-400 flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5" /> Share your scorecard
          </p>
          <h2 className="text-base font-black text-white">Post it to your story or your group</h2>
        </div>
        <div className="flex shrink-0 rounded-lg bg-slate-950 border border-slate-800 p-0.5 text-[11px] font-bold">
          {(['story', 'square'] as Format[]).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFormat(f)}
              className={`px-2.5 py-1 rounded-md ${format === f ? 'bg-amber-500 text-slate-950' : 'text-slate-400'}`}
            >
              {f === 'story' ? '9:16' : '1:1'}
            </button>
          ))}
        </div>
      </div>

      <div className="flex justify-center">
        {preview ? (
          <img
            src={preview}
            alt="Your scorecard"
            className={`rounded-xl border border-slate-800 shadow-lg shadow-amber-500/10 ${
              format === 'story' ? 'w-48 sm:w-56' : 'w-64 sm:w-72'
            }`}
          />
        ) : (
          <div className={`rounded-xl bg-slate-950 animate-pulse ${format === 'story' ? 'w-48 aspect-[9/16]' : 'w-64 aspect-square'}`} />
        )}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-black">
        <button
          type="button"
          onClick={onInstagram}
          disabled={!blob}
          className="py-2.5 rounded-xl text-white flex items-center justify-center gap-1.5 bg-gradient-to-r from-fuchsia-600 via-pink-500 to-amber-500 disabled:opacity-50"
        >
          <Instagram className="w-4 h-4" /> Story
        </button>
        <button
          type="button"
          onClick={onWhatsApp}
          disabled={!blob}
          className="py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 flex items-center justify-center gap-1.5 disabled:opacity-50"
        >
          <MessageCircle className="w-4 h-4" /> WhatsApp
        </button>
        <button
          type="button"
          onClick={onMore}
          disabled={!blob}
          className="py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 flex items-center justify-center gap-1.5 disabled:opacity-50"
        >
          <Share2 className="w-4 h-4" /> Share
        </button>
        <button
          type="button"
          onClick={download}
          disabled={!blob}
          className="py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center gap-1.5 disabled:opacity-50"
        >
          <Download className="w-4 h-4" /> Download
        </button>
      </div>

      {note && <p className="text-[11px] text-slate-400 text-center">{note}</p>}
    </div>
  );
}
