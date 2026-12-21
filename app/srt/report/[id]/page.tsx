'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { SRT_CSS } from '@/components/srt-styles';
import SrtAiReport from '@/components/SrtAiReport';

// AI psychologist feedback for one saved SRT attempt, opened from the Vault.
export default function SrtReportPage() {
  const params = useParams();
  const id = String(params.id || '');
  const [title, setTitle] = useState('');

  return (
    <div className="sr sr-root">
      <style>{SRT_CSS}</style>
      <div className="sr-wrap">
        <div className="sr-top">
          <Link href="/" className="sr-link">← Home</Link>
          <span className="sr-eyebrow">{title || 'SRT'}</span>
        </div>
        <div style={{ paddingTop: 28 }}>
          <p className="sr-eyebrow">Situation Reaction Test</p>
          <h1 className="sr-h1">Your <em>SRT</em> review</h1>
        </div>
        {id && <SrtAiReport attemptId={id} onLoaded={setTitle} />}
        <div className="sr-row"><Link href="/" className="sr-btn">Back to home</Link></div>
      </div>
    </div>
  );
}
