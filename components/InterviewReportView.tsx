'use client';

import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, ChevronDown, ChevronUp, Lightbulb, MessageSquare, TrendingUp } from 'lucide-react';
import { OlqAnalysis } from '@/components/OlqAnalysis';
import type { InterviewQuestion, InterviewReport } from '@/lib/interview-shared';

const scoreColor = (s: number, max = 100) => {
  const p = s / max;
  return p >= 0.72 ? 'text-emerald-400' : p >= 0.52 ? 'text-amber-400' : 'text-red-400';
};

/** The IO-style assessment of one AI mock interview. */
export function InterviewReportView({
  report,
  questions,
  answers,
}: {
  report: InterviewReport;
  questions: InterviewQuestion[];
  answers: string[];
}) {
  const [open, setOpen] = useState<number | null>(null);

  return (
    <div className="space-y-4">
      <div className="p-5 rounded-2xl bg-gradient-to-br from-slate-900 to-slate-950 border border-amber-500/30 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase text-amber-400">IO&apos;s assessment</p>
            <h2 className="text-lg font-black text-white leading-snug">{report.impression || 'Your interview report'}</h2>
          </div>
          <div className="text-right shrink-0">
            <p className={`text-4xl font-black ${scoreColor(report.overall)}`}>{report.overall}</p>
            <p className="text-[10px] text-slate-400 uppercase font-bold">Overall / 100</p>
          </div>
        </div>
        {report.summary && <p className="text-sm text-slate-300 leading-relaxed">{report.summary}</p>}
        {report.communication && (
          <p className="text-xs text-slate-400 flex gap-1.5">
            <MessageSquare className="w-3.5 h-3.5 mt-0.5 shrink-0 text-sky-400" />
            <span>{report.communication}</span>
          </p>
        )}
      </div>

      <div className="grid sm:grid-cols-2 gap-3">
        <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-2">
          <p className="text-xs font-black text-emerald-400 flex items-center gap-1.5"><CheckCircle2 className="w-4 h-4" /> What went well</p>
          <ul className="space-y-1.5">
            {report.strengths.map((s, i) => <li key={i} className="text-xs text-slate-300">• {s}</li>)}
          </ul>
        </div>
        <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-2">
          <p className="text-xs font-black text-amber-400 flex items-center gap-1.5"><TrendingUp className="w-4 h-4" /> Work on this</p>
          <ul className="space-y-1.5">
            {report.improvements.map((s, i) => <li key={i} className="text-xs text-slate-300">• {s}</li>)}
          </ul>
        </div>
      </div>

      {report.consistency.length > 0 && (
        <div className="p-4 rounded-2xl bg-red-950/30 border border-red-800/50 space-y-2">
          <p className="text-xs font-black text-red-400 flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4" /> Where the IO would catch you
          </p>
          <ul className="space-y-1.5">
            {report.consistency.map((s, i) => <li key={i} className="text-xs text-slate-300">• {s}</li>)}
          </ul>
        </div>
      )}

      <OlqAnalysis olq={{ scores: report.scores, remarks: report.remarks }} />

      <section className="space-y-2">
        <h3 className="text-base font-black text-white">Answer by answer</h3>
        {questions.map((q, i) => {
          const fb = report.perAnswer[i];
          const isOpen = open === i;
          return (
            <div key={i} className="rounded-xl bg-slate-900 border border-slate-800 overflow-hidden">
              <button onClick={() => setOpen(isOpen ? null : i)} className="w-full p-3.5 flex items-start justify-between gap-3 text-left">
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase text-amber-400">
                    Q{i + 1} · {q.area}{q.followup && q.area !== 'Cross-question' ? ' · cross-question' : ''}
                  </p>
                  <p className="text-sm font-bold text-white">{q.q}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {fb && <span className={`text-sm font-black ${scoreColor(fb.score, 10)}`}>{fb.score}/10</span>}
                  {isOpen ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
                </div>
              </button>
              {isOpen && (
                <div className="px-3.5 pb-3.5 space-y-2">
                  <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
                    <p className="text-[10px] font-bold uppercase text-slate-500 mb-1">Your answer</p>
                    <p className="text-xs text-slate-300 whitespace-pre-wrap">{answers[i]?.trim() || '(skipped)'}</p>
                  </div>
                  {fb?.comment && <p className="text-xs text-slate-300">{fb.comment}</p>}
                  {fb?.tip && (
                    <p className="text-xs text-emerald-300 flex gap-1.5">
                      <Lightbulb className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                      <span>{fb.tip}</span>
                    </p>
                  )}
                  {q.why && <p className="text-[11px] text-slate-500">IO was checking: {q.why}</p>}
                </div>
              )}
            </div>
          );
        })}
      </section>
    </div>
  );
}
