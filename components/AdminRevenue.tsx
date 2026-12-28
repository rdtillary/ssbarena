'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';

type Row = { key: string; count: number; amount: number };
type Data = {
  source: 'razorpay' | 'database';
  razorpayError: string;
  pro: {
    total: number;
    paid: number;
    free: number;
    types: { type: string; label: string; paid: boolean; count: number }[];
    users: { id: string; email: string; type: string; label: string; expires: string | null; since: string | null; assumed: number | null; mark: { paid: boolean; amount_inr: number; paid_on: string | null } | null }[];
    marksReady: boolean;
  };
  totals: { gross: number; fees: number; net: number; payments: number; today: number; thisMonth: number; last30: number; refunded: number };
  byProduct: Row[];
  byMonth: Row[];
  byCampaign: Row[];
  renewals: { email: string; status: string; state: string; checked: boolean; mandate: string | null; method: string | null; renews: boolean; next_charge: string | null; access_until: string | null; amount: number; paid_count: number; since: string }[];
  expectedNext30: number;
  autopayMonths: { month: number; count: number }[];
  recent: { id: string; at: string; amount: number; product: string; email: string; source: string; medium: string; campaign: string }[];
};

const inr = (n: number) => `₹${n.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
const day = (d: string | null) =>
  d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' }) : '—';
const when = (d: string) =>
  new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });
const monthName = (k: string) => new Date(`${k}-01T00:00:00+05:30`).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });

function Tile({ label, value, sub, tone = 'text-white' }: { label: string; value: React.ReactNode; sub?: string; tone?: string }) {
  return (
    <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
      <p className="text-[10px] font-bold uppercase text-slate-400">{label}</p>
      <p className={`text-2xl font-black ${tone}`}>{value}</p>
      {sub && <p className="text-[10px] text-slate-500 mt-0.5">{sub}</p>}
    </div>
  );
}

function Card({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
      <p className="text-xs font-bold text-white">{title}</p>
      {hint && <p className="text-[10px] text-slate-500 mb-3">{hint}</p>}
      <div className={hint ? '' : 'mt-3'}>{children}</div>
    </div>
  );
}

function Table({ head, rows }: { head: string[]; rows: React.ReactNode[][] }) {
  if (!rows.length) return <p className="text-xs text-slate-400">Nothing yet.</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-xs">
        <thead>
          <tr className="text-left text-[10px] uppercase text-slate-400">
            {head.map((h, i) => (
              <th key={h} className={`py-1 pr-2 ${i > 0 && i === head.length - 1 ? 'text-right' : ''}`}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-t border-slate-800 text-slate-200">
              {r.map((c, j) => (
                <td key={j} className={`py-1.5 pr-2 ${j > 0 && j === r.length - 1 ? 'text-right font-bold text-white' : ''}`}>{c}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// Pro whose payment Razorpay can't see: rd marks it "paid you ₹X" or "free".
const MARKABLE = new Set(['paid_personal', 'free_admin', 'free_no_expiry', 'free_referral', 'paid_lifetime']);
function MarkControl({ u, onSaved }: { u: Data['pro']['users'][number]; onSaved: () => void }) {
  const [amount, setAmount] = useState(u.mark?.paid ? String(u.mark.amount_inr || '') : '');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  if (!MARKABLE.has(u.type) || (u.type === 'paid_lifetime' && !u.mark)) return <span className="text-slate-500">via Razorpay</span>;
  const save = async (body: any) => {
    setBusy(true);
    setMsg('');
    const res = await fetch('/api/admin/pro-mark', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ user_id: u.id, ...body }) });
    const j = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return setMsg(j.error || 'Could not save');
    onSaved();
  };
  return (
    <span className="inline-flex flex-wrap items-center gap-1 justify-end">
      <span className="text-slate-500">{u.mark ? (u.mark.paid ? `marked paid ₹${u.mark.amount_inr}` : 'marked free') : u.assumed ? `counted ₹${u.assumed}` : 'not marked'}</span>
      <input
        value={amount}
        onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ''))}
        placeholder="₹"
        inputMode="decimal"
        className="w-16 px-1.5 py-1 rounded bg-slate-950 border border-slate-700 text-white"
      />
      <button disabled={busy || !amount} onClick={() => save({ paid: true, amount_inr: Number(amount) })} className="px-2 py-1 rounded bg-emerald-600 text-white font-bold disabled:opacity-40">Paid</button>
      <button disabled={busy} onClick={() => save({ paid: false })} className="px-2 py-1 rounded bg-sky-700 text-white font-bold disabled:opacity-40">Free</button>
      {msg && <span className="text-red-400 w-full text-right">{msg}</span>}
    </span>
  );
}

/** Pro counts (paid vs given), earnings, next autopay dates and which campaigns paid. */
export function AdminRevenue({ compact = false }: { compact?: boolean }) {
  const [d, setD] = useState<Data | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [proList, setProList] = useState(!compact);

  const load = useCallback(async (fresh = false) => {
    setBusy(true);
    setErr('');
    try {
      const res = await fetch(`/api/admin/revenue${fresh ? '?fresh=1' : ''}`, { cache: 'no-store' });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || 'Could not load');
      setD(j);
    } catch (e: any) {
      setErr(e.message || 'Could not load');
    } finally {
      setBusy(false);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  if (err) return <p className="text-xs text-red-400">Revenue: {err}</p>;
  if (!d) return <p className="text-xs text-slate-400">Loading Pro and revenue…</p>;

  const paidTypes = d.pro.types.filter((t) => t.paid);
  const freeTypes = d.pro.types.filter((t) => !t.paid);
  const guide = d.byProduct.find((r) => r.key.startsWith('NDA 2 guide'));

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-black text-white">Pro and revenue</h2>
        <button onClick={() => load(true)} disabled={busy} className="flex items-center gap-1 text-xs text-slate-300 hover:text-white">
          <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>
      {d.source === 'database' && (
        <p className="text-xs text-amber-400">
          Razorpay could not be reached ({d.razorpayError}), so money is counted from our own records at list prices.
        </p>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Tile label="Paid Pro" value={d.pro.paid} tone="text-emerald-400" sub={`of ${d.pro.total} with Pro now`} />
        <Tile label="Given free" value={d.pro.free} tone="text-sky-300" sub="admin grants + referrals" />
        <Tile label="Earned till now" value={inr(d.totals.gross)} tone="text-amber-400" sub={`${d.totals.payments} payments · ${inr(d.totals.net)} after Razorpay fees`} />
        <Tile label="This month" value={inr(d.totals.thisMonth)} sub={`Today ${inr(d.totals.today)} · last 30 days ${inr(d.totals.last30)}`} />
      </div>

      <div className="grid sm:grid-cols-2 gap-3">
        <Card title="Who has Pro, and why" hint="Pro you gave by hand with an end date counts as paid to you directly (₹99, or ₹149 for a pass over 35 days) unless you mark it Free or enter another amount. No-expiry passes count as free unless you mark them Paid.">
          {!d.pro.marksReady && (
            <p className="mb-2 text-xs text-amber-400">Run supabase/migrations/20261214_manual_pro_marks.sql in Supabase to mark users as paid or free.</p>
          )}
          <Table
            head={['Type', 'Users']}
            rows={[
              ...paidTypes.map((t) => [<span key="l" className="text-emerald-400">{t.label}</span>, t.count]),
              ...freeTypes.map((t) => [<span key="l" className="text-sky-300">{t.label}</span>, t.count]),
            ]}
          />
          <button onClick={() => setProList((v) => !v)} className="mt-2 text-[11px] font-bold text-amber-400">
            {proList ? 'Hide' : 'Show'} every Pro user
          </button>
          {proList && (
            <div className="mt-2 max-h-72 overflow-y-auto">
              <Table
                head={['User', 'Type', 'Pro from', 'Pro until', 'Paid you?']}
                rows={d.pro.users.map((u) => [u.email, u.label, day(u.since), u.expires ? day(u.expires) : 'No expiry', <MarkControl key={u.id} u={u} onSaved={() => load(false)} />])}
              />
            </div>
          )}
        </Card>

        <Card title="Earnings by product" hint={guide ? `NDA 2 guide: ${guide.count} sold, ${inr(guide.amount)}` : 'Every captured Razorpay payment, after refunds.'}>
          <Table head={['Product', 'Payments', 'Amount']} rows={d.byProduct.map((r) => [r.key, r.count, inr(r.amount)])} />
          {d.totals.refunded > 0 && <p className="mt-2 text-[10px] text-slate-500">Refunded so far: {inr(d.totals.refunded)} (already taken off).</p>}
        </Card>
      </div>

      {d.autopayMonths?.length > 0 && <AutopayMonths months={d.autopayMonths} />}

      <Card
        title="Next autopay charges"
        hint={`₹${d.renewals[0]?.amount ?? 99}/month. Status and mandate are read live from Razorpay each time, so a mandate cancelled or paused in a UPI app shows here. Expected in the next 30 days: ${inr(d.expectedNext30)}.`}
      >
        <Table
          head={['User', 'Status (live from Razorpay)', 'Mandate', 'Months paid', 'Next charge']}
          rows={d.renewals.map((r) => [
            r.email,
            <span key="s" className={r.renews ? 'text-emerald-400' : 'text-red-400'}>
              {r.state}
              {!r.renews && r.access_until ? `, Pro till ${day(r.access_until)}` : ''}
              {!r.checked && <span className="text-amber-400"> (could not check Razorpay)</span>}
            </span>,
            r.mandate ? `${r.mandate}${r.method ? ` · ${r.method}` : ''}` : '—',
            r.paid_count,
            r.next_charge ? day(r.next_charge) : 'No renewal',
          ])}
        />
      </Card>

      {!compact && (
        <>
          <div className="grid sm:grid-cols-2 gap-3">
            <Card title="Which campaigns paid" hint="From the utm link a buyer first came from (saved at payment, or at sign-up).">
              <Table head={['Source · campaign', 'Payments', 'Amount']} rows={d.byCampaign.map((r) => [r.key, r.count, inr(r.amount)])} />
            </Card>
            <Card title="Earnings by month" hint="Indian time.">
              <Table head={['Month', 'Payments', 'Amount']} rows={d.byMonth.map((r) => [monthName(r.key), r.count, inr(r.amount)])} />
            </Card>
          </div>
          <Card title="Latest payments" hint="Newest first, up to 100.">
            <div className="max-h-96 overflow-y-auto">
              <Table
                head={['When', 'Who', 'Product', 'Campaign', 'Amount']}
                rows={d.recent.map((p) => [when(p.at), p.email || '—', p.product, p.campaign || (p.source ? p.source : '—'), inr(p.amount)])}
              />
            </div>
          </Card>
        </>
      )}
    </section>
  );
}

/** One number: ₹99 autopay subscriptions that will really renew (live status + UPI/bank mandate). */
export function ActiveAutopayTile() {
  const [d, setD] = useState<{ active: number; months: { month: number; count: number }[] } | null>(null);
  const [err, setErr] = useState(false);
  useEffect(() => {
    fetch('/api/admin/revenue', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((j) => setD({ active: j.activeAutopay ?? 0, months: j.autopayMonths || [] }))
      .catch(() => setErr(true));
  }, []);
  return (
    <div className="space-y-3">
      <a href="/admin/revenue" className="block p-4 rounded-xl bg-slate-900 border border-slate-800 hover:border-amber-500">
        <p className="text-[10px] font-bold uppercase text-slate-400">Active autopay</p>
        <p className="text-3xl font-black text-emerald-400">{err ? '—' : d ? d.active : '…'}</p>
        <p className="text-[10px] text-slate-500">₹99/month, checked live with Razorpay (cancelled or paused mandates not counted)</p>
      </a>
      {d && d.months.length > 0 && <AutopayMonths months={d.months} />}
    </div>
  );
}

const ordinal = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'}`;

/** People autopay has charged for their 1st, 2nd, 3rd… month. */
export function AutopayMonths({ months }: { months: { month: number; count: number }[] }) {
  return (
    <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
      <p className="text-xs font-bold text-white">Autopay charged, month by month</p>
      <p className="text-[10px] text-slate-500 mb-3">How many people Razorpay has actually charged ₹99 for each month. Someone on their 3rd month counts in 1st, 2nd and 3rd.</p>
      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
        {months.map((m) => (
          <div key={m.month} className="p-3 rounded-lg bg-slate-950 border border-slate-800">
            <p className="text-[10px] font-bold uppercase text-slate-400">{ordinal(m.month)} month</p>
            <p className={`text-2xl font-black ${m.month === 1 ? 'text-white' : 'text-emerald-400'}`}>{m.count}</p>
            {m.month > 1 && months[0].count > 0 && (
              <p className="text-[10px] text-slate-500">{Math.round((m.count / months[0].count) * 100)}% of starters</p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
