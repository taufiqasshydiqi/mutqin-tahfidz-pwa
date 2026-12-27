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
import { SegmentedTabs } from './SegmentedTabs';

interface WaqafQuizViewProps {
  activeSurah: number;
  isSaving: boolean;
  onCompleteQuiz: (title: string, xpReward: number, badgeId?: string) => Promise<void>;
}

const QUIZ_MODES = [
  { value: 'waqaf', label: 'Puzzle Waqaf' },
  { value: 'utuh', label: 'Sambung Ayat Utuh' },
] as const;

function compactWaqfLabel(raw: string): string {
  return raw
    .replace('Waqaf ', '')
    .replace('Al-Waqfu ', 'Waqfu ')
    .replace('Al-Washlu ', 'Washlu ');
}

export function WaqafQuizView({ activeSurah, isSaving, onCompleteQuiz }: WaqafQuizViewProps) {
  const [mode, setMode] = useState<'waqaf' | 'utuh'>('waqaf');
  const [challengeIdx, setChallengeIdx] = useState(0);
  const [dynamicChallenges, setDynamicChallenges] = useState<WaqafPuzzleChallenge[]>([]);
  const [assembledIds, setAssembledIds] = useState<number[]>([]);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [rewardedWaqafIds, setRewardedWaqafIds] = useState<Record<string, boolean>>({});

  // Whole-verse mode state
  const [utuhSurah, setUtuhSurah] = useState<number>(activeSurah || 78);
  const [utuhQuestionIdx, setUtuhQuestionIdx] = useState(0);
  const [utuhQuiz, setUtuhQuiz] = useState<WholeVerseQuizQuestion | null>(null);
  const [utuhError, setUtuhError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [utuhFeedback, setUtuhFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [utuhSolved, setUtuhSolved] = useState(false);

  useEffect(() => {
    let alive = true;
    setUtuhError(null);
    setUtuhSolved(false);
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

  async function handleTapSegment(segId: number) {
    if (isSaving || assembledIds.length >= currentChallenge.segments.length) return;
    const expectedId = assembledIds.length + 1;
    if (segId === expectedId) {
      const next = [...assembledIds, segId];
      setAssembledIds(next);
      if (next.length === currentChallenge.segments.length) {
        const alreadyRewarded = Boolean(rewardedWaqafIds[currentChallenge.id]);
        if (alreadyRewarded) {
          setFeedback({
            ok: true,
            text: `Sempurna. Seluruh klausa ${currentChallenge.reference} tersusun sesuai kaidah Waqaf.`,
          });
          return;
        }
        setRewardedWaqafIds((prev) => ({ ...prev, [currentChallenge.id]: true }));
        setFeedback({
          ok: true,
          text: `Sempurna. ${currentChallenge.segments.length} klausa tersusun sesuai kaidah Waqaf (+35 XP).`,
        });
        await onCompleteQuiz(
          `Lulus Puzzle Waqaf ${currentChallenge.reference}`,
          35,
          'waqaf_jaga'
        );
      } else {
        setFeedback({
          ok: true,
          text: `Klausa ke-${segId} tepat. Pilih sambungan berikutnya.`,
        });
      }
    } else {
      setFeedback({
        ok: false,
        text: 'Urutan belum tepat, perhatikan kesinambungan makna ayat.',
      });
    }
  }

  async function handleAnswerUtuh(isCorrect: boolean, refLabel: string) {
    if (utuhSolved || isSaving) return;
    if (isCorrect) {
      setUtuhSolved(true);
      setUtuhFeedback({
        ok: true,
        text: `Tepat. Lanjutan ayat utuh adalah ${refLabel} (+20 XP).`,
      });
      await onCompleteQuiz(`Sambung Ayat Utuh ${refLabel}`, 20);
    } else {
      setUtuhFeedback({
        ok: false,
        text: 'Kurang tepat, waspadai jebakan akhiran ayat yang mirip.',
      });
    }
  }

  return (
    <section className="space-y-4 animate-view">
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h1 className="text-base font-bold tracking-[-0.015em]">
              Uji Mandiri Berkaidah Waqaf
            </h1>
            <p className="text-xs mt-0.5" style={{ color: 'var(--color-text-tertiary)' }}>
              Pemotongan mengikuti tanda Waqaf Mushaf Madinah
            </p>
          </div>
          <span
            className="text-xs font-medium px-2.5 py-1 rounded-full shrink-0"
            style={{
              backgroundColor: 'var(--color-accent-subtle)',
              color: 'var(--color-accent-text)',
            }}
          >
            Syar’i Safe
          </span>
        </div>

        {/* Concentric Mode Switcher */}
        <SegmentedTabs options={QUIZ_MODES} value={mode} onChange={setMode} />
      </div>

      {mode === 'waqaf' ? (
        <div className="m-card p-5 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-semibold truncate">{currentChallenge.reference}</p>
              <p className="text-xs mt-0.5" style={{ color: 'var(--color-text-tertiary)' }}>
                Susun {currentChallenge.segments.length} klausa sesuai urutan tanda Waqaf
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setAssembledIds([]);
                  setFeedback(null);
                }}
                className="m-btn px-2.5 py-1 rounded-[8px] text-xs font-medium"
                style={{
                  backgroundColor: 'var(--color-bg-subtle)',
                  color: 'var(--color-text-secondary)',
                }}
              >
                Reset
              </button>
              <button
                type="button"
                onClick={() => {
                  setChallengeIdx((c) => c + 1);
                  setAssembledIds([]);
                  setFeedback(null);
                }}
                className="m-btn px-2.5 py-1 rounded-[8px] text-xs font-semibold"
                style={{
                  backgroundColor: 'var(--color-accent-subtle)',
                  color: 'var(--color-accent-text)',
                }}
              >
                Lain →
              </button>
            </div>
          </div>

          {/* Assembled Viewport */}
          <div
            dir="rtl"
            className="min-h-[104px] p-4 rounded-[12px] border border-dashed flex flex-col gap-2 justify-center"
            style={{
              backgroundColor: 'var(--color-bg-mushaf)',
              borderColor: 'var(--color-border-strong)',
            }}
          >
            {assembledIds.length === 0 ? (
              <p
                dir="ltr"
                className="text-xs text-center font-sans"
                style={{ color: 'var(--color-text-tertiary)' }}
              >
                Ketuk klausa berbatas Waqaf di bawah secara berurutan (1–
                {currentChallenge.segments.length})
              </p>
            ) : (
              assembledIds.map((id) => {
                const seg = currentChallenge.segments.find((s) => s.id === id);
                if (!seg) return null;
                return (
                  <span
                    key={id}
                    className="font-quran text-2xl px-2.5 py-1 rounded-[10px]"
                    style={{
                      backgroundColor: 'var(--color-accent-subtle)',
                      color: 'var(--color-text-primary)',
                    }}
                  >
                    {seg.textAr}
                  </span>
                );
              })
            )}
          </div>

          {feedback && (
            <div
              className="px-3 py-2.5 rounded-[10px] text-xs font-medium"
              style={{
                backgroundColor: feedback.ok
                  ? 'var(--color-accent-subtle)'
                  : 'var(--color-coral-subtle)',
                color: feedback.ok ? 'var(--color-accent-text)' : 'var(--color-coral-text)',
              }}
            >
              {feedback.text}
            </div>
          )}

          {/* Waqf Tiles */}
          <div className="space-y-2">
            {shuffledSegments.map((seg) => {
              if (assembledIds.includes(seg.id)) return null;
              return (
                <button
                  key={seg.id}
                  type="button"
                  disabled={isSaving}
                  onClick={() => handleTapSegment(seg.id)}
                  className="m-btn m-btn-secondary w-full p-3.5 rounded-[12px] border flex items-center justify-between gap-3 text-right disabled:opacity-60"
                  style={{
                    backgroundColor: 'var(--color-bg-surface)',
                    borderColor: 'var(--color-border-subtle)',
                  }}
                >
                  <span
                    className="text-xs font-medium px-2 py-0.5 rounded-[6px] shrink-0"
                    style={{
                      backgroundColor: 'var(--color-bg-subtle)',
                      color: 'var(--color-text-secondary)',
                    }}
                  >
                    {compactWaqfLabel(seg.waqfName)}
                  </span>
                  <span dir="rtl" className="font-quran text-2xl">
                    {seg.textAr}
                  </span>
                </button>
              );
            })}
          </div>

          <p
            className="text-xs leading-relaxed pt-2 border-t"
            style={{
              borderColor: 'var(--color-border-subtle)',
              color: 'var(--color-text-tertiary)',
            }}
          >
            Kaidah: Setiap keping berakhir tepat pada tanda{' '}
            <strong className="font-quran text-sm">ۚ</strong> (Jaiz) atau{' '}
            <strong className="font-quran text-sm">ۗ</strong> (Waqfu Aula), dan tidak pernah
            memotong tanda <strong className="font-quran text-sm">ۙ</strong> (Laa Waqfa).
          </p>
        </div>
      ) : (
        <div className="m-card p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-semibold">Sambung Antar-Ayat Utuh</p>
              <p className="text-xs truncate" style={{ color: 'var(--color-text-tertiary)' }}>
                Ayat pendek diuji utuh tanpa memotong tengah ayat
              </p>
            </div>
            <select
              aria-label="Pilih Surah Uji Sambung Ayat"
              value={utuhSurah}
              onChange={(e) => {
                setUtuhSurah(Number(e.target.value));
                setUtuhQuestionIdx(0);
                setUtuhFeedback(null);
                setUtuhSolved(false);
              }}
              className="text-xs font-medium px-2 py-1 rounded-[8px] border outline-none shrink-0 max-w-[130px]"
              style={{
                backgroundColor: 'var(--color-bg-subtle)',
                borderColor: 'var(--color-border-subtle)',
                color: 'var(--color-text-primary)',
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
            <div className="py-6 text-center space-y-3">
              <p className="text-xs leading-relaxed" style={{ color: 'var(--color-coral-text)' }}>
                {utuhError}
              </p>
              <button
                type="button"
                onClick={() => setReloadNonce((n) => n + 1)}
                className="m-btn m-btn-secondary px-3.5 py-1.5 rounded-[10px] text-xs font-semibold border"
                style={{ borderColor: 'var(--color-border-subtle)' }}
              >
                Coba Muat Ulang
              </button>
            </div>
          ) : utuhQuiz ? (
            <>
              <div
                className="p-5 rounded-[12px] text-center border"
                style={{
                  backgroundColor: 'var(--color-bg-mushaf)',
                  borderColor: 'var(--color-border-subtle)',
                }}
              >
                <p dir="rtl" className="font-quran text-3xl">
                  {utuhQuiz.promptAr}
                </p>
                <p className="text-xs tnum mt-1" style={{ color: 'var(--color-text-tertiary)' }}>
                  {utuhQuiz.promptRef}
                </p>
              </div>

              <div className="space-y-2">
                {utuhQuiz.choices.map((ch, idx) => (
                  <button
                    key={idx}
                    type="button"
                    disabled={isSaving || utuhSolved}
                    onClick={() => handleAnswerUtuh(ch.isCorrect, ch.refLabel)}
                    className="m-btn m-btn-secondary w-full p-3.5 rounded-[12px] border flex items-center justify-between gap-3 text-right disabled:opacity-60"
                    style={{
                      backgroundColor: 'var(--color-bg-surface)',
                      borderColor: 'var(--color-border-subtle)',
                    }}
                  >
                    <span
                      className="text-xs font-semibold tnum px-2 py-0.5 rounded-[6px] shrink-0"
                      style={{
                        backgroundColor: 'var(--color-bg-subtle)',
                        color: 'var(--color-text-secondary)',
                      }}
                    >
                      {String.fromCharCode(65 + idx)}
                    </span>
                    <span dir="rtl" className="font-quran text-2xl">
                      {ch.textAr}
                    </span>
                  </button>
                ))}
              </div>

              {utuhFeedback && (
                <div
                  className="px-3 py-2.5 rounded-[10px] text-xs font-medium flex items-center justify-between gap-2"
                  style={{
                    backgroundColor: utuhFeedback.ok
                      ? 'var(--color-accent-subtle)'
                      : 'var(--color-coral-subtle)',
                    color: utuhFeedback.ok
                      ? 'var(--color-accent-text)'
                      : 'var(--color-coral-text)',
                  }}
                >
                  <span>{utuhFeedback.text}</span>
                  {utuhSolved && (
                    <button
                      type="button"
                      onClick={() => {
                        setUtuhQuestionIdx((q) => q + 1);
                        setUtuhFeedback(null);
                        setUtuhSolved(false);
                      }}
                      className="font-semibold underline shrink-0 cursor-pointer"
                    >
                      Lanjut →
                    </button>
                  )}
                </div>
              )}

              {!utuhSolved && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      setUtuhQuestionIdx((q) => q + 1);
                      setUtuhFeedback(null);
                    }}
                    className="m-btn px-3 py-1.5 rounded-[8px] text-xs font-medium"
                    style={{
                      backgroundColor: 'var(--color-bg-subtle)',
                      color: 'var(--color-text-secondary)',
                    }}
                  >
                    Lewati Soal →
                  </button>
                </div>
              )}
            </>
          ) : (
            <p className="text-xs text-center py-6" style={{ color: 'var(--color-text-tertiary)' }}>
              Memuat soal sambung ayat…
            </p>
          )}
        </div>
      )}
    </section>
  );
}
