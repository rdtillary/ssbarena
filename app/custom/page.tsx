'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { TestShell, card, primary } from '@/components/TestShell';
import { ProCheckoutModal } from '@/components/ProCheckoutModal';
import { compressImage } from '@/lib/compress-image';
import { DEFAULT_PPDT_SCENARIOS } from '@/lib/seed-data';
import { WAT_SETS } from '@/lib/wat-words';
import { SRT_SETS } from '@/lib/srt';
import { usePro } from '@/lib/use-pro';
import { PICTURE_KEY, pickRandom, writePlan } from '@/lib/custom-test';

const field = 'w-24 px-2 py-2 rounded-lg bg-slate-950 border border-slate-700 text-center text-sm font-bold text-white';

function Stepper({ label, value, max, step = 1, min = 0, onChange }: {
  label: string; value: number; max: number; step?: number; min?: number; onChange: (n: number) => void;
}) {
  const set = (n: number) => onChange(Math.min(max, Math.max(min, Math.round(n) || min)));
  const btn = 'w-10 h-10 rounded-lg bg-slate-800 text-lg font-black text-white';
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-sm text-slate-300">{label}</span>
      <div className="flex items-center gap-1.5 shrink-0">
        <button type="button" aria-label={`Less: ${label}`} className={btn} onClick={() => set(value - step)}>−</button>
        {/* Applied on blur so a number can be typed freely. */}
        <input key={value} type="number" inputMode="numeric" aria-label={label} className={field} defaultValue={value}
          onBlur={(e) => { set(Number(e.target.value)); e.target.value = String(Math.min(max, Math.max(min, Math.round(Number(e.target.value)) || min))); }} />
        <button type="button" aria-label={`More: ${label}`} className={btn} onClick={() => set(value + step)}>+</button>
      </div>
    </div>
  );
}

export default function CustomTestPage() {
  const router = useRouter();
  const { supabase, ready, isPro } = usePro();
  const [tab, setTab] = useState<'picture' | 'build'>('picture');
  const [picture, setPicture] = useState('');
  const [error, setError] = useState('');
  const [proOpen, setProOpen] = useState(false);
  const [email, setEmail] = useState<string>();
  const [scenarios, setScenarios] = useState<{ id: number; is_free: boolean }[]>(DEFAULT_PPDT_SCENARIOS);

  const [ppdt, setPpdt] = useState(1);
  const [observe, setObserve] = useState(30);
  const [write, setWrite] = useState(240);
  const [words, setWords] = useState(10);
  const [wordSeconds, setWordSeconds] = useState(15);
  const [srt, setSrt] = useState(5);
  const [srtMinutes, setSrtMinutes] = useState(3);

  useEffect(() => {
    (async () => {
      const { data: auth } = await supabase.auth.getUser();
      setEmail(auth?.user?.email);
      const { data } = await supabase.from('ppdt_scenarios').select('id, is_free');
      if (data?.length) setScenarios(data);
    })();
  }, [supabase]);

  // The builder is Pro only, so it draws from the whole library.
  const pictures = scenarios.map((x) => x.id);
  const wordPool = Array.from(new Set(WAT_SETS.flatMap((x) => x.words)));
  const srtPool = Array.from(new Set(SRT_SETS.flatMap((x) => x.situations)));
  const maxPpdt = Math.min(5, pictures.length);

  const choose = async (file?: File) => {
    if (!file) return;
    setError('');
    try {
      const small = await compressImage(file, 'ppdt-scenes', file.name);
      const url = await new Promise<string>((resolve, reject) => {
        const r = new FileReader();
        r.onload = () => resolve(String(r.result));
        r.onerror = () => reject(r.error);
        r.readAsDataURL(small);
      });
      // Makes sure the browser can actually show it (some phone formats cannot be shown).
      await new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = resolve;
        img.onerror = reject;
        img.src = url;
      });
      sessionStorage.setItem(PICTURE_KEY, url);
      setPicture(url);
    } catch {
      setPicture('');
      setError('This picture could not be used. Try a smaller JPG or PNG.');
    }
  };

  const start = () => {
    if (!isPro) {
      setProOpen(true);
      return;
    }
    const plan = {
      ppdt: pickRandom(pictures, Math.min(ppdt, maxPpdt)),
      observe,
      write,
      words: pickRandom(wordPool, words),
      wordSeconds,
      situations: pickRandom(srtPool, srt),
      srtMinutes,
      ppdtDone: 0,
    };
    if (!plan.ppdt.length && !plan.words.length && !plan.situations.length) {
      setError('Add at least one picture, word or situation.');
      return;
    }
    try {
      writePlan(plan);
    } catch {
      setError('Your browser blocked saving the test. Turn off private mode and try again.');
      return;
    }
    router.push('/custom/run');
  };

  return (
    <TestShell title="Custom Test">
      <div className="flex gap-2">
        {([['picture', 'My picture PPDT'], ['build', 'Build a test']] as const).map(([id, label]) => (
          <button key={id} type="button" onClick={() => { setTab(id); setError(''); }}
            className={`flex-1 px-4 py-2.5 rounded-lg text-xs font-black ${tab === id ? 'bg-amber-500 text-slate-950' : 'bg-slate-900 border border-slate-800 text-slate-300'}`}>
            {label}
          </button>
        ))}
      </div>

      {error && <p className="text-xs font-bold text-red-400">{error}</p>}

      {tab === 'picture' ? (
        <div className={`${card} space-y-3`}>
          <h1 className="text-lg font-black text-white">Test yourself on your own picture</h1>
          <p className="text-xs text-slate-400">
            Upload a picture, do the full PPDT (observe, write, narrate) and get your AI score with 15-OLQ analysis.
            The picture stays on your device; your narration is processed and saved like any PPDT.
          </p>
          <input type="file" accept="image/*" aria-label="Choose a picture" onChange={(e) => choose(e.target.files?.[0])}
            className="block w-full text-xs text-slate-300 file:mr-3 file:px-4 file:py-2 file:rounded-lg file:border-0 file:bg-slate-800 file:text-amber-400 file:font-bold" />
          {picture && (
            <>
              {/* Blurred so the first real look happens under the timer. */}
              <img src={picture} alt="Selected picture, blurred" className="w-full max-h-56 object-cover rounded-xl blur-md" />
              <button type="button" className={`w-full ${primary}`} onClick={() => router.push('/ppdt/custom')}>Start PPDT</button>
            </>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <div className={`${card} space-y-3`}>
            <h2 className="text-sm font-black text-white">PPDT</h2>
            <Stepper label="Pictures" value={ppdt} max={maxPpdt} onChange={setPpdt} />
            <Stepper label="Seconds to observe" value={observe} min={10} max={120} step={5} onChange={setObserve} />
            <Stepper label="Seconds to write" value={write} min={60} max={900} step={30} onChange={setWrite} />
          </div>
          <div className={`${card} space-y-3`}>
            <h2 className="text-sm font-black text-white">Word Association (WAT)</h2>
            <Stepper label="Words" value={words} max={Math.min(80, wordPool.length)} step={5} onChange={setWords} />
            <Stepper label="Seconds per word" value={wordSeconds} min={5} max={60} onChange={setWordSeconds} />
          </div>
          <div className={`${card} space-y-3`}>
            <h2 className="text-sm font-black text-white">Situation Reaction (SRT)</h2>
            <Stepper label="Situations" value={srt} max={Math.min(60, srtPool.length)} onChange={setSrt} />
            <Stepper label="Total minutes" value={srtMinutes} min={1} max={60} onChange={setSrtMinutes} />
          </div>
          <p className="text-xs text-slate-400">
            Everything is picked at random from the library.{ready && !isPro && ' Starting a custom test needs Pro.'}
          </p>
          <button type="button" disabled={!ready} className={`w-full ${primary} disabled:opacity-50`} onClick={start}>Start my test</button>
        </div>
      )}
      <ProCheckoutModal
        open={proOpen}
        onClose={() => setProOpen(false)}
        userEmail={email}
        isPro={isPro}
        proUntil={null}
        onSuccess={() => window.location.reload()}
        onRequireAuth={() => router.push('/')}
      />
    </TestShell>
  );
}
