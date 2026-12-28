import React, { useEffect, useRef, useState } from 'react';

interface ModalSheetProps {
  open: boolean;
  onClose: () => void;
  ariaLabel: string;
  maxWidthClass?: string;
  align?: 'center' | 'bottom';
  children: React.ReactNode;
}

/**
 * Reusable Mutqin v3 Soft Pebble Modal Sheet (.sheet-sculpt)
 * - Fast exit (150ms) vs deliberate spring enter (300ms)
 * - Always closes on outside tap (guards against drag-out starting inside sheet) or Escape key
 */
export function ModalSheet({
  open,
  onClose,
  ariaLabel,
  maxWidthClass = 'max-w-[392px]',
  align = 'center',
  children,
}: ModalSheetProps) {
  const [rendered, setRendered] = useState(open);
  const [visible, setVisible] = useState(false);
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const downInsideRef = useRef(false);
  const openedAtRef = useRef(0);

  useEffect(() => {
    if (open) {
      openedAtRef.current = performance.now();
      setRendered(true);
      const raf = requestAnimationFrame(() => setVisible(true));
      return () => cancelAnimationFrame(raf);
    } else {
      setVisible(false);
      const timer = window.setTimeout(() => setRendered(false), 170);
      return () => window.clearTimeout(timer);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!rendered) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel}
      data-open={visible ? 'true' : 'false'}
      onPointerDown={(e) => {
        downInsideRef.current = Boolean(sheetRef.current?.contains(e.target as Node));
      }}
      onClick={(e) => {
        if (performance.now() - openedAtRef.current < 120) return;
        const clickInside = Boolean(sheetRef.current?.contains(e.target as Node));
        if (!downInsideRef.current && !clickInside) {
          onClose();
        }
      }}
      className={`modal-backdrop overlay-contain fixed inset-0 z-50 flex ${
        align === 'bottom' ? 'items-end sm:items-center' : 'items-center'
      } justify-center p-4`}
      style={{
        backgroundColor: 'rgba(13, 17, 15, 0.56)',
        backdropFilter: 'blur(4px)',
      }}
    >
      <div
        ref={sheetRef}
        className={`modal-sheet sheet-sculpt w-full ${maxWidthClass} max-h-[88vh] overflow-y-auto`}
      >
        {children}
      </div>
    </div>
  );
}
