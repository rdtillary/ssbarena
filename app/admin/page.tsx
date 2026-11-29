'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ADMIN_SECTIONS } from '@/lib/admin-sections';
import { AdminHeader } from '@/components/AdminUi';

const get = async (url: string) => {
  try {
    const res = await fetch(url, { cache: 'no-store' });
    return res.ok ? await res.json() : null;
  } catch {
    return null;
  }
};

export default function AdminDashboardPage() {
  const [unread, setUnread] = useState<number | null>(null);
  const [users, setUsers] = useState<{ total: number; pro: number } | null>(null);
  const [visits, setVisits] = useState<number | null>(null);

  useEffect(() => {
    get('/api/admin/messages').then((d) => d && setUnread((d.threads || []).reduce((n: number, t: any) => n + t.unread, 0)));
    get('/api/admin/users').then((d) => d && setUsers({ total: d.users.length, pro: d.users.filter((u: any) => u.plan !== 'Free').length }));
    get('/api/admin/user-data').then((d) => d?.stats && setVisits(d.stats.visitsToday));
  }, []);

  const stats = [
    { label: 'Unread messages', value: unread, href: '/admin/chats' },
    { label: 'Total users', value: users?.total, href: '/admin/users' },
    { label: 'Pro users', value: users?.pro, href: '/admin/users' },
    { label: 'Visits today', value: visits, href: '/admin/analytics' },
  ];

  return (
    <div className="space-y-6">
      <AdminHeader title="Dashboard" description="What needs you today, and shortcuts to everything." />
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {stats.map((s) => (
          <Link key={s.label} href={s.href} className={`p-4 rounded-xl bg-slate-900 border ${s.label === 'Unread messages' && s.value ? 'border-amber-500' : 'border-slate-800'}`}>
            <p className="text-[10px] font-bold uppercase text-slate-400">{s.label}</p>
            <p className="text-2xl font-black text-white">{s.value ?? '—'}</p>
          </Link>
        ))}
      </div>
      {ADMIN_SECTIONS.map((section) => (
        <section key={section.group} className="space-y-2">
          <h2 className="text-sm font-black text-white">{section.group}</h2>
          <div className="grid sm:grid-cols-2 gap-2.5">
            {section.items.filter((i) => i.href !== '/admin').map((i) => (
              <Link key={i.href} href={i.href} className="p-4 rounded-xl bg-slate-900 border border-slate-800 hover:border-amber-500">
                <p className="text-sm font-black text-white">{i.label} →</p>
                <p className="text-[11px] text-slate-400 mt-0.5">{i.hint}</p>
              </Link>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
