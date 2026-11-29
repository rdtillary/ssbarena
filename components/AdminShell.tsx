'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { ADMIN_SECTIONS } from '@/lib/admin-sections';

// One access check and one menu for every /admin page. The admin APIs also check on the server.
export function AdminShell({ children }: { children: React.ReactNode }) {
  const path = usePathname() || '';
  const [ok, setOk] = useState<boolean | null>(null);
  const [menu, setMenu] = useState(false);

  useEffect(() => {
    createClient().auth.getUser().then(({ data }) => {
      const e = data?.user?.email?.toLowerCase();
      const a = process.env.NEXT_PUBLIC_ADMIN_EMAIL?.toLowerCase();
      setOk(Boolean(e && a && e === a));
    });
  }, []);
  useEffect(() => setMenu(false), [path]);

  if (ok === null) return <div className="p-8 text-center text-slate-400 text-sm">Verifying admin access...</div>;
  if (!ok)
    return (
      <div className="max-w-md mx-auto px-4 py-16 text-center space-y-3">
        <p className="text-lg font-black text-red-400">Admin Access Restricted</p>
        <p className="text-xs text-slate-400">Sign in on the home page with the admin email.</p>
        <Link href="/" className="inline-block px-4 py-2 rounded-lg bg-amber-500 text-slate-950 text-xs font-bold">Back to Home</Link>
      </div>
    );

  const current = ADMIN_SECTIONS.flatMap((s) => s.items).find((i) => i.href === path);

  return (
    <div className="max-w-6xl mx-auto px-4 py-4 lg:flex lg:gap-6">
      <aside className="lg:w-52 lg:shrink-0">
        <div className="flex items-center justify-between gap-2 mb-3">
          <Link href="/" className="text-xs font-bold text-slate-400 hover:text-white">← Website</Link>
          <button
            type="button"
            onClick={() => setMenu(!menu)}
            aria-expanded={menu}
            className="lg:hidden px-4 py-2 rounded-lg bg-amber-500 text-slate-950 text-xs font-black"
          >
            {menu ? 'Close ✕' : `☰ ${current?.label || 'Menu'}`}
          </button>
        </div>
        <nav className={`${menu ? 'block' : 'hidden'} lg:block lg:sticky lg:top-4 space-y-4 mb-5`}>
          {ADMIN_SECTIONS.map((section) => (
            <div key={section.group}>
              <p className="text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1.5">{section.group}</p>
              <div className="grid grid-cols-2 lg:grid-cols-1 gap-1.5">
                {section.items.map((i) => (
                  <Link
                    key={i.href}
                    href={i.href}
                    onClick={() => setMenu(false)}
                    aria-current={path === i.href ? 'page' : undefined}
                    className={`px-3 py-2 rounded-lg text-xs font-bold ${path === i.href ? 'bg-amber-500 text-slate-950' : 'bg-slate-900 border border-slate-800 text-slate-300'}`}
                  >
                    {i.label}
                  </Link>
                ))}
              </div>
            </div>
          ))}
        </nav>
      </aside>
      <main className={`${menu ? 'hidden lg:block' : ''} flex-1 min-w-0`}>{children}</main>
    </div>
  );
}
