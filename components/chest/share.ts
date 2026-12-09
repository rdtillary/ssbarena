// Poster images for sharing the chest number (Instagram story 9:16 and feed 4:5), with a small @ssb.arena credit.

export type PosterInfo = { no: string; pro: boolean; writings: number; badges: number; streak: number; rank: string };

const W = 1080;

export function poster(bib: HTMLCanvasElement, info: PosterInfo, kind: 'story' | 'post') {
  const H = kind === 'story' ? 1920 : 1350;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;

  // night-parade background with a warm spotlight
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#0d1424');
  bg.addColorStop(1, '#06090f');
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  const spotY = kind === 'story' ? 900 : 720;
  const spot = g.createRadialGradient(W / 2, spotY, 40, W / 2, spotY, 720);
  spot.addColorStop(0, 'rgba(245,158,11,0.30)');
  spot.addColorStop(0.5, 'rgba(245,158,11,0.08)');
  spot.addColorStop(1, 'rgba(245,158,11,0)');
  g.fillStyle = spot;
  g.fillRect(0, 0, W, H);
  // fine diagonal texture
  g.save();
  g.globalAlpha = 0.05;
  g.strokeStyle = '#ffffff';
  g.lineWidth = 1;
  for (let x = -H; x < W; x += 22) {
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x + H, H);
    g.stroke();
  }
  g.restore();

  // header
  const top = kind === 'story' ? 210 : 92;
  g.textAlign = 'center';
  g.fillStyle = '#f59e0b';
  g.font = '400 30px ChestNumber, sans-serif';
  spaced(g, 'CHEST NUMBER', W / 2, top, 10);
  g.fillStyle = '#ffffff';
  g.font = '400 92px ChestNumber, sans-serif';
  // Shared images never carry the member's name, email or phone: only the number.
  g.fillText(`No. ${info.no}${info.pro ? ' +' : ''}`, W / 2, top + 100);

  // the bib + floor shadow
  const bibH = kind === 'story' ? 1180 : 900;
  const bibW = (bib.width / bib.height) * bibH;
  const by = kind === 'story' ? 330 : 230;
  const floorY = by + bibH * 0.96;
  const sh = g.createRadialGradient(W / 2, floorY, 10, W / 2, floorY, bibW * 0.42);
  sh.addColorStop(0, 'rgba(0,0,0,0.55)');
  sh.addColorStop(1, 'rgba(0,0,0,0)');
  g.save();
  g.translate(W / 2, floorY);
  g.scale(1, 0.16);
  g.translate(-W / 2, -floorY);
  g.fillStyle = sh;
  g.fillRect(0, floorY - bibW, W, bibW * 2);
  g.restore();
  g.drawImage(bib, (W - bibW) / 2, by, bibW, bibH);

  // stats chips
  const chips = [
    `${info.writings} writing${info.writings === 1 ? '' : 's'}`,
    `${info.badges} badge${info.badges === 1 ? '' : 's'}`,
    info.streak ? `${info.streak}-day streak` : info.rank,
  ];
  const cy = kind === 'story' ? 1625 : 1195;
  g.font = '700 34px ChestKalam, sans-serif';
  const widths = chips.map((t) => g.measureText(t).width + 56);
  const gap = 18;
  let x = (W - widths.reduce((a, b) => a + b, 0) - gap * (chips.length - 1)) / 2;
  chips.forEach((t, i) => {
    g.fillStyle = 'rgba(255,255,255,0.07)';
    g.strokeStyle = 'rgba(245,158,11,0.45)';
    g.lineWidth = 2;
    g.beginPath();
    g.roundRect(x, cy - 32, widths[i], 64, 32);
    g.fill();
    g.stroke();
    g.fillStyle = '#e2e8f0';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(t, x + widths[i] / 2, cy + 2);
    x += widths[i] + gap;
  });
  g.textBaseline = 'alphabetic';

  // credit, small at the bottom
  g.fillStyle = 'rgba(226,232,240,0.6)';
  g.font = '700 30px ChestKalam, sans-serif';
  g.fillText('@ssb.arena', W / 2, H - (kind === 'story' ? 120 : 52));
  return c;
}

function spaced(g: CanvasRenderingContext2D, text: string, cx: number, y: number, spacing: number) {
  const widths = text.split('').map((ch) => g.measureText(ch).width);
  const total = widths.reduce((a, b) => a + b, 0) + spacing * (text.length - 1);
  let x = cx - total / 2;
  g.textAlign = 'left';
  text.split('').forEach((ch, i) => {
    g.fillText(ch, x, y);
    x += widths[i] + spacing;
  });
  g.textAlign = 'center';
}

export const toBlob = (c: HTMLCanvasElement) =>
  new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('blob'))), 'image/png'));

export function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/** Shares files through the phone's share sheet when it can. Returns false when it can't. */
export async function shareFile(blob: Blob, name: string, text?: string, url?: string) {
  const file = new File([blob], name, { type: 'image/png' });
  const nav = navigator as any;
  if (nav.canShare && nav.canShare({ files: [file] })) {
    try {
      await nav.share({ files: [file], ...(text ? { text: url ? `${text} ${url}` : text } : {}) });
    } catch (e: any) {
      if (e?.name !== 'AbortError') return false;
    }
    return true;
  }
  return false;
}
