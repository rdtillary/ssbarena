'use client';

import React, { useEffect, useState } from 'react';
import { BATCH_PRESETS, addDays, batchStatus, downloadCsv, todayIST, INSTITUTE_PRICE_INR } from '@/lib/institute';
import { brandVars, paletteFromImage } from '@/lib/theme';

const input = 'w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white outline-none focus:border-amber-500';
const primaryBtn = 'px-3 py-2 rounded-lg bg-amber-500 text-slate-950 text-xs font-black disabled:opacity-50';
const smallBtn = 'px-2.5 py-1.5 rounded-lg bg-slate-800 text-slate-200 text-[11px] font-bold';
const card = 'rounded-xl bg-slate-900 border border-slate-800 p-4 space-y-3';
const inr = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;

type Cred = { name: string; loginId: string; password: string };

export default function AdminInstitutesPage() {
  const [data, setData] = useState<any>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [creds, setCreds] = useState<Cred[]>([]);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    const res = await fetch('/api/admin/institutes', { cache: 'no-store' });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) return setMessage(d.error || 'Could not load.');
    setData(d);
  };
  useEffect(() => { load(); }, []);

  /** Posts one action; returns the response or null on failure. */
  const act = async (action: string, fields: Record<string, any> = {}) => {
    const body = new FormData();
    body.append('action', action);
    Object.entries(fields).forEach(([k, v]) => v !== null && v !== undefined && body.append(k, v));
    setBusy(true);
    setMessage('');
    const res = await fetch('/api/admin/institutes', { method: 'POST', body }).catch(() => null);
    const d = await res?.json().catch(() => ({}));
    setBusy(false);
    if (!res?.ok) {
      setMessage(d?.error || 'Request failed');
      return null;
    }
    if (d.message) setMessage(d.message);
    if (d.credentials?.length) setCreds((c) => [...c, ...d.credentials]);
    await load();
    return d;
  };

  if (!data) return <p className="text-sm text-slate-400">{message || 'Loading…'}</p>;

  const today = todayIST();
  const live = (b: any) => batchStatus(b) === 'active';
  const expiring = data.batches.filter((b: any) => live(b) && b.end_date <= addDays(today, 5));
  const revenue = (id: string) => data.payments.filter((p: any) => p.institute_id === id).reduce((a: number, p: any) => a + Number(p.amount), 0);
  const activeStudents = (id: string) => {
    const ids = new Set(data.batches.filter((b: any) => b.institute_id === id && live(b)).map((b: any) => b.id));
    return data.seats.filter((s: any) => ids.has(s.batch_id)).length;
  };
  const nameOf = (id: string) => data.institutes.find((i: any) => i.id === id)?.name;

  const partners = new Map<string, { revenue: number; commission: number }>();
  data.institutes.forEach((i: any) => {
    if (!i.sales_partner_name) return;
    const p = partners.get(i.sales_partner_name) || { revenue: 0, commission: 0 };
    p.revenue += revenue(i.id);
    p.commission += (revenue(i.id) * Number(i.commission_percent)) / 100;
    partners.set(i.sales_partner_name, p);
  });

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-black text-white">Coaching Institutes</h1>
      {message && <p role="status" className="text-xs font-bold text-amber-300">{message}</p>}

      {creds.length > 0 && (
        <div className={card}>
          <p className="text-xs font-bold text-white">New logins. Passwords are shown only once.</p>
          <div className="max-h-48 overflow-auto font-mono text-[11px] text-slate-300">
            {creds.map((c, i) => <p key={i}>{c.loginId} • {c.password} • {c.name}</p>)}
          </div>
          <button className={primaryBtn} onClick={() => downloadCsv('logins.csv', [['Name', 'Login ID', 'Password'], ...creds.map((c) => [c.name, c.loginId, c.password])])}>Download CSV</button>{' '}
          <button className={smallBtn} onClick={() => setCreds([])}>Done</button>
        </div>
      )}

      <div className="grid sm:grid-cols-2 gap-3">
        <div className={card}>
          <p className="text-xs font-black text-amber-400">Expiring within 5 days ({expiring.length})</p>
          {expiring.map((b: any) => (
            <p key={b.id} className="text-xs text-slate-300">{nameOf(b.institute_id)} • {b.batch_name} • ends {b.end_date}{b.autopay_status === 'active' ? ' • autopay' : ' • follow up'}</p>
          ))}
          {!expiring.length && <p className="text-xs text-slate-500">Nothing due.</p>}
        </div>
        <div className={card}>
          <p className="text-xs font-black text-amber-400">Sales partner commission</p>
          {Array.from(partners).map(([name, p]) => (
            <p key={name} className="text-xs text-slate-300">{name}: {inr(p.commission)} on {inr(p.revenue)}</p>
          ))}
          {!partners.size && <p className="text-xs text-slate-500">No partners yet.</p>}
        </div>
      </div>

      <button className={primaryBtn} onClick={() => setOpen(open === 'new' ? null : 'new')}>+ New institute</button>
      {open === 'new' && <InstituteForm busy={busy} onSave={async (f) => (await act('saveInstitute', f)) && setOpen(null)} />}

      {data.institutes.map((i: any) => (
        <div key={i.id} className={card}>
          <button className="w-full flex items-center justify-between gap-3 text-left" onClick={() => setOpen(open === i.id ? null : i.id)}>
            <span className="flex items-center gap-2 min-w-0">
              {i.logo_url && <img src={i.logo_url} alt="" className="h-8 w-8 rounded object-contain" />}
              <span className="text-sm font-black text-white truncate">{i.name}</span>
              {!i.is_active && <span className="text-[10px] font-bold text-red-300">OFF</span>}
            </span>
            <span className="text-[11px] text-slate-400 text-right">{activeStudents(i.id)} active • {inr(revenue(i.id))}</span>
          </button>
          {open === i.id && (
            <Detail
              institute={i}
              batches={data.batches.filter((b: any) => b.institute_id === i.id)}
              seats={data.seats.filter((s: any) => s.institute_id === i.id)}
              materials={data.materials.filter((m: any) => m.institute_id === i.id)}
              act={act}
              busy={busy}
            />
          )}
        </div>
      ))}
    </div>
  );
}

function InstituteForm({ institute, onSave, busy }: { institute?: any; onSave: (f: Record<string, any>) => void; busy: boolean }) {
  const [f, setF] = useState({
    name: institute?.name || '',
    primary: institute?.primary_color || '#f59e0b',
    secondary: institute?.secondary_color || '#38bdf8',
    contactPerson: institute?.contact_person || '',
    contactPhone: institute?.contact_phone || '',
    salesPartner: institute?.sales_partner_name || '',
    commission: String(institute?.commission_percent ?? 20),
    active: String(institute?.is_active ?? true),
  });
  const [logo, setLogo] = useState<File | null>(null);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });

  return (
    <form className="grid sm:grid-cols-2 gap-2" onSubmit={(e) => { e.preventDefault(); onSave({ ...f, id: institute?.id, logo }); }}>
      <input className={input} required placeholder="Institute name" value={f.name} onChange={set('name')} />
      <input className={input} type="file" accept="image/png,image/jpeg,image/webp" onChange={async (e) => {
        const file = e.target.files?.[0] || null;
        setLogo(file);
        if (file) setF({ ...f, ...(await paletteFromImage(file)) });
      }} />
      <input className={input} placeholder="Contact person" value={f.contactPerson} onChange={set('contactPerson')} />
      <input className={input} placeholder="Contact phone" value={f.contactPhone} onChange={set('contactPhone')} />
      <input className={input} placeholder="Sales partner (optional)" value={f.salesPartner} onChange={set('salesPartner')} />
      <input className={input} type="number" min={0} max={100} placeholder="Commission %" value={f.commission} onChange={set('commission')} />
      <label className="text-[11px] text-slate-400">Primary colour<input className="block w-full h-9" type="color" value={f.primary} onChange={set('primary')} /></label>
      <label className="text-[11px] text-slate-400">Secondary colour<input className="block w-full h-9" type="color" value={f.secondary} onChange={set('secondary')} /></label>
      <div style={brandVars(f.primary, f.secondary) as React.CSSProperties} className="sm:col-span-2 rounded-lg bg-slate-950 border border-slate-800 p-3 flex items-center justify-between">
        <span className="text-sm font-black text-amber-400">{f.name || 'Preview'}</span>
        <span className="px-3 py-1.5 rounded-lg bg-amber-500 text-slate-950 text-xs font-black">Button</span>
        <span className="h-1 w-12 rounded bg-[rgb(var(--brand-secondary))]" />
      </div>
      <select className={input} value={f.active} onChange={set('active')}>
        <option value="true">Portal on</option>
        <option value="false">Portal off</option>
      </select>
      <button className={primaryBtn} disabled={busy}>Save institute</button>
    </form>
  );
}

function Detail({ institute, batches, seats, materials, act, busy }: any) {
  const [b, setB] = useState({ batchName: '', days: 30, start: todayIST(), end: '', limit: 20, paid: String(20 * INSTITUTE_PRICE_INR) });
  const [lists, setLists] = useState<Record<string, string>>({});
  const [material, setMaterial] = useState<{ title: string; description: string; link: string; file: File | null }>({ title: '', description: '', link: '', file: null });
  const [manage, setManage] = useState('');
  const origin = window.location.origin;

  const issueAll = async (id: string) => {
    let d = await act('issueIds', { id });
    while (d?.remaining > 0 && d.credentials.length) d = await act('issueIds', { id });
  };

  const renew = async (batch: any) => {
    const due = Number(batch.price_per_student) * batch.student_limit;
    const paid = prompt(`Renew for ${batch.duration_days} days. Payment collected (₹):`, String(due));
    if (paid !== null) await act('renewBatch', { id: batch.id, paid });
  };

  return (
    <div className="space-y-4 border-t border-slate-800 pt-3">
      <p className="text-[11px] text-slate-400 break-all">Unique link: <span className="text-amber-400 select-all">{origin}/academy/{institute.slug}</span></p>
      <button className={smallBtn} onClick={async () => {
        if (!confirm('Make a new private manage link? Any older one stops working.')) return;
        const d = await act('manageLink', { id: institute.id });
        if (d) setManage(origin + d.managePath);
      }}>Get manage link for coaching</button>
      {manage && <p className="text-[11px] text-slate-300 break-all select-all">{manage}</p>}

      <details>
        <summary className="text-xs font-bold text-slate-300 cursor-pointer">Edit details, logo and colours</summary>
        <div className="pt-2"><InstituteForm institute={institute} busy={busy} onSave={(f) => act('saveInstitute', f)} /></div>
      </details>

      <details>
        <summary className="text-xs font-bold text-slate-300 cursor-pointer">New batch</summary>
        <form className="grid sm:grid-cols-2 gap-2 pt-2" onSubmit={(e) => { e.preventDefault(); act('createBatch', { ...b, id: institute.id }); }}>
          <input className={input} placeholder="Batch name" value={b.batchName} onChange={(e) => setB({ ...b, batchName: e.target.value })} />
          <div className="flex flex-wrap gap-1">
            {BATCH_PRESETS.map((d) => (
              <button type="button" key={d} className={b.days === d && !b.end ? primaryBtn : smallBtn} onClick={() => setB({ ...b, days: d, end: '' })}>{d}d</button>
            ))}
          </div>
          <label className="text-[11px] text-slate-400">Start<input className={input} type="date" required value={b.start} onChange={(e) => setB({ ...b, start: e.target.value })} /></label>
          <label className="text-[11px] text-slate-400">End (custom)<input className={input} type="date" value={b.end || addDays(b.start || todayIST(), b.days - 1)} onChange={(e) => setB({ ...b, end: e.target.value })} /></label>
          <label className="text-[11px] text-slate-400">Headcount<input className={input} type="number" min={1} value={b.limit} onChange={(e) => setB({ ...b, limit: Number(e.target.value), paid: String(Number(e.target.value) * INSTITUTE_PRICE_INR) })} /></label>
          <label className="text-[11px] text-slate-400">Payment collected (₹)<input className={input} type="number" min={0} value={b.paid} onChange={(e) => setB({ ...b, paid: e.target.value })} /></label>
          <button className={primaryBtn} disabled={busy}>Create batch</button>
        </form>
      </details>

      {batches.map((batch: any) => {
        const list = seats.filter((s: any) => s.batch_id === batch.id);
        const noLogin = list.filter((s: any) => !s.user_id).length;
        return (
          <div key={batch.id} className="rounded-lg bg-slate-950 border border-slate-800 p-3 space-y-2">
            <p className="text-xs font-bold text-white">{batch.batch_name} <span className="text-slate-500">• {batchStatus(batch)}</span></p>
            <p className="text-[11px] text-slate-400">{batch.start_date} to {batch.end_date} • {list.length}/{batch.student_limit} seats • paid {inr(Number(batch.total_amount_paid))} • autopay {batch.autopay_status || 'off'}</p>
            <p className="text-[11px] text-slate-400 break-all">Invite: <span className="select-all text-slate-200">{origin}/academy/{institute.slug}?join={batch.invite_code}</span></p>
            <div className="flex flex-wrap gap-1.5">
              <button className={primaryBtn} disabled={busy} onClick={() => renew(batch)}>Renew / Clone Batch</button>
              {noLogin > 0 && <button className={smallBtn} disabled={busy} onClick={() => issueAll(batch.id)}>Create {noLogin} IDs</button>}
              {batch.autopay_status === 'active' && <button className={smallBtn} onClick={() => confirm('Cancel autopay?') && act('cancelAutopay', { id: batch.id })}>Cancel autopay</button>}
            </div>
            <details>
              <summary className="text-[11px] font-bold text-slate-300 cursor-pointer">Students ({list.length})</summary>
              <div className="pt-2 space-y-2">
                <textarea className={input} rows={3} placeholder={'Paste: name, email or mobile (one per line)'} value={lists[batch.id] || ''} onChange={(e) => setLists({ ...lists, [batch.id]: e.target.value })} />
                <input className={input} type="file" accept=".csv,text/csv,text/plain" onChange={async (e) => { const file = e.target.files?.[0]; if (file) setLists({ ...lists, [batch.id]: await file.text() }); }} />
                <button className={smallBtn} disabled={busy} onClick={async () => { if (await act('addStudents', { id: batch.id, students: lists[batch.id] })) setLists({ ...lists, [batch.id]: '' }); }}>Add students</button>
                {list.map((s: any) => (
                  <div key={s.id} className="flex items-center justify-between gap-2 text-[11px] text-slate-300">
                    <span className="truncate">{s.login_id} • {s.student_name} {s.student_email || s.student_phone || ''}{s.user_id ? '' : ' • no login yet'}</span>
                    <span className="flex gap-1 shrink-0">
                      {s.user_id && <button className={smallBtn} onClick={() => confirm('Set a new password?') && act('resetPassword', { id: s.id })}>Reset</button>}
                      <button className={smallBtn} onClick={() => confirm(`Remove ${s.student_name}?`) && act('removeStudent', { id: s.id })}>Remove</button>
                    </span>
                  </div>
                ))}
              </div>
            </details>
          </div>
        );
      })}

      <details>
        <summary className="text-xs font-bold text-slate-300 cursor-pointer">Study material and announcements ({materials.length})</summary>
        <div className="pt-2 space-y-2">
          <input className={input} placeholder="Title" value={material.title} onChange={(e) => setMaterial({ ...material, title: e.target.value })} />
          <input className={input} placeholder="Note or announcement" value={material.description} onChange={(e) => setMaterial({ ...material, description: e.target.value })} />
          <input className={input} placeholder="https:// link (or choose a file)" value={material.link} onChange={(e) => setMaterial({ ...material, link: e.target.value })} />
          <input className={input} type="file" accept=".pdf,image/*" onChange={(e) => setMaterial({ ...material, file: e.target.files?.[0] || null })} />
          <button className={smallBtn} disabled={busy} onClick={async () => { if (await act('addMaterial', { ...material, id: institute.id })) setMaterial({ title: '', description: '', link: '', file: null }); }}>Add</button>
          {materials.map((m: any) => (
            <div key={m.id} className="flex justify-between text-[11px] text-slate-300">
              <span>{m.title}</span>
              <button className={smallBtn} onClick={() => confirm('Delete?') && act('deleteMaterial', { id: m.id })}>Delete</button>
            </div>
          ))}
        </div>
      </details>
    </div>
  );
}
