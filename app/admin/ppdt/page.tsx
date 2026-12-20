'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Upload, Trash2, Lock, Unlock, PlusCircle } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { PPDTScenario } from '@/lib/types';
import { uploadViaApi, adminRequest } from '@/lib/admin-client';
import { BulkAddPanel } from '@/components/BulkAddPanel';
import { BulkPhotoPanel } from '@/components/BulkPhotoPanel';
import { AdminHeader, Tabs, Status } from '@/components/AdminUi';
import { mediaUrl } from '@/lib/media';

export default function AdminPpdtPage() {
  const [tab, setTab] = useState<'list' | 'add' | 'bulk' | 'photos'>('list');
  const [statusMsg, setStatusMsg] = useState('');
  const supabase = createClient();
  const [scenarios, setScenarios] = useState<PPDTScenario[]>([]);
  const [search, setSearch] = useState('');
  const [title, setTitle] = useState('');
  const [difficulty, setDifficulty] = useState<'Standard' | 'Ambiguous' | 'High-Pressure'>('Standard');
  const [isFree, setIsFree] = useState(false);
  const [cues, setCues] = useState('');
  const [recommendedStory, setRecommendedStory] = useState('');
  const [olqs, setOlqs] = useState('Organizing Ability, Initiative, Courage');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  const loadAdminData = useCallback(async () => {
    const { data } = await supabase.from('ppdt_scenarios').select('*').order('id', { ascending: true });
    if (data) setScenarios(data);
  }, []);
  useEffect(() => { loadAdminData(); }, [loadAdminData]);

  const handleCreateScenario = async (e: React.FormEvent) => {
    e.preventDefault();
    setUploading(true);
    setStatusMsg('');

    try {
      let publicImageUrl: string | null = null;

      if (imageFile) {
        publicImageUrl = await uploadViaApi('ppdt-scenes', imageFile);
      }

      const res = await fetch('/api/admin/scenarios', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          difficulty,
          is_free: isFree,
          image_url: publicImageUrl,
          key_cues: cues.split(',').map((c) => c.trim()).filter(Boolean),
          recommended_story: recommendedStory,
          olq_highlights: olqs.split(',').map((o) => o.trim()).filter(Boolean),
        }),
      });

      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error || 'Failed to save scenario');
      }
      setStatusMsg('Scenario & picture published live!');
      setTitle('');
      setCues('');
      setRecommendedStory('');
      setImageFile(null);
      loadAdminData();
    } catch (err: any) {
      setStatusMsg(`Error: ${err.message}`);
    } finally {
      setUploading(false);
    }
  };
  const handleSwapPicture = async (scenarioId: number, file: File) => {
    setStatusMsg('Uploading replacement picture...');
    let imageUrl: string;
    try {
      imageUrl = await uploadViaApi('ppdt-scenes', file);
    } catch (err: any) {
      setStatusMsg(`Upload failed: ${err.message}`);
      return;
    }

    await fetch('/api/admin/scenarios', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: scenarioId, image_url: imageUrl }),
    });
    setStatusMsg(`Picture updated for Scenario #${scenarioId}!`);
    loadAdminData();
  };
  const toggleFreeLock = async (sc: PPDTScenario) => {
    setStatusMsg(await adminRequest('/api/admin/scenarios', 'PATCH', { id: sc.id, is_free: !sc.is_free }));
    loadAdminData();
  };

  const deleteScenario = async (id: number) => {
    if (!confirm('Delete this PPDT scenario?')) return;
    setStatusMsg(await adminRequest(`/api/admin/scenarios?id=${id}`, 'DELETE'));
    loadAdminData();
  };

  return (
    <div className="space-y-5">
      <AdminHeader title="PPDT pictures" description="Add, edit, lock or remove PPDT pictures and their model stories." />
      <Tabs items={[['list', 'All pictures'], ['add', 'Add one'], ['bulk', 'Bulk import'], ['photos', 'Bulk photos']]} value={tab} onChange={(t) => { setTab(t as typeof tab); setStatusMsg(''); }} />
      <Status message={statusMsg} />
      {tab === 'list' && (
        <>
        <div className="space-y-2.5">
          <h2 className="text-base font-black text-white">Manage Live PPDT Pictures ({scenarios.length})</h2>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by title..."
            className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-sm text-white"
          />
          {scenarios.filter((s) => s.title.toLowerCase().includes(search.trim().toLowerCase())).map((sc) => (
            <div
              key={sc.id}
              className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 flex flex-wrap items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3">
                {sc.image_url ? (
                  <img
                    src={mediaUrl(sc.image_url, { thumb: true })}
                    alt={sc.title}
                    className="w-14 h-10 rounded object-cover grayscale"
                  />
                ) : (
                  <div className="w-14 h-10 rounded bg-slate-800 flex items-center justify-center text-[10px] text-slate-400">
                    Preset
                  </div>
                )}
                <div>
                  <p className="text-xs font-bold text-white">{sc.title}</p>
                  <p className="text-[11px] text-slate-400">
                    {sc.is_free ? 'Free Scenario' : 'Pro Locked'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <label className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-amber-400 cursor-pointer">
                  Swap Photo
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleSwapPicture(sc.id, f);
                    }}
                  />
                </label>

                <button
                  onClick={() => toggleFreeLock(sc)}
                  className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white"
                  title="Toggle Free / Pro"
                >
                  {sc.is_free ? <Unlock className="w-4 h-4 text-emerald-400" /> : <Lock className="w-4 h-4 text-amber-400" />}
                </button>

                <button
                  onClick={() => deleteScenario(sc.id)}
                  className="p-1.5 rounded-lg bg-slate-800 text-red-400 hover:bg-red-950"
                  title="Delete Scenario"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
        </>
      )}
      {tab === 'add' && (
        <>
        <form
          onSubmit={handleCreateScenario}
          className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-3.5"
        >
          <h2 className="text-base font-black text-white flex items-center gap-2">
            <PlusCircle className="w-4 h-4 text-amber-400" /> Add New PPDT Picture &amp; Model Story
          </h2>

          <div className="grid sm:grid-cols-2 gap-3">
            <input
              required
              placeholder="Title (e.g., PPDT #11 — Dam Gate Inspection)"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
            />
            <div className="flex gap-2">
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as any)}
                className="flex-1 px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
              >
                <option value="Standard">Standard</option>
                <option value="Ambiguous">Ambiguous</option>
                <option value="High-Pressure">High-Pressure</option>
              </select>
              <label className="flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-300">
                <input
                  type="checkbox"
                  checked={isFree}
                  onChange={(e) => setIsFree(e.target.checked)}
                />
                Free Tier
              </label>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-slate-950 border border-dashed border-slate-700">
            <label className="text-xs text-slate-300 flex items-center gap-2 cursor-pointer">
              <Upload className="w-4 h-4 text-amber-400" />
              <span>
                {imageFile
                  ? `Selected: ${imageFile.name}`
                  : 'Choose PPDT Image (.jpg/.png — auto-converted to hazy B&W projector view)'}
              </span>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => setImageFile(e.target.files?.[0] || null)}
                className="hidden"
              />
            </label>
          </div>

          <input
            placeholder="Key Visual Cues (comma-separated, e.g., 3 men near bridge, rising water)"
            value={cues}
            onChange={(e) => setCues(e.target.value)}
            className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
          />

          <textarea
            required
            rows={4}
            placeholder="Recommended Candidate Story (~100 words, Past-Present-Future with practical hero actions)"
            value={recommendedStory}
            onChange={(e) => setRecommendedStory(e.target.value)}
            className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
          />

          <input
            placeholder="OLQ Highlights (comma-separated)"
            value={olqs}
            onChange={(e) => setOlqs(e.target.value)}
            className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
          />

          <button
            type="submit"
            disabled={uploading}
            className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs"
          >
            {uploading ? 'Publishing...' : 'Publish PPDT Scenario Live'}
          </button>
        </form>
        </>
      )}
      {tab === 'bulk' && (
        <>
        <BulkAddPanel only="ppdt" onDone={loadAdminData} />
        </>
      )}
      {tab === 'photos' && (
        <>
        <BulkPhotoPanel onDone={loadAdminData} />
        </>
      )}
    </div>
  );
}
