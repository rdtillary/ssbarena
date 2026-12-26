'use client';

import React, { useState } from 'react';
import { Camera, Star } from 'lucide-react';
import { getTee, type CartLine } from '@/lib/shop';

const SIDE = 900;

/** Makes the photo small in the browser. This also drops the location phones save inside pictures. */
async function shrink(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const k = Math.min(1, SIDE / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * k);
    c.height = Math.round(img.naturalHeight * k);
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.8);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export type MyReview = { stars: number; body: string; tee: string } | null;

/** Stars, words and a photo from the buyer, on the page of a delivered order. */
export function ReviewBox({ orderNo, orderKey, items, mine }: { orderNo: string; orderKey: string; items: CartLine[]; mine: MyReview }) {
  const slugs = Array.from(new Set(items.map((i) => i.slug)));
  const [stars, setStars] = useState(mine?.stars || 0);
  const [text, setText] = useState(mine?.body || '');
  const [tee, setTee] = useState(mine?.tee || slugs[0]);
  const [photo, setPhoto] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(Boolean(mine));

  const pick = async (f?: File) => {
    if (!f) return;
    setNote('');
    try {
      setPhoto(await shrink(f));
    } catch {
      setNote('That photo could not be opened. Please try another one.');
    }
  };

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (!stars) return setNote('Choose your stars first.');
    setBusy(true);
    const r = await fetch('/api/shop/review', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ orderNo, key: orderKey, stars, text, tee, photo: photo || undefined }) }).catch(() => null);
    const d = await r?.json().catch(() => null);
    setNote(r?.ok ? 'Thank you. Your review is on the shop page.' : d?.error || 'Could not send it. Please try again.');
    if (r?.ok) setSent(true);
    setBusy(false);
  };

  return (
    <form onSubmit={send} className="mt-6 rounded-lg border border-neutral-300 p-4">
      <h2 className="text-base font-bold text-neutral-950">{sent ? 'Your review' : 'How is your T-shirt?'}</h2>
      <fieldset className="mt-2">
        <legend className="sr-only">Stars</legend>
        <div className="-ml-2 flex">
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} type="button" aria-label={`${n} star${n === 1 ? '' : 's'}`} aria-pressed={stars === n} onClick={() => { setStars(n); setNote(''); }} className="flex h-12 w-12 items-center justify-center">
              <Star className={`h-8 w-8 ${n <= stars ? 'fill-amber-500 text-amber-500' : 'text-neutral-400'}`} />
            </button>
          ))}
        </div>
      </fieldset>
      {slugs.length > 1 && (
        <label className="mt-2 block font-bold text-neutral-950">Which T-shirt?
          <select value={tee} onChange={(e) => setTee(e.target.value)} className="mt-1 h-12 w-full rounded-md border border-neutral-300 bg-white px-3 text-base font-normal">
            {slugs.map((s) => <option key={s} value={s}>{getTee(s)?.name || s}</option>)}
          </select>
        </label>
      )}
      <label className="mt-2 block font-bold text-neutral-950">Your words
        <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} maxLength={500} placeholder="Fabric, print, fitting…" className="mt-1 w-full rounded-md border border-neutral-300 bg-white p-3 text-base font-normal text-neutral-950 placeholder:text-neutral-500 focus:border-neutral-950 focus:outline-none" />
      </label>
      <div className="mt-2 flex items-center gap-3">
        <label className="flex h-11 cursor-pointer items-center gap-2 rounded-md border border-neutral-300 px-4 font-bold text-neutral-950 focus-within:border-neutral-950 hover:border-neutral-950">
          <Camera className="h-4 w-4" /> {photo ? 'Change photo' : 'Add a photo'}
          <input type="file" accept="image/*" onChange={(e) => pick(e.target.files?.[0])} className="sr-only" />
        </label>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {photo && <img src={photo} alt="Your photo" className="h-11 w-11 rounded-md object-cover" />}
      </div>
      <p className="mt-3 text-xs text-neutral-600">Your first name, stars, words and photo will show on the shop page.</p>
      <button disabled={busy} className="mt-3 h-12 w-full rounded-md bg-neutral-950 px-5 text-base font-bold text-white hover:bg-neutral-800 disabled:bg-neutral-300">{busy ? 'Sending…' : sent ? 'Update review' : 'Post review'}</button>
      {note && <p role="status" className="mt-2 font-bold text-neutral-950">{note}</p>}
    </form>
  );
}
