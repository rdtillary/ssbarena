'use client';

export function AdminHeader({ title, description }: { title: string; description: string }) {
  return (
    <div>
      <h1 className="text-xl font-black text-white">{title}</h1>
      <p className="text-xs text-slate-400 mt-1">{description}</p>
    </div>
  );
}

export function Tabs({ items, value, onChange }: { items: string[][]; value: string; onChange: (id: string) => void }) {
  return (
    <div className="flex flex-wrap gap-2 border-b border-slate-800 pb-3">
      {items.map(([id, label]) => (
        <button
          key={id}
          type="button"
          onClick={() => onChange(id)}
          className={`px-4 py-2 rounded-lg text-xs font-black ${value === id ? 'bg-amber-500 text-slate-950' : 'bg-slate-900 border border-slate-800 text-slate-300'}`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

export function Status({ message }: { message: string }) {
  if (!message) return null;
  const bad = /^(Error|Upload failed|Please)/.test(message);
  return (
    <p role="status" className={`p-3 rounded-xl border text-xs font-bold ${bad ? 'bg-red-950/60 border-red-700 text-red-300' : 'bg-emerald-950/60 border-emerald-700 text-emerald-300'}`}>
      {message}
    </p>
  );
}
