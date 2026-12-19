'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { UserCheck } from 'lucide-react';
import { BulkAddPanel } from '@/components/BulkAddPanel';
import { AdminUsers } from '@/components/AdminUsers';
import { AdminHeader, Tabs, Status } from '@/components/AdminUi';
import { PACKS } from '@/lib/packs';

export default function AdminUsersPage() {
  const [tab, setTab] = useState<'all' | 'pro' | 'pack'>('all');
  const [statusMsg, setStatusMsg] = useState('');
  const router = useRouter();
  const [proEmail, setProEmail] = useState('');
  const [duration, setDuration] = useState<'month' | 'year' | 'lifetime' | 'custom'>('month');
  const [until, setUntil] = useState('');
  const [payKind, setPayKind] = useState<'paid' | 'free'>('paid');
  const [paidAmount, setPaidAmount] = useState('');
  const [packEmail, setPackEmail] = useState('');
  const [packId, setPackId] = useState(PACKS[0]?.id || '');
  const [packPaid, setPackPaid] = useState<'paid' | 'free'>('paid');
  const [packAmount, setPackAmount] = useState('');
  const [version, setVersion] = useState(0); // reloads the user list after a Pro change

  const handleGrantPro = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/admin/grant-pro', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: proEmail, duration, until }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return setStatusMsg(`Error: ${data.error || 'Could not activate Pro'}`);
      // Record whether they paid you directly (UPI/cash) or got it free, for the Revenue page.
      const mark = await fetch('/api/admin/pro-mark', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: proEmail, paid: payKind === 'paid', amount_inr: Number(paidAmount || 0) }),
      }).then((r) => r.json()).catch(() => ({ error: 'network' }));
      setStatusMsg(mark?.error ? `${data.message}. Payment note not saved: ${mark.error}` : `${data.message} (${payKind === 'paid' ? `paid you ₹${paidAmount || 0}` : 'free'})`);
      setPaidAmount('');
      setProEmail('');
      setUntil('');
      setVersion((v) => v + 1);
    } catch {
      setStatusMsg('Error: Network problem. Try again.');
    }
  };

  const handleGrantPack = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/admin/grant-pack', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: packEmail, packId, paid: packPaid === 'paid', amount_inr: Number(packAmount || 0) }),
      });
      const data = await res.json().catch(() => ({}));
      setStatusMsg(res.ok ? data.message : `Error: ${data.error || 'Could not unlock the pack'}`);
      if (res.ok) {
        setPackEmail('');
        setPackAmount('');
      }
    } catch {
      setStatusMsg('Error: Network problem. Try again.');
    }
  };

  return (
    <div className="space-y-5">
      <AdminHeader title="Users" description="Find users, see their plan and activity, give Pro, export or delete." />
      <Tabs items={[['all', 'All users'], ['pro', 'Give Pro'], ['pack', 'Give Mini Pack']]} value={tab} onChange={(t) => { setTab(t as typeof tab); setStatusMsg(''); }} />
      <Status message={statusMsg} />
      {tab === 'all' && (
        <>
        <AdminUsers key={version} onViewActivity={(email) => router.push(`/admin/recordings?q=${encodeURIComponent(email)}`)} />
        </>
      )}
      {tab === 'pack' && (
        <form
          onSubmit={handleGrantPack}
          className="p-5 rounded-2xl bg-slate-900 border border-slate-800 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center"
        >
          <div className="flex-1">
            <p className="text-xs font-black text-white flex items-center gap-1.5">
              <UserCheck className="w-4 h-4 text-emerald-400" /> Manually Unlock a Mini Pack
            </p>
          </div>
          <input
            type="email"
            required
            placeholder="Aspirant email..."
            value={packEmail}
            onChange={(e) => setPackEmail(e.target.value)}
            className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
          />
          <select
            value={packId}
            onChange={(e) => setPackId(e.target.value)}
            aria-label="Mini pack"
            className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
          >
            {PACKS.map((p) => (
              <option key={p.id} value={p.id}>{p.title} (₹{p.priceInr})</option>
            ))}
          </select>
          <select
            value={packPaid}
            onChange={(e) => setPackPaid(e.target.value as typeof packPaid)}
            aria-label="Did they pay you?"
            className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
          >
            <option value="paid">Paid me directly</option>
            <option value="free">Free</option>
          </select>
          {packPaid === 'paid' && (
            <input
              required
              inputMode="decimal"
              placeholder="₹ paid"
              value={packAmount}
              onChange={(e) => setPackAmount(e.target.value.replace(/[^\d.]/g, ''))}
              className="w-24 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
            />
          )}
          <button type="submit" className="px-4 py-2 rounded-xl bg-emerald-500 text-slate-950 font-black text-xs">
            Unlock pack
          </button>
        </form>
      )}
      {tab === 'pro' && (
        <>
        <form
          onSubmit={handleGrantPro}
          className="p-5 rounded-2xl bg-slate-900 border border-slate-800 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center"
        >
          <div className="flex-1">
            <p className="text-xs font-black text-white flex items-center gap-1.5">
              <UserCheck className="w-4 h-4 text-emerald-400" /> Manually Unlock Pro Pass
            </p>
          </div>
          <input
            type="email"
            required
            placeholder="Aspirant email..."
            value={proEmail}
            onChange={(e) => setProEmail(e.target.value)}
            className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
          />
          <select
            value={duration}
            onChange={(e) => setDuration(e.target.value as typeof duration)}
            className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
          >
            <option value="month">1 month</option>
            <option value="year">1 year</option>
            <option value="custom">Custom date…</option>
            <option value="lifetime">Lifetime</option>
          </select>
          {duration === 'custom' && (
            <input
              type="date"
              required
              value={until}
              min={new Date(Date.now() + 86400000).toLocaleDateString('en-CA')}
              onChange={(e) => setUntil(e.target.value)}
              aria-label="Pro valid until"
              title="Pro valid until (end of this day)"
              className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white [color-scheme:dark]"
            />
          )}
          <select
            value={payKind}
            onChange={(e) => setPayKind(e.target.value as typeof payKind)}
            aria-label="Did they pay you?"
            className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
          >
            <option value="paid">Paid me directly</option>
            <option value="free">Free</option>
          </select>
          {payKind === 'paid' && (
            <input
              required
              inputMode="decimal"
              placeholder="₹ paid"
              value={paidAmount}
              onChange={(e) => setPaidAmount(e.target.value.replace(/[^\d.]/g, ''))}
              className="w-24 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
            />
          )}
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-emerald-500 text-slate-950 font-black text-xs"
          >
            Activate Pro
          </button>
        </form>

        <BulkAddPanel only="pro" onDone={() => setVersion((v) => v + 1)} />
        </>
      )}
    </div>
  );
}
