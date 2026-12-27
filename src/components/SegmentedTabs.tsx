import React from 'react';

export interface SegmentedTabOption<T extends string | number> {
  value: T;
  label: string;
}

interface SegmentedTabsProps<T extends string | number> {
  options: readonly SegmentedTabOption<T>[];
  value: T;
  onChange: (value: T) => void;
  size?: 'sm' | 'md';
  tnum?: boolean;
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
  size = 'md',
  tnum = false,
}: SegmentedTabsProps<T>) {
  const colsClass = GRID_COLS[options.length] || 'grid-cols-3';
  const containerRadius = size === 'sm' ? 'rounded-[10px]' : 'rounded-[12px]';
  const btnClasses =
    size === 'sm' ? 'py-1.5 rounded-[7px]' : 'py-2 rounded-[8px] font-semibold';

  return (
    <div
      className={`p-1 ${containerRadius} grid ${colsClass} gap-1 text-xs ${
        size === 'sm' ? 'font-medium' : 'font-semibold'
      } ${tnum ? 'tnum' : ''}`}
      style={{ backgroundColor: 'var(--color-bg-subtle)' }}
    >
      {options.map((opt) => {
        const active = value === opt.value;
        return (
          <button
            key={String(opt.value)}
            type="button"
            onClick={() => onChange(opt.value)}
            className={`${btnClasses} transition-all cursor-pointer`}
            style={{
              backgroundColor: active ? 'var(--color-bg-surface)' : 'transparent',
              color: active ? 'var(--color-text-primary)' : 'var(--color-text-secondary)',
              boxShadow: active ? 'var(--shadow-segment)' : 'none',
              fontWeight: active ? 600 : 500,
            }}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
