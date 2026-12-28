import React, { useEffect, useState } from 'react';
import { SURAH_CATALOG } from '../data/quranCatalog';
import type { DailyMinutes, HifzProfileDoc, TrackType } from '../lib/bentengEngine';
import { ModalSheet } from './ModalSheet';

interface OnboardingSheetProps {
  open: boolean;
  initialSlide?: 0 | 1 | 2;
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

const FIVE_STEPS_OVERVIEW = [
  { term: 'Tahdhir', short: 'Dengar', desc: 'Dengarkan porsi esok malam ini agar lidah cepat akrab.' },
  { term: 'Sabaq', short: 'Hafal', desc: 'Hafalkan ayat baru hari ini lewat 4 langkah tenang.' },
  { term: 'Sabqi', short: 'Ulang', desc: 'Ulangi hafalan 7 hari terakhir agar kuat menempel.' },
  { term: 'Rabt', short: 'Shalat', desc: 'Bacalah ayat barumu di rakaat shalat fardhu atau sunnah.' },
  { term: 'Manzil', short: 'Jaga', desc: 'Ulang terjadwal surah lama supaya tetap awet.' },
];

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
  open,
  initialSlide = 0,
  profile,
  existingSurahNumbers,
  onClose,
  onSave,
  isSaving,
}: OnboardingSheetProps) {
  const [slide, setSlide] = useState<0 | 1 | 2>(initialSlide);
  const [slideDir, setSlideDir] = useState<'r' | 'l' | null>(null);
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

  useEffect(() => {
    if (open) {
      setSlide(initialSlide);
      setSlideDir(null);
      setTrack(profile.track);
      setDailyMinutes(profile.dailyMinutes);
      setStartingSurah(profile.activeSurah);
      setShowSurahSelect(profile.track === 'custom_surah');
    }
  }, [open, initialSlide, profile.track, profile.dailyMinutes, profile.activeSurah]);

  function togglePrior(num: number) {
    setPriorSelected((prev) =>
      prev.includes(num) ? prev.filter((x) => x !== num) : [...prev, num]
    );
  }

  function goSlide(next: 0 | 1 | 2) {
    if (next === slide) return;
    setSlideDir(next > slide ? 'r' : 'l');
    setSlide(next);
  }

  return (
    <ModalSheet open={open} onClose={onClose} ariaLabel="Panduan & Jadwal Hafalan" align="bottom">
      <div className="p-5 space-y-4">
        {/* Header with morphing step dots & close button */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5" aria-label="Progres panduan">
            {([0, 1, 2] as const).map((idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => goSlide(idx)}
                aria-label={`Langkah ${idx + 1}`}
                className="swipe-dot btn-base"
                style={{
                  width: slide === idx ? '22px' : '6px',
                  backgroundColor: slide === idx ? 'var(--btn-primary-bg)' : 'var(--border-control)',
                }}
              />
            ))}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panduan"
            className="btn-base btn-ghost w-8 h-8 rounded-full flex items-center justify-center"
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

        {/* Slide Content */}
        <div
          key={slide}
          className={`space-y-3.5 ${
            slideDir === 'r' ? 'anim-slide-r' : slideDir === 'l' ? 'anim-slide-l' : ''
          }`}
        >
          {slide === 0 && (
            <>
              <div className="space-y-1">
                <p className="text-xs font-semibold" style={{ color: 'var(--accent-fg)' }}>
                  LANGKAH 1 DARI 3
                </p>
                <h2 className="text-lg font-bold tracking-[-0.02em]">
                  5 langkah menjaga hafalan
                </h2>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  Metode <em>Benteng Lima</em> dibagi menjadi 5 langkah harian yang ringan:
                </p>
              </div>
              <div className="space-y-1.5 text-xs">
                {FIVE_STEPS_OVERVIEW.map((s, i) => (
                  <div
                    key={s.term}
                    className="p-2.5 rounded-[16px] flex items-start gap-2.5"
                    style={{ backgroundColor: 'var(--bg-subtle)' }}
                  >
                    <span
                      className="w-6 h-6 rounded-full flex items-center justify-center font-bold shrink-0 tnum"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        color: 'var(--accent-fg)',
                      }}
                    >
                      {i + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="font-semibold">
                        {s.term}{' '}
                        <span className="font-normal" style={{ color: 'var(--text-muted)' }}>
                          ({s.short})
                        </span>
                      </p>
                      <p
                        className="leading-snug mt-0.5"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        {s.desc}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}

          {slide === 1 && (
            <>
              <div className="space-y-1">
                <p className="text-xs font-semibold" style={{ color: 'var(--accent-fg)' }}>
                  LANGKAH 2 DARI 3
                </p>
                <h2 className="text-lg font-bold tracking-[-0.02em]">
                  3 penjaga agar hafalan tetap ringan
                </h2>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  Setiap penjaga menjaga kualitas hafalan tanpa rasa terbebani:
                </p>
              </div>
              <div className="space-y-2 text-xs">
                <div
                  className="p-3.5 rounded-[18px] space-y-0.5"
                  style={{ backgroundColor: 'var(--warm-tint)', color: 'var(--warm-fg)' }}
                >
                  <p className="font-bold">Jeda Tambah Ayat (Rem Hafalan)</p>
                  <p className="opacity-90 leading-snug">
                    Bila halaman kemarin masih ragu, kita mantapkan dulu sebelum lanjut — tanpa
                    hukuman.
                  </p>
                </div>
                <div
                  className="p-3.5 rounded-[18px] space-y-0.5"
                  style={{ backgroundColor: 'var(--accent-tint)', color: 'var(--accent-fg)' }}
                >
                  <p className="font-bold">Waqaf & Ibtida’ (Batas Berhenti Aman)</p>
                  <p className="opacity-90 leading-snug">
                    Kuis tidak pernah memotong ayat di tengah makna; selalu mengikuti tanda resmi
                    Mushaf.
                  </p>
                </div>
                <div
                  className="p-3.5 rounded-[18px] space-y-0.5"
                  style={{ backgroundColor: 'var(--sky-tint)', color: 'var(--sky-fg)' }}
                >
                  <p className="font-bold">Udzur Syar’i (Mode Istirahat)</p>
                  <p className="opacity-90 leading-snug">
                    Sedang sakit, safar, atau haid? Aktifkan kapan saja agar catatan harimu tetap
                    aman.
                  </p>
                </div>
              </div>
            </>
          )}

          {slide === 2 && (
            <>
              <div className="space-y-1">
                <p className="text-xs font-semibold" style={{ color: 'var(--accent-fg)' }}>
                  LANGKAH 3 DARI 3
                </p>
                <h2 className="text-lg font-bold tracking-[-0.02em]">
                  Sesuaikan ritme harianmu
                </h2>
              </div>

              <div className="space-y-3 text-xs">
                {/* Track Selection */}
                <div className="space-y-1.5">
                  <p className="font-semibold" style={{ color: 'var(--text-secondary)' }}>
                    Ingin mulai dari mana?
                  </p>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        ['juz30_reverse', 'Mulai Juz 30', 78],
                        ['juz1_forward', 'Al-Baqarah', 2],
                        ['custom_surah', 'Pilih Sendiri', 67],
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
                          className="btn-base py-2 px-2 rounded-full font-semibold"
                          style={{
                            backgroundColor: active ? 'var(--accent-tint)' : 'var(--bg-subtle)',
                            color: active ? 'var(--accent-fg)' : 'var(--text-secondary)',
                          }}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {showSurahSelect ? (
                  <div className="space-y-1.5">
                    <label
                      className="font-semibold block"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      Mulai dari Surah
                    </label>
                    <select
                      value={startingSurah}
                      onChange={(e) => setStartingSurah(Number(e.target.value))}
                      className="w-full text-base sm:text-xs font-medium px-3 py-2 rounded-[14px] border outline-none"
                      style={{
                        backgroundColor: 'var(--bg-subtle)',
                        borderColor: 'var(--border-control)',
                        color: 'var(--text-primary)',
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
                    <span style={{ color: 'var(--text-muted)' }}>
                      Surah aktif:{' '}
                      <strong style={{ color: 'var(--text-primary)' }}>
                        QS.{' '}
                        {SURAH_CATALOG.find((s) => s.number === startingSurah)?.nameLatin ||
                          'An-Naba’'}
                      </strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowSurahSelect(true)}
                      className="btn-base font-semibold"
                      style={{ color: 'var(--accent-fg)' }}
                    >
                      Pilih Surah
                    </button>
                  </div>
                )}

                {/* Daily Duration */}
                <div className="space-y-1.5">
                  <p className="font-semibold" style={{ color: 'var(--text-secondary)' }}>
                    Waktu luang per hari
                  </p>
                  <div className="grid grid-cols-3 gap-1.5 tnum">
                    {(
                      [
                        [15, '15 mnt (3 ayat)'],
                        [30, '30 mnt (5 ayat)'],
                        [60, '60 mnt (8 ayat)'],
                      ] as const
                    ).map(([mins, label]) => {
                      const active = dailyMinutes === mins;
                      return (
                        <button
                          key={mins}
                          type="button"
                          onClick={() => setDailyMinutes(mins)}
                          className="btn-base py-2 px-1.5 rounded-full font-semibold"
                          style={{
                            backgroundColor: active ? 'var(--accent-tint)' : 'var(--bg-subtle)',
                            color: active ? 'var(--accent-fg)' : 'var(--text-secondary)',
                          }}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Prior Memorized Surahs */}
                <div className="space-y-1.5">
                  <p className="font-semibold" style={{ color: 'var(--text-secondary)' }}>
                    Sudah punya hafalan sebelumnya?
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {PRIOR_PRESETS.map((item) => {
                      const checked = priorSelected.includes(item.number);
                      return (
                        <button
                          key={item.number}
                          type="button"
                          onClick={() => togglePrior(item.number)}
                          className="btn-base px-3 py-1.5 rounded-full font-medium"
                          style={{
                            backgroundColor: checked ? 'var(--accent-tint)' : 'var(--bg-subtle)',
                            color: checked ? 'var(--accent-fg)' : 'var(--text-secondary)',
                          }}
                        >
                          {checked ? `✓ ${item.label}` : `+ ${item.label}`}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex items-center gap-2 pt-1">
          {slide > 0 && (
            <button
              type="button"
              onClick={() => goSlide((slide - 1) as 0 | 1)}
              className="btn-base btn-secondary h-10 px-4 rounded-full text-xs font-semibold shrink-0"
            >
              Kembali
            </button>
          )}
          {slide < 2 ? (
            <button
              type="button"
              onClick={() => goSlide((slide + 1) as 1 | 2)}
              className="btn-base btn-primary flex-1 h-10 px-4 rounded-full text-xs font-semibold"
            >
              Lanjut
            </button>
          ) : (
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
              className="btn-base btn-primary flex-1 h-10 px-4 rounded-full text-xs font-semibold"
            >
              {isSaving ? 'Menyimpan…' : 'Mulai Menghafal'}
            </button>
          )}
        </div>
      </div>
    </ModalSheet>
  );
}
