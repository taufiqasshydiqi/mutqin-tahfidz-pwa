import React from 'react';

export interface SegmentedTabOption<T extends string | number> {
  value: T;
  label: string;
}

interface SegmentedTabsProps<T extends string | number> {
  options: readonly SegmentedTabOption<T>[];
  value: T;
  onChange: (value: T) => void;
  variant?: 'surface' | 'ink';
  size?: 'sm' | 'md';
  tnum?: boolean;
  /** Optional live fractional offset (0..options.length-1) while dragging a linked swipe deck */
  dragIndex?: number | null;
}

const GRID_COLS: Record<number, string> = {
  2: 'grid-cols-2',
  3: 'grid-cols-3',
  4: 'grid-cols-4',
};

export function SegmentedTabs<T extends string | number>({
  options,
  value,
  onChange,
  variant = 'surface',
  size = 'md',
  tnum = false,
  dragIndex = null,
}: SegmentedTabsProps<T>) {
  const colsClass = GRID_COLS[options.length] || 'grid-cols-3';
  const activeIdx = Math.max(
    0,
    options.findIndex((opt) => opt.value === value)
  );
  const effectiveIdx = dragIndex !== null ? dragIndex : activeIdx;
  const isDragging = dragIndex !== null;

  const isInk = variant === 'ink';
  const thumbBg = isInk ? 'var(--text-primary)' : 'var(--bg-surface)';
  const thumbShadow = isInk ? 'none' : 'var(--shadow-pill)';

  return (
    <div
      className={`relative grid ${colsClass} p-1 rounded-full text-xs font-semibold ${
        tnum ? 'tnum' : ''
      }`}
      style={{ backgroundColor: 'var(--bg-subtle)' }}
    >
      <span
        aria-hidden="true"
        className={`glide-thumb pointer-events-none absolute top-1 bottom-1 left-1 rounded-full ${
          isDragging ? 'is-dragging' : ''
        }`}
        style={{
          width: `calc((100% - 8px) / ${options.length})`,
          backgroundColor: thumbBg,
          boxShadow: thumbShadow,
          transform: `translateX(${effectiveIdx * 100}%)`,
        }}
      />
      {options.map((opt, idx) => {
        const active = idx === activeIdx;
        return (
          <button
            key={String(opt.value)}
            type="button"
            onClick={() => onChange(opt.value)}
            className={`btn-base relative z-10 ${
              size === 'sm' ? 'py-1.5' : 'py-2'
            } rounded-full text-center`}
            style={{
              color: active
                ? isInk
                  ? 'var(--bg-surface)'
                  : 'var(--text-primary)'
                : 'var(--text-secondary)',
            }}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
