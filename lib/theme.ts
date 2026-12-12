// Turns one brand colour into the full shade scale the site's "amber" classes use.
export const SHADES = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950] as const;

export const isHex = (v: unknown): v is string => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);

export function hexToHsl(hex: string): [number, number, number] {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (!d) return [0, 0, l * 100];
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s * 100, l * 100];
}

export function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const a = (s / 100) * Math.min(l / 100, 1 - l / 100);
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    return Math.round(255 * (l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
  };
  return [f(0), f(8), f(4)];
}

export const hslToHex = (h: number, s: number, l: number) =>
  '#' + hslToRgb(h, s, l).map((v) => v.toString(16).padStart(2, '0')).join('');

/**
 * CSS variables for a brand. Lightness is fixed per shade, so any logo colour stays
 * readable on the dark background and with dark button text.
 */
export function brandVars(primary: string, secondary: string): Record<string, string> {
  if (!isHex(primary)) return {};
  const [h, rawS] = hexToHsl(primary);
  const s = rawS < 10 ? rawS : Math.max(55, Math.min(95, rawS));
  const blue = h >= 210 && h <= 290; // blues and violets look darker at equal lightness
  const light = blue
    ? [97, 93, 87, 82, 76, 68, 60, 50, 40, 30, 18]
    : [96, 89, 77, 65, 56, 50, 44, 37, 31, 26, 14];
  const vars: Record<string, string> = {};
  SHADES.forEach((shade, i) => {
    vars[`--amber-${shade}`] = hslToRgb(h, s, light[i]).join(' ');
  });
  const sec = isHex(secondary) ? secondary : primary;
  const [h2, s2, l2] = hexToHsl(sec);
  vars['--brand-secondary'] = hslToRgb(h2, s2, Math.max(55, l2)).join(' ');
  return vars;
}

/** Picks two brand colours from a logo (browser only). Falls back to the default gold. */
export async function paletteFromImage(file: File): Promise<{ primary: string; secondary: string }> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 64;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(img, 0, 0, 64, 64);
    const px = ctx.getImageData(0, 0, 64, 64).data;
    const buckets = Array.from({ length: 24 }, () => ({ w: 0, h: 0, s: 0 }));
    for (let i = 0; i < px.length; i += 4) {
      if (px[i + 3] < 128) continue;
      const hex = '#' + [px[i], px[i + 1], px[i + 2]].map((v) => v.toString(16).padStart(2, '0')).join('');
      const [h, s, l] = hexToHsl(hex);
      if (s < 25 || l < 12 || l > 90) continue; // skip black, white and grey
      const b = buckets[Math.floor(h / 15) % 24];
      const w = s / 100;
      b.w += w;
      b.h += h * w;
      b.s += s * w;
    }
    const top = buckets.filter((b) => b.w > 4).sort((a, b) => b.w - a.w).map((b) => ({ h: b.h / b.w, s: b.s / b.w }));
    if (!top.length) return { primary: '#f59e0b', secondary: '#38bdf8' };
    const first = top[0];
    const second = top.find((c) => Math.min(Math.abs(c.h - first.h), 360 - Math.abs(c.h - first.h)) > 40) ||
      { h: (first.h + 40) % 360, s: first.s };
    return { primary: hslToHex(first.h, first.s, 52), secondary: hslToHex(second.h, second.s, 60) };
  } catch {
    return { primary: '#f59e0b', secondary: '#38bdf8' };
  } finally {
    URL.revokeObjectURL(url);
  }
}
