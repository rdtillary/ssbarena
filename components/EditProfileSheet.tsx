'use client';

import React, { useEffect, useState } from 'react';
import { AtSign, CheckCircle2, Loader2, X } from 'lucide-react';

const USERNAME_RE = /^[a-z][a-z0-9_]{2,19}$/;

// A name that is really a phone number or email is not shown in the name box.
const realName = (n?: string | null) => (n && !/@/.test(n) && !/\d{4,}/.test(n) ? n : '');

const clean = (v: string) => v.toLowerCase().replace(/^@+/, '').replace(/[^a-z0-9_]/g, '').slice(0, 20);

export function EditProfileSheet({
  supabase,
  open,
  onClose,
  fullName,
  username,
  onSaved,
}: {
  supabase: any;
  open: boolean;
  onClose: () => void;
  fullName?: string | null;
  username?: string | null;
  onSaved: (next: { full_name: string; username: string }) => void;
}) {
  const [name, setName] = useState('');
  const [handle, setHandle] = useState('');
  const [check, setCheck] = useState<{ state: 'idle' | 'checking' | 'ok' | 'bad'; msg?: string }>({ state: 'idle' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setName(realName(fullName));
    setHandle(username || '');
    setCheck({ state: 'idle' });
    setError('');
  }, [open, fullName, username]);

  // Live "is it free?" check while typing.
  useEffect(() => {
    if (!open) return;
    if (!handle || handle === username) return setCheck({ state: 'idle' });
    if (!USERNAME_RE.test(handle)) {
      return setCheck({ state: 'bad', msg: 'Use 3-20 letters, numbers or _, starting with a letter.' });
    }
    setCheck({ state: 'checking' });
    const t = setTimeout(async () => {
      const { data, error: e } = await supabase.rpc('username_available', { p_username: handle });
      if (e) return setCheck({ state: 'idle' });
      setCheck(data === 'ok' ? { state: 'ok' } : { state: 'bad', msg: String(data) });
    }, 400);
    return () => clearTimeout(t);
  }, [handle, username, open, supabase]);

  if (!open) return null;

  const trimmed = name.trim().replace(/\s+/g, ' ');
  const nameBad = trimmed.length < 2 || trimmed.length > 40;
  const canSave = !saving && !nameBad && USERNAME_RE.test(handle) && check.state !== 'bad' && check.state !== 'checking';

  const save = async () => {
    if (!canSave) return;
    setSaving(true);
    setError('');
    const { data, error: e } = await supabase.rpc('update_my_profile', { p_full_name: trimmed, p_username: handle });
    setSaving(false);
    if (e) {
      const msg = String(e.message || '');
      return setError(
        /function .*update_my_profile|does not exist|schema cache/i.test(msg) ? 'Profile editing is not ready yet. Please try again later.' : msg || 'Could not save. Try again.'
      );
    }
    const row = Array.isArray(data) ? data[0] : data;
    // Keep the sign-in record's name in step too (best effort).
    supabase.auth.updateUser({ data: { full_name: row?.full_name || trimmed } }).catch(() => {});
    onSaved({ full_name: row?.full_name || trimmed, username: row?.username || handle });
    onClose();
  };

  return (
    <div role="dialog" aria-label="Edit profile" className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-4" onClick={onClose}>
      <div className="w-full max-w-sm rounded-2xl bg-slate-900 border border-slate-800 p-5 space-y-4" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h2 className="text-base font-black text-white">Edit profile</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="p-1 text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <label className="block space-y-1.5">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Name</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value.slice(0, 40))}
            placeholder="Your full name"
            autoComplete="name"
            className="w-full h-11 rounded-xl bg-slate-950 border border-slate-800 px-3 text-sm text-white outline-none focus:border-amber-500"
          />
          {name && nameBad && <span className="block text-[11px] text-red-400">Name should be 2-40 characters.</span>}
        </label>

        <label className="block space-y-1.5">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Username</span>
          <div className="flex items-center h-11 rounded-xl bg-slate-950 border border-slate-800 px-3 focus-within:border-amber-500">
            <AtSign className="w-4 h-4 text-slate-500 shrink-0" />
            <input
              value={handle}
              onChange={(e) => setHandle(clean(e.target.value))}
              placeholder="username"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              className="flex-1 min-w-0 bg-transparent pl-1.5 text-sm text-white outline-none"
            />
            {check.state === 'checking' && <Loader2 className="w-4 h-4 text-slate-400 animate-spin" />}
            {check.state === 'ok' && <CheckCircle2 className="w-4 h-4 text-emerald-400" />}
          </div>
          <span className={`block text-[11px] ${check.state === 'bad' ? 'text-red-400' : check.state === 'ok' ? 'text-emerald-400' : 'text-slate-500'}`}>
            {check.state === 'bad' ? check.msg : check.state === 'ok' ? 'Available' : 'Shown on the community page. Only you can have it.'}
          </span>
        </label>

        {error && <p className="text-xs text-red-400">{error}</p>}

        <button
          type="button"
          onClick={save}
          disabled={!canSave}
          className="w-full h-11 rounded-xl bg-amber-500 text-slate-950 text-sm font-black disabled:opacity-40"
        >
          {saving ? 'Saving...' : 'Save'}
        </button>
      </div>
    </div>
  );
}
