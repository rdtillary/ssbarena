'use client';

import React from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { AuthForm } from '@/components/onboarding/AuthForm';

interface Props {
  open: boolean;
  onClose: () => void;
  onAuthenticated: () => void;
}

export function AuthModal({ open, onClose, onAuthenticated }: Props) {
  if (!open) return null;

  // On <body>: the page's <main> is animated, which would pin a fixed pop-up to it instead of the screen.
  return createPortal(
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/80 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Sign in">
      <div className="flex min-h-full items-center justify-center p-4">
        <div className="ob-theme ob-card relative text-left">
          <button type="button" onClick={onClose} aria-label="Close" className="ob-close">
            <X className="w-5 h-5" />
          </button>
          <AuthForm
            onAuthenticated={() => {
              onAuthenticated();
              onClose();
            }}
          />
        </div>
      </div>
    </div>,
    document.body
  );
}
