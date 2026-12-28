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
import { IconMic, IconPause, IconPlay } from './MutqinIcons';
import { AyahEndMark } from './QuranEndMarks';

interface SabaqStudioProps {
  profile: HifzProfileDoc;
  onSelectQari: (qari: QariOption['id']) => void;
  onToggleTajwid: () => void;
  onSelectCustomBlock: (surah: number, start: number, end: number) => void;
  onGraduateSabaq: (pageNumber: number, juzNumber: number) => Promise<void>;
  isSaving: boolean;
}

const STAGES: { num: 1 | 2 | 3 | 4; label: string; hint: string }[] = [
  { num: 1, label: 'Dengar', hint: 'Dengar & pahami' },
  { num: 2, label: 'Ulangi', hint: 'Ketuk untuk cek' },
  { num: 3, label: 'Sambung', hint: 'Sambung lancar' },
  { num: 4, label: 'Cek Suara', hint: 'Tanpa melihat' },
];

const HIDE_LEVELS: { value: 0 | 1 | 2; label: string }[] = [
  { value: 0, label: 'Utuh' },
  { value: 1, label: 'Separuh' },
  { value: 2, label: 'Tertutup' },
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

  // Motion choreography state
  const [leafAnim, setLeafAnim] = useState<{ dir: 'r' | 'l'; key: number } | null>(null);
  const [ctrlAnim, setCtrlAnim] = useState<{ dir: 'r' | 'l'; key: number } | null>(null);
  const [lastFlippedWord, setLastFlippedWord] = useState<number>(-1);
  const [tikrarFxKey, setTikrarFxKey] = useState<number>(0);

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

  // Two-Zone Swipe Refs
  const surahPickerRef = useRef<HTMLDivElement | null>(null);
  const verseZoneRef = useRef<HTMLDivElement | null>(null);
  const leafRef = useRef<HTMLDivElement | null>(null);
  const mushafCardRef = useRef<HTMLDivElement | null>(null);
  const ctrlCardRef = useRef<HTMLDivElement | null>(null);
  const verseSwipeRef = useRef({
    ptr: null as number | null,
    startX: 0,
    startY: 0,
    dx: 0,
    dragging: false,
    axis: null as 'x' | 'y' | null,
    t0: 0,
    suppressClick: false,
    lastWheel: 0,
  });
  const stageSwipeRef = useRef({
    ptr: null as number | null,
    startX: 0,
    startY: 0,
    dx: 0,
    dragging: false,
    axis: null as 'x' | 'y' | null,
    t0: 0,
    suppressClick: false,
    lastWheel: 0,
    source: null as 'mushaf' | 'ctrl' | null,
  });

  const surahMeta =
    SURAH_CATALOG.find((s) => s.number === profile.activeSurah) ||
    SURAH_CATALOG.find((s) => s.number === 78)!;

  const activeQari =
    QARI_OPTIONS.find((q) => q.id === profile.preferredQari) || QARI_OPTIONS[0];

  // Close inline surah picker popup when tapping outside or pressing Escape
  useEffect(() => {
    if (!showSurahPicker) return;
    const onPointerDown = (e: PointerEvent) => {
      if (surahPickerRef.current && !surahPickerRef.current.contains(e.target as Node)) {
        setShowSurahPicker(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowSurahPicker(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [showSurahPicker]);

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
        setLastFlippedWord(-1);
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
    if (nextStep === step) return;
    stopAudio();
    const dir = nextStep > step ? 'r' : 'l';
    const stamp = Date.now();
    setLeafAnim({ dir, key: stamp });
    setCtrlAnim({ dir, key: stamp });
    setStep(nextStep);
    setRevealedWords({});
    setLastFlippedWord(-1);
    if (nextStep === 1) setHideLevel(0);
    if (nextStep === 2 && hideLevel === 0) setHideLevel(1);
    if (nextStep === 4) setHideLevel(2);
  }

  function pickAyah(nextIdx: number) {
    if (verses.length === 0) return;
    const clamped = Math.max(0, Math.min(verses.length - 1, nextIdx));
    if (clamped === selectedIdx) return;
    stopAudio();
    const dir = clamped > selectedIdx ? 'r' : 'l';
    setLeafAnim({ dir, key: Date.now() });
    setSelectedIdx(clamped);
    setRevealedWords({});
    setLastFlippedWord(-1);
  }

  function handleIncrementTikrar() {
    const next = tikrarCount + 1;
    setTikrarCount(next);
    setTikrarFxKey((k) => k + 1);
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
      setMicNote(
        'Peramban ini tidak mendukung perekam suara langsung. Silakan lafalkan mandiri lalu tekan Tandai Lancar.'
      );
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
      setMicNote(
        'Izin mikrofon belum diberikan. Kamu tetap dapat menguji hafalan secara lisan mandiri.'
      );
    }
  }

  // --- ZONE A: SWIPE VERSE -> SWITCH AYAH (Steps 1, 2, 4) ---
  function onVersePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (step === 3 || verses.length <= 1) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.stopPropagation();
    verseSwipeRef.current = {
      ...verseSwipeRef.current,
      ptr: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      dx: 0,
      dragging: false,
      axis: null,
      t0: performance.now(),
    };
  }

  function onVersePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const st = verseSwipeRef.current;
    if (e.pointerId !== st.ptr) return;
    const dX = e.clientX - st.startX;
    const dY = e.clientY - st.startY;
    if (!st.axis) {
      if (Math.abs(dX) < 8 && Math.abs(dY) < 8) return;
      st.axis = Math.abs(dX) >= Math.abs(dY) ? 'x' : 'y';
      if (st.axis === 'x') {
        st.dragging = true;
        verseZoneRef.current?.classList.add('is-dragging');
        leafRef.current?.classList.add('is-dragging');
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // ignore
        }
      }
    }
    if (st.axis !== 'x') return;
    e.stopPropagation();

    let adj = dX;
    if ((selectedIdx === 0 && dX > 0) || (selectedIdx === verses.length - 1 && dX < 0)) {
      adj = dX * 0.24;
    }
    st.dx = adj;
    if (leafRef.current) {
      leafRef.current.style.transform = `translate3d(${adj}px, 0, 0)`;
      leafRef.current.style.opacity = String(Math.max(0.55, 1 - Math.abs(adj) / 260));
    }
  }

  function endVerseDrag(e: React.PointerEvent<HTMLDivElement>) {
    const st = verseSwipeRef.current;
    if (e.pointerId !== st.ptr) return;
    st.ptr = null;
    if (!st.dragging) return;
    st.dragging = false;
    verseZoneRef.current?.classList.remove('is-dragging');
    leafRef.current?.classList.remove('is-dragging');

    const v = Math.abs(st.dx) / Math.max(1, performance.now() - st.t0);
    let nextIdx = selectedIdx;
    if (Math.abs(st.dx) > 42 || (Math.abs(st.dx) > 20 && v > 0.32)) {
      if (st.dx < 0 && selectedIdx < verses.length - 1) nextIdx = selectedIdx + 1;
      else if (st.dx > 0 && selectedIdx > 0) nextIdx = selectedIdx - 1;
    }
    if (Math.abs(st.dx) > 10) {
      st.suppressClick = true;
      window.setTimeout(() => {
        verseSwipeRef.current.suppressClick = false;
      }, 60);
    }
    if (leafRef.current) {
      leafRef.current.style.transform = '';
      leafRef.current.style.opacity = '';
    }
    if (nextIdx !== selectedIdx) pickAyah(nextIdx);
  }

  function onVerseWheel(e: React.WheelEvent<HTMLDivElement>) {
    if (step === 3 || verses.length <= 1) return;
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY) || Math.abs(e.deltaX) < 18) return;
    e.stopPropagation();
    const now = performance.now();
    if (now - verseSwipeRef.current.lastWheel < 360) return;
    verseSwipeRef.current.lastWheel = now;
    if (e.deltaX > 0 && selectedIdx < verses.length - 1) pickAyah(selectedIdx + 1);
    else if (e.deltaX < 0 && selectedIdx > 0) pickAyah(selectedIdx - 1);
  }

  // --- ZONE B: SWIPE CARD (#stepControlCard OR outer #sabaqMushafCard) -> SWITCH STAGE (1-4) ---
  function onStagePointerDown(
    source: 'mushaf' | 'ctrl',
    e: React.PointerEvent<HTMLDivElement>
  ) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (
      source === 'mushaf' &&
      step !== 3 &&
      verses.length > 1 &&
      verseZoneRef.current?.contains(e.target as Node)
    ) {
      return;
    }
    stageSwipeRef.current = {
      ...stageSwipeRef.current,
      ptr: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      dx: 0,
      dragging: false,
      axis: null,
      t0: performance.now(),
      source,
    };
  }

  function onStagePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const st = stageSwipeRef.current;
    if (e.pointerId !== st.ptr || !st.source) return;
    const dX = e.clientX - st.startX;
    const dY = e.clientY - st.startY;
    const primaryEl = st.source === 'ctrl' ? ctrlCardRef.current : mushafCardRef.current;
    const pairedEl = st.source === 'ctrl' ? mushafCardRef.current : ctrlCardRef.current;

    if (!st.axis) {
      if (Math.abs(dX) < 8 && Math.abs(dY) < 8) return;
      st.axis = Math.abs(dX) >= Math.abs(dY) ? 'x' : 'y';
      if (st.axis === 'x') {
        st.dragging = true;
        primaryEl?.classList.add('is-dragging');
        pairedEl?.classList.add('is-dragging');
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // ignore
        }
      }
    }
    if (st.axis !== 'x') return;

    let adj = dX;
    if ((step === 1 && dX > 0) || (step === 4 && dX < 0)) {
      adj = dX * 0.24;
    }
    st.dx = adj;
    if (primaryEl) {
      primaryEl.style.transform = `translate3d(${adj}px, 0, 0)`;
      primaryEl.style.opacity = String(Math.max(0.7, 1 - Math.abs(adj) / 340));
    }
    if (pairedEl) {
      pairedEl.style.transform = `translate3d(${adj * 0.42}px, 0, 0)`;
    }
  }

  function endStageDrag(e: React.PointerEvent<HTMLDivElement>) {
    const st = stageSwipeRef.current;
    if (e.pointerId !== st.ptr) return;
    st.ptr = null;
    if (!st.dragging) return;
    st.dragging = false;

    const primaryEl = st.source === 'ctrl' ? ctrlCardRef.current : mushafCardRef.current;
    const pairedEl = st.source === 'ctrl' ? mushafCardRef.current : ctrlCardRef.current;
    primaryEl?.classList.remove('is-dragging');
    pairedEl?.classList.remove('is-dragging');

    const v = Math.abs(st.dx) / Math.max(1, performance.now() - st.t0);
    let nextStep = step;
    if (Math.abs(st.dx) > 48 || (Math.abs(st.dx) > 22 && v > 0.34)) {
      if (st.dx < 0 && step < 4) nextStep = (step + 1) as 1 | 2 | 3 | 4;
      else if (st.dx > 0 && step > 1) nextStep = (step - 1) as 1 | 2 | 3 | 4;
    }
    if (Math.abs(st.dx) > 10) {
      st.suppressClick = true;
      window.setTimeout(() => {
        stageSwipeRef.current.suppressClick = false;
      }, 60);
    }
    if (primaryEl) {
      primaryEl.style.transform = '';
      primaryEl.style.opacity = '';
    }
    if (pairedEl) {
      pairedEl.style.transform = '';
    }
    if (nextStep !== step) switchStep(nextStep);
  }

  function onStageWheel(source: 'mushaf' | 'ctrl', e: React.WheelEvent<HTMLDivElement>) {
    if (
      source === 'mushaf' &&
      step !== 3 &&
      verses.length > 1 &&
      verseZoneRef.current?.contains(e.target as Node)
    ) {
      return;
    }
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY) || Math.abs(e.deltaX) < 18) return;
    const now = performance.now();
    if (now - stageSwipeRef.current.lastWheel < 360) return;
    stageSwipeRef.current.lastWheel = now;
    if (e.deltaX > 0 && step < 4) switchStep((step + 1) as 1 | 2 | 3 | 4);
    else if (e.deltaX < 0 && step > 1) switchStep((step - 1) as 1 | 2 | 3 | 4);
  }

  const tajwidColorStyle = (rule?: string | null): React.CSSProperties => {
    if (!profile.tajwidColors || !rule) return {};
    if (rule === 'ghunnah') return { color: 'var(--accent-fg)' };
    if (rule === 'mad_wajib') return { color: 'var(--rose-fg)' };
    if (rule === 'mad_aridh') return { color: 'var(--warm-fg)' };
    if (rule === 'qalqalah') return { color: 'var(--sky-fg)' };
    return {};
  };

  const activeStageMeta = STAGES[step - 1];
  const tikrarPct = Math.min(100, Math.round((tikrarCount / tikrarGoal) * 100));
  const hitTikrarMilestone = tikrarCount === 5 || tikrarCount >= tikrarGoal;

  return (
    <section className="space-y-4 v3-enter">
      {/* Header */}
      <div className="space-y-3" ref={surahPickerRef}>
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setShowSurahPicker((v) => !v)}
            className="text-left cursor-pointer min-w-0"
            title="Ketuk untuk memilih surah lain"
          >
            <p className="text-xs font-medium tnum" style={{ color: 'var(--text-muted)' }}>
              Sabaq (Hafal) · Hal. {currentVerse?.pageNumber || surahMeta.startPage}
            </p>
            <h1 className="text-lg font-bold tracking-[-0.02em] leading-tight truncate">
              QS. {surahMeta.nameLatin} : {profile.activeAyahStart}–{profile.activeAyahEnd} ▾
            </h1>
          </button>

          <button
            type="button"
            onClick={onToggleTajwid}
            className="btn-base btn-secondary px-3 py-1 rounded-full text-xs font-medium shrink-0"
          >
            Tajwid: {profile.tajwidColors ? 'Aktif' : 'Off'}
          </button>
        </div>

        {/* Unobtrusive Surah Picker (Outside-Tap & Esc Dismissible) */}
        <div className="collapse-grid" data-open={showSurahPicker ? 'true' : 'false'}>
          <div className="collapse-inner">
            <div
              className="p-2.5 rounded-[16px] border flex items-center gap-2"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-control)',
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
                className="flex-1 text-xs font-medium px-2.5 py-1.5 rounded-full border outline-none"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-primary)',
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
                className="btn-base btn-ghost px-2.5 py-1 rounded-full text-xs font-medium"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>

        {/* Tapered 4-Step Progress Capsule Bar */}
        <div className="grid grid-cols-4 gap-1.5 text-xs">
          {STAGES.map((s) => {
            const passed = s.num <= step;
            const active = s.num === step;
            return (
              <button
                key={s.num}
                type="button"
                onClick={() => switchStep(s.num)}
                className="btn-base text-left space-y-1 py-0.5"
              >
                <div
                  className="h-1.5 rounded-full overflow-hidden"
                  style={{ backgroundColor: 'var(--bg-subtle)' }}
                >
                  <div
                    className="step-bar-fill h-full w-full rounded-full"
                    style={{
                      backgroundColor: 'var(--btn-primary-bg)',
                      transform: `scaleX(${passed ? 1 : 0})`,
                    }}
                  />
                </div>
                <p
                  className="font-semibold truncate"
                  style={{ color: active ? 'var(--text-primary)' : 'var(--text-muted)' }}
                >
                  {s.label}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Ayah Number Pills */}
      {step !== 3 && verses.length > 0 && (
        <div className="flex items-center gap-1 overflow-x-auto pb-0.5 tnum">
          {verses.map((v, idx) => {
            const active = idx === selectedIdx;
            return (
              <button
                key={v.ayahNumber}
                type="button"
                onClick={() => pickAyah(idx)}
                className="btn-base px-3 py-1 rounded-full text-xs font-semibold shrink-0"
                style={{
                  backgroundColor: active ? 'var(--accent-tint)' : 'transparent',
                  color: active ? 'var(--accent-fg)' : 'var(--text-muted)',
                }}
              >
                Ayat {v.ayahNumber}
              </button>
            );
          })}
        </div>
      )}

      {/* BOOKMARK-RIBBON BOOK-LEAF MUSHAF CARD (Outer card swipe = Stage, Inner verse swipe = Ayah) */}
      <div
        ref={mushafCardRef}
        onPointerDown={(e) => onStagePointerDown('mushaf', e)}
        onPointerMove={onStagePointerMove}
        onPointerUp={endStageDrag}
        onPointerCancel={endStageDrag}
        onWheel={(e) => onStageWheel('mushaf', e)}
        onClickCapture={(e) => {
          if (stageSwipeRef.current.suppressClick) {
            e.preventDefault();
            e.stopPropagation();
          }
        }}
        className="card-leaf swipe-surface swipe-glide p-5 relative space-y-4 overflow-x-clip"
        style={{ backgroundColor: 'var(--bg-folio)' }}
      >
        {/* Sculpted Coral Silk Bookmark Ribbon */}
        <svg
          className="pointer-events-none absolute top-0 right-6 w-5 h-7"
          viewBox="0 0 20 28"
          fill="none"
          aria-hidden="true"
        >
          <path d="M0 0H20V26L10 20L0 26V0Z" fill="#E11D48" opacity="0.88" />
        </svg>

        <div
          className="flex items-center justify-between text-xs pr-7"
          style={{ color: 'var(--text-muted)' }}
        >
          <span className="tnum font-semibold">
            {step === 3
              ? `Ayat ${profile.activeAyahStart}–${profile.activeAyahEnd}`
              : currentVerse
              ? `Ayat ${currentVerse.ayahNumber} / ${verses[verses.length - 1]?.ayahNumber ?? verses.length}`
              : loadError
              ? 'Offline'
              : 'Memuat…'}
          </span>
          <span className="font-medium">{activeStageMeta.hint}</span>
        </div>

        {/* Dedicated Swipeable Verse Zone (Zone A: Swipe/Scroll here = Switch Ayah) */}
        <div
          ref={verseZoneRef}
          tabIndex={0}
          aria-label="Area ayat. Geser kiri atau kanan untuk ganti ayat."
          onPointerDown={onVersePointerDown}
          onPointerMove={onVersePointerMove}
          onPointerUp={endVerseDrag}
          onPointerCancel={endVerseDrag}
          onWheel={onVerseWheel}
          onClickCapture={(e) => {
            if (verseSwipeRef.current.suppressClick) {
              e.preventDefault();
              e.stopPropagation();
            }
          }}
          onKeyDown={(e) => {
            if (step === 3) return;
            if (e.key === 'ArrowRight' && selectedIdx < verses.length - 1) {
              e.preventDefault();
              pickAyah(selectedIdx + 1);
            } else if (e.key === 'ArrowLeft' && selectedIdx > 0) {
              e.preventDefault();
              pickAyah(selectedIdx - 1);
            }
          }}
          className="swipe-surface overflow-x-clip -mx-2 px-2 py-1 rounded-[18px] space-y-2"
        >
          {loading ? (
            <div className="py-10 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
              Menyiapkan teks Rasm Utsmani…
            </div>
          ) : loadError || !currentVerse ? (
            <div className="py-8 text-center space-y-3">
              <p className="text-xs leading-relaxed" style={{ color: 'var(--rose-fg)' }}>
                {loadError || 'Ayat untuk surah ini belum tersedia offline.'}
              </p>
              <button
                type="button"
                onClick={() => setReloadNonce((n) => n + 1)}
                className="btn-base btn-secondary px-4 h-9 rounded-full text-xs font-semibold"
              >
                Coba Muat Ulang
              </button>
            </div>
          ) : (
            <div
              key={leafAnim?.key ?? 'init'}
              ref={leafRef}
              dir="rtl"
              className={`swipe-glide font-quran text-3xl sm:text-4xl text-center py-2.5 flex flex-wrap items-center justify-center gap-x-3 gap-y-2 ${
                leafAnim?.dir === 'r'
                  ? 'anim-slide-r'
                  : leafAnim?.dir === 'l'
                  ? 'anim-slide-l'
                  : ''
              }`}
            >
              {step === 3 ? (
                <div className="w-full space-y-3.5 text-right">
                  <p className="text-2xl sm:text-3xl leading-loose">
                    {verses.map((v) => (
                      <React.Fragment key={v.ayahNumber}>
                        {v.textUthmani}
                        <AyahEndMark surahNumber={v.surahNumber} ayahNumber={v.ayahNumber} />{' '}
                      </React.Fragment>
                    ))}
                  </p>

                  {bridgeVerse && (
                    <div
                      className="p-3.5 rounded-[18px] border border-dashed text-right space-y-1"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-control)',
                      }}
                    >
                      <p
                        dir="ltr"
                        className="text-xs font-sans font-medium text-left"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        Jembatan ke Ayat Berikutnya (Ayat {bridgeVerse.ayahNumber})
                      </p>
                      <p className="text-2xl">
                        {bridgeVerse.textUthmani}
                        <AyahEndMark
                          surahNumber={bridgeVerse.surahNumber}
                          ayahNumber={bridgeVerse.ayahNumber}
                        />
                      </p>
                    </div>
                  )}
                </div>
              ) : (
                <>
                  {currentVerse.words.map((w, idx) => {
                    const masked = hideLevel === 2 || (hideLevel === 1 && idx % 2 === 1);
                    const isHidden = masked && !revealedWords[idx];
                    const animCls = idx === lastFlippedWord ? 'anim-word-reveal' : '';
                    if (isHidden) {
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => {
                            setRevealedWords((prev) => ({ ...prev, [idx]: true }));
                            setLastFlippedWord(idx);
                          }}
                          className={`btn-base ${animCls} px-4 py-0.5 rounded-full border border-dashed text-base font-sans font-semibold`}
                          style={{
                            backgroundColor: 'var(--accent-tint)',
                            borderColor: 'var(--accent-fg)',
                            color: 'var(--accent-fg)',
                          }}
                        >
                          •••
                        </button>
                      );
                    }
                    return (
                      <span
                        key={idx}
                        onClick={() => {
                          setRevealedWords((prev) => ({ ...prev, [idx]: !prev[idx] }));
                          setLastFlippedWord(idx);
                        }}
                        className={`cursor-pointer px-1 inline-block ${animCls}`}
                        style={tajwidColorStyle(w.tajwid)}
                      >
                        {w.ar}
                      </span>
                    );
                  })}
                  <AyahEndMark
                    surahNumber={currentVerse.surahNumber}
                    ayahNumber={currentVerse.ayahNumber}
                  />
                </>
              )}
            </div>
          )}

          {/* Morphing Ayah Dots */}
          {step !== 3 && verses.length > 1 && (
            <div className="flex items-center justify-center gap-1.5" aria-label="Indikator ayat">
              {verses.map((v, i) => (
                <button
                  key={v.ayahNumber}
                  type="button"
                  onClick={() => pickAyah(i)}
                  aria-label={`Ayat ${v.ayahNumber}`}
                  className="swipe-dot btn-base"
                  style={{
                    width: i === selectedIdx ? '18px' : '5px',
                    height: '5px',
                    backgroundColor:
                      i === selectedIdx ? 'var(--accent-dot)' : 'var(--border-control)',
                  }}
                />
              ))}
            </div>
          )}
        </div>

        {/* Collapsible Tajwid Key */}
        <div className="collapse-grid" data-open={profile.tajwidColors ? 'true' : 'false'}>
          <div className="collapse-inner">
            <div
              className="flex flex-wrap items-center justify-center gap-3.5 text-xs pt-3 border-t"
              style={{
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-muted)',
              }}
            >
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: 'var(--accent-dot)' }}
                />
                Dengung
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: 'var(--rose-dot)' }}
                />
                Panjang 4–5
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: 'var(--warm-dot)' }}
                />
                Panjang Akhir
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: 'var(--sky-dot)' }}
                />
                Pantul
              </span>
            </div>
          </div>
        </div>

        {/* Collapsible Word-by-Word & Kemenag Translation (Step 1 only) */}
        <div
          className="collapse-grid"
          data-open={step === 1 && Boolean(currentVerse) ? 'true' : 'false'}
        >
          <div className="collapse-inner">
            {currentVerse && (
              <div
                className="space-y-3 pt-3 border-t"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                {currentVerse.words.some((w) => w.tr) && (
                  <div dir="rtl" className="flex flex-wrap items-center justify-center gap-1.5">
                    {currentVerse.words.map((w, i) =>
                      w.tr ? (
                        <div
                          key={`${currentVerse.ayahNumber}_${i}`}
                          className="px-2.5 py-1 rounded-[12px] text-center anim-curtain"
                          style={{
                            backgroundColor: 'var(--bg-surface)',
                            border: '1px solid var(--border-hairline)',
                            animationDelay: `${i * 35}ms`,
                          }}
                        >
                          <div className="font-quran text-lg leading-none">{w.ar}</div>
                          <div className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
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
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    “{currentVerse.translationId}”
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* SCULPTED ACTION CARD (Zone B: Swipe/Scroll here = Switch Stage 1-4) */}
      <div className="space-y-2">
        <div
          key={ctrlAnim?.key ?? 'ctrl-init'}
          ref={ctrlCardRef}
          tabIndex={0}
          aria-label="Kartu tahap hafalan. Geser kiri atau kanan untuk pindah tahap."
          onPointerDown={(e) => onStagePointerDown('ctrl', e)}
          onPointerMove={onStagePointerMove}
          onPointerUp={endStageDrag}
          onPointerCancel={endStageDrag}
          onWheel={(e) => onStageWheel('ctrl', e)}
          onClickCapture={(e) => {
            if (stageSwipeRef.current.suppressClick) {
              e.preventDefault();
              e.stopPropagation();
            }
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowRight' && step < 4) {
              e.preventDefault();
              switchStep((step + 1) as 1 | 2 | 3 | 4);
            } else if (e.key === 'ArrowLeft' && step > 1) {
              e.preventDefault();
              switchStep((step - 1) as 1 | 2 | 3 | 4);
            }
          }}
          className={`card-leaf swipe-surface swipe-glide p-4 space-y-3 relative overflow-visible ${
            ctrlAnim?.dir === 'r'
              ? 'anim-slide-r'
              : ctrlAnim?.dir === 'l'
              ? 'anim-slide-l'
              : ''
          }`}
        >
          {step === 1 && (
            <>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className={`${isPlaying ? 'wave-on' : ''} flex items-end gap-0.5 h-4 shrink-0`}
                    aria-hidden="true"
                  >
                    {[8, 14, 10, 12, 6].map((h, i) => (
                      <span
                        key={i}
                        className="w-1 rounded-full"
                        style={{
                          height: `${h}px`,
                          backgroundColor: isPlaying
                            ? 'var(--accent-dot)'
                            : 'var(--border-strong)',
                        }}
                      />
                    ))}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold truncate">{activeQari.name}</p>
                    <div
                      className="flex items-center gap-1.5 text-xs tnum"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      <button
                        type="button"
                        onClick={cycleTempo}
                        className="hover:underline cursor-pointer"
                      >
                        {playbackRate === 1 ? 'Normal' : `${playbackRate}×`}
                      </button>
                      <span>·</span>
                      <button
                        type="button"
                        onClick={cycleLoop}
                        className="hover:underline cursor-pointer"
                      >
                        {isPlaying
                          ? `Memutar ${currentLoop}/${loopTarget}`
                          : `Ulang ${loopTarget} kali`}
                      </button>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={cycleQari}
                  className="btn-base btn-ghost px-2.5 py-1 rounded-full text-xs font-medium shrink-0"
                >
                  Ganti Qari
                </button>
              </div>

              <div className="flex items-center gap-2">
                {/* Fixed-size button so Putar Bacaan <-> Jeda never shifts layout */}
                <button
                  type="button"
                  disabled={!currentVerse}
                  onClick={playCurrentVerseAudio}
                  className="btn-base btn-secondary w-[138px] h-10 px-3 shrink-0 rounded-full text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                >
                  <span className="icon-morph-stack w-3.5 h-3.5 shrink-0">
                    <span
                      className="icon-morph-layer"
                      data-shown={!isPlaying ? 'true' : 'false'}
                    >
                      <IconPlay size={13} />
                    </span>
                    <span
                      className="icon-morph-layer"
                      data-shown={isPlaying ? 'true' : 'false'}
                    >
                      <IconPause size={13} />
                    </span>
                  </span>
                  <span>{isPlaying ? 'Jeda' : 'Putar Bacaan'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => switchStep(2)}
                  className="btn-base btn-primary flex-1 h-10 px-4 rounded-full text-xs font-semibold whitespace-nowrap"
                >
                  Lanjut Mengulang
                </button>
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span style={{ color: 'var(--text-secondary)' }}>Tampilan Kata</span>
                  <span
                    key={tikrarFxKey}
                    className={`relative font-semibold tnum ${
                      tikrarFxKey > 0 ? 'anim-text-swap' : ''
                    }`}
                    style={{ color: 'var(--accent-fg)' }}
                  >
                    {tikrarFxKey > 0 && hitTikrarMilestone && (
                      <span
                        className="pointer-events-none absolute -inset-1.5 rounded-full anim-burst-ring"
                        style={{ border: '1.5px solid var(--accent-dot)' }}
                      />
                    )}
                    {tikrarCount} / {tikrarGoal} kali
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-1.5 text-xs">
                  {HIDE_LEVELS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => {
                        setHideLevel(opt.value);
                        setRevealedWords({});
                        setLastFlippedWord(-1);
                      }}
                      className="btn-base py-1.5 rounded-full font-medium"
                      style={{
                        backgroundColor:
                          hideLevel === opt.value ? 'var(--accent-tint)' : 'var(--bg-subtle)',
                        color:
                          hideLevel === opt.value ? 'var(--accent-fg)' : 'var(--text-secondary)',
                      }}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                <div
                  className="h-1.5 rounded-full overflow-hidden"
                  style={{ backgroundColor: 'var(--bg-subtle)' }}
                >
                  <div
                    className="tikrar-bar h-full rounded-full"
                    style={{
                      width: `${tikrarPct}%`,
                      backgroundColor: 'var(--btn-primary-bg)',
                    }}
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 relative">
                <button
                  type="button"
                  onClick={handleIncrementTikrar}
                  className="btn-base btn-primary relative flex-1 h-10 px-4 rounded-full text-xs font-semibold tnum overflow-visible"
                >
                  {tikrarFxKey > 0 && (
                    <span
                      key={tikrarFxKey}
                      className="pointer-events-none absolute left-1/2 -top-2 px-2 py-0.5 rounded-full text-[11px] font-bold anim-float-plus"
                      style={{
                        backgroundColor: 'var(--accent-tint)',
                        color: 'var(--accent-fg)',
                      }}
                    >
                      +1
                    </span>
                  )}
                  Catat Ulangan (+1)
                </button>
                <button
                  type="button"
                  onClick={() => switchStep(3)}
                  className="btn-base btn-secondary h-10 px-4 rounded-full text-xs font-semibold"
                >
                  Sambung
                </button>
              </div>
            </>
          )}

          {step === 3 && (
            <>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                Baca ayat {profile.activeAyahStart}–{profile.activeAyahEnd} bersambung sampai awal
                ayat berikutnya sebanyak 3 kali agar transisi blok mengalir lancar.
              </p>
              <button
                type="button"
                onClick={() => switchStep(4)}
                className="btn-base btn-primary w-full h-10 rounded-full text-xs font-semibold"
              >
                Lanjut Cek Suara
              </button>
            </>
          )}

          {step === 4 && (
            <>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className="relative w-8 h-8 rounded-full flex items-center justify-center shrink-0"
                    style={{
                      backgroundColor: isRecording ? 'var(--rose-tint)' : 'var(--accent-tint)',
                      color: isRecording ? 'var(--rose-fg)' : 'var(--accent-fg)',
                    }}
                  >
                    {isRecording && (
                      <span
                        className="pointer-events-none absolute inset-0 rounded-full mic-sonar"
                        style={{ border: '1.5px solid var(--rose-dot)' }}
                      />
                    )}
                    <IconMic size={14} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold">Cek Bacaan Mandiri</p>
                    <p className="text-xs truncate" style={{ color: 'var(--text-muted)' }}>
                      {isRecording
                        ? 'Merekam bacaanmu…'
                        : recordedUrl
                        ? 'Rekaman siap diputar ulang'
                        : 'Rekam suaramu lalu bandingkan'}
                    </p>
                  </div>
                </div>
                <div
                  className={`${isRecording ? 'wave-on' : ''} flex items-end gap-1 h-5 shrink-0`}
                  aria-hidden="true"
                >
                  {[8, 14, 10, 6].map((h, i) => (
                    <span
                      key={i}
                      className="w-1 rounded-full"
                      style={{
                        height: `${h}px`,
                        backgroundColor: isRecording
                          ? 'var(--rose-dot)'
                          : 'var(--accent-dot)',
                      }}
                    />
                  ))}
                </div>
              </div>

              {recordedUrl && (
                <div
                  className="p-2 rounded-[14px]"
                  style={{ backgroundColor: 'var(--bg-subtle)' }}
                >
                  <audio controls src={recordedUrl} className="h-8 w-full" />
                </div>
              )}

              {micNote && (
                <p className="text-xs leading-snug" style={{ color: 'var(--text-secondary)' }}>
                  {micNote}
                </p>
              )}

              <div className="flex items-center gap-2">
                {/* Fixed-size recording button so Rekam Suara <-> Hentikan never shifts layout */}
                <button
                  type="button"
                  onClick={toggleVoiceRecording}
                  className="btn-base btn-secondary w-[128px] h-10 px-3 shrink-0 rounded-full text-xs font-semibold inline-flex items-center justify-center whitespace-nowrap"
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
                  className="btn-base btn-primary flex-1 h-10 px-4 rounded-full text-xs font-semibold whitespace-nowrap"
                >
                  {isSaving ? 'Menyimpan…' : 'Tandai Lancar'}
                </button>
              </div>
            </>
          )}
        </div>

        {/* Morphing Stage Dots */}
        <div className="flex items-center justify-center gap-1.5" aria-label="Indikator tahap hafalan">
          {STAGES.map((s) => (
            <button
              key={s.num}
              type="button"
              onClick={() => switchStep(s.num)}
              aria-label={`Tahap ${s.label}`}
              className="swipe-dot btn-base"
              style={{
                width: s.num === step ? '20px' : '6px',
                backgroundColor:
                  s.num === step ? 'var(--btn-primary-bg)' : 'var(--border-strong)',
              }}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
