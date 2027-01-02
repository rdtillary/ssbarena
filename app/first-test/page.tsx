'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { STARTER_WORDS } from '@/lib/first-test';
import { GATE_CSS } from '@/components/gate-styles';
import { SRT_CSS } from '@/components/srt-styles';
import WatAiReport from '@/components/WatAiReport';

const total = STARTER_WORDS.length;

/** The first thing a new account does: five WAT words, then the AI psychologist's report on them. */
export default function FirstTestPage() {
  const [idx, setIdx] = useState(0);
  const [answers, setAnswers] = useState<string[]>([]);
  const [text, setText] = useState('');
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [state, setState] = useState<'write' | 'saving' | 'failed' | 'done'>('write');
  const box = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (state === 'write') box.current?.focus();
  }, [idx, state]);

  const save = async (all: string[]) => {
    setState('saving');
    try {
      const supabase = createClient();
      const { data: auth } = await supabase.auth.getUser();
      const responses = STARTER_WORDS.map((word, i) => ({ word, sentence: all[i] || '' }));
      const { data: row, error } = await supabase
        .from('user_attempts')
        .insert({
          user_id: auth.user!.id,
          attempt_type: 'WAT',
          scenario_id: 0,
          scenario_title: 'First WAT (5 words)',
          story_score: 0,
          narration_score: 0,
          total_score: total,
          max_score: total,
          payload: { mode: 'type', starter: true, responses },
        })
        .select('id')
        .single();
      if (error) throw error;
      setAttemptId(row.id);
      setState('done');
      window.scrollTo({ top: 0 });
    } catch (e) {
      console.error('First test was not saved', e);
      setState('failed');
    }
  };

  const next = () => {
    const sentence = text.trim();
    if (!sentence) return;
    const all = [...answers, sentence];
    setAnswers(all);
    setText('');
    if (all.length >= total) save(all);
    else setIdx(all.length);
  };

  return (
    <div className="gt-root">
      <style>{GATE_CSS + SRT_CSS}</style>
      <div className="relative mx-auto flex min-h-full w-full max-w-xl flex-col px-5 py-6">
        {state === 'done' && attemptId ? (
          <div className="sr">
            <p className="sr-eyebrow">Your first test is done</p>
            <h1 className="sr-h1">What a <em>psychologist</em> reads in your sentences</h1>
            <WatAiReport attemptId={attemptId} />
            <div className="sr-row"><Link href="/" className="sr-btn alt" style={{ flex: 1 }}>Continue to the website</Link></div>
          </div>
        ) : (
          <>
            <div className="flex items-center gap-3">
              <div className="gt-bar on"><i style={{ width: `${((idx + 1) / total) * 100}%` }} /></div>
              <span className="text-xs font-bold text-slate-400">{idx + 1} of {total}</span>
              <Link href="/" className="text-xs font-bold text-slate-400 underline">Skip</Link>
            </div>
            <div className="my-auto py-8">
              {idx === 0 && (
                <>
                  <p className="text-lg font-black text-white">Your first SSB test. Two minutes.</p>
                  <p className="mt-1 text-sm text-slate-400">You see a word. Write the first short sentence that comes to your mind. Then AI reads your five sentences like an SSB psychologist.</p>
                </>
              )}
              <h1 key={idx} className="gt-serif gt-in my-8 text-center text-6xl text-white">{STARTER_WORDS[idx]}</h1>
              <textarea
                ref={box}
                rows={2}
                maxLength={200}
                className="gt-input"
                style={{ resize: 'none', fontSize: 17 }}
                aria-label={`Your sentence for ${STARTER_WORDS[idx]}`}
                placeholder="Type your sentence"
                value={text}
                disabled={state !== 'write'}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    next();
                  }
                }}
              />
              {state === 'failed' ? (
                <>
                  <p role="alert" className="mt-3 text-sm font-bold text-red-300">Could not save your sentences. Check your internet.</p>
                  <button type="button" className="gt-btn mt-3" onClick={() => save(answers)}>Try again</button>
                </>
              ) : (
                <button type="button" className="gt-btn mt-4" disabled={!text.trim() || state === 'saving'} onClick={next}>
                  {state === 'saving' ? 'Saving…' : idx + 1 >= total ? 'See my report' : 'Next'}
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
