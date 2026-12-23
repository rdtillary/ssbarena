'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  ChevronRight,
  ClipboardList,
  Lock,
  Mic,
  RotateCcw,
  Sparkles,
  Square,
  UserRound,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { AuthModal } from '@/components/AuthModal';
import { ProCheckoutModal } from '@/components/ProCheckoutModal';
import { ProUpsellMarker } from '@/components/ProUpsellPopup';
import { VoiceWave } from '@/components/VoiceWave';
import { PiqFieldInput } from '@/components/PiqFieldInput';
import { InterviewReportView } from '@/components/InterviewReportView';
import {
  answered,
  FREE_INTERVIEWS,
  PIQ_FIELDS,
  type InterviewQuestion,
  type InterviewReport,
  type Piq,
} from '@/lib/interview-shared';
import { plainAnswer } from '@/lib/transcript-clean';

type Phase = 'HOME' | 'PIQ' | 'PREP' | 'ASK' | 'ANALYSING' | 'RESULT';

type Attempt = {
  id: string;
  created_at: string;
  piq: Piq;
  questions: InterviewQuestion[];
  answers: string[] | null;
  report: InterviewReport | null;
  overall: number | null;
  status: string;
};

const PIQ_KEY = 'ssb_interview_piq';
const LIVE_KEY = 'ssb_interview_live';
const MAX_FOLLOWUP_ROUNDS = 2;
const MAX_RECORD_SECONDS = 300;

const pickMimeType = () => {
  if (typeof MediaRecorder === 'undefined') return '';
  return (
    ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'].find((m) =>
      MediaRecorder.isTypeSupported(m)
    ) || ''
  );
};

// Old saved PIQs used free text: keep only values the current form can show.
const fitPiq = (raw: any): Piq => {
  const out: Piq = {};
  for (const f of PIQ_FIELDS) {
    const v = typeof raw?.[f.key] === 'string' ? raw[f.key].trim() : '';
    if (!v || (f.kind === 'select' && !f.options!.includes(v))) continue;
    out[f.key] = v;
  }
  return out;
};

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const words = (s: string) => (s.trim() ? s.trim().split(/\s+/).length : 0);

async function postJson(url: string, body: unknown, ms = 60000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, data };
  } finally {
    clearTimeout(t);
  }
}

export default function InterviewPage() {
  const [supabase] = useState(() => createClient());
  const [phase, setPhase] = useState<Phase>('HOME');
  const [user, setUser] = useState<any>(null);
  const [isPro, setIsPro] = useState(false);
  const [proUntil, setProUntil] = useState<string | null>(null);
  const [past, setPast] = useState<Attempt[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [proOpen, setProOpen] = useState(false);

  const [piq, setPiq] = useState<Piq>({});
  const [id, setId] = useState<string | null>(null);
  const [questions, setQuestions] = useState<InterviewQuestion[]>([]);
  const [answers, setAnswers] = useState<string[]>([]);
  const [index, setIndex] = useState(0);
  const [draft, setDraft] = useState('');
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [followRounds, setFollowRounds] = useState(0);
  const [thinking, setThinking] = useState(false);
  const [report, setReport] = useState<InterviewReport | null>(null);
  const [error, setError] = useState('');

  // Mic
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [recSeconds, setRecSeconds] = useState(0);
  const [micError, setMicError] = useState('');
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);

  const load = useCallback(async () => {
    const { data: auth } = await supabase.auth.getUser();
    const u = auth?.user || null;
    setUser(u);
    let lastPiq: Piq | null = null;
    if (u) {
      const { data: profile } = await supabase.from('profiles').select('is_pro, pro_expires_at').eq('id', u.id).single();
      if (profile) {
        setIsPro(Boolean(profile.is_pro && (!profile.pro_expires_at || new Date(profile.pro_expires_at) > new Date())));
        setProUntil(profile.pro_expires_at || null);
      }
      const { data } = await supabase
        .from('interview_attempts')
        .select('*')
        .eq('user_id', u.id)
        .order('created_at', { ascending: false })
        .limit(30);
      const rows = (data as Attempt[]) || [];
      setPast(rows);
      lastPiq = rows[0]?.piq || null;
    }
    try {
      const saved = JSON.parse(localStorage.getItem(PIQ_KEY) || 'null');
      setPiq((p) => (Object.keys(p).length ? p : fitPiq(saved || lastPiq || {})));
    } catch {
      if (lastPiq) setPiq((p) => (Object.keys(p).length ? p : fitPiq(lastPiq)));
    }
    setLoaded(true);
  }, [supabase]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(
    () => () => {
      try {
        recorderRef.current?.stream.getTracks().forEach((t) => t.stop());
      } catch {}
    },
    []
  );

  // Keep the live interview in the browser so a refresh does not lose answers.
  useEffect(() => {
    if (phase !== 'ASK' || !id) return;
    try {
      localStorage.setItem(LIVE_KEY, JSON.stringify({ id, questions, answers, index, draft, followRounds }));
    } catch {}
  }, [phase, id, questions, answers, index, draft, followRounds]);

  useEffect(() => {
    if (!recording) return;
    const t = setInterval(() => setRecSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [recording]);
  useEffect(() => {
    if (recording && recSeconds >= MAX_RECORD_SECONDS) stopRecording();
  }, [recSeconds, recording]);

  // Ending early always needs a second tap, asked afresh on every question.
  useEffect(() => setConfirmEnd(false), [index, phase]);

  const unfinished = past.find((a) => a.status === 'started');
  const freeUsed = !isPro && past.length >= FREE_INTERVIEWS;

  // ---------- flow ----------
  const openPiq = () => {
    setError('');
    if (!user) return setAuthOpen(true);
    if (freeUsed) return setProOpen(true);
    setPhase('PIQ');
    window.scrollTo({ top: 0 });
  };

  const startInterview = async () => {
    setError('');
    const missing = PIQ_FIELDS.filter((f) => f.required && !piq[f.key]?.trim()).map((f) => f.label);
    if (missing.length) return setError(`Please fill: ${missing.join(', ')}.`);
    try {
      localStorage.setItem(PIQ_KEY, JSON.stringify(piq));
    } catch {}
    setPhase('PREP');
    try {
      const { ok, data } = await postJson('/api/interview/start', { piq });
      if (!ok) {
        if (data?.needPro) setProOpen(true);
        throw new Error(data?.error || 'Could not start your interview.');
      }
      setId(data.id);
      setQuestions(data.questions);
      setAnswers(data.questions.map(() => ''));
      setIndex(0);
      setDraft('');
      setFollowRounds(0);
      setReport(null);
      setPhase('ASK');
      load();
    } catch (e: any) {
      setError(e?.name === 'AbortError' ? 'This took too long. Please try again.' : e?.message || 'Something went wrong.');
      setPhase('PIQ');
    }
  };

  // Resume from the saved row, read fresh: the list loaded earlier can miss cross-questions added since.
  const resume = async (a: Attempt): Promise<void> => {
    setError('');
    let row: Attempt = a;
    try {
      const { data } = await supabase.from('interview_attempts').select('*').eq('id', a.id).single();
      if (data) row = data as Attempt;
    } catch {}
    if (row.status === 'done' && row.report) {
      viewPast(row);
      return;
    }
    let live: any = null;
    try {
      live = JSON.parse(localStorage.getItem(LIVE_KEY) || 'null');
    } catch {}
    if (live?.id !== row.id) live = null;
    const qs = row.questions || [];
    // Match saved answers to questions by their text, so a changed order can never shift them.
    const byText = new Map<string, string>();
    qs.forEach((q, i) => row.answers?.[i] && byText.set(q.q, String(row.answers[i])));
    if (live && Array.isArray(live.questions) && Array.isArray(live.answers)) {
      live.questions.forEach((q: any, i: number) => live.answers[i] && byText.set(String(q?.q), String(live.answers[i])));
    }
    const padded = qs.map((q) => plainAnswer(byText.get(q.q) || ''));
    const liveQ = live && Array.isArray(live.questions) ? live.questions[live.index]?.q : null;
    let first = liveQ ? qs.findIndex((q) => q.q === liveQ) : -1;
    if (first < 0) first = padded.findIndex((x) => !x.trim());
    if (first < 0) first = qs.length - 1;
    setId(row.id);
    setPiq(row.piq || {});
    setQuestions(qs);
    setAnswers(padded);
    setIndex(Math.max(0, first));
    setDraft(live && liveQ === qs[first]?.q ? plainAnswer(String(live.draft || padded[first] || '')) : padded[first] || '');
    setFollowRounds(live ? Number(live.followRounds) || 0 : MAX_FOLLOWUP_ROUNDS);
    setReport(null);
    setPhase('ASK');
  };

  const viewPast = (a: Attempt): void => {
    if (!a.report) {
      resume(a);
      return;
    }
    setId(a.id);
    setQuestions(a.questions || []);
    setAnswers(a.answers || []);
    setReport(a.report);
    setError('');
    setPhase('RESULT');
    window.scrollTo({ top: 0 });
  };

  // Ask for cross-questions after the opening answer and one hobby/sport answer.
  const wantsFollowup = (q: InterviewQuestion, answer: string) =>
    followRounds < MAX_FOLLOWUP_ROUNDS &&
    !q.followup &&
    words(answer) >= 12 &&
    (index === 0 || /hobb|sport|interest|respons/i.test(q.area));

  const next = async (skip = false) => {
    if (recording || transcribing || thinking) return;
    const answer = skip ? '' : draft.trim();
    const nextAnswers = [...answers];
    nextAnswers[index] = answer;
    setAnswers(nextAnswers);
    let qs = questions;

    if (!skip && id && wantsFollowup(questions[index], answer)) {
      setThinking(true);
      try {
        const { ok, data } = await postJson('/api/interview/followup', { id, index, answer }, 25000);
        if (ok && Array.isArray(data?.questions) && data.questions.length > qs.length) {
          const added = data.questions.length - qs.length;
          qs = data.questions;
          nextAnswers.splice(index + 1, 0, ...Array(added).fill(''));
          setQuestions(qs);
          setAnswers([...nextAnswers]);
        }
      } catch {}
      setFollowRounds((r) => r + 1);
      setThinking(false);
    }

    if (index + 1 < qs.length) {
      setIndex(index + 1);
      setDraft(nextAnswers[index + 1] || '');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      finish(nextAnswers);
    }
  };

  const finish = async (final = answers) => {
    setError('');
    if (answered(final) < 3) {
      setError('Answer at least 3 questions to get your assessment.');
      return;
    }
    setPhase('ANALYSING');
    try {
      const { ok, data } = await postJson(
        '/api/interview/analyse',
        { id, answers: final, questions: questions.map((x) => x.q) },
        90000
      );
      if (!ok) throw new Error(data?.error || 'The assessment could not be completed.');
      // Show exactly the questions and answers the report was written on.
      setQuestions(Array.isArray(data.questions) ? data.questions : questions);
      setAnswers(Array.isArray(data.answers) ? data.answers : final);
      setReport(data.report);
      setPhase('RESULT');
      try {
        localStorage.removeItem(LIVE_KEY);
      } catch {}
      load();
    } catch (e: any) {
      setError(e?.name === 'AbortError' ? 'This took too long. Press Retry.' : e?.message || 'Something went wrong.');
      setPhase('RESULT');
    }
  };

  const endEarly = () => {
    const final = [...answers];
    if (draft.trim()) final[index] = draft.trim();
    setAnswers(final);
    finish(final);
  };

  const backHome = () => {
    if (recording) stopRecording(true);
    load();
    setPhase('HOME');
    setError('');
    setReport(null);
  };

  // ---------- mic ----------
  const startRecording = async () => {
    setMicError('');
    try {
      const media = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      const mime = pickMimeType();
      const rec = mime ? new MediaRecorder(media, { mimeType: mime }) : new MediaRecorder(media);
      chunksRef.current = [];
      rec.ondataavailable = (e) => e.data.size && chunksRef.current.push(e.data);
      rec.start(1000);
      recorderRef.current = rec;
      setStream(media);
      setRecSeconds(0);
      setRecording(true);
    } catch {
      setMicError('Microphone is blocked. Allow mic access in your browser, or type your answer.');
    }
  };

  const stopRecording = (discard = false) => {
    const rec = recorderRef.current;
    if (!rec) return;
    recorderRef.current = null;
    setRecording(false);
    rec.onstop = async () => {
      rec.stream.getTracks().forEach((t) => t.stop());
      setStream(null);
      if (discard) return;
      const type = (rec.mimeType || 'audio/webm').split(';')[0];
      const blob = new Blob(chunksRef.current, { type });
      const ext = type.includes('mp4') ? 'mp4' : type.includes('ogg') ? 'ogg' : 'webm';
      setTranscribing(true);
      try {
        const fd = new FormData();
        fd.append('audio', new File([blob], `answer.${ext}`, { type }));
        const res = await fetch('/api/interview/transcribe', { method: 'POST', body: fd });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data?.error || 'Could not transcribe.');
        if (data.text) setDraft((d) => (d.trim() ? `${d.trim()} ${data.text}` : data.text));
        else setMicError('No speech was heard. Try again closer to the mic, or type.');
      } catch (e: any) {
        setMicError(e?.message || 'Could not transcribe. Please type your answer.');
      } finally {
        setTranscribing(false);
      }
    };
    try {
      rec.stop();
    } catch {}
  };

  const q = questions[index];
  const busy = recording || transcribing || thinking;

  return (
    <div className="max-w-3xl mx-auto px-4 py-6 space-y-5">
      <div className="flex items-center justify-between gap-3 bg-slate-900 border border-slate-800 p-3.5 rounded-xl">
        {phase === 'HOME' ? (
          <Link href="/" className="text-xs font-bold text-slate-400 hover:text-white flex items-center gap-1">
            <ArrowLeft className="w-4 h-4" /> Home
          </Link>
        ) : (
          <button
            onClick={backHome}
            disabled={phase === 'PREP' || phase === 'ANALYSING'}
            className="text-xs font-bold text-slate-400 hover:text-white flex items-center gap-1 disabled:opacity-40"
          >
            <ArrowLeft className="w-4 h-4" /> {phase === 'ASK' ? 'Pause' : 'Back'}
          </button>
        )}
        <span className="text-xs font-black tracking-widest text-slate-200">AI INTERVIEW</span>
        {phase === 'ASK' ? (
          <span className="px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-400 text-xs font-black">
            {index + 1} / {questions.length}
          </span>
        ) : (
          <span className="text-xs font-bold text-emerald-400">IO</span>
        )}
      </div>

      {phase === 'HOME' && (
        <>
          <div className="p-6 rounded-2xl bg-gradient-to-br from-slate-900 via-slate-900 to-slate-950 border border-slate-800 space-y-5">
            <div className="text-center space-y-1.5">
              <span className="inline-block px-3 py-1 rounded-full bg-amber-500/15 text-amber-400 text-[10px] font-black tracking-widest">
                PIQ • CROSS-QUESTIONS • OLQ REPORT
              </span>
              <h1 className="text-2xl font-black text-white">Face the IO: AI Mock Interview</h1>
              <p className="text-xs text-slate-400 max-w-md mx-auto">
                Fill your PIQ. The AI interviewing officer reads it and asks you what a real IO would, including the
                cross-questions on your hobbies, sports and answers that catch most candidates. Type or speak each answer,
                then get a full assessment on the 15 OLQs.
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center">
              {[
                ['1', 'Fill your PIQ', ClipboardList],
                ['2', 'Answer the IO', Mic],
                ['3', 'Get your report', Sparkles],
              ].map(([n, label, Icon]: any) => (
                <div key={n} className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                  <Icon className="w-5 h-5 text-amber-400 mx-auto mb-1" />
                  <p className="text-[11px] font-bold text-slate-200">{label}</p>
                </div>
              ))}
            </div>

            {unfinished ? (
              <button
                onClick={() => resume(unfinished)}
                className="w-full py-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-sm flex items-center justify-center gap-2"
              >
                Resume your interview <ArrowRight className="w-4 h-4" />
              </button>
            ) : null}
            {unfinished && isPro && (
              <button onClick={openPiq} className="w-full text-xs text-slate-400 hover:text-white underline">
                Start a new interview instead
              </button>
            )}
            {unfinished ? null : (
              <button
                onClick={openPiq}
                disabled={!loaded}
                className="w-full py-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-sm flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {freeUsed && loaded ? (
                  <>
                    <Lock className="w-4 h-4" /> Unlock unlimited interviews with Pro
                  </>
                ) : (
                  <>
                    Start interview <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            )}
            {!isPro && loaded && (
              <p className="text-center text-[11px] text-slate-500">
                {freeUsed ? 'Your free interview is used.' : 'Your first interview is free. Pro gets unlimited.'}
              </p>
            )}
          </div>

          {past.length > 0 && (
            <section className="space-y-2">
              <h2 className="text-lg font-black text-white">Your interviews ({past.length})</h2>
              {past.map((a) => (
                <button
                  key={a.id}
                  onClick={() => viewPast(a)}
                  className="w-full p-4 rounded-xl bg-slate-900 border border-slate-800 hover:border-slate-700 flex items-center justify-between gap-3 text-left"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-white">{a.piq?.entry || 'Mock interview'}</p>
                    <p className="text-[11px] text-slate-500">
                      {new Date(a.created_at).toLocaleString()} • {(a.questions || []).length} questions
                      {a.status !== 'done' ? ' • not finished' : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {a.overall != null && <span className="text-lg font-black text-amber-400">{a.overall}</span>}
                    <ChevronRight className="w-4 h-4 text-slate-500" />
                  </div>
                </button>
              ))}
            </section>
          )}
        </>
      )}

      {phase === 'PIQ' && (
        <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
          <div>
            <p className="text-[11px] font-bold uppercase text-amber-400">Personal Information Questionnaire</p>
            <h2 className="text-lg font-black text-white">Your PIQ in 1 minute</h2>
            <p className="text-xs text-slate-400 mt-1">
              Mostly taps. The IO builds the questions from this, so pick only what is true: whatever you pick, you will be asked about.
            </p>
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            {PIQ_FIELDS.map((f) => {
              const noSports = !piq.sports || piq.sports === 'None';
              if (f.key === 'sportsLevel' && noSports) return null;
              return (
                <div key={f.key} className={f.half ? '' : 'sm:col-span-2'}>
                  <PiqFieldInput f={f} value={piq[f.key] || ''} onChange={(v) => setPiq((p) => ({ ...p, [f.key]: v }))} />
                </div>
              );
            })}
          </div>
          {error && (
            <p className="text-sm text-red-400 font-bold flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4" /> {error}
            </p>
          )}
          <button
            onClick={startInterview}
            className="w-full py-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-sm flex items-center justify-center gap-2"
          >
            Enter the IO&apos;s room <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {phase === 'PREP' && (
        <div className="p-8 rounded-2xl bg-slate-900 border border-slate-800 text-center space-y-2">
          <UserRound className="w-10 h-10 text-amber-400 mx-auto animate-pulse" />
          <p className="text-sm font-bold text-white">The IO is reading your PIQ...</p>
          <p className="text-xs text-slate-400">Sit straight, relax, and answer honestly.</p>
        </div>
      )}

      {phase === 'ASK' && q && (
        <div className="space-y-4">
          <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
            <div className="h-full bg-amber-500 transition-all" style={{ width: `${(index / questions.length) * 100}%` }} />
          </div>

          <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-2">
            <div className="flex items-center gap-2">
              <span className="w-8 h-8 rounded-full bg-amber-500/15 flex items-center justify-center">
                <UserRound className="w-4 h-4 text-amber-400" />
              </span>
              <p className="text-[11px] font-bold uppercase text-amber-400">
                IO · {q.area}
                {q.followup && q.area !== 'Cross-question' ? ' · cross-question' : ''}
              </p>
            </div>
            <p className="text-base sm:text-lg font-bold text-white leading-snug">{q.q}</p>
          </div>

          <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-3">
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Type your answer, or press the mic and speak..."
              rows={7}
              disabled={recording || transcribing}
              className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white placeholder:text-slate-600 focus:border-amber-500 outline-none disabled:opacity-60"
            />
            {recording && (
              <div className="space-y-1">
                <VoiceWave stream={stream} />
                <p className="text-xs text-red-400 font-bold text-center">
                  Recording {fmt(recSeconds)} · speak your answer, then press Stop
                </p>
              </div>
            )}
            {transcribing && (
              <p className="text-xs text-amber-300 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 animate-spin" /> Writing down what you said...
              </p>
            )}
            {thinking && (
              <p className="text-xs text-amber-300 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 animate-spin" /> The IO is noting something from your answer...
              </p>
            )}
            {micError && <p className="text-xs text-red-400">{micError}</p>}
            {error && <p className="text-xs text-red-400 font-bold">{error}</p>}

            <div className="flex flex-wrap items-center gap-2">
              {recording ? (
                <button
                  onClick={() => stopRecording()}
                  className="px-4 py-2.5 rounded-xl bg-red-600 text-white text-xs font-black flex items-center gap-1.5"
                >
                  <Square className="w-3.5 h-3.5" /> Stop
                </button>
              ) : (
                <button
                  onClick={startRecording}
                  disabled={transcribing || thinking}
                  className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-black flex items-center gap-1.5 disabled:opacity-50"
                >
                  <Mic className="w-3.5 h-3.5" /> {draft.trim() ? 'Speak more' : 'Speak answer'}
                </button>
              )}
              <span className="text-[11px] text-slate-500">{words(draft)} words</span>
              <div className="flex-1" />
              <button
                onClick={() => next(true)}
                disabled={busy}
                className="px-3 py-2.5 rounded-xl text-slate-400 hover:text-white text-xs font-bold disabled:opacity-40"
              >
                Skip
              </button>
              <button
                onClick={() => next()}
                disabled={busy || !draft.trim()}
                className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black flex items-center gap-1.5 disabled:opacity-40"
              >
                {index + 1 < questions.length ? 'Next' : 'Finish'} <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {index >= 4 && index + 1 < questions.length && (
            confirmEnd ? (
              <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 text-center space-y-3">
                <p className="text-sm font-bold text-white">
                  End the interview now? {questions.length - index - 1} question{questions.length - index - 1 === 1 ? ' is' : 's are'} still left, and you cannot come back to this interview.
                </p>
                <div className="flex justify-center gap-2">
                  <button
                    onClick={() => setConfirmEnd(false)}
                    className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black"
                  >
                    Continue interview
                  </button>
                  <button
                    onClick={endEarly}
                    disabled={busy}
                    className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold disabled:opacity-40"
                  >
                    End and get report
                  </button>
                </div>
              </div>
            ) : (
              <button onClick={() => setConfirmEnd(true)} disabled={busy} className="w-full pt-4 text-xs text-slate-500 hover:text-slate-300 underline disabled:opacity-40">
                End the interview here and get my report
              </button>
            )
          )}
        </div>
      )}

      {phase === 'ANALYSING' && (
        <div className="p-8 rounded-2xl bg-slate-900 border border-slate-800 text-center space-y-2">
          <Sparkles className="w-8 h-8 text-amber-400 animate-spin mx-auto" />
          <p className="text-sm font-bold text-white">The IO is writing your assessment...</p>
          <p className="text-xs text-slate-400">This takes about 20 to 40 seconds.</p>
        </div>
      )}

      <ProUpsellMarker done={phase === 'RESULT' && Boolean(report)} />

      {phase === 'RESULT' && (
        <div className="space-y-4">
          {error ? (
            <div className="p-6 rounded-2xl bg-slate-900 border border-red-800/60 space-y-3">
              <p className="text-sm font-bold text-red-400 flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4" /> {error}
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => finish(answers)}
                  className="px-4 py-2 rounded-lg bg-amber-500 text-slate-950 text-xs font-black flex items-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Retry
                </button>
                <button onClick={backHome} className="px-4 py-2 rounded-lg bg-slate-800 text-slate-200 text-xs font-bold">
                  Back
                </button>
              </div>
            </div>
          ) : report ? (
            <>
              <InterviewReportView report={report} questions={questions} answers={answers} />
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={backHome}
                  className="px-4 py-2 rounded-lg bg-amber-500 text-slate-950 text-xs font-black flex items-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> New interview
                </button>
                <Link href="/" className="px-4 py-2 rounded-lg bg-slate-800 text-slate-200 text-xs font-bold">
                  Back to Home
                </Link>
              </div>
            </>
          ) : null}
        </div>
      )}

      <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} onAuthenticated={() => { setAuthOpen(false); load(); }} />
      <ProCheckoutModal
        open={proOpen}
        onClose={() => setProOpen(false)}
        userEmail={user?.email}
        isPro={isPro}
        proUntil={proUntil}
        onSuccess={load}
        onRequireAuth={() => setAuthOpen(true)}
      />
    </div>
  );
}
