import React, { useState } from 'react';
import { SURAH_CATALOG } from '../data/quranCatalog';
import type { DailyMinutes, HifzProfileDoc, TrackType } from '../lib/bentengEngine';

interface OnboardingSheetProps {
  profile: HifzProfileDoc;
  existingSurahNumbers: number[];
  onClose: () => void;
  onSave: (params: {
    track: TrackType;
    dailyMinutes: DailyMinutes;
    startingSurah: number;
    priorMemorizedSurahs: number[];
  }) => Promise<void>;
  isSaving: boolean;
}

const PRIOR_PRESETS = [
  { number: 114, label: 'An-Nas' },
  { number: 113, label: 'Al-Falaq' },
  { number: 112, label: 'Al-Ikhlash' },
  { number: 110, label: 'An-Nashr' },
  { number: 108, label: 'Al-Kautsar' },
  { number: 93, label: 'Adh-Dhuha' },
  { number: 87, label: 'Al-A’la' },
  { number: 67, label: 'Al-Mulk' },
  { number: 18, label: 'Al-Kahf' },
];

export function OnboardingSheet({
  profile,
  existingSurahNumbers,
  onClose,
  onSave,
  isSaving,
}: OnboardingSheetProps) {
  const [track, setTrack] = useState<TrackType>(profile.track);
  const [dailyMinutes, setDailyMinutes] = useState<DailyMinutes>(profile.dailyMinutes);
  const [startingSurah, setStartingSurah] = useState<number>(profile.activeSurah);
  const [showSurahSelect, setShowSurahSelect] = useState<boolean>(
    profile.track === 'custom_surah'
  );
  const [priorSelected, setPriorSelected] = useState<number[]>(() => {
    const presetSet = new Set(PRIOR_PRESETS.map((p) => p.number));
    const existingPresets = existingSurahNumbers.filter((n) => presetSet.has(n));
    return existingPresets.length > 0 ? Array.from(new Set(existingPresets)) : [114, 113, 112];
  });

  function togglePrior(num: number) {
    setPriorSelected((prev) =>
      prev.includes(num) ? prev.filter((x) => x !== num) : [...prev, num]
    );
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Pengaturan Kurikulum"
      className="overlay-contain fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-4"
    >
      <div className="w-full max-w-[390px] m-card p-5 space-y-4 animate-view max-h-[88vh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold tracking-[-0.015em]">Pengaturan Kurikulum</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pengaturan kurikulum"
            className="w-7 h-7 rounded-[8px] flex items-center justify-center text-xs cursor-pointer"
            style={{
              backgroundColor: 'var(--color-bg-subtle)',
              color: 'var(--color-text-secondary)',
            }}
          >
            ✕
          </button>
        </div>

        <div className="space-y-3.5 text-xs">
          {/* Arah Hafalan */}
          <div className="space-y-1.5">
            <p className="font-semibold" style={{ color: 'var(--color-text-secondary)' }}>
              Arah Hafalan
            </p>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  ['juz30_reverse', 'Juz 30 Mundur', 78],
                  ['juz1_forward', 'Juz 1 Maju', 2],
                  ['custom_surah', 'Surah Pilihan', 67],
                ] as const
              ).map(([val, label, defaultS]) => {
                const active = track === val;
                return (
                  <button
                    key={val}
                    type="button"
                    onClick={() => {
                      setTrack(val);
                      setStartingSurah(defaultS);
                      setShowSurahSelect(val === 'custom_surah');
                    }}
                    className="m-btn py-2 px-2 rounded-[10px] border font-semibold"
                    style={{
                      backgroundColor: active ? 'var(--color-accent-subtle)' : 'transparent',
                      borderColor: active
                        ? 'var(--color-accent-solid)'
                        : 'var(--color-border-subtle)',
                      color: active ? 'var(--color-accent-text)' : 'var(--color-text-primary)',
                    }}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Compact Surah picker shown for Surah Pilihan or when user clicks Ubah */}
          {showSurahSelect ? (
            <div className="space-y-1.5">
              <label
                className="font-semibold block"
                style={{ color: 'var(--color-text-secondary)' }}
              >
                Mulai dari Surah
              </label>
              <select
                value={startingSurah}
                onChange={(e) => setStartingSurah(Number(e.target.value))}
                className="w-full text-base sm:text-xs font-medium px-3 py-2 rounded-[10px] border outline-none"
                style={{
                  backgroundColor: 'var(--color-bg-subtle)',
                  borderColor: 'var(--color-border-subtle)',
                  color: 'var(--color-text-primary)',
                }}
              >
                {SURAH_CATALOG.map((s) => (
                  <option key={s.number} value={s.number}>
                    {s.number}. QS. {s.nameLatin} ({s.ayahCount} Ayat)
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="flex items-center justify-between text-xs">
              <span style={{ color: 'var(--color-text-tertiary)' }}>
                Surah aktif:{' '}
                <strong style={{ color: 'var(--color-text-secondary)' }}>
                  QS. {SURAH_CATALOG.find((s) => s.number === startingSurah)?.nameLatin || 'An-Naba’'}
                </strong>
              </span>
              <button
                type="button"
                onClick={() => setShowSurahSelect(true)}
                className="font-semibold cursor-pointer"
                style={{ color: 'var(--color-accent-text)' }}
              >
                Pilih Surah
              </button>
            </div>
          )}

          {/* Durasi Harian */}
          <div className="space-y-1.5">
            <p className="font-semibold" style={{ color: 'var(--color-text-secondary)' }}>
              Durasi Harian
            </p>
            <div className="grid grid-cols-3 gap-1.5 tnum">
              {(
                [
                  [15, '15 mnt'],
                  [30, '30 mnt'],
                  [60, '60 mnt'],
                ] as const
              ).map(([mins, label]) => {
                const active = dailyMinutes === mins;
                return (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => setDailyMinutes(mins)}
                    className="m-btn py-2 px-2 rounded-[10px] border font-semibold"
                    style={{
                      backgroundColor: active ? 'var(--color-accent-subtle)' : 'transparent',
                      borderColor: active
                        ? 'var(--color-accent-solid)'
                        : 'var(--color-border-subtle)',
                      color: active ? 'var(--color-accent-text)' : 'var(--color-text-primary)',
                    }}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Hafalan Lama */}
          <div className="space-y-1.5">
            <p className="font-semibold" style={{ color: 'var(--color-text-secondary)' }}>
              Hafalan Lama (Otomatis Masuk Rotasi Manzil)
            </p>
            <div className="flex flex-wrap gap-1.5">
              {PRIOR_PRESETS.map((item) => {
                const checked = priorSelected.includes(item.number);
                return (
                  <button
                    key={item.number}
                    type="button"
                    onClick={() => togglePrior(item.number)}
                    className="m-btn px-2.5 py-1 rounded-[8px] border font-medium"
                    style={{
                      backgroundColor: checked ? 'var(--color-accent-subtle)' : 'transparent',
                      borderColor: checked ? 'transparent' : 'var(--color-border-subtle)',
                      color: checked ? 'var(--color-accent-text)' : 'var(--color-text-tertiary)',
                    }}
                  >
                    {checked ? item.label : `+ ${item.label}`}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <button
          type="button"
          disabled={isSaving}
          onClick={() =>
            onSave({
              track,
              dailyMinutes,
              startingSurah,
              priorMemorizedSurahs: priorSelected,
            })
          }
          className="m-btn m-btn-primary w-full py-3 rounded-[12px] text-xs font-semibold text-white disabled:opacity-60"
          style={{ backgroundColor: 'var(--color-accent-solid)' }}
        >
          {isSaving ? 'Menyimpan…' : 'Simpan Kurikulum'}
        </button>
      </div>
    </div>
  );
}
