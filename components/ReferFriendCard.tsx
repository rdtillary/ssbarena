'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Check, Copy, Gift, MessageCircle, Share2 } from 'lucide-react';
import {
  CLAIM_ERRORS,
  INVITE_STORAGE_KEY,
  isInviteCode,
  normalizeInviteCode,
  REFERRAL_CLAIMED_EVENT,
  type ReferralSummary,
} from '@/lib/friend-referral';

const REWARD_DAYS = 3;

/** The signed-in user's invite summary, or null when signed out or before the SQL has been run. */
function useReferralSummary(signedIn: boolean) {
  const [summary, setSummary] = useState<ReferralSummary | null>(null);
  const load = useCallback(async () => {
    if (!signedIn) return setSummary(null);
    try {
      const res = await fetch('/api/referral/invite', { cache: 'no-store' });
      setSummary(res.ok ? await res.json() : null);
    } catch {
      setSummary(null);
    }
  }, [signedIn]);
  useEffect(() => {
    load();
    window.addEventListener(REFERRAL_CLAIMED_EVENT, load);
    return () => window.removeEventListener(REFERRAL_CLAIMED_EVENT, load);
  }, [load]);
  return { summary, reload: load };
}

/** Code from an invite link (?invite=CODE) this visitor arrived with, remembered on the device. */
function usePendingInvite() {
  const [code, setCode] = useState<string | null>(null);
  useEffect(() => {
    try {
      const fromUrl = normalizeInviteCode(new URLSearchParams(window.location.search).get('invite'));
      if (isInviteCode(fromUrl)) localStorage.setItem(INVITE_STORAGE_KEY, fromUrl);
      const stored = localStorage.getItem(INVITE_STORAGE_KEY);
      setCode(isInviteCode(stored) ? stored : null);
    } catch {}
  }, []);
  return code;
}

const shareText = (url: string) =>
  `I'm preparing for my SSB on SSB Arena: PPDT, OIR, WAT and SRT under real exam timers, with OLQ analysis. ` +
  `Join with my link and we both get ${REWARD_DAYS} days of Pro free: ${url}`;

/**
 * Top-of-home banner for someone who came through a friend's invite: tells them what they get
 * and, once signed in, that one drill unlocks it.
 */
export function InviteWelcome({ signedIn, onRequireAuth }: { signedIn: boolean; onRequireAuth: () => void }) {
  const pending = usePendingInvite();
  const { summary } = useReferralSummary(signedIn);

  let text: string | null = null;
  if (!signedIn && pending) {
    text = `A friend invited you. Sign up and finish any drill, and you both get ${REWARD_DAYS} days of Pro free.`;
  } else if (summary?.invited && !summary.invited.rewarded) {
    text = `You joined through a friend. Finish any drill (PPDT, OIR, WAT, SRT...) to unlock your ${REWARD_DAYS} days of Pro.`;
  }
  if (!text) return null;

  return (
    <div className="flex items-center gap-3 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/40">
      <Gift className="w-5 h-5 shrink-0 text-emerald-400" />
      <p className="flex-1 text-xs sm:text-sm font-bold text-emerald-100">{text}</p>
      {!signedIn && (
        <button
          type="button"
          onClick={onRequireAuth}
          className="shrink-0 px-3 py-2 rounded-lg bg-emerald-500 text-slate-950 text-xs font-black"
        >
          Sign up
        </button>
      )}
    </div>
  );
}

/** "Refer a friend" card with the user's link, WhatsApp share and their reward numbers. */
export function ReferFriendCard({ signedIn, onRequireAuth }: { signedIn: boolean; onRequireAuth?: () => void }) {
  const { summary, reload } = useReferralSummary(signedIn);
  const [copied, setCopied] = useState(false);
  const [entering, setEntering] = useState(false);
  const [typed, setTyped] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const heading = (
    <div className="flex items-start gap-3">
      <div className="w-10 h-10 shrink-0 rounded-xl bg-amber-500/15 text-amber-400 flex items-center justify-center">
        <Gift className="w-5 h-5" />
      </div>
      <div className="min-w-0">
        <h2 className="text-base font-black text-white">Refer a friend, both get {REWARD_DAYS} days of Pro</h2>
        <p className="text-xs text-slate-400 mt-0.5">
          When a friend signs up with your link and finishes their first drill, you both get {REWARD_DAYS} days of Pro free.
        </p>
      </div>
    </div>
  );
  const shell = 'p-4 rounded-2xl bg-slate-900 border border-amber-500/30 space-y-3';

  if (!signedIn) {
    if (!onRequireAuth) return null;
    return (
      <section className={shell}>
        {heading}
        <button
          type="button"
          onClick={onRequireAuth}
          className="w-full py-2.5 rounded-xl bg-amber-500 text-slate-950 text-sm font-black"
        >
          Sign in to get your invite link
        </button>
      </section>
    );
  }
  if (!summary) return null;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(summary.url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt('Copy your invite link', summary.url);
    }
  };
  const whatsapp = () => window.open(`https://wa.me/?text=${encodeURIComponent(shareText(summary.url))}`, '_blank');
  const nativeShare = async () => {
    if (!navigator.share) return whatsapp();
    try {
      await navigator.share({ title: 'SSB Arena', text: shareText(summary.url) });
    } catch {}
  };

  const submitCode = async () => {
    const code = normalizeInviteCode(typed);
    if (!isInviteCode(code)) return setMsg({ ok: false, text: CLAIM_ERRORS.unknown_code });
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch('/api/referral/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ inviteCode: code }),
      });
      const out = await res.json().catch(() => ({}));
      if (out.friend === 'ok') {
        setMsg({ ok: true, text: `Code added. Finish any drill to unlock your ${REWARD_DAYS} days of Pro.` });
        setEntering(false);
        reload();
      } else {
        setMsg({ ok: false, text: CLAIM_ERRORS[out.friend] || 'Could not add the code. Try again in a minute.' });
      }
    } catch {
      setMsg({ ok: false, text: 'Could not add the code. Check your connection.' });
    }
    setBusy(false);
  };

  const capReached = summary.this_month >= summary.monthly_cap;

  return (
    <section className={shell}>
      {heading}

      <div className="flex items-center gap-2 p-2 pl-3 rounded-xl bg-slate-950 border border-slate-800">
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Your code</p>
          <p className="text-lg font-black tracking-[0.2em] text-amber-400">{summary.code}</p>
        </div>
        <button
          type="button"
          onClick={copy}
          className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-black flex items-center gap-1.5"
        >
          {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
          {copied ? 'Copied' : 'Copy link'}
        </button>
      </div>

      <div className="grid grid-cols-[1fr_auto] gap-2">
        <button
          type="button"
          onClick={whatsapp}
          className="py-2.5 rounded-xl bg-[#25D366] hover:brightness-110 text-slate-950 text-sm font-black flex items-center justify-center gap-2"
        >
          <MessageCircle className="w-4 h-4" /> Share on WhatsApp
        </button>
        <button
          type="button"
          onClick={nativeShare}
          aria-label="Share"
          title="Share"
          className="px-3.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white flex items-center justify-center"
        >
          <Share2 className="w-4 h-4" />
        </button>
      </div>

      <div className="grid grid-cols-3 gap-2 text-center">
        <Stat value={summary.joined} label={summary.joined === 1 ? 'friend joined' : 'friends joined'} />
        <Stat value={summary.rewarded} label="did a drill" />
        <Stat value={summary.days_earned} label="Pro days earned" />
      </div>
      <p className="text-[11px] text-slate-500">
        {capReached
          ? `You have earned the most this month (${summary.monthly_cap} friends). Friends who join still get their ${REWARD_DAYS} days.`
          : `You can earn from up to ${summary.monthly_cap} friends a month (${summary.this_month} so far).`}
      </p>

      {summary.invited && (
        <p className="text-xs font-bold text-emerald-400">
          {summary.invited.rewarded
            ? `You got ${REWARD_DAYS} days of Pro from a friend's invite.`
            : `You joined through a friend. Finish any drill to unlock your ${REWARD_DAYS} days of Pro.`}
        </p>
      )}

      {summary.can_enter_code && (
        <div className="pt-1">
          {!entering ? (
            <button type="button" onClick={() => setEntering(true)} className="text-xs font-bold text-amber-400 hover:underline">
              Have a friend&apos;s code?
            </button>
          ) : (
            <div className="flex gap-2">
              <input
                value={typed}
                onChange={(e) => setTyped(e.target.value.toUpperCase().slice(0, 6))}
                placeholder="ABC234"
                maxLength={6}
                autoCapitalize="characters"
                className="min-w-0 flex-1 px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white text-sm font-black tracking-[0.2em] uppercase"
              />
              <button
                type="button"
                onClick={submitCode}
                disabled={busy || typed.length !== 6}
                className="px-4 py-2 rounded-lg bg-amber-500 disabled:opacity-50 text-slate-950 text-xs font-black"
              >
                {busy ? 'Adding...' : 'Add'}
              </button>
            </div>
          )}
        </div>
      )}
      {msg && <p className={`text-xs font-bold ${msg.ok ? 'text-emerald-400' : 'text-red-400'}`}>{msg.text}</p>}
    </section>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <div className="p-2 rounded-xl bg-slate-950 border border-slate-800">
      <p className="text-lg font-black text-white">{value}</p>
      <p className="text-[10px] font-bold text-slate-500 leading-tight">{label}</p>
    </div>
  );
}
