import React, { useEffect, useMemo, useState } from 'react';
import { MUTASYABIHAT_PAIRS, SURAH_CATALOG, type AyahRecord } from '../data/quranCatalog';
import { fetchMushafPage } from '../services/quranApi';
import type { MemorizationItemDoc } from '../lib/bentengEngine';
import { IconEye, IconEyeOff } from './MutqinIcons';
import { SegmentedTabs } from './SegmentedTabs';

interface MushafExplorerProps {
  initialPage?: number;
  initialSubtab?: 'page' | 'heatmap' | 'mutasyabihat';
  items: MemorizationItemDoc[];
  isSaving: boolean;
  onEvaluatePage: (params: {
    pageNumber: number;
    juzNumber: number;
    surahNumber: number;
    surahName: string;
    ayahRange: string;
    grade: 1 | 2 | 3;
    flaggedAyat: number[];
    existingItem?: MemorizationItemDoc;
  }) => Promise<void>;
  onCompleteMutasyabihatDrill: (pairTitle: string) => Promise<void>;
}

const MUSHAF_TABS = [
  { value: 'page', label: 'Mushaf 604' },
  { value: 'heatmap', label: 'Heatmap' },
  { value: 'mutasyabihat', label: 'Mutasyabihat' },
] as const;

const ARABIC_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

function toArabicNumerals(n: number): string {
  return String(Math.trunc(n)).replace(/\d/g, (d) => ARABIC_DIGITS[Number(d)] || d);
}

const JUZ_ARABIC_NAMES: Record<number, string> = {
  1: 'الجزء الأول',
  29: 'الجزء التاسع والعشرون',
  30: 'الجزء الثلاثون',
};

function formatArabicJuz(juzNumber?: number): string {
  if (!juzNumber) return 'الجزء الثلاثون';
  return JUZ_ARABIC_NAMES[juzNumber] || `الجزء ${toArabicNumerals(juzNumber)}`;
}

export function MushafExplorer({
  initialPage = 604,
  initialSubtab = 'page',
  items,
  isSaving,
  onEvaluatePage,
  onCompleteMutasyabihatDrill,
}: MushafExplorerProps) {
  const [subtab, setSubtab] = useState<'page' | 'heatmap' | 'mutasyabihat'>(initialSubtab);
  const [pageNumber, setPageNumber] = useState<number>(initialPage);
  const [pageInput, setPageInput] = useState<string>(String(initialPage));
  const [showPageJump, setShowPageJump] = useState(false);
  const [pageData, setPageData] = useState<{
    surahName: string;
    surahArabic: string;
    juzNumber: number;
    verses: AyahRecord[];
  } | null>(null);
  const [loadingPage, setLoadingPage] = useState(true);
  const [pageError, setPageError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [selectedSurahOnPage, setSelectedSurahOnPage] = useState<number | null>(null);
  const [blindMode, setBlindMode] = useState(false);
  const [revealedVerses, setRevealedVerses] = useState<Record<string, boolean>>({});
  const [flaggedAyat, setFlaggedAyat] = useState<number[]>([]);
  const [inspectedPage, setInspectedPage] = useState<number>(604);

  // Mutasyabihat state
  const [pairIdx, setPairIdx] = useState(0);
  const [drillOpen, setDrillOpen] = useState(false);
  const [drillAnswerNote, setDrillAnswerNote] = useState<{ ok: boolean; text: string } | null>(
    null
  );
  const [solvedDrillIds, setSolvedDrillIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setSubtab(initialSubtab);
  }, [initialSubtab]);

  useEffect(() => {
    setPageNumber(initialPage);
    setPageInput(String(initialPage));
  }, [initialPage]);

  useEffect(() => {
    let alive = true;
    setLoadingPage(true);
    setPageError(null);
    fetchMushafPage(pageNumber)
      .then((res) => {
        if (!alive) return;
        setPageData(res);
        setRevealedVerses({});
        const firstSurah = res.verses[0]?.surahNumber ?? null;
        setSelectedSurahOnPage(firstSurah);
        setLoadingPage(false);
      })
      .catch((err: unknown) => {
        if (!alive) return;
        setPageData(null);
        setSelectedSurahOnPage(null);
        setPageError(
          err instanceof Error
            ? err.message
            : `Halaman ${pageNumber} Mushaf gagal dimuat. Periksa koneksi internetmu.`
        );
        setLoadingPage(false);
      });
    return () => {
      alive = false;
    };
  }, [pageNumber, reloadNonce]);

  const surahsOnPage = useMemo(() => {
    if (!pageData) return [];
    const seen = new Set<number>();
    const list: { number: number; nameLatin: string; nameArabic: string }[] = [];
    for (const v of pageData.verses) {
      if (!seen.has(v.surahNumber)) {
        seen.add(v.surahNumber);
        const meta = SURAH_CATALOG.find((s) => s.number === v.surahNumber);
        list.push({
          number: v.surahNumber,
          nameLatin: meta?.nameLatin || `Surah ${v.surahNumber}`,
          nameArabic: meta?.nameArabic || '',
        });
      }
    }
    return list;
  }, [pageData]);

  const targetSurahNumber = selectedSurahOnPage ?? surahsOnPage[0]?.number ?? null;

  const existingPageItem = useMemo(() => {
    if (targetSurahNumber === null) {
      return items.find((i) => i.pageNumber === pageNumber);
    }
    return items.find(
      (i) => i.pageNumber === pageNumber && i.surahNumber === targetSurahNumber
    );
  }, [items, pageNumber, targetSurahNumber]);

  useEffect(() => {
    setFlaggedAyat(existingPageItem?.flaggedAyat || []);
  }, [existingPageItem, pageNumber, targetSurahNumber]);

  function jumpToPage(nextPage: number) {
    const clamped = Math.max(1, Math.min(604, nextPage));
    setPageNumber(clamped);
    setPageInput(String(clamped));
  }

  function handleVerseClick(v: AyahRecord) {
    const key = `${v.surahNumber}_${v.ayahNumber}`;
    if (blindMode) {
      setRevealedVerses((prev) => ({ ...prev, [key]: !prev[key] }));
      return;
    }

    if (targetSurahNumber !== null && v.surahNumber !== targetSurahNumber) {
      setSelectedSurahOnPage(v.surahNumber);
      return;
    }

    setFlaggedAyat((prev) => {
      if (prev.includes(v.ayahNumber)) {
        return prev.filter((n) => n !== v.ayahNumber);
      }
      if (prev.length >= 10) return prev;
      return [...prev, Math.trunc(v.ayahNumber)];
    });
  }

  async function submitPageGrade(grade: 1 | 2 | 3) {
    if (!pageData || pageError || pageData.verses.length === 0 || targetSurahNumber === null) {
      return;
    }
    const surahVerses = pageData.verses.filter((v) => v.surahNumber === targetSurahNumber);
    const activeVerses = surahVerses.length > 0 ? surahVerses : pageData.verses;
    const first = activeVerses[0];
    const last = activeVerses[activeVerses.length - 1];
    const targetSurahMeta = surahsOnPage.find((s) => s.number === targetSurahNumber);

    await onEvaluatePage({
      pageNumber,
      juzNumber: first.juzNumber || pageData.juzNumber,
      surahNumber: targetSurahNumber,
      surahName: targetSurahMeta?.nameLatin || pageData.surahName,
      ayahRange: `${first.ayahNumber}-${last.ayahNumber}`,
      grade,
      flaggedAyat,
      existingItem: existingPageItem,
    });
  }

  const pageItemsMap = useMemo(() => {
    const map = new Map<number, MemorizationItemDoc[]>();
    for (const it of items) {
      const group = map.get(it.pageNumber);
      if (group) {
        group.push(it);
      } else {
        map.set(it.pageNumber, [it]);
      }
    }
    return map;
  }, [items]);

  const inspectedItems = pageItemsMap.get(inspectedPage) || [];
  const currentPair = MUTASYABIHAT_PAIRS[pairIdx % MUTASYABIHAT_PAIRS.length];
  const currentDrillSolved = Boolean(solvedDrillIds[currentPair.id]);
  const gradingDisabled = isSaving || loadingPage || Boolean(pageError) || !pageData;

  return (
    <section className="space-y-4 animate-view">
      {/* Concentric 3-Tab Switcher */}
      <SegmentedTabs options={MUSHAF_TABS} value={subtab} onChange={setSubtab} />

      {/* SUBVIEW 1: MUSHAF 604 PAGE MURAJA'AH */}
      {subtab === 'page' && (
        <div className="space-y-4">
          {/* Calm 2-part header matching prototype */}
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setShowPageJump((v) => !v)}
                  className="text-sm font-semibold tnum cursor-pointer text-left"
                  title="Ketuk untuk lompat halaman 1–604"
                >
                  Halaman {pageNumber} • Juz {pageData?.juzNumber ?? 30}
                </button>
                <button
                  type="button"
                  disabled={pageNumber <= 1}
                  onClick={() => jumpToPage(pageNumber - 1)}
                  className="px-1.5 py-0.5 rounded-[6px] text-xs font-semibold disabled:opacity-35 cursor-pointer"
                  style={{
                    backgroundColor: 'var(--color-bg-subtle)',
                    color: 'var(--color-text-secondary)',
                  }}
                  aria-label="Halaman sebelumnya"
                >
                  ‹
                </button>
                <button
                  type="button"
                  disabled={pageNumber >= 604}
                  onClick={() => jumpToPage(pageNumber + 1)}
                  className="px-1.5 py-0.5 rounded-[6px] text-xs font-semibold disabled:opacity-35 cursor-pointer"
                  style={{
                    backgroundColor: 'var(--color-bg-subtle)',
                    color: 'var(--color-text-secondary)',
                  }}
                  aria-label="Halaman berikutnya"
                >
                  ›
                </button>
              </div>
              <p className="text-xs truncate" style={{ color: 'var(--color-text-tertiary)' }}>
                Ketuk ayat untuk membuka atau menandai titik rawan
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                setBlindMode((b) => !b);
                setRevealedVerses({});
              }}
              className="m-btn m-btn-secondary px-3 py-1.5 rounded-[10px] text-xs font-semibold border flex items-center gap-1.5 shrink-0"
              style={{
                backgroundColor: blindMode
                  ? 'var(--color-accent-subtle)'
                  : 'var(--color-bg-surface)',
                borderColor: blindMode ? 'transparent' : 'var(--color-border-subtle)',
                color: blindMode ? 'var(--color-accent-text)' : 'var(--color-text-primary)',
              }}
            >
              {blindMode ? <IconEye size={14} /> : <IconEyeOff size={14} />}
              <span>{blindMode ? 'Buka Semua' : 'Tutup Ayat'}</span>
            </button>
          </div>

          {/* Optional page jump input revealed only on tap */}
          {showPageJump && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const parsed = parseInt(pageInput, 10);
                if (!Number.isNaN(parsed)) {
                  jumpToPage(parsed);
                  setShowPageJump(false);
                }
              }}
              className="p-2.5 rounded-[12px] border flex items-center justify-between gap-2 text-xs"
              style={{
                backgroundColor: 'var(--color-bg-surface)',
                borderColor: 'var(--color-border-subtle)',
              }}
            >
              <span style={{ color: 'var(--color-text-secondary)' }}>Lompat ke Halaman (1–604):</span>
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  min={1}
                  max={604}
                  value={pageInput}
                  onChange={(e) => setPageInput(e.target.value)}
                  className="w-16 text-xs font-semibold tnum text-center px-2 py-1 rounded-[8px] border outline-none"
                  style={{
                    backgroundColor: 'var(--color-bg-subtle)',
                    borderColor: 'var(--color-border-subtle)',
                    color: 'var(--color-text-primary)',
                  }}
                />
                <button
                  type="submit"
                  className="m-btn px-2.5 py-1 rounded-[8px] font-semibold text-white"
                  style={{ backgroundColor: 'var(--color-accent-solid)' }}
                >
                  Buka
                </button>
              </div>
            </form>
          )}

          {/* MUSHAF MADINAH CARD matching prototype Arabic running header */}
          <div
            className="m-card p-5 space-y-3"
            style={{ backgroundColor: 'var(--color-bg-mushaf)' }}
          >
            <div
              className="flex items-center justify-between text-xs pb-2.5 border-b"
              style={{
                borderColor: 'var(--color-border-subtle)',
                color: 'var(--color-text-tertiary)',
              }}
            >
              <span>{formatArabicJuz(pageData?.juzNumber)}</span>
              <span className="font-medium" style={{ color: 'var(--color-text-secondary)' }}>
                {pageError ? 'Offline' : pageData?.surahArabic || pageData?.surahName || 'Memuat…'}
              </span>
              <span className="tnum">{toArabicNumerals(pageNumber)}</span>
            </div>

            {!loadingPage && !pageError && surahsOnPage.length > 1 && (
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <span style={{ color: 'var(--color-text-tertiary)' }}>Fokus evaluasi:</span>
                {surahsOnPage.map((s) => {
                  const active = s.number === targetSurahNumber;
                  return (
                    <button
                      key={s.number}
                      type="button"
                      onClick={() => setSelectedSurahOnPage(s.number)}
                      className="m-btn px-2.5 py-0.5 rounded-[8px] font-medium"
                      style={{
                        backgroundColor: active
                          ? 'var(--color-accent-subtle)'
                          : 'var(--color-bg-surface)',
                        color: active
                          ? 'var(--color-accent-text)'
                          : 'var(--color-text-secondary)',
                      }}
                    >
                      {s.nameLatin}
                    </button>
                  );
                })}
              </div>
            )}

            {loadingPage ? (
              <div
                className="py-10 text-center text-xs"
                style={{ color: 'var(--color-text-tertiary)' }}
              >
                Memuat Halaman {pageNumber} Mushaf Madinah…
              </div>
            ) : pageError || !pageData ? (
              <div className="py-8 text-center space-y-3">
                <p className="text-xs leading-relaxed" style={{ color: 'var(--color-coral-text)' }}>
                  {pageError || `Halaman ${pageNumber} belum tersedia.`}
                </p>
                <div className="flex items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => setReloadNonce((n) => n + 1)}
                    className="m-btn m-btn-secondary px-3.5 py-1.5 rounded-[10px] text-xs font-semibold border"
                    style={{ borderColor: 'var(--color-border-subtle)' }}
                  >
                    Coba Muat Ulang
                  </button>
                  {pageNumber !== 604 && (
                    <button
                      type="button"
                      onClick={() => jumpToPage(604)}
                      className="m-btn px-3.5 py-1.5 rounded-[10px] text-xs font-semibold"
                      style={{
                        backgroundColor: 'var(--color-accent-subtle)',
                        color: 'var(--color-accent-text)',
                      }}
                    >
                      Buka Hal. 604 (Offline)
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div dir="rtl" className="space-y-1.5">
                {pageData.verses.map((v) => {
                  const key = `${v.surahNumber}_${v.ayahNumber}`;
                  const hidden = blindMode && !revealedVerses[key];
                  const isTargetSurah = v.surahNumber === targetSurahNumber;
                  const isFlagged = isTargetSurah && flaggedAyat.includes(v.ayahNumber);
                  const surahAr =
                    surahsOnPage.find((s) => s.number === v.surahNumber)?.nameArabic ||
                    `Ayat ${v.ayahNumber}`;

                  if (hidden) {
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => handleVerseClick(v)}
                        className="m-btn w-full py-2.5 px-3.5 rounded-[10px] border border-dashed flex items-center justify-between text-xs font-sans font-medium"
                        style={{
                          backgroundColor: 'var(--color-bg-surface)',
                          borderColor: 'var(--color-border-strong)',
                          color: 'var(--color-text-secondary)',
                        }}
                      >
                        <span>Ketuk untuk intip ayat</span>
                        <span>
                          {surahAr} • {toArabicNumerals(v.ayahNumber)}
                        </span>
                      </button>
                    );
                  }

                  return (
                    <div
                      key={key}
                      onClick={() => handleVerseClick(v)}
                      className="cursor-pointer px-3 py-2 rounded-[10px] flex items-center justify-between gap-2 transition"
                      style={{
                        backgroundColor: isFlagged ? 'var(--color-coral-subtle)' : 'transparent',
                        opacity: isTargetSurah ? 1 : 0.72,
                      }}
                    >
                      <span className="font-quran text-2xl">
                        {v.textUthmani}{' '}
                        <span
                          className="text-base tnum"
                          style={{ color: 'var(--color-text-tertiary)' }}
                        >
                          ﴿{toArabicNumerals(v.ayahNumber)}﴾
                        </span>
                      </span>
                      <span
                        className="text-xs font-sans font-medium px-2 py-0.5 rounded-[6px] shrink-0"
                        style={{
                          color: isFlagged
                            ? 'var(--color-coral-text)'
                            : 'var(--color-text-tertiary)',
                        }}
                      >
                        {!isTargetSurah ? 'Pilih' : isFlagged ? 'Rawan' : 'Tandai'}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Clean SRS Evaluation: Neutral peers + 1 Primary Solid Emerald */}
          <div className="m-card p-4 space-y-2.5">
            <p
              className="text-xs font-medium text-center"
              style={{ color: 'var(--color-text-tertiary)' }}
            >
              Hasil Evaluasi Muraja’ah Halaman {pageNumber}
              {surahsOnPage.length > 1 && targetSurahNumber !== null
                ? ` • ${surahsOnPage.find((s) => s.number === targetSurahNumber)?.nameLatin || ''}`
                : ''}
            </p>
            <div className="grid grid-cols-3 gap-2 text-xs font-semibold tnum">
              <button
                type="button"
                disabled={gradingDisabled}
                onClick={() => submitPageGrade(1)}
                className="m-btn m-btn-secondary py-2.5 rounded-[12px] border disabled:opacity-45"
                style={{
                  borderColor: 'var(--color-border-subtle)',
                  color: 'var(--color-coral-text)',
                }}
              >
                Terbata (1h)
              </button>
              <button
                type="button"
                disabled={gradingDisabled}
                onClick={() => submitPageGrade(2)}
                className="m-btn m-btn-secondary py-2.5 rounded-[12px] border disabled:opacity-45"
                style={{
                  borderColor: 'var(--color-border-subtle)',
                  color: 'var(--color-text-primary)',
                }}
              >
                Lancar (4h)
              </button>
              <button
                type="button"
                disabled={gradingDisabled}
                onClick={() => submitPageGrade(3)}
                className="m-btn m-btn-primary py-2.5 rounded-[12px] text-white disabled:opacity-45"
                style={{ backgroundColor: 'var(--color-accent-solid)' }}
              >
                Mutqin (14h)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SUBVIEW 2: HEATMAP 604 */}
      {subtab === 'heatmap' && (
        <div className="m-card p-5 space-y-4">
          <div>
            <h2 className="text-sm font-semibold">Peta Kemutqinan Juz 30</h2>
            <p className="text-xs tnum mt-0.5" style={{ color: 'var(--color-text-tertiary)' }}>
              Halaman 582–604 Mushaf Madinah
            </p>
          </div>

          <div className="grid grid-cols-6 gap-2 tnum">
            {Array.from({ length: 23 }, (_, idx) => 582 + idx).map((p) => {
              const recs = pageItemsMap.get(p);
              let bg = 'var(--color-bg-subtle)';
              let col = 'var(--color-text-tertiary)';
              if (recs && recs.length > 0) {
                const hasRawan = recs.some(
                  (r) => r.fluencyScore === 1 || r.flaggedAyat.length > 0
                );
                const hasSabqi = recs.some((r) => r.fortressStage === 'sabqi');
                if (hasRawan) {
                  bg = 'var(--color-coral-subtle)';
                  col = 'var(--color-coral-text)';
                } else if (hasSabqi) {
                  bg = 'var(--color-amber-subtle)';
                  col = 'var(--color-amber-text)';
                } else {
                  bg = 'var(--color-accent-subtle)';
                  col = 'var(--color-accent-text)';
                }
              }

              return (
                <button
                  key={p}
                  type="button"
                  onClick={() => setInspectedPage(p)}
                  className="m-btn py-2 rounded-[8px] text-xs font-semibold"
                  style={{
                    backgroundColor: bg,
                    color: col,
                    outline:
                      inspectedPage === p ? '2px solid var(--color-accent-solid)' : 'none',
                  }}
                >
                  {p}
                </button>
              );
            })}
          </div>

          {/* Non-Juz 30 tracked pages if any */}
          {items.some((i) => i.pageNumber < 582) && (
            <div className="space-y-1.5 pt-2 border-t" style={{ borderColor: 'var(--color-border-subtle)' }}>
              <p className="text-xs font-medium" style={{ color: 'var(--color-text-tertiary)' }}>
                Halaman Juz Lainnya:
              </p>
              <div className="flex flex-wrap gap-1.5 tnum">
                {items
                  .filter((i) => i.pageNumber < 582)
                  .map((i) => (
                    <button
                      key={i.id}
                      type="button"
                      onClick={() => setInspectedPage(i.pageNumber)}
                      className="m-btn px-2.5 py-1 rounded-[8px] text-xs font-semibold"
                      style={{
                        backgroundColor:
                          i.fluencyScore === 1 || i.flaggedAyat.length > 0
                            ? 'var(--color-coral-subtle)'
                            : 'var(--color-accent-subtle)',
                        color:
                          i.fluencyScore === 1 || i.flaggedAyat.length > 0
                            ? 'var(--color-coral-text)'
                            : 'var(--color-accent-text)',
                      }}
                    >
                      Hal. {i.pageNumber} ({i.surahName})
                    </button>
                  ))}
              </div>
            </div>
          )}

          <div
            className="flex items-center justify-between text-xs pt-3 border-t"
            style={{
              borderColor: 'var(--color-border-subtle)',
              color: 'var(--color-text-tertiary)',
            }}
          >
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-[4px] bg-[#10B981]" />
              Mutqin
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-[4px] bg-[#F59E0B]" />
              Sabqi
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-[4px] bg-[#FF6B6B]" />
              Rawan
            </span>
          </div>

          <div
            className="p-3.5 rounded-[12px] text-xs space-y-1.5"
            style={{ backgroundColor: 'var(--color-bg-subtle)' }}
          >
            <div className="flex items-center justify-between">
              <p className="font-semibold tnum">Halaman {inspectedPage} Mushaf Madinah</p>
              <button
                type="button"
                onClick={() => {
                  jumpToPage(inspectedPage);
                  setSubtab('page');
                }}
                className="font-semibold cursor-pointer"
                style={{ color: 'var(--color-accent-text)' }}
              >
                Buka →
              </button>
            </div>
            {inspectedItems.length > 0 ? (
              <div className="space-y-1">
                {inspectedItems.map((rec) => (
                  <p key={rec.id} style={{ color: 'var(--color-text-secondary)', lineHeight: 1.5 }}>
                    <strong>{rec.surahName}</strong> ({rec.ayahRange}) • Tahap{' '}
                    <strong className="uppercase">{rec.fortressStage}</strong> • Jadwal ulang{' '}
                    {rec.nextReviewDate}.
                    {rec.flaggedAyat.length > 0 && ` Ayat rawan: ${rec.flaggedAyat.join(', ')}.`}
                  </p>
                ))}
              </div>
            ) : (
              <p style={{ color: 'var(--color-text-secondary)', lineHeight: 1.5 }}>
                Belum tercatat di antrean muraja’ah. Buka halaman untuk mulai menguji dan
                memasukkannya ke jadwal Sabqi/Manzil.
              </p>
            )}
          </div>
        </div>
      )}

      {/* SUBVIEW 3: MUTASYABIHAT DETECTOR matching prototype */}
      {subtab === 'mutasyabihat' && (
        <div className="m-card p-5 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span
                className="text-xs font-medium px-2 py-0.5 rounded-[6px]"
                style={{
                  backgroundColor: 'var(--color-coral-subtle)',
                  color: 'var(--color-coral-text)',
                }}
              >
                Pasangan Ayat Mirip
              </span>
              <h2 className="text-sm font-semibold mt-2">{currentPair.title}</h2>
            </div>
            <button
              type="button"
              onClick={() => {
                setPairIdx((i) => i + 1);
                setDrillOpen(false);
                setDrillAnswerNote(null);
              }}
              className="m-btn px-2.5 py-1 rounded-[8px] text-xs font-medium shrink-0 tnum"
              style={{
                backgroundColor: 'var(--color-bg-subtle)',
                color: 'var(--color-text-secondary)',
              }}
            >
              {(pairIdx % MUTASYABIHAT_PAIRS.length) + 1}/{MUTASYABIHAT_PAIRS.length} ›
            </button>
          </div>

          <div className="space-y-2.5">
            <div
              className="p-4 rounded-[12px] border space-y-1.5"
              style={{
                backgroundColor: 'var(--color-bg-mushaf)',
                borderColor: 'var(--color-border-subtle)',
              }}
            >
              <div
                className="flex justify-between text-xs tnum"
                style={{ color: 'var(--color-text-tertiary)' }}
              >
                <span className="font-semibold" style={{ color: 'var(--color-accent-text)' }}>
                  {currentPair.leftRef}
                </span>
                <span>Hal. {currentPair.leftPage}</span>
              </div>
              <p dir="rtl" className="font-quran text-2xl text-right">
                {currentPair.leftPrefixAr}{' '}
                <span
                  className="px-1.5 py-0.5 rounded-[6px]"
                  style={{
                    backgroundColor: 'var(--color-accent-subtle)',
                    color: 'var(--color-accent-text)',
                  }}
                >
                  {currentPair.leftHighlightAr}
                </span>
              </p>
            </div>

            <div
              className="p-4 rounded-[12px] border space-y-1.5"
              style={{
                backgroundColor: 'var(--color-bg-mushaf)',
                borderColor: 'var(--color-border-subtle)',
              }}
            >
              <div
                className="flex justify-between text-xs tnum"
                style={{ color: 'var(--color-text-tertiary)' }}
              >
                <span className="font-semibold" style={{ color: 'var(--color-coral-text)' }}>
                  {currentPair.rightRef}
                </span>
                <span>Hal. {currentPair.rightPage}</span>
              </div>
              <p dir="rtl" className="font-quran text-2xl text-right">
                {currentPair.rightPrefixAr}{' '}
                <span
                  className="px-1.5 py-0.5 rounded-[6px]"
                  style={{
                    backgroundColor: 'var(--color-coral-subtle)',
                    color: 'var(--color-coral-text)',
                  }}
                >
                  {currentPair.rightHighlightAr}
                </span>
              </p>
            </div>
          </div>

          <p
            className="text-xs leading-relaxed p-3 rounded-[12px]"
            style={{
              backgroundColor: 'var(--color-bg-subtle)',
              color: 'var(--color-text-secondary)',
            }}
          >
            <strong>Kunci Ingatan:</strong> {currentPair.pondokKey}
          </p>

          {!drillOpen ? (
            <button
              type="button"
              onClick={() => setDrillOpen(true)}
              className="m-btn m-btn-primary w-full py-3 rounded-[12px] text-xs font-semibold text-white"
              style={{ backgroundColor: 'var(--color-accent-solid)' }}
            >
              Mulai Drill Pasangan Ini
            </button>
          ) : (
            <div
              className="pt-3 border-t space-y-2.5 animate-view"
              style={{ borderColor: 'var(--color-border-subtle)' }}
            >
              <p className="text-xs font-semibold">{currentPair.drillQuestion}</p>
              <p dir="rtl" className="font-quran text-xl text-right">
                {currentPair.drillPromptAr}
              </p>
              <div className="space-y-2">
                {currentPair.drillOptions.map((opt, idx) => (
                  <button
                    key={idx}
                    type="button"
                    disabled={isSaving || currentDrillSolved}
                    onClick={async () => {
                      if (currentDrillSolved || isSaving) return;
                      setDrillAnswerNote({ ok: opt.isCorrect, text: opt.note });
                      if (opt.isCorrect) {
                        setSolvedDrillIds((prev) => ({ ...prev, [currentPair.id]: true }));
                        await onCompleteMutasyabihatDrill(currentPair.title);
                      }
                    }}
                    className="m-btn m-btn-secondary w-full p-3 rounded-[12px] border text-right font-quran text-2xl disabled:opacity-60"
                    style={{
                      backgroundColor: 'var(--color-bg-surface)',
                      borderColor: 'var(--color-border-subtle)',
                    }}
                  >
                    {opt.labelAr}
                  </button>
                ))}
              </div>

              {drillAnswerNote && (
                <div
                  className="px-3 py-2.5 rounded-[10px] text-xs font-medium"
                  style={{
                    backgroundColor: drillAnswerNote.ok
                      ? 'var(--color-accent-subtle)'
                      : 'var(--color-coral-subtle)',
                    color: drillAnswerNote.ok
                      ? 'var(--color-accent-text)'
                      : 'var(--color-coral-text)',
                  }}
                >
                  {drillAnswerNote.text}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
