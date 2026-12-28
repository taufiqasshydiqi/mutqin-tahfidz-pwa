import React, { useEffect, useMemo, useState } from 'react';
import { SURAH_CATALOG } from '../data/quranCatalog';
import { fetchSurahVerses } from '../services/quranApi';
import {
  buildWholeVerseQuiz,
  extractSafeWaqfSegments,
  VERIFIED_WAQAF_PUZZLES,
  type WaqafPuzzleChallenge,
  type WholeVerseQuizQuestion,
} from '../lib/waqafPuzzle';
import { IconCheck } from './MutqinIcons';
import { AyahEndMark, splitTrailingWaqaf, WaqafBadge } from './QuranEndMarks';
import { SegmentedTabs } from './SegmentedTabs';

interface WaqafQuizViewProps {
  activeSurah: number;
  isSaving: boolean;
  onOpenGlossary: (key?: string) => void;
  onCompleteQuiz: (title: string, xpReward: number, badgeId?: string) => Promise<void>;
}

const QUIZ_MODES = [
  { value: 'waqaf', label: 'Susun Penggalan' },
  { value: 'utuh', label: 'Sambung Ayat Utuh' },
] as const;

export function WaqafQuizView({
  activeSurah,
  isSaving,
  onOpenGlossary,
  onCompleteQuiz,
}: WaqafQuizViewProps) {
  const [mode, setMode] = useState<'waqaf' | 'utuh'>('waqaf');
  const [modeAnim, setModeAnim] = useState<'r' | 'l' | null>(null);
  const [challengeIdx, setChallengeIdx] = useState(0);
  const [dynamicChallenges, setDynamicChallenges] = useState<WaqafPuzzleChallenge[]>([]);
  const [assembledIds, setAssembledIds] = useState<number[]>([]);
  const [justAddedId, setJustAddedId] = useState<number>(-1);
  const [shakeSegId, setShakeSegId] = useState<{ id: number; key: number } | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [rewardedWaqafIds, setRewardedWaqafIds] = useState<Record<string, boolean>>({});

  // Whole-verse mode state
  const [utuhSurah, setUtuhSurah] = useState<number>(activeSurah || 78);
  const [utuhQuestionIdx, setUtuhQuestionIdx] = useState(0);
  const [utuhQuiz, setUtuhQuiz] = useState<WholeVerseQuizQuestion | null>(null);
  const [utuhError, setUtuhError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [utuhFeedback, setUtuhFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [utuhSolvedIdx, setUtuhSolvedIdx] = useState<number | null>(null);
  const [shakeChoice, setShakeChoice] = useState<{ idx: number; key: number } | null>(null);

  useEffect(() => {
    let alive = true;
    setUtuhError(null);
    setUtuhSolvedIdx(null);
    fetchSurahVerses(utuhSurah)
      .then((verses) => {
        if (!alive) return;
        const meta =
          SURAH_CATALOG.find((s) => s.number === utuhSurah) ||
          SURAH_CATALOG.find((s) => s.number === 78)!;
        setUtuhQuiz(buildWholeVerseQuiz(verses, meta.nameLatin, utuhQuestionIdx));

        const extracted = verses
          .map((v) => extractSafeWaqfSegments(v, meta.nameLatin))
          .filter((x): x is WaqafPuzzleChallenge => Boolean(x))
          .slice(0, 3);
        setDynamicChallenges(extracted);
      })
      .catch((err: unknown) => {
        if (!alive) return;
        setUtuhQuiz(null);
        setDynamicChallenges([]);
        setUtuhError(
          err instanceof Error
            ? err.message
            : 'Gagal memuat teks surah untuk kuis. Periksa koneksi internetmu.'
        );
      });
    return () => {
      alive = false;
    };
  }, [utuhSurah, utuhQuestionIdx, reloadNonce]);

  const allWaqafChallenges = useMemo(
    () => [...VERIFIED_WAQAF_PUZZLES, ...dynamicChallenges],
    [dynamicChallenges]
  );

  const currentChallenge =
    allWaqafChallenges[challengeIdx % allWaqafChallenges.length] || VERIFIED_WAQAF_PUZZLES[0];

  const shuffledSegments = useMemo(() => {
    const list = [...currentChallenge.segments];
    return list.sort((a, b) => ((a.id * 7 + 3) % 5) - ((b.id * 7 + 3) % 5));
  }, [currentChallenge]);

  function handleModeChange(next: 'waqaf' | 'utuh') {
    if (next === mode) return;
    setModeAnim(next === 'utuh' ? 'r' : 'l');
    setMode(next);
  }

  async function handleTapSegment(segId: number) {
    if (isSaving || assembledIds.length >= currentChallenge.segments.length) return;
    const expectedId = assembledIds.length + 1;
    if (segId === expectedId) {
      const next = [...assembledIds, segId];
      setAssembledIds(next);
      setJustAddedId(segId);
      if (next.length === currentChallenge.segments.length) {
        const alreadyRewarded = Boolean(rewardedWaqafIds[currentChallenge.id]);
        if (alreadyRewarded) {
          setFeedback({
            ok: true,
            text: `Tepat sekali. Seluruh penggalan ${currentChallenge.reference} tersusun sesuai batas berhenti aman.`,
          });
          return;
        }
        setRewardedWaqafIds((prev) => ({ ...prev, [currentChallenge.id]: true }));
        setFeedback({
          ok: true,
          text: `Tepat sekali. ${currentChallenge.segments.length} penggalan tersusun sesuai batas berhenti aman (+35 XP).`,
        });
        await onCompleteQuiz(
          `Lulus Uji Penggalan ${currentChallenge.reference}`,
          35,
          'waqaf_jaga'
        );
      } else {
        setFeedback({
          ok: true,
          text: `Bagian ${segId} benar. Lanjutkan ke penggalan berikutnya.`,
        });
      }
    } else {
      setShakeSegId({ id: segId, key: Date.now() });
      setFeedback({
        ok: false,
        text: 'Belum urut — coba ingat kelanjutan makna kalimat sebelumnya.',
      });
    }
  }

  async function handleAnswerUtuh(idx: number, isCorrect: boolean, refLabel: string) {
    if (utuhSolvedIdx !== null || isSaving) return;
    if (isCorrect) {
      setUtuhSolvedIdx(idx);
      setUtuhFeedback({
        ok: true,
        text: `Benar. Lanjutan ayat utuh adalah ${refLabel} (+20 XP).`,
      });
      await onCompleteQuiz(`Sambung Ayat Utuh ${refLabel}`, 20);
    } else {
      setShakeChoice({ idx, key: Date.now() });
      setUtuhFeedback({
        ok: false,
        text: 'Hampir tepat — perhatikan perbedaan akhiran ayat yang mirip.',
      });
    }
  }

  const puzzleComplete = assembledIds.length === currentChallenge.segments.length;

  return (
    <section className="space-y-4 v3-enter">
      {/* Header (Clean — without redundant subtitle) */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
              Latihan Mengingat
            </p>
            <h1 className="text-lg font-bold tracking-[-0.02em] leading-tight">Uji Urutan Ayat</h1>
          </div>
          <button
            type="button"
            onClick={() => onOpenGlossary('waqaf')}
            className="btn-base px-2.5 py-1 rounded-full text-xs font-semibold shrink-0"
            style={{ backgroundColor: 'var(--accent-tint)', color: 'var(--accent-fg)' }}
          >
            Batas Aman ?
          </button>
        </div>

        <SegmentedTabs
          options={QUIZ_MODES}
          value={mode}
          onChange={handleModeChange}
          variant="ink"
        />
      </div>

      {/* PANEL 1: SUSUN PENGGALAN (Ticket-Stub Drop Zone + Multi-Line Safe Tiles) */}
      {mode === 'waqaf' ? (
        <div
          key="panel-waqaf"
          className={`space-y-3.5 ${
            modeAnim === 'l' ? 'anim-slide-l' : modeAnim === 'r' ? 'anim-slide-r' : ''
          }`}
        >
          <div
            className="card-ticket p-4 space-y-3 relative"
            style={{ backgroundColor: 'var(--bg-folio)' }}
          >
            <span className="ticket-cut-left top-1/2 -translate-y-1/2" aria-hidden="true" />
            <span className="ticket-cut-right top-1/2 -translate-y-1/2" aria-hidden="true" />

            {/* Completion Star Bloom Motion Graphic */}
            {puzzleComplete && (
              <div
                className="pointer-events-none absolute -top-3 right-5 z-10"
                aria-hidden="true"
              >
                <svg width="36" height="36" viewBox="0 0 36 36" fill="none" className="anim-star-pop">
                  <circle
                    cx="18"
                    cy="18"
                    r="14"
                    stroke="var(--accent-dot)"
                    strokeWidth="1.5"
                    className="anim-burst-ring"
                    style={{ transformOrigin: 'center' }}
                  />
                  <path
                    d="M18 4L20.5 13.5L30 16L20.5 18.5L18 28L15.5 18.5L6 16L15.5 13.5L18 4Z"
                    fill="var(--warm-dot)"
                  />
                </svg>
              </div>
            )}

            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold truncate">{currentChallenge.reference}</p>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setAssembledIds([]);
                    setJustAddedId(-1);
                    setFeedback(null);
                  }}
                  className="btn-base btn-ghost px-2.5 py-1 rounded-full text-xs font-medium"
                >
                  Ulangi
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setChallengeIdx((c) => c + 1);
                    setAssembledIds([]);
                    setJustAddedId(-1);
                    setFeedback(null);
                  }}
                  className="btn-base px-2.5 py-1 rounded-full text-xs font-semibold"
                  style={{ backgroundColor: 'var(--accent-tint)', color: 'var(--accent-fg)' }}
                >
                  Lain →
                </button>
              </div>
            </div>

            {/* Multi-line Safe Drop Zone */}
            <div
              dir="rtl"
              className="min-h-[96px] p-3 rounded-[18px] border border-dashed flex flex-col gap-2 justify-center"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-control)',
              }}
            >
              {assembledIds.length === 0 ? (
                <p
                  dir="ltr"
                  className="text-xs font-sans text-center"
                  style={{ color: 'var(--text-muted)' }}
                >
                  Ketuk potongan ayat di bawah secara berurutan (1–{currentChallenge.segments.length})
                </p>
              ) : (
                assembledIds.map((id) => {
                  const seg = currentChallenge.segments.find((s) => s.id === id);
                  if (!seg) return null;
                  const { body, waqaf } = splitTrailingWaqaf(seg.textAr);
                  const sign = waqaf || (seg.waqfSign !== '۝' ? seg.waqfSign : '');
                  const isNew = id === justAddedId;
                  return (
                    <div
                      key={id}
                      className={`w-full rounded-[16px] px-3.5 py-2.5 flex items-center justify-between gap-2.5 overflow-hidden ${
                        isNew ? 'anim-tile-lock' : ''
                      }`}
                      style={{
                        backgroundColor: 'var(--accent-tint)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      <span className="font-quran text-[22px] leading-[2.05] flex-1 min-w-0 text-right break-words">
                        {body}
                        <WaqafBadge sign={sign} />
                      </span>
                      <span className="shrink-0" style={{ color: 'var(--accent-fg)' }}>
                        <IconCheck size={15} strokeWidth={2.4} animateDraw={isNew} />
                      </span>
                    </div>
                  );
                })
              )}
            </div>

            {/* Collapsible Feedback Banner */}
            <div className="collapse-grid" data-open={feedback ? 'true' : 'false'}>
              <div className="collapse-inner">
                {feedback && (
                  <div
                    className="px-3.5 py-2 rounded-[14px] text-xs font-medium"
                    style={{
                      backgroundColor: feedback.ok ? 'var(--accent-tint)' : 'var(--warm-tint)',
                      color: feedback.ok ? 'var(--accent-fg)' : 'var(--warm-fg)',
                    }}
                  >
                    {feedback.text}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Clause Pool Tiles */}
          <div className="space-y-2">
            {shuffledSegments.map((seg) => {
              if (assembledIds.includes(seg.id)) return null;
              const { body, waqaf } = splitTrailingWaqaf(seg.textAr);
              const sign = waqaf || (seg.waqfSign !== '۝' ? seg.waqfSign : '');
              const shaking = shakeSegId?.id === seg.id;
              return (
                <button
                  key={`${seg.id}_${shaking ? shakeSegId?.key : 'ok'}`}
                  type="button"
                  disabled={isSaving}
                  onClick={() => handleTapSegment(seg.id)}
                  className={`btn-base btn-secondary tile-clause w-full py-3 px-4 flex items-center justify-between gap-3 text-right overflow-hidden ${
                    shaking ? 'anim-shake' : ''
                  }`}
                >
                  <span
                    className="text-xs font-medium px-2.5 py-0.5 rounded-full shrink-0"
                    style={{
                      backgroundColor: 'var(--bg-subtle)',
                      color: 'var(--text-secondary)',
                    }}
                  >
                    {seg.waqfName}
                  </span>
                  <span
                    dir="rtl"
                    className="font-quran text-[22px] leading-[2.0] flex-1 min-w-0 text-right break-words"
                  >
                    {body}
                    <WaqafBadge sign={sign} />
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        /* PANEL 2: SAMBUNG AYAT UTUH (Official Kemenag RI Waqaf + Rosettes on ALL verses) */
        <div
          key="panel-utuh"
          className={`space-y-3.5 ${
            modeAnim === 'r' ? 'anim-slide-r' : modeAnim === 'l' ? 'anim-slide-l' : ''
          }`}
        >
          <div className="flex items-center justify-between gap-2 px-0.5">
            <span className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
              Pilih Surah Latihan
            </span>
            <select
              aria-label="Pilih Surah Uji Sambung Ayat"
              value={utuhSurah}
              onChange={(e) => {
                setUtuhSurah(Number(e.target.value));
                setUtuhQuestionIdx(0);
                setUtuhFeedback(null);
                setUtuhSolvedIdx(null);
              }}
              className="text-xs font-semibold px-3 py-1.5 rounded-full border outline-none max-w-[165px]"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-control)',
                color: 'var(--text-primary)',
              }}
            >
              {SURAH_CATALOG.map((s) => (
                <option key={s.number} value={s.number}>
                  {s.number}. {s.nameLatin}
                </option>
              ))}
            </select>
          </div>

          {utuhError ? (
            <div className="card-ticket p-6 text-center space-y-3">
              <p className="text-xs leading-relaxed" style={{ color: 'var(--rose-fg)' }}>
                {utuhError}
              </p>
              <button
                type="button"
                onClick={() => setReloadNonce((n) => n + 1)}
                className="btn-base btn-secondary px-4 h-9 rounded-full text-xs font-semibold"
              >
                Coba Muat Ulang
              </button>
            </div>
          ) : utuhQuiz ? (
            <>
              <div
                className="card-ticket p-5 text-center space-y-1.5 relative"
                style={{ backgroundColor: 'var(--bg-folio)' }}
              >
                <span className="ticket-cut-left top-1/2 -translate-y-1/2" aria-hidden="true" />
                <span className="ticket-cut-right top-1/2 -translate-y-1/2" aria-hidden="true" />
                <p className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                  Lanjutan dari {utuhQuiz.promptRef}
                </p>
                <p dir="rtl" className="font-quran text-3xl leading-[2.2]">
                  {utuhQuiz.promptCleanAr}
                  <AyahEndMark
                    surahNumber={utuhQuiz.promptSurah}
                    ayahNumber={utuhQuiz.promptAyah}
                  />
                </p>
              </div>

              <div className="space-y-2">
                {utuhQuiz.choices.map((ch, idx) => {
                  const solvedHere = utuhSolvedIdx === idx;
                  const shaking = shakeChoice?.idx === idx;
                  return (
                    <button
                      key={`${idx}_${shaking ? shakeChoice?.key : 'ok'}`}
                      type="button"
                      disabled={isSaving || utuhSolvedIdx !== null}
                      onClick={() => handleAnswerUtuh(idx, ch.isCorrect, ch.refLabel)}
                      className={`btn-base btn-secondary tile-clause w-full py-3 px-4 flex items-center justify-between gap-3 text-right overflow-hidden ${
                        shaking ? 'anim-shake' : ''
                      }`}
                    >
                      <span
                        className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0"
                        style={{
                          backgroundColor: solvedHere
                            ? 'var(--btn-primary-bg)'
                            : 'var(--bg-subtle)',
                          color: solvedHere ? 'var(--btn-primary-fg)' : 'var(--text-secondary)',
                        }}
                      >
                        {solvedHere ? (
                          <IconCheck size={13} strokeWidth={2.8} animateDraw />
                        ) : (
                          String.fromCharCode(65 + idx)
                        )}
                      </span>
                      <span
                        dir="rtl"
                        className="font-quran text-[22px] leading-[2.05] flex-1 min-w-0 text-right"
                      >
                        {ch.cleanAr}
                        <AyahEndMark surahNumber={ch.surahNumber} ayahNumber={ch.ayahNumber} />
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="collapse-grid" data-open={utuhFeedback ? 'true' : 'false'}>
                <div className="collapse-inner">
                  {utuhFeedback && (
                    <div
                      className="px-3.5 py-2.5 rounded-[16px] text-xs font-medium flex items-center justify-between gap-2"
                      style={{
                        backgroundColor: utuhFeedback.ok
                          ? 'var(--accent-tint)'
                          : 'var(--warm-tint)',
                        color: utuhFeedback.ok ? 'var(--accent-fg)' : 'var(--warm-fg)',
                      }}
                    >
                      <span>{utuhFeedback.text}</span>
                      {utuhSolvedIdx !== null && (
                        <button
                          type="button"
                          onClick={() => {
                            setUtuhQuestionIdx((q) => q + 1);
                            setUtuhFeedback(null);
                            setUtuhSolvedIdx(null);
                          }}
                          className="font-bold underline shrink-0 cursor-pointer"
                        >
                          Soal Berikut →
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {utuhSolvedIdx === null && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      setUtuhQuestionIdx((q) => q + 1);
                      setUtuhFeedback(null);
                    }}
                    className="btn-base btn-ghost px-3 py-1.5 rounded-full text-xs font-medium"
                  >
                    Lewati Soal →
                  </button>
                </div>
              )}
            </>
          ) : (
            <div className="card-ticket p-6 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
              Memuat soal sambung ayat…
            </div>
          )}
        </div>
      )}
    </section>
  );
}
