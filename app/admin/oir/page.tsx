'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Trash2, Lock, Unlock } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { adminRequest } from '@/lib/admin-client';
import { BulkAddPanel } from '@/components/BulkAddPanel';
import { AdminHeader, Tabs, Status } from '@/components/AdminUi';

export default function AdminOirPage() {
  const [tab, setTab] = useState<'list' | 'bulk'>('list');
  const [statusMsg, setStatusMsg] = useState('');
  const supabase = createClient();
  const [oirSets, setOirSets] = useState<{ id: number; title: string; is_free: boolean }[]>([]);

  const loadAdminData = useCallback(async () => {
    const { data } = await supabase.from('oir_sets').select('id, title, is_free').order('id', { ascending: true });
    if (data) setOirSets(data);
  }, []);
  useEffect(() => { loadAdminData(); }, [loadAdminData]);

  const toggleOirFree = async (set: { id: number; is_free: boolean }) => {
    setStatusMsg(await adminRequest('/api/admin/oir', 'PATCH', { id: set.id, is_free: !set.is_free }));
    loadAdminData();
  };

  const deleteOirSet = async (id: number) => {
    if (!confirm('Delete this OIR set and all its questions?')) return;
    setStatusMsg(await adminRequest(`/api/admin/oir?id=${id}`, 'DELETE'));
    loadAdminData();
  };

  return (
    <div className="space-y-5">
      <AdminHeader title="OIR sets" description="Import OIR question sets and choose which are free." />
      <Tabs items={[['list', 'All sets'], ['bulk', 'Bulk import']]} value={tab} onChange={(t) => { setTab(t as typeof tab); setStatusMsg(''); }} />
      <Status message={statusMsg} />
      {tab === 'list' && (
        <>
        <div className="space-y-2.5">
          <h2 className="text-base font-black text-white">Imported OIR Sets ({oirSets.length})</h2>
          {oirSets.length === 0 && (
            <p className="text-xs text-slate-400">No imported sets yet. Use the "Bulk import" tab.</p>
          )}
          {oirSets.map((set) => (
            <div
              key={set.id}
              className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <p className="text-xs font-bold text-white truncate">{set.title}</p>
                <p className="text-[11px] text-slate-400">{set.is_free ? 'Free' : 'Pro Locked'}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={() => toggleOirFree(set)}
                  className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white"
                  title="Toggle Free / Pro"
                >
                  {set.is_free ? <Unlock className="w-4 h-4 text-emerald-400" /> : <Lock className="w-4 h-4 text-amber-400" />}
                </button>
                <button
                  onClick={() => deleteOirSet(set.id)}
                  className="p-1.5 rounded-lg bg-slate-800 text-red-400 hover:bg-red-950"
                  title="Delete set"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
        </>
      )}
      {tab === 'bulk' && (
        <>
        <BulkAddPanel only="oir" onDone={loadAdminData} />
        </>
      )}
    </div>
  );
}
