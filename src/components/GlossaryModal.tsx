import React from 'react';
import { GLOSSARY_ITEMS } from '../data/quranCatalog';
import { ModalSheet } from './ModalSheet';

interface GlossaryModalProps {
  open: boolean;
  highlightKey?: string | null;
  onClose: () => void;
}

export function GlossaryModal({ open, highlightKey, onClose }: GlossaryModalProps) {
  return (
    <ModalSheet open={open} onClose={onClose} ariaLabel="Kamus Istilah Tahfidz">
      <div className="p-5 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold tracking-[-0.02em]">Kamus Istilah Tahfidz</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup kamus istilah"
            className="btn-base btn-ghost w-8 h-8 rounded-full flex items-center justify-center shrink-0"
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            >
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="v3-divide text-xs">
          {GLOSSARY_ITEMS.map((g) => {
            const active = highlightKey === g.key;
            return (
              <div
                key={g.key}
                className={`py-2.5 space-y-0.5 ${active ? 'px-3 -mx-3 rounded-[14px]' : ''}`}
                style={{
                  backgroundColor: active ? 'var(--accent-tint)' : 'transparent',
                }}
              >
                <div className="flex items-center gap-1.5">
                  <span
                    className="font-bold"
                    style={{ color: active ? 'var(--accent-fg)' : 'var(--text-primary)' }}
                  >
                    {g.term}
                  </span>
                  <span className="font-medium" style={{ color: 'var(--text-muted)' }}>
                    ({g.plain})
                  </span>
                </div>
                <p className="leading-snug" style={{ color: 'var(--text-secondary)' }}>
                  {g.desc}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </ModalSheet>
  );
}
