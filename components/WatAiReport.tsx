'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { ReportUnlock } from '@/components/ReportUnlock';
import type { WatReport, WatResponse } from '@/lib/wat-ai';

const LABEL = { good: 'Strong', ok: 'Average', weak: 'Weak' } as const;

// AI psychologist review of one saved WAT attempt. Shows each word with the sentence, a tip and a stronger example.
export default function WatAiReport({ attemptId, onLoaded }: { attemptId: string | number; onLoaded?: (title: string) => void }) {
  const [report, setReport] = useState<WatReport | null>(null);
  const [responses, setResponses] = useState<WatResponse[]>([]);
  const [locked, setLocked] = useState(0); // sentences whose feedback needs Pro
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/wat/evaluate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ attempt_id: attemptId }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.report) throw new Error(data.error || 'Could not prepare the feedback. Press Retry.');
      setReport(data.report);
      setLocked(Number(data.locked) || 0);
      setResponses(Array.isArray(data.responses) ? data.responses : []);
      onLoaded?.(data.title || '');
    } catch (e: any) {
      setError(e?.message || 'Could not prepare the feedback. Press Retry.');
    }
    setLoading(false);
  }, [attemptId, onLoaded]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) {
    return (
      <div className="sr-sheet sr-card sr-ai">
        <p className="sr-eyebrow">AI psychologist feedback</p>
        <p className="sr-lead"><span className="sr-spin" /> Reading your sentences like an SSB psychologist would. This takes about 20 seconds…</p>
      </div>
    );
  }
  if (error || !report) {
    return (
      <div className="sr-sheet sr-card sr-ai">
        <p className="sr-eyebrow">AI psychologist feedback</p>
        <p className="sr-lead">{error}</p>
        <div className="sr-row"><button type="button" className="sr-btn" onClick={load}>Retry</button></div>
      </div>
    );
  }

  const byN = new Map(report.items.map((it) => [it.n, it]));
  const openItems = report.items.length - locked;
  const openNs = new Set(report.items.slice(0, openItems).map((it) => it.n));
  const count = (r: string) => report.items.filter((it) => it.rating === r).length;
  return (
    <>
      <div className="sr-sheet sr-card sr-ai">
        <p className="sr-eyebrow">AI psychologist feedback</p>
        <div className="sr-score">
          <b>{report.score}<small>/10</small></b>
          <p>{report.verdict}</p>
        </div>
        <div className="sr-tally">
          <span className="good">{count('good')} strong</span>
          <span className="ok">{count('ok')} average</span>
          <span className="weak">{count('weak')} weak</span>
          {report.total > report.answered && <span>{report.total - report.answered} blank</span>}
        </div>
        {report.olqs.length > 0 && (
          <>
            <p className="sr-sub">Officer-like qualities seen</p>
            <div className="sr-chips">{report.olqs.map((q) => <span key={q}>{q}</span>)}</div>
          </>
        )}
        {report.strengths.length > 0 && (
          <>
            <p className="sr-sub">What works</p>
            <ul className="sr-points">{report.strengths.map((s) => <li key={s}>{s}</li>)}</ul>
          </>
        )}
        {report.improve.length > 0 && (
          <>
            <p className="sr-sub">Work on this</p>
            <ul className="sr-points">{report.improve.map((s) => <li key={s}>{s}</li>)}</ul>
          </>
        )}
        {report.total > report.answered && report.total >= 60 && (
          <p className="sr-lead">In the real WAT, try to answer all 60 words. A blank costs more than a plain sentence.</p>
        )}
      </div>
      {locked > 0 && <ReportUnlock locked={locked} />}
      <ol className="sr-sheet sr-list">
        {responses.map((r, i) => {
          const it = byN.get(i + 1);
          const ans = String(r.sentence || '').trim();
          return (
            <li key={i}>
              <span className="n">{i + 1}</span>
              <div style={{ flex: 1 }}>
                <p className="t">{r.word}</p>
                <p className={`sr-ans ${ans ? '' : 'none'}`}>{ans || 'Not answered'}</p>
                {it && (
                  <p className={`sr-tip ${it.rating}`}>
                    <b>{LABEL[it.rating]}</b> {openNs.has(it.n) ? it.tip : (it.rating === 'good' ? '🔒 The reason is in the full report' : '🔒 Reason and a stronger sentence are in the full report')}
                  </p>
                )}
                {it?.better && <p className="sr-tip"><b>Try</b> {it.better}</p>}
              </div>
            </li>
          );
        })}
      </ol>
    </>
  );
}
