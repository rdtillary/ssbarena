import React from 'react';

// Question text may mark words with <u>, <b> or <i> (for example the underlined word in a
// synonym question). Only those three tags are turned into formatting; everything else is plain text.
const TAG = /<(\/?)(u|b|i)>/gi;

export function RichText({ text }: { text: string }) {
  const s = String(text ?? '');
  if (!/<\/?(u|b|i)>/i.test(s)) return <>{s}</>;
  const out: React.ReactNode[] = [];
  const open = { u: false, b: false, i: false };
  let last = 0;
  const push = (chunk: string) => {
    if (!chunk) return;
    let node: React.ReactNode = chunk;
    if (open.i) node = <i>{node}</i>;
    if (open.b) node = <b>{node}</b>;
    if (open.u) node = <u className="underline underline-offset-2 decoration-amber-400">{node}</u>;
    out.push(<React.Fragment key={out.length}>{node}</React.Fragment>);
  };
  for (const m of Array.from(s.matchAll(TAG))) {
    push(s.slice(last, m.index));
    open[m[2].toLowerCase() as 'u' | 'b' | 'i'] = !m[1];
    last = (m.index || 0) + m[0].length;
  }
  push(s.slice(last));
  return <>{out}</>;
}
