import React from 'react';
import { getEndOfAyahWaqaf } from '../data/quranCatalog';

const ARABIC_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

export function toArabicNum(n: number | string): string {
  return String(n).replace(/\d/g, (d) => ARABIC_DIGITS[Number(d)] || d);
}

/**
 * Renders an official Mushaf Standar Indonesia (Kemenag RI) waqaf sign (ۚ ۙ ۗ ۖ ۘ)
 * with a leading non-breaking space base so HarfBuzz / CoreText never renders a dotted circle (◌).
 */
export function WaqafBadge({ sign }: { sign?: string }) {
  if (!sign || sign === '۝') return null;
  return (
    <span className="waqaf-sign" aria-label={`Tanda waqaf ${sign}`}>
      {'\u00A0'}
      {sign}
    </span>
  );
}

/**
 * Renders an ornate 8-pointed SVG Mushaf end-of-ayah rosette medallion (26×26px).
 */
export function AyahRosette({ num }: { num: number | string }) {
  const numAr = toArabicNum(num);
  const fontSize = numAr.length > 2 ? '8.5px' : numAr.length > 1 ? '10px' : '12px';
  return (
    <span className="ayah-rosette" aria-label={`Akhir ayat ${numAr}`}>
      <svg width="26" height="26" viewBox="0 0 28 28" fill="none" aria-hidden="true">
        <rect
          x="6"
          y="6"
          width="16"
          height="16"
          rx="2"
          stroke="currentColor"
          strokeWidth="1.35"
          fill="var(--bg-surface)"
          fillOpacity="0.7"
        />
        <rect
          x="6"
          y="6"
          width="16"
          height="16"
          rx="2"
          transform="rotate(45 14 14)"
          stroke="currentColor"
          strokeWidth="1.35"
          fill="var(--bg-surface)"
          fillOpacity="0.7"
        />
        <circle
          cx="14"
          cy="14"
          r="7.2"
          fill="var(--bg-folio)"
          stroke="currentColor"
          strokeWidth="0.9"
          strokeOpacity="0.5"
        />
      </svg>
      <span className="ayah-rosette-num" style={{ fontSize }}>
        {numAr}
      </span>
    </span>
  );
}

/**
 * Renders the complete authentic Mushaf Standar Indonesia end-of-ayah mark:
 * official Kemenag RI end-of-ayah waqaf sign (when present) + 8-pointed SVG Mushaf rosette.
 */
export function AyahEndMark({
  surahNumber,
  ayahNumber,
  waqaf,
}: {
  surahNumber?: number;
  ayahNumber: number | string;
  waqaf?: string;
}) {
  const resolvedWaqaf =
    waqaf !== undefined
      ? waqaf
      : surahNumber && typeof ayahNumber === 'number'
      ? getEndOfAyahWaqaf(surahNumber, ayahNumber)
      : '';

  return (
    <span className="inline-block whitespace-nowrap shrink-0">
      <WaqafBadge sign={resolvedWaqaf} />
      <AyahRosette num={ayahNumber} />
    </span>
  );
}

/**
 * Strips any trailing standalone waqaf mark from a clause text so WaqafBadge renders it consistently.
 */
export function splitTrailingWaqaf(text: string): { body: string; waqaf: string } {
  const trimmed = text.trim();
  const match = trimmed.match(/^(.*?)[\s\u00A0]*([\u06D6-\u06DA])$/u);
  if (match) {
    return { body: match[1].trim(), waqaf: match[2] };
  }
  return { body: trimmed, waqaf: '' };
}
