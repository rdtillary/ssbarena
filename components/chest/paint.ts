// Paints the chest number cloth: base fabric, red appliqué number and cross, and blue-pen writings.
// All maths is in bib units: 1000 wide x 1300 tall. The canvases become the 3D model's textures.

import { rng, type Doodle, type PenFont, type ResolvedWriting } from '@/lib/chest';

export const BIB_W = 1000;
export const BIB_H = 1300;

// ---------- Fonts ----------

const FONT_FILES: [string, string, string, string?][] = [
  ['ChestKalam', '/fonts/chest/kalam-400-latin.woff2', '400', 'U+0000-00FF, U+2000-206F, U+00D7'],
  ['ChestKalam', '/fonts/chest/kalam-400-deva.woff2', '400', 'U+0900-097F, U+1CD0-1CF9, U+200C-200D, U+20A8, U+20B9, U+25CC, U+A830-A839, U+A8E0-A8FF'],
  ['ChestKalam', '/fonts/chest/kalam-700-latin.woff2', '700'],
  ['ChestArchitects', '/fonts/chest/architects-daughter.woff2', '400'],
  ['ChestCaveat', '/fonts/chest/caveat-600.woff2', '600'],
  ['ChestShadows', '/fonts/chest/shadows-into-light-two.woff2', '400'],
  ['ChestNumber', '/fonts/chest/archivo-black.woff2', '400'],
];

let fontsReady: Promise<void> | null = null;
export function loadChestFonts() {
  if (fontsReady) return fontsReady;
  fontsReady = Promise.all(
    FONT_FILES.map(async ([family, url, weight, range]) => {
      try {
        const f = new FontFace(family, `url(${url})`, { weight, ...(range ? { unicodeRange: range } : {}) });
        await f.load();
        (document as any).fonts.add(f);
      } catch {}
    })
  ).then(() => undefined);
  return fontsReady;
}

const FONT_CSS: Record<PenFont, (px: number) => string> = {
  kalam: (px) => `400 ${px}px ChestKalam, cursive`,
  kalamBold: (px) => `700 ${px}px ChestKalam, cursive`,
  architects: (px) => `400 ${px}px ChestArchitects, cursive`,
  caveat: (px) => `600 ${px * 1.25}px ChestCaveat, cursive`,
  shadows: (px) => `400 ${px * 1.05}px ChestShadows, cursive`,
};

// ---------- Shape ----------

/** The bib outline: two shoulder straps and a deep U neck, like the real SSB chest number. */
export function bibPath(inset = 0): Path2D {
  const p = new Path2D();
  const i = inset;
  const r = 26;
  const strapIn = 232;
  const neckBottom = 468;
  p.moveTo(22 + i + r, 6 + i);
  p.lineTo(strapIn - i - 6, 6 + i);
  p.quadraticCurveTo(strapIn - i, 6 + i, strapIn - i, 20 + i);
  p.lineTo(strapIn - i, 300);
  p.bezierCurveTo(strapIn - i, neckBottom - 70 - i * 0.4, 300, neckBottom - i, 380, neckBottom - i);
  p.lineTo(620, neckBottom - i);
  p.bezierCurveTo(700, neckBottom - i, 1000 - strapIn + i, neckBottom - 70 - i * 0.4, 1000 - strapIn + i, 300);
  p.lineTo(1000 - strapIn + i, 20 + i);
  p.quadraticCurveTo(1000 - strapIn + i, 6 + i, 1000 - strapIn + i + 6, 6 + i);
  p.lineTo(978 - i - r, 6 + i);
  p.quadraticCurveTo(978 - i, 6 + i, 980 - i, 6 + i + r);
  p.lineTo(994 - i, 1290 - i - r);
  p.quadraticCurveTo(995 - i, 1294 - i, 994 - i - r, 1294 - i);
  p.lineTo(6 + i + r, 1294 - i);
  p.quadraticCurveTo(5 + i, 1294 - i, 6 + i, 1290 - i - r);
  p.lineTo(20 + i, 6 + i + r);
  p.quadraticCurveTo(22 + i, 6 + i, 22 + i + r, 6 + i);
  p.closePath();
  return p;
}

// ---------- Number + cross geometry ----------

type Box = { x: number; y: number; w: number; h: number };

function numberLayout(ctx: CanvasRenderingContext2D, no: string, pro: boolean) {
  const digits = no.length;
  let size = digits === 1 ? 430 : digits === 2 ? 370 : digits === 3 ? 290 : 280;
  ctx.font = `400 ${size}px ChestNumber, 'Arial Black', Impact, sans-serif`;
  let w = ctx.measureText(no).width + (digits - 1) * 14;
  const maxW = 790;
  if (w > maxW) {
    size *= maxW / w;
    ctx.font = `400 ${size}px ChestNumber, 'Arial Black', Impact, sans-serif`;
    w = ctx.measureText(no).width + (digits - 1) * 14;
  }
  const cy = pro ? 1018 : 935;
  const capH = size * 0.72;
  return { size, w, cy, box: { x: 500 - w / 2 - 14, y: cy - capH / 2 - 14, w: w + 28, h: capH + 28 } as Box };
}

const crossBox: Box = { x: 395, y: 565, w: 210, h: 210 };

function crossPath() {
  const p = new Path2D();
  const { x, y, w } = crossBox;
  const a = w * 0.34; // arm thickness
  const m = (w - a) / 2;
  p.moveTo(x + m, y);
  p.lineTo(x + m + a, y);
  p.lineTo(x + m + a, y + m);
  p.lineTo(x + w, y + m);
  p.lineTo(x + w, y + m + a);
  p.lineTo(x + m + a, y + m + a);
  p.lineTo(x + m + a, y + w);
  p.lineTo(x + m, y + w);
  p.lineTo(x + m, y + m + a);
  p.lineTo(x, y + m + a);
  p.lineTo(x, y + m);
  p.lineTo(x + m, y + m);
  p.closePath();
  return p;
}

// ---------- Textures ----------

let noiseTile: HTMLCanvasElement | null = null;
function noise() {
  if (noiseTile) return noiseTile;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  const img = g.createImageData(256, 256);
  const r = rng(7);
  for (let y = 0; y < 256; y++) {
    for (let x = 0; x < 256; x++) {
      const weave = (Math.sin(x * 1.6) * Math.sin(y * 1.6) + 1) * 0.5;
      const v = 200 + weave * 30 + (r() - 0.5) * 50 + (r() < 0.02 ? -40 : 0);
      const i = (y * 256 + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  noiseTile = c;
  return c;
}

function cloth(ctx: CanvasRenderingContext2D, seed: number) {
  const r = rng(seed);
  const g = ctx.createLinearGradient(0, 0, 0, BIB_H);
  g.addColorStop(0, '#f4f2ec');
  g.addColorStop(1, '#ebe8df');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, BIB_W, BIB_H);
  // fabric grain
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  ctx.globalAlpha = 0.16;
  ctx.fillStyle = ctx.createPattern(noise(), 'repeat')!;
  ctx.fillRect(0, 0, BIB_W, BIB_H);
  ctx.restore();
  // a few soft marks from being worn
  for (let i = 0; i < 7; i++) {
    const x = r() * BIB_W;
    const y = 300 + r() * 1000;
    const rad = 80 + r() * 220;
    const s = ctx.createRadialGradient(x, y, 0, x, y, rad);
    s.addColorStop(0, `rgba(150,140,120,${0.03 + r() * 0.04})`);
    s.addColorStop(1, 'rgba(150,140,120,0)');
    ctx.fillStyle = s;
    ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
}

function hem(ctx: CanvasRenderingContext2D) {
  ctx.save();
  // folded hem shadow just inside the edge
  ctx.strokeStyle = 'rgba(120,110,95,0.22)';
  ctx.lineWidth = 3;
  ctx.stroke(bibPath(17));
  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  ctx.lineWidth = 2;
  ctx.stroke(bibPath(20));
  // stitch line
  ctx.setLineDash([9, 6]);
  ctx.strokeStyle = 'rgba(165,155,138,0.75)';
  ctx.lineWidth = 2.2;
  ctx.stroke(bibPath(11));
  ctx.restore();
  // crisp darker silhouette edge
  ctx.save();
  ctx.strokeStyle = 'rgba(110,100,85,0.55)';
  ctx.lineWidth = 3;
  ctx.stroke(bibPath(1));
  ctx.restore();
}

/** Red cloth patch sewn on: soft shadow, felt texture, satin edge and a dashed running stitch. */
function patch(ctx: CanvasRenderingContext2D, draw: (g: CanvasRenderingContext2D, mode: 'fill' | 'stroke') => void) {
  const c = document.createElement('canvas');
  c.width = ctx.canvas.width;
  c.height = ctx.canvas.height;
  const g = c.getContext('2d')!;
  g.setTransform(ctx.getTransform());
  // base fill
  g.fillStyle = '#a50f18';
  draw(g, 'fill');
  g.globalCompositeOperation = 'source-atop';
  // felt texture (source-atop keeps everything inside the patch)
  g.globalAlpha = 0.1;
  g.fillStyle = g.createPattern(noise(), 'repeat')!;
  g.fillRect(0, 0, BIB_W, BIB_H);
  g.globalAlpha = 1;
  const sh = g.createLinearGradient(0, 0, BIB_W * 0.3, BIB_H);
  sh.addColorStop(0, 'rgba(255,90,80,0.10)');
  sh.addColorStop(1, 'rgba(60,0,0,0.12)');
  g.fillStyle = sh;
  g.fillRect(0, 0, BIB_W, BIB_H);
  // inner dashed stitch: a ring ~10 units inside the edge
  g.setLineDash([6, 6]);
  g.lineJoin = 'round';
  g.strokeStyle = 'rgba(232,74,52,0.9)';
  g.lineWidth = 19;
  draw(g, 'stroke');
  g.strokeStyle = '#a50f18';
  g.lineWidth = 15;
  draw(g, 'stroke');
  g.setLineDash([]);
  g.globalCompositeOperation = 'source-over';
  // satin edge
  g.strokeStyle = '#c81e22';
  g.lineWidth = 3.5;
  draw(g, 'stroke');
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.shadowColor = 'rgba(70,20,10,0.35)';
  ctx.shadowBlur = 6 * (ctx.canvas.width / BIB_W);
  ctx.shadowOffsetY = 2.5 * (ctx.canvas.width / BIB_W);
  ctx.drawImage(c, 0, 0);
  ctx.restore();
}

function drawNumberPatch(ctx: CanvasRenderingContext2D, no: string, pro: boolean) {
  const L = numberLayout(ctx, no, pro);
  patch(
    ctx,
    (g, mode) => {
      g.font = `400 ${L.size}px ChestNumber, 'Arial Black', Impact, sans-serif`;
      g.textBaseline = 'middle';
      g.textAlign = 'left';
      let x = 500 - L.w / 2;
      for (const ch of no) {
        if (mode === 'fill') g.fillText(ch, x, L.cy + L.size * 0.02);
        else g.strokeText(ch, x, L.cy + L.size * 0.02);
        x += g.measureText(ch).width + 14;
      }
    }
  );
  if (pro) {
    const cp = crossPath();
    patch(ctx, (g, mode) => (mode === 'fill' ? g.fill(cp) : g.stroke(cp)));
  }
  return L;
}

// ---------- Pen ----------

type Slot = Box & { kind: 'strap' | 'body'; side?: 'l' | 'r' };

const BASE_SLOTS: Slot[] = [
  { kind: 'strap', side: 'l', x: 50, y: 40, w: 160, h: 390 },
  { kind: 'strap', side: 'r', x: 790, y: 40, w: 160, h: 390 },
  { kind: 'body', x: 40, y: 488, w: 330, h: 175 },
  { kind: 'body', x: 630, y: 488, w: 330, h: 175 },
  { kind: 'body', x: 40, y: 675, w: 330, h: 165 },
  { kind: 'body', x: 630, y: 675, w: 330, h: 165 },
  { kind: 'body', x: 200, y: 1180, w: 600, h: 100 },
  { kind: 'body', x: 25, y: 850, w: 165, h: 320 },
  { kind: 'body', x: 810, y: 850, w: 165, h: 320 },
  { kind: 'body', x: 385, y: 565, w: 230, h: 230 },
];

const overlaps = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

function slotsFor(numberBox: Box, pro: boolean, need: number) {
  const blocked = pro ? [numberBox, crossBox] : [numberBox];
  let slots = BASE_SLOTS.filter((s) => !blocked.some((b) => overlaps(s, b)));
  // Split the biggest body slots until every writing has a home.
  let guard = 0;
  while (slots.length < need && guard++ < 12) {
    const body = slots.filter((s) => s.kind === 'body' && Math.max(s.w, s.h) > 300);
    if (!body.length) break;
    const big = body.sort((a, b) => b.w * b.h - a.w * a.h)[0];
    slots = slots.filter((s) => s !== big);
    if (big.w >= big.h) {
      const hw = big.w / 2;
      slots.push({ ...big, w: hw - 6 }, { ...big, x: big.x + hw + 6, w: hw - 6 });
    } else {
      const hh = big.h / 2;
      slots.push({ ...big, h: hh - 6 }, { ...big, y: big.y + hh + 6, h: hh - 6 });
    }
  }
  return slots;
}

export type Placed = { w: ResolvedWriting; slot: Slot; font: PenFont; rot: number; color: string; seed: number };

/** Random but stable placement: the same seed always gives the same bib. */
export function layout(writings: ResolvedWriting[], no: string, pro: boolean, seed: number): Placed[] {
  const c = document.createElement('canvas').getContext('2d')!;
  const L = numberLayout(c, no, pro);
  const r = rng(seed * 7919 + Number(no) * 31 + 17);
  const list = writings.slice(0, 10);
  const slots = slotsFor(L.box, pro, list.length);
  // shuffle slots
  for (let i = slots.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [slots[i], slots[j]] = [slots[j], slots[i]];
  }
  const out: Placed[] = [];
  const take = (pred: (s: Slot) => boolean) => {
    const i = slots.findIndex(pred);
    return i < 0 ? null : slots.splice(i, 1)[0];
  };
  // Long texts want wide slots, strap writings want a strap, doodles are happy anywhere.
  const ordered = [...list].sort((a, b) => score(b) - score(a));
  for (const w of ordered) {
    const len = (w.value || '').length;
    const slot =
      (w.prefer === 'strap' && take((s) => s.kind === 'strap')) ||
      (len > 12 && take((s) => s.kind === 'body' && s.w >= 250)) ||
      (w.doodle && take((s) => s.kind === 'body' && s.w < 250)) ||
      (len > 0 && len <= 10 && take((s) => s.kind === 'strap')) ||
      take((s) => s.kind === 'body') ||
      take(() => true);
    if (!slot) break;
    const fonts = w.fonts || ['kalam'];
    const black = r() < 0.12;
    out.push({
      w,
      slot,
      font: fonts[Math.floor(r() * fonts.length)],
      rot: slot.kind === 'strap' ? 0 : (r() - 0.5) * (w.doodle ? 0.5 : 0.26),
      color: black ? '#1d2033' : ['#1e3a9e', '#2443b0', '#1c3591', '#2a4fc0'][Math.floor(r() * 4)],
      seed: Math.floor(r() * 1e9),
    });
  }
  return out;
}

const score = (w: ResolvedWriting) => (w.prefer === 'strap' ? 100 : 0) + (w.value || '').length;

function wrap(text: string, lines: number) {
  const words = text.split(' ');
  if (lines <= 1 || words.length < 2) return [text];
  const target = text.length / lines;
  const out: string[] = [];
  let cur = '';
  for (const w of words) {
    if (cur && (cur + ' ' + w).length > target * 1.15 && out.length < lines - 1) {
      out.push(cur);
      cur = w;
    } else cur = cur ? `${cur} ${w}` : w;
  }
  out.push(cur);
  return out;
}

/** Ballpoint ink: a main pass plus a fainter, slightly shifted pass so strokes look pressed into cloth. */
function inkText(g: CanvasRenderingContext2D, text: string, x: number, y: number, color: string, r: () => number) {
  g.fillStyle = color;
  g.globalAlpha = 0.9;
  g.fillText(text, x, y);
  g.globalAlpha = 0.28;
  g.fillText(text, x + 0.9 + r() * 0.6, y + 0.6);
  g.globalAlpha = 1;
}

function drawText(g: CanvasRenderingContext2D, p: Placed, reveal: number) {
  const r = rng(p.seed);
  const text = p.w.value || '';
  const { slot } = p;
  const cx = slot.x + slot.w / 2 + (r() - 0.5) * slot.w * 0.08;
  const cy = slot.y + slot.h / 2 + (r() - 0.5) * slot.h * 0.08;
  g.save();
  g.translate(cx, cy);
  g.textAlign = 'center';
  g.textBaseline = 'middle';

  const stackable = slot.kind === 'strap' && !text.includes(' ') && text.length <= 9 && /^[A-Z0-9]+$/.test(text);
  if (stackable) {
    // Letters stacked down the strap, like "P A R M A R".
    const n = text.length;
    const size = Math.min(slot.w * 0.62, (slot.h * 0.92) / (n * 1.02));
    g.font = FONT_CSS[p.font](size);
    const step = (slot.h * 0.92) / n;
    const shown = Math.ceil(n * reveal);
    for (let i = 0; i < shown; i++) {
      g.save();
      g.translate((r() - 0.5) * size * 0.12, -((n - 1) * step) / 2 + i * step);
      g.rotate((r() - 0.5) * 0.08);
      inkText(g, text[i], 0, 0, p.color, r);
      g.restore();
    }
    g.restore();
    return;
  }

  const vertical = slot.kind === 'strap' || slot.h > slot.w * 1.4;
  const bw = vertical ? slot.h : slot.w;
  const bh = vertical ? slot.w : slot.h;
  if (vertical) g.rotate(slot.side === 'r' || (slot.x > 500 && slot.kind !== 'strap') ? Math.PI / 2 : -Math.PI / 2);
  g.rotate(p.rot);

  // pick the line count that gives the biggest letters
  let best = { lines: [text], size: 10 };
  for (let n = 1; n <= 4; n++) {
    const lines = wrap(text, n);
    if (lines.length !== n && n > 1) continue;
    g.font = FONT_CSS[p.font](100);
    const widest = Math.max(...lines.map((l) => g.measureText(l).width));
    const byW = (bw * 0.92 * 100) / widest;
    const byH = (bh * 0.9) / (lines.length * 1.1);
    const cap = p.w.prefer === 'strap' ? 150 : 104;
    const size = Math.min(byW, byH, cap);
    if (size > best.size * 1.08) best = { lines, size };
  }
  // shrink a little for the tilt
  const size = best.size * (1 - Math.abs(p.rot) * 0.5);
  g.font = FONT_CSS[p.font](size);
  const lh = size * 1.12;
  const total = best.lines.join('').length;
  let budget = Math.ceil(total * reveal);
  best.lines.forEach((line, i) => {
    if (budget <= 0) return;
    const part = line.slice(0, budget);
    budget -= line.length;
    const y = -((best.lines.length - 1) * lh) / 2 + i * lh;
    const lx = (r() - 0.5) * size * 0.25;
    if (part.length < line.length) {
      // write progressively from the left
      const full = g.measureText(line).width;
      g.textAlign = 'left';
      inkText(g, part, lx - full / 2, y, p.color, r);
      g.textAlign = 'center';
    } else inkText(g, line, lx, y, p.color, r);
  });
  g.restore();
}

// Doodles in a 100x100 box, as pen strokes.
const circle = (cx: number, cy: number, rad: number, n = 28, from = 0, to = Math.PI * 2) =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = from + ((to - from) * i) / n;
    return [cx + Math.cos(a) * rad, cy + Math.sin(a) * rad] as [number, number];
  });

const DOODLES: Record<Doodle, () => [number, number][][]> = {
  star: () => {
    const pts: [number, number][] = [];
    for (let i = 0; i <= 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const rad = i % 2 ? 19 : 46;
      pts.push([50 + Math.cos(a) * rad, 54 + Math.sin(a) * rad]);
    }
    return [pts];
  },
  flame: () => [
    [[50, 6], [62, 26], [78, 44], [80, 66], [70, 86], [50, 95], [30, 86], [20, 66], [26, 46], [36, 56], [38, 34], [50, 6]],
    [[50, 52], [60, 66], [60, 80], [50, 88], [40, 80], [42, 66], [50, 52]],
  ],
  bolt: () => [[[58, 4], [24, 56], [48, 56], [38, 96], [78, 40], [54, 40], [66, 4], [58, 4]]],
  crown: () => [
    [[12, 78], [8, 30], [30, 56], [50, 18], [70, 56], [92, 30], [88, 78], [12, 78]],
    [[14, 90], [86, 90]],
    circle(8, 26, 5, 12),
    circle(50, 13, 5, 12),
    circle(92, 26, 5, 12),
  ],
  target: () => [circle(46, 54, 40), circle(46, 54, 26), circle(46, 54, 11, 18), [[46, 54], [94, 8]], [[80, 6], [94, 8], [92, 22]]],
  mic: () => [
    [...circle(50, 30, 16, 14, Math.PI, Math.PI * 2), [66, 52], ...circle(50, 52, 16, 14, 0, Math.PI), [34, 30]],
    circle(50, 52, 27, 16, 0, Math.PI),
    [[50, 79], [50, 92]],
    [[34, 93], [66, 93]],
    [[38, 26], [46, 26]],
    [[38, 36], [46, 36]],
  ],
  dumbbell: () => [
    [[22, 50], [78, 50]],
    [[10, 32], [22, 32], [22, 68], [10, 68], [10, 32]],
    [[78, 28], [90, 28], [90, 72], [78, 72], [78, 28]],
    [[3, 40], [10, 40], [10, 60], [3, 60], [3, 40]],
    [[90, 38], [97, 38], [97, 62], [90, 62], [90, 38]],
  ],
  flag: () => [
    [[14, 96], [14, 6]],
    [[14, 10], [88, 10], [88, 58], [14, 58]],
    [[14, 26], [88, 26]],
    [[14, 42], [88, 42]],
    circle(51, 34, 7, 16),
  ],
  check: () => [[[10, 12], [80, 12], [80, 88], [10, 88], [10, 12]], [[22, 50], [42, 72], [94, 4]]],
  heart: () => [[[50, 92], [12, 54], [8, 30], [22, 14], [40, 14], [50, 30], [60, 14], [78, 14], [92, 30], [88, 54], [50, 92]]],
};

function drawDoodle(g: CanvasRenderingContext2D, p: Placed, reveal: number) {
  const r = rng(p.seed);
  const { slot } = p;
  const size = Math.min(slot.w, slot.h) * 0.74;
  const cx = slot.x + slot.w / 2 + (r() - 0.5) * (slot.w - size) * 0.6;
  const cy = slot.y + slot.h / 2 + (r() - 0.5) * (slot.h - size) * 0.6;
  const strokes = DOODLES[p.w.doodle!]();
  const pts = strokes.reduce((n, s) => n + s.length, 0);
  const budget = Math.ceil(pts * reveal);
  g.save();
  g.translate(cx, cy);
  g.rotate(p.rot);
  g.scale(size / 100, size / 100);
  g.translate(-50, -50);
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.strokeStyle = p.color;
  for (let pass = 0; pass < 2; pass++) {
    const rr = rng(p.seed + pass);
    let b = budget;
    g.globalAlpha = pass ? 0.35 : 0.9;
    g.lineWidth = (pass ? 2.2 : 3.4) * (100 / size) * (size / 80);
    for (const s of strokes) {
      if (b <= 0) break;
      g.beginPath();
      s.slice(0, b).forEach(([x, y], i) => {
        const jx = x + (rr() - 0.5) * 1.6 + pass * 0.8;
        const jy = y + (rr() - 0.5) * 1.6 + pass * 0.5;
        if (i === 0) g.moveTo(jx, jy);
        else g.lineTo(jx, jy);
      });
      g.stroke();
      b -= s.length;
    }
  }
  g.restore();
}

// ---------- Public painters ----------

export type FrontSpec = { no: string; pro: boolean; placed: Placed[]; seed: number };

/** Cloth, hem and sewn-on patches: everything except the pen. Painted once per number. */
export function paintBase(width: number, no: string, pro: boolean, seed: number) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = Math.round((width * BIB_H) / BIB_W);
  const ctx = c.getContext('2d')!;
  const k = width / BIB_W;
  ctx.setTransform(k, 0, 0, k, 0, 0);
  ctx.save();
  ctx.clip(bibPath());
  cloth(ctx, seed);
  hem(ctx);
  drawNumberPatch(ctx, no, pro);
  ctx.restore();
  return c;
}

/** Paints the front from the base. `reveal` maps a writing id to 0..1 so new writings can be "written" live. */
export function paintFront(canvas: HTMLCanvasElement, base: HTMLCanvasElement, placed: Placed[], reveal: Record<string, number> = {}) {
  const ctx = canvas.getContext('2d')!;
  const k = canvas.width / BIB_W;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(base, 0, 0);

  // ink goes on its own layer and is multiplied in so the weave shows through
  const ink = inkLayer(canvas.width, canvas.height);
  const g = ink.getContext('2d')!;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, ink.width, ink.height);
  g.setTransform(k, 0, 0, k, 0, 0);
  g.save();
  g.clip(bibPath(8));
  for (const p of placed) {
    const amt = reveal[p.w.id] ?? 1;
    if (amt <= 0) continue;
    if (p.w.doodle) drawDoodle(g, p, amt);
    else drawText(g, p, amt);
  }
  g.restore();
  ctx.globalCompositeOperation = 'multiply';
  ctx.drawImage(ink, 0, 0);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 0.25;
  ctx.drawImage(ink, 0, 0);
  ctx.globalAlpha = 1;
}

let inkCanvas: HTMLCanvasElement | null = null;
function inkLayer(w: number, h: number) {
  if (!inkCanvas) inkCanvas = document.createElement('canvas');
  if (inkCanvas.width !== w || inkCanvas.height !== h) {
    inkCanvas.width = w;
    inkCanvas.height = h;
  }
  return inkCanvas;
}

/** The back panel: plain cloth with SSB ARENA printed across the back ("outer"), or the plain inside ("inner"). */
export function paintBack(canvas: HTMLCanvasElement, mode: 'outer' | 'inner') {
  const ctx = canvas.getContext('2d')!;
  const k = canvas.width / BIB_W;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(k, 0, 0, k, 0, 0);
  ctx.save();
  ctx.clip(bibPath());
  cloth(ctx, mode === 'outer' ? 99 : 41);
  if (mode === 'inner') {
    ctx.fillStyle = 'rgba(120,110,95,0.06)';
    ctx.fillRect(0, 0, BIB_W, BIB_H);
  }
  hem(ctx);
  if (mode === 'outer') {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '400 118px ChestNumber, sans-serif';
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = '#16213d';
    spacedText(ctx, 'SSB', 500, 790, 18);
    ctx.fillText('ARENA', 500, 930);
    ctx.globalCompositeOperation = 'source-over';
  }
  ctx.restore();
}

function spacedText(ctx: CanvasRenderingContext2D, text: string, cx: number, y: number, spacing: number) {
  const chars = text.split('');
  const widths = chars.map((c) => ctx.measureText(c).width);
  let x = cx - (widths.reduce((a, b) => a + b, 0) + spacing * (chars.length - 1)) / 2;
  ctx.textAlign = 'left';
  chars.forEach((c, i) => {
    ctx.fillText(c, x, y);
    x += widths[i] + spacing;
  });
  ctx.textAlign = 'center';
}

/** Height map (patches raised, stitches sunk, weave) turned into a tangent-space normal map. */
export function paintNormal(width: number, no: string, pro: boolean) {
  const h = document.createElement('canvas');
  h.width = width;
  h.height = Math.round((width * BIB_H) / BIB_W);
  const ctx = h.getContext('2d')!;
  const k = width / BIB_W;
  ctx.setTransform(k, 0, 0, k, 0, 0);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, BIB_W, BIB_H);
  ctx.save();
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = ctx.createPattern(noise(), 'repeat')!;
  ctx.globalCompositeOperation = 'overlay';
  ctx.fillRect(0, 0, BIB_W, BIB_H);
  ctx.restore();
  // hem fold
  ctx.strokeStyle = '#a8a8a8';
  ctx.lineWidth = 22;
  ctx.stroke(bibPath(8));
  ctx.setLineDash([9, 6]);
  ctx.strokeStyle = '#505050';
  ctx.lineWidth = 3;
  ctx.stroke(bibPath(11));
  ctx.setLineDash([]);
  // raised patches
  ctx.filter = `blur(${1.5 * k}px)`;
  ctx.fillStyle = '#c8c8c8';
  if (no) {
  const L = numberLayout(ctx, no, pro);
  ctx.font = `400 ${L.size}px ChestNumber, 'Arial Black', Impact, sans-serif`;
  ctx.textBaseline = 'middle';
  let x = 500 - L.w / 2;
  for (const ch of no) {
    ctx.fillText(ch, x, L.cy + L.size * 0.02);
    x += ctx.measureText(ch).width + 14;
  }
  }
  if (no && pro) ctx.fill(crossPath());
  ctx.filter = 'none';
  ctx.setLineDash([]);

  const src = ctx.getImageData(0, 0, h.width, h.height).data;
  const W = h.width;
  const H = h.height;
  const out = ctx.createImageData(W, H);
  const d = out.data;
  const strength = 2.2;
  for (let y = 0; y < H; y++) {
    const y0 = y > 0 ? y - 1 : y;
    const y1 = y < H - 1 ? y + 1 : y;
    for (let x2 = 0; x2 < W; x2++) {
      const x0 = x2 > 0 ? x2 - 1 : x2;
      const x1 = x2 < W - 1 ? x2 + 1 : x2;
      const dx = (src[(y * W + x1) * 4] - src[(y * W + x0) * 4]) / 255;
      const dy = (src[(y1 * W + x2) * 4] - src[(y0 * W + x2) * 4]) / 255;
      const nx = -dx * strength;
      const ny = dy * strength;
      const nz = 1;
      const len = Math.hypot(nx, ny, nz);
      const i = (y * W + x2) * 4;
      d[i] = ((nx / len) * 0.5 + 0.5) * 255;
      d[i + 1] = ((ny / len) * 0.5 + 0.5) * 255;
      d[i + 2] = ((nz / len) * 0.5 + 0.5) * 255;
      d[i + 3] = 255;
    }
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.putImageData(out, 0, 0);
  return h;
}
