import React, { useEffect, useMemo, useRef, useState } from 'react';
import { MUTASYABIHAT_PAIRS, SURAH_CATALOG, type AyahRecord } from '../data/quranCatalog';
import { fetchMushafPage } from '../services/quranApi';
import type { MemorizationItemDoc } from '../lib/bentengEngine';
import { IconCheck, IconEye, IconEyeOff } from './MutqinIcons';
import { AyahEndMark, toArabicNum } from './QuranEndMarks';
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
  { value: 'page', label: 'Halaman' },
  { value: 'heatmap', label: 'Peta 604' },
  { value: 'mutasyabihat', label: 'Ayat Mirip' },
] as const;

const SUBTAB_ORDER = ['page', 'heatmap', 'mutasyabihat'] as const;

const JUZ_ARABIC_NAMES: Record<number, string> = {
  1: 'الجزء الأول',
  29: 'الجزء التاسع والعشرون',
  30: 'الجزء الثلاثون',
};

function formatArabicJuz(juzNumber?: number): string {
  if (!juzNumber) return 'الجزء الثلاثون';
  return JUZ_ARABIC_NAMES[juzNumber] || `الجزء ${toArabicNum(juzNumber)}`;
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
  const [subAnim, setSubAnim] = useState<'r' | 'l' | null>(null);
  const [pageNumber, setPageNumber] = useState<number>(initialPage);
  const [pageInput, setPageInput] = useState<string>(String(initialPage));
  const [showPageJump, setShowPageJump] = useState(false);
  const pageJumpRef = useRef<HTMLDivElement | null>(null);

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
  const [blindStaggerKey, setBlindStaggerKey] = useState(0);
  const [revealedVerses, setRevealedVerses] = useState<Record<string, boolean>>({});
  const [lastTappedKey, setLastTappedKey] = useState<string | null>(null);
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

  // Dismiss page jump popover on outside tap or Escape
  useEffect(() => {
    if (!showPageJump) return;
    const onPointerDown = (e: PointerEvent) => {
      if (pageJumpRef.current && !pageJumpRef.current.contains(e.target as Node)) {
        setShowPageJump(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowPageJump(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [showPageJump]);

  useEffect(() => {
    let alive = true;
    setLoadingPage(true);
    setPageError(null);
    fetchMushafPage(pageNumber)
      .then((res) => {
        if (!alive) return;
        setPageData(res);
        setRevealedVerses({});
        setLastTappedKey(null);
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

  function handleSubtabChange(next: 'page' | 'heatmap' | 'mutasyabihat') {
    if (next === subtab) return;
    const prevIdx = SUBTAB_ORDER.indexOf(subtab);
    const nextIdx = SUBTAB_ORDER.indexOf(next);
    setSubAnim(nextIdx > prevIdx ? 'r' : 'l');
    setSubtab(next);
  }

  function jumpToPage(nextPage: number) {
    const clamped = Math.max(1, Math.min(604, nextPage));
    setPageNumber(clamped);
    setPageInput(String(clamped));
  }

  function handleVerseClick(v: AyahRecord) {
    const key = `${v.surahNumber}_${v.ayahNumber}`;
    setLastTappedKey(key);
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
    <section className="space-y-4 v3-enter">
      <SegmentedTabs
        options={MUSHAF_TABS}
        value={subtab}
        onChange={handleSubtabChange}
        variant="ink"
      />

      {/* SUBVIEW 1: MUSHAF CROWN FOLIO */}
      {subtab === 'page' && (
        <div
          key="mushaf-page"
          className={`space-y-4 ${
            subAnim === 'r' ? 'anim-slide-r' : subAnim === 'l' ? 'anim-slide-l' : ''
          }`}
        >
          <div className="space-y-2" ref={pageJumpRef}>
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setShowPageJump((v) => !v)}
                    className="text-sm font-bold tnum cursor-pointer text-left tracking-[-0.015em]"
                    title="Ketuk untuk lompat halaman 1–604"
                  >
                    Halaman {pageNumber} · Juz {pageData?.juzNumber ?? 30}
                  </button>
                  <button
                    type="button"
                    disabled={pageNumber <= 1}
                    onClick={() => jumpToPage(pageNumber - 1)}
                    className="btn-base w-6 h-6 rounded-full text-xs font-semibold flex items-center justify-center"
                    style={{
                      backgroundColor: 'var(--bg-subtle)',
                      color: 'var(--text-secondary)',
                    }}
                    aria-label="Halaman sebelumnya"
                  >
                    ‹
                  </button>
                  <button
                    type="button"
                    disabled={pageNumber >= 604}
                    onClick={() => jumpToPage(pageNumber + 1)}
                    className="btn-base w-6 h-6 rounded-full text-xs font-semibold flex items-center justify-center"
                    style={{
                      backgroundColor: 'var(--bg-subtle)',
                      color: 'var(--text-secondary)',
                    }}
                    aria-label="Halaman berikutnya"
                  >
                    ›
                  </button>
                </div>
                <p className="text-xs truncate mt-0.5" style={{ color: 'var(--text-muted)' }}>
                  Ketuk ayat untuk membuka atau menandai titik rawan
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  setBlindMode((b) => !b);
                  setBlindStaggerKey((k) => k + 1);
                  setRevealedVerses({});
                  setLastTappedKey(null);
                }}
                className="btn-base btn-secondary px-3 h-9 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap"
                style={{
                  backgroundColor: blindMode ? 'var(--accent-tint)' : 'var(--bg-surface)',
                  borderColor: blindMode ? 'transparent' : 'var(--border-control)',
                  color: blindMode ? 'var(--accent-fg)' : 'var(--text-primary)',
                }}
              >
                <span className="icon-morph-stack w-3.5 h-3.5 shrink-0">
                  <span className="icon-morph-layer" data-shown={!blindMode ? 'true' : 'false'}>
                    <IconEyeOff size={14} />
                  </span>
                  <span className="icon-morph-layer" data-shown={blindMode ? 'true' : 'false'}>
                    <IconEye size={14} />
                  </span>
                </span>
                <span>{blindMode ? 'Buka Semua' : 'Tutup Ayat'}</span>
              </button>
            </div>

            {/* Collapsible Page Jump Bar */}
            <div className="collapse-grid" data-open={showPageJump ? 'true' : 'false'}>
              <div className="collapse-inner">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const parsed = parseInt(pageInput, 10);
                    if (!Number.isNaN(parsed)) {
                      jumpToPage(parsed);
                      setShowPageJump(false);
                    }
                  }}
                  className="p-2.5 rounded-[16px] border flex items-center justify-between gap-2 text-xs"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-control)',
                  }}
                >
                  <span style={{ color: 'var(--text-secondary)' }}>Lompat Halaman (1–604):</span>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min={1}
                      max={604}
                      value={pageInput}
                      onChange={(e) => setPageInput(e.target.value)}
                      className="w-16 text-xs font-semibold tnum text-center px-2 py-1 rounded-full border outline-none"
                      style={{
                        backgroundColor: 'var(--bg-subtle)',
                        borderColor: 'var(--border-hairline)',
                        color: 'var(--text-primary)',
                      }}
                    />
                    <button
                      type="submit"
                      className="btn-base btn-primary px-3 py-1 rounded-full text-xs font-semibold"
                    >
                      Buka
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>

          {/* ARCHED MUSHAF CROWN FOLIO */}
          <div className="card-mushaf-crown p-5 space-y-3">
            <div
              className="flex items-center justify-between text-xs pb-2.5 border-b"
              style={{
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-muted)',
              }}
            >
              <span>{formatArabicJuz(pageData?.juzNumber)}</span>
              <span className="font-medium" style={{ color: 'var(--text-secondary)' }}>
                {pageError ? 'Offline' : pageData?.surahArabic || pageData?.surahName || 'Memuat…'}
              </span>
              <span className="tnum">{toArabicNum(pageNumber)}</span>
            </div>

            {!loadingPage && !pageError && surahsOnPage.length > 1 && (
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <span style={{ color: 'var(--text-muted)' }}>Fokus evaluasi:</span>
                {surahsOnPage.map((s) => {
                  const active = s.number === targetSurahNumber;
                  return (
                    <button
                      key={s.number}
                      type="button"
                      onClick={() => setSelectedSurahOnPage(s.number)}
                      className="btn-base px-2.5 py-0.5 rounded-full font-semibold"
                      style={{
                        backgroundColor: active ? 'var(--accent-tint)' : 'var(--bg-surface)',
                        color: active ? 'var(--accent-fg)' : 'var(--text-secondary)',
                      }}
                    >
                      {s.nameLatin}
                    </button>
                  );
                })}
              </div>
            )}

            {loadingPage ? (
              <div className="py-10 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
                Memuat Halaman {pageNumber} Mushaf…
              </div>
            ) : pageError || !pageData ? (
              <div className="py-8 text-center space-y-3">
                <p className="text-xs leading-relaxed" style={{ color: 'var(--rose-fg)' }}>
                  {pageError || `Halaman ${pageNumber} belum tersedia.`}
                </p>
                <div className="flex items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => setReloadNonce((n) => n + 1)}
                    className="btn-base btn-secondary px-4 h-9 rounded-full text-xs font-semibold"
                  >
                    Coba Muat Ulang
                  </button>
                  {pageNumber !== 604 && (
                    <button
                      type="button"
                      onClick={() => jumpToPage(604)}
                      className="btn-base px-4 h-9 rounded-full text-xs font-semibold"
                      style={{
                        backgroundColor: 'var(--accent-tint)',
                        color: 'var(--accent-fg)',
                      }}
                    >
                      Buka Hal. 604 (Offline)
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div dir="rtl" className="space-y-1.5">
                {pageData.verses.map((v, rowIdx) => {
                  const key = `${v.surahNumber}_${v.ayahNumber}`;
                  const hidden = blindMode && !revealedVerses[key];
                  const isTargetSurah = v.surahNumber === targetSurahNumber;
                  const isFlagged = isTargetSurah && flaggedAyat.includes(v.ayahNumber);
                  const surahInfo = surahsOnPage.find((s) => s.number === v.surahNumber);
                  const surahAr = surahInfo?.nameArabic || `Ayat ${v.ayahNumber}`;
                  const prevVerse = rowIdx > 0 ? pageData.verses[rowIdx - 1] : null;
                  const showSurahDivider =
                    prevVerse && prevVerse.surahNumber !== v.surahNumber;
                  const rowAnim =
                    blindStaggerKey > 0 && lastTappedKey === null
                      ? 'anim-curtain'
                      : key === lastTappedKey
                      ? 'anim-word-reveal'
                      : '';

                  return (
                    <React.Fragment key={`${key}_${blindStaggerKey}`}>
                      {showSurahDivider && (
                        <div
                          className="pt-2.5 pb-1 flex items-center gap-2 text-xs"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          <span
                            className="flex-1 border-t"
                            style={{ borderColor: 'var(--border-hairline)' }}
                          />
                          <span className="font-salam text-sm px-2">سُورَةُ {surahAr}</span>
                          <span
                            className="flex-1 border-t"
                            style={{ borderColor: 'var(--border-hairline)' }}
                          />
                        </div>
                      )}

                      {hidden ? (
                        <button
                          type="button"
                          onClick={() => handleVerseClick(v)}
                          className={`btn-base ${rowAnim} w-full py-2 px-3.5 rounded-full border border-dashed flex items-center justify-between gap-2 text-xs font-sans font-medium`}
                          style={{
                            backgroundColor: 'var(--bg-surface)',
                            borderColor: 'var(--border-control)',
                            color: 'var(--text-secondary)',
                            animationDelay:
                              rowAnim === 'anim-curtain' ? `${rowIdx * 28}ms` : undefined,
                          }}
                        >
                          <span className="inline-flex items-center gap-1.5">
                            <span
                              dir="rtl"
                              className="font-quran text-lg leading-none inline-block whitespace-nowrap"
                            >
                              <AyahEndMark surahNumber={v.surahNumber} ayahNumber={v.ayahNumber} />
                            </span>
                            <span>{surahAr}</span>
                          </span>
                          <span>Ketuk untuk intip</span>
                        </button>
                      ) : (
                        <div
                          onClick={() => handleVerseClick(v)}
                          className={`cursor-pointer ${rowAnim} px-3 py-1.5 rounded-[14px] flex items-center justify-between gap-2`}
                          style={{
                            backgroundColor: isFlagged ? 'var(--rose-tint)' : 'transparent',
                            opacity: isTargetSurah ? 1 : 0.72,
                            transitionProperty: 'background-color, opacity',
                            transitionDuration: '180ms',
                            transitionTimingFunction: 'ease-out',
                            animationDelay:
                              rowAnim === 'anim-curtain' ? `${rowIdx * 28}ms` : undefined,
                          }}
                        >
                          <span className="font-quran text-2xl leading-[2.05] flex-1 min-w-0 text-right">
                            {v.textUthmani}
                            <AyahEndMark surahNumber={v.surahNumber} ayahNumber={v.ayahNumber} />
                          </span>
                          <span
                            className="text-xs font-sans font-medium shrink-0"
                            style={{
                              color: isFlagged ? 'var(--rose-fg)' : 'var(--text-muted)',
                            }}
                          >
                            {!isTargetSurah ? 'Pilih' : isFlagged ? 'Perlu latih' : 'Tandai'}
                          </span>
                        </div>
                      )}
                    </React.Fragment>
                  );
                })}
              </div>
            )}
          </div>

          {/* SRS Evaluation Bar */}
          <div className="card-leaf p-4 space-y-2.5">
            <p className="text-xs font-medium text-center" style={{ color: 'var(--text-muted)' }}>
              Bagaimana kelancaran Halaman {pageNumber}
              {surahsOnPage.length > 1 && targetSurahNumber !== null
                ? ` · ${surahsOnPage.find((s) => s.number === targetSurahNumber)?.nameLatin || ''}`
                : ''}
              ?
            </p>
            <div className="grid grid-cols-3 gap-2 text-xs font-semibold tnum">
              <button
                type="button"
                disabled={gradingDisabled}
                onClick={() => submitPageGrade(1)}
                className="btn-base btn-secondary h-10 rounded-full"
                style={{ color: 'var(--rose-fg)' }}
              >
                Ulang (1h)
              </button>
              <button
                type="button"
                disabled={gradingDisabled}
                onClick={() => submitPageGrade(2)}
                className="btn-base btn-secondary h-10 rounded-full"
              >
                Lancar (4h)
              </button>
              <button
                type="button"
                disabled={gradingDisabled}
                onClick={() => submitPageGrade(3)}
                className="btn-base btn-primary h-10 rounded-full"
              >
                Mantap (14h)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SUBVIEW 2: HEATMAP 604 */}
      {subtab === 'heatmap' && (
        <div
          key="mushaf-heat"
          className={`card-leaf p-5 space-y-4 ${
            subAnim === 'r' ? 'anim-slide-r' : subAnim === 'l' ? 'anim-slide-l' : ''
          }`}
        >
          <div>
            <h2 className="text-sm font-bold tracking-[-0.015em]">Peta Kemantapan Juz 30</h2>
            <p className="text-xs tnum mt-0.5" style={{ color: 'var(--text-muted)' }}>
              Halaman 582–604 · Ketuk nomor halaman untuk detail
            </p>
          </div>

          <div className="grid grid-cols-6 gap-2 tnum">
            {Array.from({ length: 23 }, (_, idx) => 582 + idx).map((p) => {
              const recs = pageItemsMap.get(p);
              let bg = 'var(--bg-subtle)';
              let col = 'var(--text-muted)';
              if (recs && recs.length > 0) {
                const hasRawan = recs.some(
                  (r) => r.fluencyScore === 1 || r.flaggedAyat.length > 0
                );
                const hasSabqi = recs.some((r) => r.fortressStage === 'sabqi');
                if (hasRawan) {
                  bg = 'var(--rose-tint)';
                  col = 'var(--rose-fg)';
                } else if (hasSabqi) {
                  bg = 'var(--warm-tint)';
                  col = 'var(--warm-fg)';
                } else {
                  bg = 'var(--accent-tint)';
                  col = 'var(--accent-fg)';
                }
              }
              const sel = inspectedPage === p;
              return (
                <button
                  key={p}
                  type="button"
                  onClick={() => setInspectedPage(p)}
                  className="btn-base py-2 rounded-full text-xs font-semibold"
                  style={{
                    backgroundColor: bg,
                    color: col,
                    boxShadow: sel ? '0 0 0 2px currentColor' : 'none',
                    transform: sel ? 'scale(1.06)' : 'scale(1)',
                  }}
                >
                  {p}
                </button>
              );
            })}
          </div>

          {items.some((i) => i.pageNumber < 582) && (
            <div
              className="space-y-1.5 pt-2 border-t"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <p className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                Halaman Juz Lainnya:
              </p>
              <div className="flex flex-wrap gap-1.5 tnum">
                {items
                  .filter((i) => i.pageNumber < 582)
                  .map((i) => {
                    const weak = i.fluencyScore === 1 || i.flaggedAyat.length > 0;
                    return (
                      <button
                        key={i.id}
                        type="button"
                        onClick={() => setInspectedPage(i.pageNumber)}
                        className="btn-base px-3 py-1 rounded-full text-xs font-semibold"
                        style={{
                          backgroundColor: weak ? 'var(--rose-tint)' : 'var(--accent-tint)',
                          color: weak ? 'var(--rose-fg)' : 'var(--accent-fg)',
                        }}
                      >
                        Hal. {i.pageNumber} ({i.surahName})
                      </button>
                    );
                  })}
              </div>
            </div>
          )}

          <div
            className="flex items-center justify-between text-xs pt-3 border-t"
            style={{
              borderColor: 'var(--border-hairline)',
              color: 'var(--text-muted)',
            }}
          >
            <span className="inline-flex items-center gap-1.5">
              <span
                className="w-2.5 h-2.5 rounded-full"
                style={{ backgroundColor: 'var(--accent-dot)' }}
              />
              Mantap
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="w-2.5 h-2.5 rounded-full"
                style={{ backgroundColor: 'var(--warm-dot)' }}
              />
              Sabqi (Ulang)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="w-2.5 h-2.5 rounded-full"
                style={{ backgroundColor: 'var(--rose-dot)' }}
              />
              Perlu Latih
            </span>
          </div>

          <div
            key={inspectedPage}
            className="p-3.5 rounded-[16px] text-xs space-y-1.5 anim-text-swap"
            style={{ backgroundColor: 'var(--bg-subtle)' }}
          >
            <div className="flex items-center justify-between">
              <p className="font-bold tnum">Halaman {inspectedPage} · Mushaf 604</p>
              <button
                type="button"
                onClick={() => {
                  jumpToPage(inspectedPage);
                  handleSubtabChange('page');
                }}
                className="btn-base font-semibold"
                style={{ color: 'var(--accent-fg)' }}
              >
                Buka →
              </button>
            </div>
            {inspectedItems.length > 0 ? (
              <div className="space-y-1">
                {inspectedItems.map((rec) => (
                  <p
                    key={rec.id}
                    style={{ color: 'var(--text-secondary)', lineHeight: 1.5 }}
                  >
                    <strong>{rec.surahName}</strong> ({rec.ayahRange}) · Tahap{' '}
                    <strong className="uppercase">{rec.fortressStage}</strong> · Jadwal ulang{' '}
                    {rec.nextReviewDate}.
                    {rec.flaggedAyat.length > 0 &&
                      ` Ayat perlu latih: ${rec.flaggedAyat.join(', ')}.`}
                  </p>
                ))}
              </div>
            ) : (
              <p style={{ color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                Belum tercatat di jadwal mengulang. Buka halaman untuk mulai menguji dan
                memasukkannya ke jadwal Sabqi/Manzil.
              </p>
            )}
          </div>
        </div>
      )}

      {/* SUBVIEW 3: AYAT MIRIP (MUTASYABIHAT) */}
      {subtab === 'mutasyabihat' && (
        <div
          key="mushaf-muta"
          className={`card-leaf p-5 space-y-4 ${
            subAnim === 'r' ? 'anim-slide-r' : subAnim === 'l' ? 'anim-slide-l' : ''
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <span
                className="text-xs font-semibold px-2.5 py-0.5 rounded-full"
                style={{ backgroundColor: 'var(--rose-tint)', color: 'var(--rose-fg)' }}
              >
                Pasangan Ayat Mirip
              </span>
              <h2 className="text-sm font-bold mt-2 tracking-[-0.015em]">{currentPair.title}</h2>
            </div>
            <button
              type="button"
              onClick={() => {
                setPairIdx((i) => i + 1);
                setDrillOpen(false);
                setDrillAnswerNote(null);
              }}
              className="btn-base btn-secondary px-3 py-1 rounded-full text-xs font-semibold shrink-0 tnum"
            >
              {(pairIdx % MUTASYABIHAT_PAIRS.length) + 1}/{MUTASYABIHAT_PAIRS.length} ›
            </button>
          </div>

          <div className="space-y-2.5">
            {/* Verse A */}
            <div
              className="p-4 rounded-[18px] space-y-1.5"
              style={{
                backgroundColor: 'var(--bg-folio)',
                border: '1px solid var(--border-hairline)',
              }}
            >
              <div
                className="flex justify-between text-xs tnum"
                style={{ color: 'var(--text-muted)' }}
              >
                <span className="font-semibold" style={{ color: 'var(--accent-fg)' }}>
                  {currentPair.leftRef}
                </span>
                <span>Hal. {currentPair.leftPage}</span>
              </div>
              <p dir="rtl" className="font-quran text-2xl text-right leading-[2.2]">
                {currentPair.leftPrefixCleanAr}
                <AyahEndMark
                  surahNumber={currentPair.leftPrefixSurah}
                  ayahNumber={currentPair.leftPrefixAyah}
                />{' '}
                <span
                  className="px-2 py-0.5 rounded-[10px]"
                  style={{
                    backgroundColor: 'var(--accent-tint)',
                    color: 'var(--accent-fg)',
                    boxDecorationBreak: 'clone',
                    WebkitBoxDecorationBreak: 'clone',
                  }}
                >
                  {currentPair.leftHighlightCleanAr}
                  <AyahEndMark
                    surahNumber={currentPair.leftHighlightSurah}
                    ayahNumber={currentPair.leftHighlightAyah}
                  />
                </span>
              </p>
            </div>

            {/* Verse B */}
            <div
              className="p-4 rounded-[18px] space-y-1.5"
              style={{
                backgroundColor: 'var(--bg-folio)',
                border: '1px solid var(--border-hairline)',
              }}
            >
              <div
                className="flex justify-between text-xs tnum"
                style={{ color: 'var(--text-muted)' }}
              >
                <span className="font-semibold" style={{ color: 'var(--rose-fg)' }}>
                  {currentPair.rightRef}
                </span>
                <span>Hal. {currentPair.rightPage}</span>
              </div>
              <p dir="rtl" className="font-quran text-2xl text-right leading-[2.2]">
                {currentPair.rightPrefixCleanAr}
                {currentPair.rightPrefixSurah && currentPair.rightPrefixAyah && (
                  <AyahEndMark
                    surahNumber={currentPair.rightPrefixSurah}
                    ayahNumber={currentPair.rightPrefixAyah}
                  />
                )}{' '}
                <span
                  className="px-2 py-0.5 rounded-[10px]"
                  style={{
                    backgroundColor: 'var(--rose-tint)',
                    color: 'var(--rose-fg)',
                    boxDecorationBreak: 'clone',
                    WebkitBoxDecorationBreak: 'clone',
                  }}
                >
                  {currentPair.rightHighlightCleanAr}
                  <AyahEndMark
                    surahNumber={currentPair.rightHighlightSurah}
                    ayahNumber={currentPair.rightHighlightAyah}
                  />
                </span>
              </p>
            </div>
          </div>

          <p
            className="text-xs leading-relaxed p-3.5 rounded-[16px]"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              color: 'var(--text-secondary)',
            }}
          >
            <strong>Kunci Ingatan:</strong> {currentPair.pondokKey}
          </p>

          {!drillOpen ? (
            <button
              type="button"
              onClick={() => setDrillOpen(true)}
              className="btn-base btn-primary w-full h-10 rounded-full text-xs font-semibold"
            >
              Latih Pasangan Ini
            </button>
          ) : (
            <div
              className="pt-3 border-t space-y-3 anim-curtain"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <p className="text-xs font-semibold">{currentPair.drillQuestion}</p>
              <p
                dir="rtl"
                className="font-quran text-2xl text-center p-3 rounded-[16px]"
                style={{ backgroundColor: 'var(--bg-folio)' }}
              >
                {currentPair.drillPromptCleanAr}
                <AyahEndMark
                  surahNumber={currentPair.drillPromptSurah}
                  ayahNumber={currentPair.drillPromptAyah}
                />
              </p>
              <div className="space-y-2">
                {currentPair.drillOptions.map((opt, idx) => (
                  <button
                    key={idx}
                    type="button"
                    disabled={isSaving || currentDrillSolved}
                    onClick={async () => {
                      setDrillAnswerNote({ ok: opt.isCorrect, text: opt.note });
                      if (opt.isCorrect) {
                        setSolvedDrillIds((prev) => ({ ...prev, [currentPair.id]: true }));
                        await onCompleteMutasyabihatDrill(currentPair.title);
                      }
                    }}
                    className="btn-base btn-secondary tile-clause w-full py-3 px-4 flex items-center justify-between gap-3 text-right overflow-hidden"
                  >
                    <span
                      className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold shrink-0"
                      style={{
                        backgroundColor:
                          currentDrillSolved && opt.isCorrect
                            ? 'var(--btn-primary-bg)'
                            : 'var(--bg-subtle)',
                        color:
                          currentDrillSolved && opt.isCorrect
                            ? 'var(--btn-primary-fg)'
                            : 'var(--text-secondary)',
                      }}
                    >
                      {currentDrillSolved && opt.isCorrect ? (
                        <IconCheck size={12} strokeWidth={2.8} animateDraw />
                      ) : (
                        String.fromCharCode(65 + idx)
                      )}
                    </span>
                    <span dir="rtl" className="font-quran text-2xl flex-1 min-w-0 text-right">
                      {opt.cleanAr}
                      {opt.surahNumber && opt.ayahNumber && (
                        <AyahEndMark surahNumber={opt.surahNumber} ayahNumber={opt.ayahNumber} />
                      )}
                    </span>
                  </button>
                ))}
              </div>
              {drillAnswerNote && (
                <div
                  className="p-3 rounded-[14px] text-xs font-medium"
                  style={{
                    backgroundColor: drillAnswerNote.ok
                      ? 'var(--accent-tint)'
                      : 'var(--warm-tint)',
                    color: drillAnswerNote.ok ? 'var(--accent-fg)' : 'var(--warm-fg)',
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
