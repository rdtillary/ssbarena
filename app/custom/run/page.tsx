'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { TestShell, card, primary } from '@/components/TestShell';
import { ProUpsellMarker } from '@/components/ProUpsellPopup';
import { createClient } from '@/lib/supabase/client';
import { CustomPlan, SRT_ITEM_SECONDS, readPlan, writePlan } from '@/lib/custom-test';

const clock = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

// Shows items one by one. With perItem each item has its own timer; otherwise one timer covers all.
function Timed({ title, items, seconds, perItem, onDone }: {
  title: string; items: string[]; seconds: number; perItem: boolean; onDone: (answers: string[]) => void;
}) {
  const [idx, setIdx] = useState(0);
  const [text, setText] = useState('');
  const [left, setLeft] = useState(seconds);
  const answers = useRef<string[]>(items.map(() => ''));
  const end = useRef(0);
  const finished = useRef(false);

  const finish = () => {
    if (finished.current) return;
    finished.current = true;
    onDone(answers.current);
  };
  const next = () => {
    if (idx + 1 >= items.length) return finish();
    setText(answers.current[idx + 1]);
    setIdx(idx + 1);
  };

  const timerKey = perItem ? idx : 0;
  useEffect(() => {
    end.current = Date.now() + seconds * 1000;
    setLeft(seconds);
  }, [timerKey]);
  useEffect(() => {
    const t = setInterval(() => {
      const s = Math.max(0, Math.ceil((end.current - Date.now()) / 1000));
      setLeft(s);
      if (s > 0) return;
      if (perItem) {
        end.current = Date.now() + seconds * 1000; // stops a second tick skipping an item
        next();
      } else finish();
    }, 250);
    return () => clearInterval(t);
  });

  return (
    <TestShell title={title} back="/custom" running right={clock(left)}>
      <div className={`${card} space-y-3`}>
        <p className="text-xs font-bold text-slate-400">{idx + 1} of {items.length}</p>
        <p className="text-xl font-black text-white leading-relaxed">{items[idx]}</p>
        <textarea autoFocus rows={3} value={text} placeholder="Type here, or write on paper"
          onChange={(e) => { setText(e.target.value); answers.current[idx] = e.target.value; }}
          className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white" />
        <button type="button" className={primary} onClick={next}>{idx + 1 >= items.length ? 'Finish' : 'Next →'}</button>
      </div>
    </TestShell>
  );
}

export default function CustomRunPage() {
  const router = useRouter();
  const [plan, setPlan] = useState<CustomPlan | null | undefined>(undefined);
  const [started, setStarted] = useState(false);
  const [note, setNote] = useState('');

  useEffect(() => setPlan(readPlan()), []);

  const save = async (type: 'WAT' | 'SRT', items: string[], answers: string[]) => {
    const answered = answers.filter((a) => a.trim()).length;
    if (!answered) return;
    try {
      const supabase = createClient();
      const { data } = await supabase.auth.getUser();
      if (!data?.user) return;
      const responses = items.map((item, i) =>
        type === 'WAT' ? { word: item, sentence: answers[i].trim() } : { situation: item, reaction: answers[i].trim() }
      );
      const { error } = await supabase.from('user_attempts').insert({
        user_id: data.user.id,
        attempt_type: type,
        scenario_id: 0,
        scenario_title: `Custom ${type}`,
        story_score: 0,
        narration_score: 0,
        total_score: answered,
        max_score: items.length,
        payload: { mode: 'type', responses },
      });
      setNote(error ? 'Could not save to your Vault.' : 'Typed answers saved to your Vault.');
    } catch {
      setNote('Could not save to your Vault.');
    }
  };

  if (plan === undefined) return null;
  if (!plan) {
    return (
      <TestShell title="Custom Test" back="/custom">
        <Link href="/custom" className={`inline-block ${primary}`}>Build a test first</Link>
      </TestShell>
    );
  }

  const stage = plan.ppdtDone < plan.ppdt.length ? 'ppdt'
    : plan.words.length && !plan.wat ? 'wat'
    : plan.situations.length && !plan.srt ? 'srt'
    : 'done';

  const complete = (type: 'wat' | 'srt', answers: string[]) => {
    const updated = { ...plan, [type]: answers };
    writePlan(updated);
    setPlan(updated);
    setStarted(false);
    save(type === 'wat' ? 'WAT' : 'SRT', type === 'wat' ? plan.words : plan.situations, answers);
  };

  if (started && stage === 'wat') {
    return <Timed key="wat" title="Custom WAT" items={plan.words} seconds={plan.wordSeconds} perItem onDone={(a) => complete('wat', a)} />;
  }
  if (started && stage === 'srt') {
    return <Timed key="srt" title="Custom SRT" items={plan.situations} seconds={plan.situations.length * SRT_ITEM_SECONDS} perItem={false} onDone={(a) => complete('srt', a)} />;
  }

  if (stage !== 'done') {
    const heading = stage === 'ppdt' ? `PPDT picture ${plan.ppdtDone + 1} of ${plan.ppdt.length}`
      : stage === 'wat' ? `${plan.words.length} words, ${plan.wordSeconds}s each`
      : `${plan.situations.length} situations in ${plan.situations.length * SRT_ITEM_SECONDS} seconds`;
    return (
      <TestShell title="Custom Test" back="/custom">
        <div className={`${card} space-y-3`}>
          <p className="text-xs font-bold uppercase text-amber-400">Up next</p>
          <h1 className="text-xl font-black text-white">{heading}</h1>
          <button type="button" className={primary}
            onClick={() => (stage === 'ppdt' ? router.push(`/ppdt/${plan.ppdt[plan.ppdtDone]}?custom=1`) : setStarted(true))}>
            Start
          </button>
        </div>
      </TestShell>
    );
  }

  const review = (title: string, items: string[], answers?: string[]) =>
    items.length > 0 && (
      <div className={`${card} space-y-2`}>
        <h2 className="text-sm font-black text-white">{title}: {(answers || []).filter((a) => a.trim()).length} / {items.length} typed</h2>
        {items.map((item, i) => (
          <div key={i} className="text-xs border-t border-slate-800 pt-2">
            <p className="font-bold text-slate-300">{item}</p>
            <p className="text-slate-400">{answers?.[i]?.trim() || '— not typed'}</p>
          </div>
        ))}
      </div>
    );

  return (
    <TestShell title="Custom Test" back="/custom">
      <ProUpsellMarker done />
      <div className={card}>
        <h1 className="text-xl font-black text-white">Test complete</h1>
        {plan.ppdt.length > 0 && <p className="text-xs text-slate-400 mt-1">PPDT scores and OLQ analysis are shown after each picture, and kept in your Vault.</p>}
        {note && <p className="text-xs text-emerald-400 mt-1">{note}</p>}
      </div>
      {review('WAT', plan.words, plan.wat)}
      {review('SRT', plan.situations, plan.srt)}
      <Link href="/custom" className={`inline-block ${primary}`}>New custom test</Link>
    </TestShell>
  );
}
