import React, { useEffect, useRef, useState } from 'react';
import {
  getEveryAyahAudioUrl,
  QARI_OPTIONS,
  SURAH_CATALOG,
  type AyahRecord,
  type QariOption,
} from '../data/quranCatalog';
import { fetchSurahVerses } from '../services/quranApi';
import type { HifzProfileDoc } from '../lib/bentengEngine';
import { SegmentedTabs } from './SegmentedTabs';

interface SabaqStudioProps {
  profile: HifzProfileDoc;
  onSelectQari: (qari: QariOption['id']) => void;
  onToggleTajwid: () => void;
  onSelectCustomBlock: (surah: number, start: number, end: number) => void;
  onGraduateSabaq: (pageNumber: number, juzNumber: number) => Promise<void>;
  isSaving: boolean;
}

const SABAQ_STEPS = [
  { value: 1 as const, label: '1. Talqin' },
  { value: 2 as const, label: '2. Tikrar' },
  { value: 3 as const, label: '3. Rabt' },
  { value: 4 as const, label: '4. Setor' },
];

const HIDE_LEVELS = [
  { value: 0 as const, label: 'Utuh' },
  { value: 1 as const, label: '50%' },
  { value: 2 as const, label: 'Tertutup' },
];

const TEMPO_STEPS = [0.75, 1, 1.25] as const;
const LOOP_STEPS = [1, 3, 5] as const;

export function SabaqStudio({
  profile,
  onSelectQari,
  onToggleTajwid,
  onSelectCustomBlock,
  onGraduateSabaq,
  isSaving,
}: SabaqStudioProps) {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [verses, setVerses] = useState<AyahRecord[]>([]);
  const [bridgeVerse, setBridgeVerse] = useState<AyahRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [showSurahPicker, setShowSurahPicker] = useState(false);

  // Step 1 Audio state
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackRate, setPlaybackRate] = useState<0.75 | 1 | 1.25>(1);
  const [loopTarget, setLoopTarget] = useState<1 | 3 | 5>(3);
  const [currentLoop, setCurrentLoop] = useState(1);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Step 2 Tikrar & Active Recall hiding state
  const [hideLevel, setHideLevel] = useState<0 | 1 | 2>(0);
  const [revealedWords, setRevealedWords] = useState<Record<number, boolean>>({});
  const [tikrarCount, setTikrarCount] = useState(0);
  const tikrarGoal = 10;

  // Step 4 Microphone A/B check state
  const [isRecording, setIsRecording] = useState(false);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const [micNote, setMicNote] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recordedUrlRef = useRef<string | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const surahMeta =
    SURAH_CATALOG.find((s) => s.number === profile.activeSurah) ||
    SURAH_CATALOG.find((s) => s.number === 78)!;

  const activeQari =
    QARI_OPTIONS.find((q) => q.id === profile.preferredQari) || QARI_OPTIONS[0];

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError(null);
    fetchSurahVerses(profile.activeSurah)
      .then((all) => {
        if (!active) return;
        const slice = all.filter(
          (v) => v.ayahNumber >= profile.activeAyahStart && v.ayahNumber <= profile.activeAyahEnd
        );
        const nextBridge = all.find((v) => v.ayahNumber === profile.activeAyahEnd + 1) || null;
        setVerses(slice.length > 0 ? slice : all.slice(0, 5));
        setBridgeVerse(nextBridge);
        setSelectedIdx(0);
        setRevealedWords({});
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setVerses([]);
        setBridgeVerse(null);
        setLoadError(
          err instanceof Error
            ? err.message
            : 'Gagal memuat teks surah. Periksa koneksi internetmu.'
        );
        setLoading(false);
      });
    return () => {
      active = false;
      audioRef.current?.pause();
    };
  }, [profile.activeSurah, profile.activeAyahStart, profile.activeAyahEnd, reloadNonce]);

  // Always release microphone tracks, MediaRecorder, and Blob URL on unmount
  useEffect(() => {
    return () => {
      audioRef.current?.pause();
      const recorder = mediaRecorderRef.current;
      if (recorder) {
        recorder.ondataavailable = null;
        recorder.onstop = null;
        if (recorder.state !== 'inactive') {
          try {
            recorder.stop();
          } catch {
            // Ignore already-stopped recorder
          }
        }
        mediaRecorderRef.current = null;
      }
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      if (recordedUrlRef.current) {
        URL.revokeObjectURL(recordedUrlRef.current);
        recordedUrlRef.current = null;
      }
    };
  }, []);

  const currentVerse = verses[selectedIdx] || verses[0];

  function stopAudio() {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    setIsPlaying(false);
  }

  function playCurrentVerseAudio() {
    if (!currentVerse) return;
    if (isPlaying) {
      stopAudio();
      return;
    }

    const url = getEveryAyahAudioUrl(
      profile.preferredQari,
      currentVerse.surahNumber,
      currentVerse.ayahNumber
    );

    if (!audioRef.current) {
      audioRef.current = new Audio();
    }
    const el = audioRef.current;
    el.src = url;
    el.playbackRate = playbackRate;
    setCurrentLoop(1);
    setIsPlaying(true);

    let count = 1;
    el.onended = () => {
      if (count < loopTarget) {
        count += 1;
        setCurrentLoop(count);
        el.currentTime = 0;
        el.playbackRate = playbackRate;
        el.play().catch(() => setIsPlaying(false));
      } else {
        setIsPlaying(false);
      }
    };

    el.onerror = () => {
      setIsPlaying(false);
    };

    el.play().catch(() => {
      setIsPlaying(false);
    });
  }

  function cycleQari() {
    stopAudio();
    const idx = QARI_OPTIONS.findIndex((q) => q.id === profile.preferredQari);
    const next = QARI_OPTIONS[(idx + 1) % QARI_OPTIONS.length];
    onSelectQari(next.id);
  }

  function cycleTempo() {
    const idx = TEMPO_STEPS.indexOf(playbackRate);
    setPlaybackRate(TEMPO_STEPS[(idx + 1) % TEMPO_STEPS.length]);
  }

  function cycleLoop() {
    const idx = LOOP_STEPS.indexOf(loopTarget);
    setLoopTarget(LOOP_STEPS[(idx + 1) % LOOP_STEPS.length]);
  }

  function switchStep(nextStep: 1 | 2 | 3 | 4) {
    stopAudio();
    setStep(nextStep);
    setRevealedWords({});
    if (nextStep === 1) setHideLevel(0);
    if (nextStep === 2 && hideLevel === 0) setHideLevel(1);
    if (nextStep === 4) setHideLevel(2);
  }

  function handleIncrementTikrar() {
    const next = tikrarCount + 1;
    setTikrarCount(next);
    if (next === 5 && hideLevel < 1) setHideLevel(1);
    if (next >= tikrarGoal && hideLevel < 2) setHideLevel(2);
  }

  async function toggleVoiceRecording() {
    setMicNote(null);
    if (isRecording) {
      mediaRecorderRef.current?.stop();
      setIsRecording(false);
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setMicNote('Peramban ini tidak mendukung perekam suara langsung. Silakan lafalkan mandiri lalu tekan Lulus Sabaq.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const preferredMime = MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : MediaRecorder.isTypeSupported('audio/mp4')
        ? 'audio/mp4'
        : '';
      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, {
          type: recorder.mimeType || preferredMime || 'audio/webm',
        });
        if (recordedUrlRef.current) {
          URL.revokeObjectURL(recordedUrlRef.current);
        }
        const nextUrl = URL.createObjectURL(blob);
        recordedUrlRef.current = nextUrl;
        setRecordedUrl(nextUrl);
        stream.getTracks().forEach((t) => t.stop());
        if (streamRef.current === stream) {
          streamRef.current = null;
        }
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
    } catch {
      setMicNote('Izin mikrofon belum diberikan. Kamu tetap dapat menguji hafalan secara lisan mandiri.');
    }
  }

  const tajwidColorStyle = (rule?: string | null): React.CSSProperties => {
    if (!profile.tajwidColors || !rule) return {};
    if (rule === 'ghunnah') return { color: '#10B981' };
    if (rule === 'mad_wajib') return { color: '#FF6B6B' };
    if (rule === 'mad_aridh') return { color: '#D97706' };
    if (rule === 'qalqalah') return { color: 'var(--color-sky-solid)' };
    return {};
  };

  return (
    <section className="space-y-4 animate-view">
      {/* Minimal Header + Concentric 4-Step Bar matching prototype */}
      <div className="space-y-3">
        <div className="flex items-baseline justify-between gap-2">
          <button
            type="button"
            onClick={() => setShowSurahPicker((v) => !v)}
            className="text-left cursor-pointer"
            title="Ketuk untuk memilih surah lain"
          >
            <h1 className="text-base font-bold tracking-[-0.015em]">
              QS. {surahMeta.nameLatin} : {profile.activeAyahStart}–{profile.activeAyahEnd}
            </h1>
            <p className="text-xs tnum" style={{ color: 'var(--color-text-tertiary)' }}>
              Benteng 2 • Halaman {currentVerse?.pageNumber || surahMeta.startPage}
            </p>
          </button>

          <button
            type="button"
            onClick={onToggleTajwid}
            className="m-btn px-2.5 py-1 rounded-[8px] text-xs font-medium border shrink-0"
            style={{
              backgroundColor: profile.tajwidColors
                ? 'var(--color-accent-subtle)'
                : 'var(--color-bg-surface)',
              borderColor: profile.tajwidColors ? 'transparent' : 'var(--color-border-subtle)',
              color: profile.tajwidColors
                ? 'var(--color-accent-text)'
                : 'var(--color-text-secondary)',
            }}
          >
            Tajwid Warna: {profile.tajwidColors ? 'On' : 'Off'}
          </button>
        </div>

        {/* Optional unobtrusive Surah switcher revealed only when user taps the title */}
        {showSurahPicker && (
          <div
            className="p-2.5 rounded-[12px] border flex items-center gap-2"
            style={{
              backgroundColor: 'var(--color-bg-surface)',
              borderColor: 'var(--color-border-subtle)',
            }}
          >
            <select
              aria-label="Pilih Surah Sabaq"
              value={profile.activeSurah}
              onChange={(e) => {
                const sNum = Number(e.target.value);
                const m = SURAH_CATALOG.find((x) => x.number === sNum) || surahMeta;
                onSelectCustomBlock(m.number, 1, Math.min(m.ayahCount, 5));
                setShowSurahPicker(false);
              }}
              className="flex-1 text-xs font-medium px-2.5 py-1.5 rounded-[8px] border outline-none"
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
            <button
              type="button"
              onClick={() => setShowSurahPicker(false)}
              className="text-xs font-medium px-2 py-1 rounded-[8px] cursor-pointer"
              style={{ color: 'var(--color-text-tertiary)' }}
            >
              Tutup
            </button>
          </div>
        )}

        <SegmentedTabs options={SABAQ_STEPS} value={step} onChange={switchStep} size="sm" tnum />
      </div>

      {/* Ayah Number Pills matching prototype */}
      {step !== 3 && verses.length > 0 && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 tnum">
          {verses.map((v, idx) => {
            const active = idx === selectedIdx;
            return (
              <button
                key={v.ayahNumber}
                type="button"
                onClick={() => {
                  stopAudio();
                  setSelectedIdx(idx);
                  setRevealedWords({});
                }}
                className="m-btn px-3 py-1.5 rounded-[10px] text-xs font-semibold shrink-0"
                style={{
                  backgroundColor: active ? 'var(--color-accent-subtle)' : 'var(--color-bg-surface)',
                  color: active ? 'var(--color-accent-text)' : 'var(--color-text-tertiary)',
                }}
              >
                Ayat {v.ayahNumber}
              </button>
            );
          })}
        </div>
      )}

      {/* SACRED AYAH VIEWPORT (Generous Whitespace, Warm Mushaf Tone) */}
      <div className="m-card p-6 space-y-5" style={{ backgroundColor: 'var(--color-bg-mushaf)' }}>
        <div
          className="flex items-center justify-between text-xs"
          style={{ color: 'var(--color-text-tertiary)' }}
        >
          <span className="tnum font-medium">
            {currentVerse
              ? `${currentVerse.surahNumber} : ${currentVerse.ayahNumber}`
              : loadError
              ? 'Offline'
              : 'Memuat…'}
          </span>
          <span className="font-medium">
            {step === 1 && 'Tahap 1 • Talqin & Makna'}
            {step === 2 && 'Tahap 2 • Tikrar Bertahap'}
            {step === 3 && 'Tahap 3 • Rabt Antar-Ayat'}
            {step === 4 && 'Tahap 4 • Evaluasi Mandiri'}
          </span>
        </div>

        {loading ? (
          <div className="py-10 text-center text-xs" style={{ color: 'var(--color-text-tertiary)' }}>
            Menyiapkan teks Rasm Utsmani…
          </div>
        ) : loadError || !currentVerse ? (
          <div className="py-8 text-center space-y-3">
            <p className="text-xs leading-relaxed" style={{ color: 'var(--color-coral-text)' }}>
              {loadError || 'Ayat untuk surah ini belum tersedia offline.'}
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
        ) : step === 3 ? (
          <div dir="rtl" className="w-full space-y-4 text-right py-2">
            <p className="font-quran text-2xl sm:text-3xl leading-loose">
              {verses.map((v) => (
                <span key={v.ayahNumber} className="inline">
                  {v.textUthmani}{' '}
                  <span
                    className="text-lg tnum"
                    style={{ color: 'var(--color-text-tertiary)' }}
                  >
                    ﴿{v.ayahNumber}﴾
                  </span>{' '}
                </span>
              ))}
            </p>

            {bridgeVerse && (
              <div
                className="p-3.5 rounded-[12px] border border-dashed text-right"
                style={{
                  backgroundColor: 'var(--color-bg-surface)',
                  borderColor: 'var(--color-border-strong)',
                }}
              >
                <p
                  dir="ltr"
                  className="text-xs font-sans font-medium mb-1 text-left"
                  style={{ color: 'var(--color-text-tertiary)' }}
                >
                  Jembatan Baris Awal Blok Berikutnya (Ayat {bridgeVerse.ayahNumber}):
                </p>
                <p className="font-quran text-2xl">
                  {bridgeVerse.textUthmani}{' '}
                  <span className="text-base tnum" style={{ color: 'var(--color-text-tertiary)' }}>
                    ﴿{bridgeVerse.ayahNumber}﴾
                  </span>
                </p>
              </div>
            )}
          </div>
        ) : (
          <div
            dir="rtl"
            className="font-quran text-3xl sm:text-4xl text-center py-4 flex flex-wrap items-center justify-center gap-x-3 gap-y-2"
          >
            {currentVerse.words.map((w, idx) => {
              const masked = hideLevel === 2 || (hideLevel === 1 && idx % 2 === 1);
              const isHidden = masked && !revealedWords[idx];
              if (isHidden) {
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setRevealedWords((prev) => ({ ...prev, [idx]: true }))}
                    className="m-btn px-4 py-0.5 rounded-[10px] border border-dashed text-base font-sans font-semibold"
                    style={{
                      backgroundColor: 'var(--color-accent-subtle)',
                      borderColor: 'var(--color-accent-solid)',
                      color: 'var(--color-accent-text)',
                    }}
                  >
                    •••
                  </button>
                );
              }
              return (
                <span
                  key={idx}
                  onClick={() => setRevealedWords((prev) => ({ ...prev, [idx]: !prev[idx] }))}
                  className="cursor-pointer px-1"
                  style={tajwidColorStyle(w.tajwid)}
                >
                  {w.ar}
                </span>
              );
            })}
            <span className="text-xl tnum" style={{ color: 'var(--color-text-tertiary)' }}>
              ﴿{currentVerse.ayahNumber}﴾
            </span>
          </div>
        )}

        {/* Subtle Tajwid Key */}
        {profile.tajwidColors && (
          <div
            className="flex flex-wrap items-center justify-center gap-3 text-xs pt-3 border-t"
            style={{
              borderColor: 'var(--color-border-subtle)',
              color: 'var(--color-text-tertiary)',
            }}
          >
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#10B981]" />
              Ghunnah
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#FF6B6B]" />
              Mad 4–5
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#F59E0B]" />
              Mad ’Aridh
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#0284C7]" />
              Qalqalah
            </span>
          </div>
        )}

        {/* Word-by-word & Kemenag Translation (Step 1 only, clean like prototype) */}
        {step === 1 && currentVerse && (
          <div
            className="space-y-3 pt-3 border-t"
            style={{ borderColor: 'var(--color-border-subtle)' }}
          >
            {currentVerse.words.some((w) => w.tr) && (
              <div dir="rtl" className="flex flex-wrap items-center justify-center gap-1.5">
                {currentVerse.words.map((w, i) =>
                  w.tr ? (
                    <div
                      key={i}
                      className="px-2.5 py-1.5 rounded-[10px] border text-center"
                      style={{
                        backgroundColor: 'var(--color-bg-surface)',
                        borderColor: 'var(--color-border-subtle)',
                      }}
                    >
                      <div className="font-quran text-lg leading-none">{w.ar}</div>
                      <div
                        className="text-xs mt-1"
                        style={{ color: 'var(--color-text-tertiary)' }}
                      >
                        {w.tr}
                      </div>
                    </div>
                  ) : null
                )}
              </div>
            )}

            {currentVerse.translationId && (
              <p
                className="text-xs text-center leading-relaxed"
                style={{ color: 'var(--color-text-secondary)' }}
              >
                “{currentVerse.translationId}”
              </p>
            )}
          </div>
        )}
      </div>

      {/* CLEAN STEP CONTROLLER CARD matching prototype */}
      <div className="m-card p-5 space-y-4">
        {step === 1 && (
          <>
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-semibold truncate">
                  {activeQari.name} ({activeQari.role})
                </p>
                <div
                  className="flex items-center gap-1.5 text-xs tnum mt-0.5"
                  style={{ color: 'var(--color-text-tertiary)' }}
                >
                  <button
                    type="button"
                    onClick={cycleTempo}
                    className="hover:underline cursor-pointer"
                    title="Ketuk untuk mengubah tempo bacaan"
                  >
                    Tempo {playbackRate === 1 ? '1.0' : playbackRate}x
                  </button>
                  <span>•</span>
                  <button
                    type="button"
                    onClick={cycleLoop}
                    className="hover:underline cursor-pointer"
                    title="Ketuk untuk mengubah jumlah pengulangan"
                  >
                    Pengulangan {loopTarget}x
                  </button>
                </div>
              </div>
              <button
                type="button"
                onClick={cycleQari}
                className="m-btn px-2.5 py-1.5 rounded-[8px] text-xs font-medium shrink-0"
                style={{
                  backgroundColor: 'var(--color-bg-subtle)',
                  color: 'var(--color-text-secondary)',
                }}
              >
                Ganti Qari
              </button>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                disabled={!currentVerse}
                onClick={playCurrentVerseAudio}
                className="m-btn m-btn-secondary py-2.5 px-4 rounded-[12px] text-xs font-semibold border tnum disabled:opacity-50"
                style={{ borderColor: 'var(--color-border-subtle)' }}
              >
                {isPlaying ? `Jeda Audio (${currentLoop}/${loopTarget})` : 'Putar Talqin'}
              </button>
              <button
                type="button"
                onClick={() => switchStep(2)}
                className="m-btn m-btn-primary flex-1 py-2.5 px-4 rounded-[12px] text-xs font-semibold text-white"
                style={{ backgroundColor: 'var(--color-accent-solid)' }}
              >
                Lanjut ke Tikrar
              </button>
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span style={{ color: 'var(--color-text-secondary)' }}>Penyembunyian Kata</span>
                <span className="font-semibold tnum" style={{ color: 'var(--color-accent-text)' }}>
                  {tikrarCount} / {tikrarGoal} Tikrar
                </span>
              </div>

              <SegmentedTabs
                options={HIDE_LEVELS}
                value={hideLevel}
                size="sm"
                onChange={(lvl) => {
                  setHideLevel(lvl);
                  setRevealedWords({});
                }}
              />

              <div
                className="h-1.5 rounded-full overflow-hidden"
                style={{ backgroundColor: 'var(--color-bg-subtle)' }}
              >
                <div
                  className="h-full rounded-full transition-all"
                  style={{
                    width: `${Math.min(100, Math.round((tikrarCount / tikrarGoal) * 100))}%`,
                    backgroundColor: 'var(--color-accent-solid)',
                  }}
                />
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={handleIncrementTikrar}
                className="m-btn m-btn-primary flex-1 py-2.5 px-4 rounded-[12px] text-xs font-semibold text-white tnum"
                style={{ backgroundColor: 'var(--color-accent-solid)' }}
              >
                Tambah Ulangan (+1)
              </button>
              <button
                type="button"
                onClick={() => switchStep(3)}
                className="m-btn m-btn-secondary py-2.5 px-4 rounded-[12px] text-xs font-semibold border"
                style={{ borderColor: 'var(--color-border-subtle)' }}
              >
                Ke Rabt
              </button>
            </div>
          </>
        )}

        {step === 3 && (
          <>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--color-text-secondary)' }}>
              Lafalkan ayat {profile.activeAyahStart}–{profile.activeAyahEnd} secara bersambung 3
              kali, lalu ikatkan ke baris awal blok berikutnya agar transisi halaman mengalir
              lancar.
            </p>
            <button
              type="button"
              onClick={() => switchStep(4)}
              className="m-btn m-btn-primary w-full py-2.5 rounded-[12px] text-xs font-semibold text-white"
              style={{ backgroundColor: 'var(--color-accent-solid)' }}
            >
              Lanjut Uji Mandiri
            </button>
          </>
        )}

        {step === 4 && (
          <>
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold">Rekam & Bandingkan Bacaan</p>
                <p className="text-xs" style={{ color: 'var(--color-text-tertiary)' }}>
                  Cek kesesuaian makhraj dengan Qari
                </p>
              </div>
              <div className={`${isRecording ? 'wave-bars' : ''} flex items-end gap-1 h-5 shrink-0`}>
                <span
                  className="w-1 rounded-full h-2"
                  style={{ backgroundColor: 'var(--color-accent-solid)' }}
                />
                <span
                  className="w-1 rounded-full h-3.5"
                  style={{ backgroundColor: 'var(--color-accent-solid)' }}
                />
                <span
                  className="w-1 rounded-full h-2.5"
                  style={{ backgroundColor: 'var(--color-accent-solid)' }}
                />
                <span
                  className="w-1 rounded-full h-1.5"
                  style={{ backgroundColor: 'var(--color-accent-solid)' }}
                />
              </div>
            </div>

            {recordedUrl && (
              <div
                className="p-2.5 rounded-[12px] flex items-center justify-between gap-2"
                style={{ backgroundColor: 'var(--color-bg-subtle)' }}
              >
                <audio controls src={recordedUrl} className="h-8 w-full" />
              </div>
            )}

            {micNote && (
              <p className="text-xs" style={{ color: 'var(--color-text-secondary)' }}>
                {micNote}
              </p>
            )}

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={toggleVoiceRecording}
                className="m-btn m-btn-secondary py-2.5 px-4 rounded-[12px] text-xs font-semibold border"
                style={{ borderColor: 'var(--color-border-subtle)' }}
              >
                {isRecording ? 'Hentikan' : 'Rekam Suara'}
              </button>
              <button
                type="button"
                disabled={isSaving || loading || Boolean(loadError) || verses.length === 0}
                onClick={() =>
                  onGraduateSabaq(
                    currentVerse?.pageNumber || surahMeta.startPage,
                    currentVerse?.juzNumber || surahMeta.juz
                  )
                }
                className="m-btn m-btn-primary flex-1 py-2.5 px-4 rounded-[12px] text-xs font-semibold text-white disabled:opacity-60"
                style={{ backgroundColor: 'var(--color-accent-solid)' }}
              >
                {isSaving ? 'Menyimpan…' : 'Lulus Sabaq'}
              </button>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
