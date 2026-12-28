import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  getEveryAyahAudioUrl,
  JUZ_30_REVERSE_SURAHS,
  SURAH_CATALOG,
} from '../data/quranCatalog';
import {
  computeNextBlock,
  evaluateAdaptiveDiscipline,
  type HifzProfileDoc,
  type MemorizationItemDoc,
} from '../lib/bentengEngine';
import {
  IconArrowRight,
  IconCheck,
  IconChevronRight,
  IconPause,
  IconPlay,
  IconRepeat,
  IconShieldCheck,
  IconStar,
  SlotEmblem,
} from './MutqinIcons';
import { ModalSheet } from './ModalSheet';
import { SegmentedTabs } from './SegmentedTabs';

type TimeSlot = 'pagi' | 'siang' | 'malam';
const SLOTS: readonly TimeSlot[] = ['pagi', 'siang', 'malam'];

const TIME_SLOT_OPTIONS = [
  { value: 'pagi' as const, label: 'Pagi' },
  { value: 'siang' as const, label: 'Siang' },
  { value: 'malam' as const, label: 'Malam' },
];

interface BentengHomeViewProps {
  profile: HifzProfileDoc;
  items: MemorizationItemDoc[];
  today: string;
  isSaving: boolean;
  onOpenOnboarding: (slide?: 0 | 1 | 2) => void;
  onOpenGlossary: (key?: string) => void;
  onOpenSabaq: () => void;
  onOpenQuiz: () => void;
  onOpenMushaf: (page: number, subtab: 'page' | 'heatmap' | 'mutasyabihat') => void;
  onTogglePrayerSlot: (slotName: string) => Promise<void>;
  onShowMilestone: (title: string, body: string) => void;
  onRecordTahdhir: (params: {
    surahNameLatin: string;
    ayahStart: number;
    ayahEnd: number;
  }) => Promise<void>;
}

export function BentengHomeView({
  profile,
  items,
  today,
  isSaving,
  onOpenOnboarding,
  onOpenGlossary,
  onOpenSabaq,
  onOpenQuiz,
  onOpenMushaf,
  onTogglePrayerSlot,
  onShowMilestone,
  onRecordTahdhir,
}: BentengHomeViewProps) {
  const [timeSlot, setTimeSlot] = useState<TimeSlot>('pagi');
  const [selectedStepIdx, setSelectedStepIdx] = useState<number>(1);
  const [journeyOpen, setJourneyOpen] = useState(false);
  const [tahdhirPlaying, setTahdhirPlaying] = useState(false);
  const [justCheckedPrayer, setJustCheckedPrayer] = useState<string | null>(null);

  // Swipeable Hero Deck state
  const trackRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef({
    ptr: null as number | null,
    startX: 0,
    startY: 0,
    dx: 0,
    dragging: false,
    axis: null as 'x' | 'y' | null,
    t0: 0,
    width: 340,
    suppressClick: false,
  });
  const [dragDx, setDragDx] = useState<number | null>(null);
  const [dragThumbIdx, setDragThumbIdx] = useState<number | null>(null);
  const lastWheelRef = useRef(0);

  const tahdhirAudioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    return () => {
      tahdhirAudioRef.current?.pause();
    };
  }, []);

  const activeSurahMeta =
    SURAH_CATALOG.find((s) => s.number === profile.activeSurah) ||
    SURAH_CATALOG.find((s) => s.number === 78)!;

  const lookAheadBlock = useMemo(
    () =>
      computeNextBlock(
        profile.track,
        profile.dailyMinutes,
        profile.activeSurah,
        profile.activeAyahEnd
      ),
    [profile.track, profile.dailyMinutes, profile.activeSurah, profile.activeAyahEnd]
  );

  const discipline = useMemo(
    () => evaluateAdaptiveDiscipline(items, today),
    [items, today]
  );

  const salahToday = profile.salahChecksDate === today ? profile.salahChecks : [];
  const prayerSectionRef = useRef<HTMLDivElement | null>(null);

  const fiveSteps = useMemo(
    () => [
      {
        key: 'tahdhir',
        short: 'Dengar',
        term: 'Tahdhir',
        done: profile.tahdhirDoneDate === today,
        desc: `Dengarkan QS. ${lookAheadBlock.surahMeta.nameLatin} ${lookAheadBlock.ayahStart}–${lookAheadBlock.ayahEnd} malam ini agar lidah cepat akrab.`,
        cta: 'Dengar',
        action: () => setTimeSlot('malam'),
      },
      {
        key: 'sabaq',
        short: 'Hafal',
        term: 'Sabaq',
        done: profile.sabaqDoneDate === today,
        desc: `Hafalkan QS. ${activeSurahMeta.nameLatin} ayat ${profile.activeAyahStart}–${profile.activeAyahEnd} lewat 4 langkah tenang.`,
        cta: 'Mulai →',
        action: onOpenSabaq,
      },
      {
        key: 'sabqi',
        short: 'Ulang',
        term: 'Sabqi',
        done: profile.sabqiDoneDate === today,
        desc:
          discipline.sabqiQueue.length > 0
            ? `Ulangi ${discipline.sabqiQueue.length} halaman hafalan 7 hari terakhir agar kuat menempel.`
            : 'Ulangi hafalan 7 hari terakhir agar kuat menempel.',
        cta: 'Buka →',
        action: () =>
          onOpenMushaf(
            discipline.sabqiQueue[0]?.pageNumber || activeSurahMeta.startPage,
            'page'
          ),
      },
      {
        key: 'rabt',
        short: 'Shalat',
        term: 'Rabt',
        done: salahToday.length >= 2,
        desc: 'Bacalah ayat barumu di rakaat shalat fardhu atau sunnah.',
        cta: 'Tandai',
        action: () =>
          prayerSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }),
      },
      {
        key: 'manzil',
        short: 'Jaga',
        term: 'Manzil',
        done: profile.manzilDoneDate === today,
        desc:
          discipline.manzilQueue.length > 0
            ? `${discipline.manzilQueue.length} halaman jatuh tempo muraja’ah terjadwal.`
            : 'Ulang terjadwal surah lama supaya tetap awet.',
        cta: 'Uji →',
        action: onOpenQuiz,
      },
    ],
    [
      profile.tahdhirDoneDate,
      profile.sabaqDoneDate,
      profile.sabqiDoneDate,
      profile.manzilDoneDate,
      profile.activeAyahStart,
      profile.activeAyahEnd,
      today,
      lookAheadBlock,
      activeSurahMeta,
      discipline.sabqiQueue,
      discipline.manzilQueue,
      salahToday.length,
      onOpenSabaq,
      onOpenMushaf,
      onOpenQuiz,
    ]
  );

  const fortressesCompletedCount = fiveSteps.filter((s) => s.done).length;
  const activeStep = fiveSteps[selectedStepIdx] || fiveSteps[1];

  const surahStageMap = useMemo(() => {
    const map = new Map<number, 'manzil' | 'sabqi'>();
    for (const item of items) {
      const existing = map.get(item.surahNumber);
      if (item.fortressStage === 'sabqi') {
        map.set(item.surahNumber, 'sabqi');
      } else if (!existing) {
        map.set(item.surahNumber, 'manzil');
      }
    }
    return map;
  }, [items]);

  const orderedTrackSurahs = useMemo(() => {
    if (profile.track === 'juz30_reverse') {
      return JUZ_30_REVERSE_SURAHS;
    }
    return [...SURAH_CATALOG].sort((a, b) => a.number - b.number);
  }, [profile.track]);

  const pathNodes = useMemo(() => {
    const activeIdx = Math.max(
      0,
      orderedTrackSurahs.findIndex((s) => s.number === profile.activeSurah)
    );
    const start = Math.max(0, activeIdx - 2);
    return orderedTrackSurahs.slice(start, start + 4);
  }, [orderedTrackSurahs, profile.activeSurah]);

  const totalTrackSurahs =
    profile.track === 'juz30_reverse' ? JUZ_30_REVERSE_SURAHS.length : orderedTrackSurahs.length;
  const completedTrackCount = useMemo(() => {
    const trackSet = new Set(orderedTrackSurahs.map((s) => s.number));
    let count = 0;
    for (const [surahNum, stage] of surahStageMap.entries()) {
      if (trackSet.has(surahNum) && stage === 'manzil') count += 1;
    }
    return count;
  }, [orderedTrackSurahs, surahStageMap]);

  const trackProgressPct = Math.min(
    100,
    Math.round((completedTrackCount / Math.max(1, totalTrackSurahs)) * 100)
  );

  const ringPct = Math.round((fortressesCompletedCount / 5) * 100);
  const ringCircumference = 2 * Math.PI * 30;
  const ringOffset = ringCircumference * (1 - ringPct / 100);

  const slotIdx = SLOTS.indexOf(timeSlot);

  // Hero Swipe Pointer Handlers
  function handleDeckPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const w = trackRef.current?.clientWidth || 340;
    dragStateRef.current = {
      ptr: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      dx: 0,
      dragging: false,
      axis: null,
      t0: performance.now(),
      width: w,
      suppressClick: false,
    };
  }

  function handleDeckPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const st = dragStateRef.current;
    if (e.pointerId !== st.ptr) return;
    const dX = e.clientX - st.startX;
    const dY = e.clientY - st.startY;
    if (!st.axis) {
      if (Math.abs(dX) < 8 && Math.abs(dY) < 8) return;
      st.axis = Math.abs(dX) >= Math.abs(dY) ? 'x' : 'y';
      if (st.axis === 'x') {
        st.dragging = true;
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // Ignore capture failures
        }
      }
    }
    if (st.axis !== 'x') return;

    let adj = dX;
    if ((slotIdx === 0 && dX > 0) || (slotIdx === 2 && dX < 0)) {
      adj = dX * 0.28;
    }
    st.dx = adj;
    setDragDx(adj);
    const stepW = st.width + 12;
    const frac = Math.max(0, Math.min(2, slotIdx - adj / Math.max(1, stepW)));
    setDragThumbIdx(frac);
  }

  function finishDeckDrag(e: React.PointerEvent<HTMLDivElement>) {
    const st = dragStateRef.current;
    if (e.pointerId !== st.ptr) return;
    st.ptr = null;
    if (!st.dragging) return;
    st.dragging = false;

    const v = Math.abs(st.dx) / Math.max(1, performance.now() - st.t0);
    let nextIdx = slotIdx;
    if (Math.abs(st.dx) > st.width * 0.22 || (Math.abs(st.dx) > 22 && v > 0.35)) {
      if (st.dx < 0 && slotIdx < 2) nextIdx = slotIdx + 1;
      else if (st.dx > 0 && slotIdx > 0) nextIdx = slotIdx - 1;
    }
    if (Math.abs(st.dx) > 10) {
      st.suppressClick = true;
      window.setTimeout(() => {
        dragStateRef.current.suppressClick = false;
      }, 60);
    }
    setDragDx(null);
    setDragThumbIdx(null);
    if (nextIdx !== slotIdx) {
      setTimeSlot(SLOTS[nextIdx]);
    }
  }

  function handleDeckWheel(e: React.WheelEvent<HTMLDivElement>) {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY) || Math.abs(e.deltaX) < 18) return;
    const now = performance.now();
    if (now - lastWheelRef.current < 360) return;
    lastWheelRef.current = now;
    if (e.deltaX > 0 && slotIdx < 2) setTimeSlot(SLOTS[slotIdx + 1]);
    else if (e.deltaX < 0 && slotIdx > 0) setTimeSlot(SLOTS[slotIdx - 1]);
  }

  async function handlePlayAndCompleteTahdhir() {
    if (!tahdhirAudioRef.current) {
      tahdhirAudioRef.current = new Audio();
    }
    const audio = tahdhirAudioRef.current;

    if (tahdhirPlaying) {
      audio.pause();
      setTahdhirPlaying(false);
      return;
    }

    audio.src = getEveryAyahAudioUrl(
      profile.preferredQari,
      lookAheadBlock.surahNumber,
      lookAheadBlock.ayahStart
    );
    setTahdhirPlaying(true);
    audio.onended = () => setTahdhirPlaying(false);
    audio.onerror = () => setTahdhirPlaying(false);
    audio.play().catch(() => setTahdhirPlaying(false));

    await onRecordTahdhir({
      surahNameLatin: lookAheadBlock.surahMeta.nameLatin,
      ayahStart: lookAheadBlock.ayahStart,
      ayahEnd: lookAheadBlock.ayahEnd,
    });
  }

  async function handlePrayerClick(slot: string) {
    setJustCheckedPrayer(slot);
    await onTogglePrayerSlot(slot);
    window.setTimeout(() => setJustCheckedPrayer(null), 500);
  }

  const firstName = (profile.displayName || 'Penghafal').split(' ')[0];
  const baseTranslate = `calc(${-slotIdx * 100}% - ${slotIdx * 12}px)`;
  const trackTransform =
    dragDx !== null ? `translate3d(calc(${baseTranslate} + ${dragDx}px), 0, 0)` : `translate3d(${baseTranslate}, 0, 0)`;

  return (
    <section className="space-y-5 v3-enter">
      {/* ARABIC SALAM GREETING */}
      <div className="flex items-end justify-between gap-2">
        <div>
          <p
            dir="rtl"
            lang="ar"
            className="font-salam text-[17px] text-left"
            style={{ color: 'var(--text-secondary)' }}
          >
            السَّلَامُ عَلَيْكُمْ
          </p>
          <h1 className="text-xl font-bold tracking-[-0.025em] leading-tight mt-0.5">
            {firstName}
          </h1>
        </div>
        <button
          type="button"
          onClick={() => onOpenOnboarding(0)}
          className="btn-base px-3 py-1 rounded-full text-xs font-semibold shrink-0"
          style={{
            backgroundColor: 'var(--bg-surface)',
            color: 'var(--text-secondary)',
            boxShadow: 'var(--shadow-pill)',
          }}
        >
          Panduan
        </button>
      </div>

      {/* CALM UDZUR BANNER (When Active) */}
      <div className="collapse-grid" data-open={profile.udzurMode ? 'true' : 'false'}>
        <div className="collapse-inner">
          <div
            className="p-3.5 rounded-[20px] flex items-start gap-2.5 text-xs"
            style={{ backgroundColor: 'var(--sky-tint)', color: 'var(--sky-fg)' }}
          >
            <span className="mt-0.5 shrink-0">
              <IconShieldCheck size={16} />
            </span>
            <div className="space-y-0.5">
              <p className="font-bold">
                Mode Istirahat Aktif · Catatan {profile.streakDays} Hari Aman
              </p>
              <p className="opacity-90 leading-snug">
                Target dialihkan ke simakan audio ringan tanpa mengurangi catatan harianmu.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* GLIDING TIME-SLOT PILL + SWIPEABLE CORNER-SCOOP HERO DECK */}
      <div className="space-y-3">
        <SegmentedTabs
          options={TIME_SLOT_OPTIONS}
          value={timeSlot}
          onChange={setTimeSlot}
          dragIndex={dragThumbIdx}
        />

        <div
          role="region"
          aria-label="Kartu fokus Pagi, Siang, dan Malam"
          tabIndex={0}
          onPointerDown={handleDeckPointerDown}
          onPointerMove={handleDeckPointerMove}
          onPointerUp={finishDeckDrag}
          onPointerCancel={finishDeckDrag}
          onWheel={handleDeckWheel}
          onClickCapture={(e) => {
            if (dragStateRef.current.suppressClick) {
              e.preventDefault();
              e.stopPropagation();
            }
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowRight' && slotIdx < 2) {
              e.preventDefault();
              setTimeSlot(SLOTS[slotIdx + 1]);
            } else if (e.key === 'ArrowLeft' && slotIdx > 0) {
              e.preventDefault();
              setTimeSlot(SLOTS[slotIdx - 1]);
            }
          }}
          className={`hero-deck-viewport ${dragDx !== null ? 'is-dragging' : ''}`}
        >
          <div
            ref={trackRef}
            className={`hero-deck-track ${dragDx !== null ? 'is-dragging' : ''}`}
            style={{ transform: trackTransform }}
          >
            {/* SLIDE 0: PAGI (Sabaq or Adaptive Brake) */}
            <div className="hero-slide" data-active={timeSlot === 'pagi' ? 'true' : 'false'}>
              {discipline.sabqiBrakeActive && discipline.weakItem ? (
                <div className="card-scoop p-5">
                  <div className="scoop-pocket">
                    <span
                      className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold tnum"
                      style={{ backgroundColor: 'var(--warm-tint)', color: 'var(--warm-fg)' }}
                    >
                      Hal. {discipline.weakItem.pageNumber}
                    </span>
                  </div>
                  <div className="space-y-3.5">
                    <div className="pr-20 space-y-1.5">
                      <div className="flex items-center gap-2">
                        <SlotEmblem kind="brake" />
                        <p
                          className="text-xs font-semibold uppercase tracking-[0.04em]"
                          style={{ color: 'var(--warm-fg)' }}
                        >
                          Jeda Ayat Baru
                        </p>
                      </div>
                      <h2 className="text-lg font-bold tracking-[-0.02em] leading-snug">
                        Kuatkan dulu sebelum lanjut
                      </h2>
                      <p
                        className="text-xs leading-relaxed"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        QS. {discipline.weakItem.surahName} kemarin masih agak ragu. Yuk mantapkan
                        dulu tanpa mengurangi catatan harianmu.
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          onOpenMushaf(discipline.weakItem!.pageNumber, 'mutasyabihat')
                        }
                        className="btn-base btn-caution flex-1 h-10 px-4 rounded-full text-xs font-semibold"
                      >
                        Latih Ayat Mirip
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenMushaf(discipline.weakItem!.pageNumber, 'page')}
                        className="btn-base btn-secondary h-10 px-4 rounded-full text-xs font-semibold"
                      >
                        Mushaf
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="card-scoop p-5">
                  <div className="scoop-pocket">
                    <span
                      className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold tnum"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        color: 'var(--text-secondary)',
                        boxShadow: 'var(--shadow-pill)',
                      }}
                    >
                      ~{Math.max(8, Math.round(profile.dailyMinutes * 0.4))} mnt
                    </span>
                  </div>
                  <div className="space-y-3.5">
                    <div className="pr-20 space-y-1.5">
                      <div className="flex items-center gap-2">
                        <SlotEmblem kind="pagi" />
                        <p
                          className="text-xs font-semibold uppercase tracking-[0.04em]"
                          style={{ color: 'var(--accent-fg)' }}
                        >
                          Sabaq (Hafal) · Ayat {profile.activeAyahStart}–{profile.activeAyahEnd}
                        </p>
                      </div>
                      <h2 className="text-2xl font-bold tracking-[-0.025em] leading-tight">
                        QS. {activeSurahMeta.nameLatin}
                      </h2>
                      <p
                        className="text-xs leading-relaxed"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        Mulai perlahan dengan mendengarkan Qari, lalu ulangi kata demi kata hingga
                        lancar.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={onOpenSabaq}
                      className="btn-base btn-primary w-full h-11 rounded-full text-xs font-semibold flex items-center justify-center gap-2"
                    >
                      <span>Mulai Menghafal</span>
                      <IconArrowRight size={14} />
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* SLIDE 1: SIANG (Sabqi) */}
            <div className="hero-slide" data-active={timeSlot === 'siang' ? 'true' : 'false'}>
              <div className="card-scoop p-5">
                <div className="scoop-pocket">
                  <span
                    className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold tnum"
                    style={{ backgroundColor: 'var(--warm-tint)', color: 'var(--warm-fg)' }}
                  >
                    {discipline.sabqiQueue.length > 0
                      ? `${discipline.sabqiQueue.length} Hal.`
                      : `Hal. ${activeSurahMeta.startPage}`}
                  </span>
                </div>
                <div className="space-y-3.5">
                  <div className="pr-20 space-y-1.5">
                    <div className="flex items-center gap-2">
                      <SlotEmblem kind="siang" />
                      <p
                        className="text-xs font-semibold uppercase tracking-[0.04em]"
                        style={{ color: 'var(--warm-fg)' }}
                      >
                        Sabqi (Ulang) · 7 Hari Terakhir
                      </p>
                    </div>
                    <h2 className="text-xl font-bold tracking-[-0.02em] leading-tight">
                      {discipline.sabqiQueue[0]
                        ? `Jaga Hal. ${discipline.sabqiQueue[0].pageNumber} (${discipline.sabqiQueue[0].surahName})`
                        : 'Jaga hafalan pekan ini'}
                    </h2>
                    <p
                      className="text-xs leading-relaxed"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      Cek kelancaran dengan tutup ayat agar ingatan baru benar-benar melekat kuat.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        onOpenMushaf(
                          discipline.sabqiQueue[0]?.pageNumber ||
                            discipline.manzilQueue[0]?.pageNumber ||
                            activeSurahMeta.startPage,
                          'page'
                        )
                      }
                      className="btn-base btn-primary flex-1 h-10 px-4 rounded-full text-xs font-semibold"
                    >
                      Mulai Mengulang
                    </button>
                    <button
                      type="button"
                      onClick={onOpenQuiz}
                      className="btn-base btn-secondary h-10 px-4 rounded-full text-xs font-semibold"
                    >
                      Latihan Uji
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* SLIDE 2: MALAM (Tahdhir) */}
            <div className="hero-slide" data-active={timeSlot === 'malam' ? 'true' : 'false'}>
              <div className="card-scoop p-5">
                <div className="scoop-pocket">
                  <span
                    className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold tnum"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      color: 'var(--text-secondary)',
                      boxShadow: 'var(--shadow-pill)',
                    }}
                  >
                    10 mnt
                  </span>
                </div>
                <div className="space-y-3.5">
                  <div className="pr-20 space-y-1.5">
                    <div className="flex items-center gap-2">
                      <SlotEmblem kind="malam" />
                      <p
                        className="text-xs font-semibold uppercase tracking-[0.04em]"
                        style={{ color: 'var(--sky-fg)' }}
                      >
                        Tahdhir (Dengar) · Porsi Esok
                      </p>
                    </div>
                    <h2 className="text-xl font-bold tracking-[-0.02em] leading-tight">
                      QS. {lookAheadBlock.surahMeta.nameLatin} : {lookAheadBlock.ayahStart}–
                      {lookAheadBlock.ayahEnd}
                    </h2>
                    <p
                      className="text-xs leading-relaxed"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      Dengarkan 5 kali sebelum tidur agar esok pagi lidah lebih cepat akrab saat
                      menghafal.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={handlePlayAndCompleteTahdhir}
                    className="btn-base btn-primary w-full h-11 rounded-full text-xs font-semibold inline-flex items-center justify-center gap-2"
                  >
                    <span className="icon-morph-stack w-3.5 h-3.5 shrink-0">
                      <span
                        className="icon-morph-layer"
                        data-shown={!tahdhirPlaying ? 'true' : 'false'}
                      >
                        <IconPlay size={13} />
                      </span>
                      <span
                        className="icon-morph-layer"
                        data-shown={tahdhirPlaying ? 'true' : 'false'}
                      >
                        <IconPause size={13} />
                      </span>
                    </span>
                    <span>{tahdhirPlaying ? 'Jeda Bacaan Esok' : 'Putar Bacaan Esok'}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Morphing Pagination Dots */}
        <div className="flex items-center justify-center gap-1.5 pt-0.5" aria-label="Posisi kartu waktu">
          {SLOTS.map((slot, i) => (
            <button
              key={slot}
              type="button"
              onClick={() => setTimeSlot(slot)}
              aria-label={`Kartu ${slot}`}
              className="swipe-dot btn-base"
              style={{
                width: i === slotIdx ? '20px' : '6px',
                backgroundColor: i === slotIdx ? 'var(--btn-primary-bg)' : 'var(--border-strong)',
              }}
            />
          ))}
        </div>
      </div>

      {/* FRAMELESS 5-ORB BENTENG WAVE RAIL + GLIDING SPEECH-POINTER CAPSULE */}
      <div className="space-y-3">
        <div className="flex items-center justify-between px-0.5">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-bold tracking-[-0.015em]">5 Langkah Hari Ini</h2>
            <button
              type="button"
              onClick={() => onOpenGlossary()}
              className="btn-base text-xs font-medium px-2 py-0.5 rounded-full"
              style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--text-secondary)' }}
            >
              Arti ?
            </button>
          </div>
          <span className="text-xs font-semibold tnum" style={{ color: 'var(--accent-fg)' }}>
            {fortressesCompletedCount} / 5 selesai
          </span>
        </div>

        <div className="relative pt-1">
          <svg
            className="pointer-events-none absolute left-[10%] right-[10%] top-[20px] w-[80%] h-7 overflow-visible"
            viewBox="0 0 240 28"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path
              d="M 0 14 Q 30 2, 60 14 T 120 14 T 180 14 T 240 14"
              fill="none"
              stroke="var(--border-control)"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <path
              className="wave-progress-path"
              d="M 0 14 Q 30 2, 60 14 T 120 14 T 180 14 T 240 14"
              fill="none"
              stroke="var(--btn-primary-bg)"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeDasharray="260"
              strokeDashoffset={Math.max(0, 260 - Math.round((selectedStepIdx / 4) * 260))}
            />
          </svg>

          <div className="relative z-10 grid grid-cols-5 gap-1">
            {fiveSteps.map((st, i) => {
              const sel = i === selectedStepIdx;
              const bg = st.done
                ? 'var(--accent-tint)'
                : sel
                ? 'var(--btn-primary-bg)'
                : 'var(--bg-surface)';
              const fg = st.done
                ? 'var(--accent-fg)'
                : sel
                ? 'var(--btn-primary-fg)'
                : 'var(--text-secondary)';
              return (
                <button
                  key={st.key}
                  type="button"
                  onClick={() => setSelectedStepIdx(i)}
                  className="btn-base flex flex-col items-center gap-1.5"
                >
                  <span
                    className="w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold tnum"
                    style={{
                      backgroundColor: bg,
                      color: fg,
                      boxShadow: sel
                        ? '0 0 0 3px var(--bg-canvas), 0 0 0 5px var(--btn-primary-bg)'
                        : 'var(--shadow-pill)',
                    }}
                  >
                    {st.done ? <IconCheck size={14} strokeWidth={2.5} /> : i + 1}
                  </span>
                  <span
                    className={`text-xs ${sel ? 'font-bold' : 'font-medium'}`}
                    style={{ color: sel ? 'var(--text-primary)' : 'var(--text-muted)' }}
                  >
                    {st.short}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Speech-Pointer Capsule */}
        <div className="card-pointer p-4 text-xs">
          <span
            className="pointer-caret"
            style={{ left: `${(selectedStepIdx + 0.5) * 20}%` }}
          />
          <div key={activeStep.key} className="flex items-center justify-between gap-3 anim-text-swap">
            <div className="min-w-0 space-y-0.5">
              <p className="font-bold">
                {activeStep.term}{' '}
                <span className="font-medium" style={{ color: 'var(--text-muted)' }}>
                  ({activeStep.short})
                </span>
              </p>
              <p className="leading-snug" style={{ color: 'var(--text-secondary)' }}>
                {activeStep.desc}
              </p>
            </div>
            <button
              type="button"
              onClick={activeStep.action}
              className="btn-base btn-secondary px-3 py-1.5 rounded-full text-xs font-semibold shrink-0 whitespace-nowrap"
            >
              {activeStep.cta}
            </button>
          </div>
        </div>
      </div>

      {/* ASYMMETRIC SCULPTURAL DUO: MIHRAB ARCH (LEFT) + BOOK-LEAF SHALAT RABT (RIGHT) */}
      <div className="grid grid-cols-12 gap-3.5 items-stretch">
        {/* Left: Mihrab Dome Arch */}
        <div className="col-span-5 card-arch p-4 pt-6 flex flex-col items-center justify-between text-center gap-3">
          <div className="relative w-[74px] h-[74px] flex items-center justify-center">
            <svg className="-rotate-90 w-full h-full" viewBox="0 0 74 74" aria-hidden="true">
              <circle
                cx="37"
                cy="37"
                r="30"
                fill="none"
                stroke="var(--bg-subtle)"
                strokeWidth="6"
              />
              <circle
                cx="37"
                cy="37"
                r="30"
                fill="none"
                stroke="var(--btn-primary-bg)"
                strokeWidth="6"
                strokeLinecap="round"
                className="arch-ring-progress"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringOffset}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center tnum">
              <span className="text-base font-bold leading-none">{fortressesCompletedCount}/5</span>
              <span className="text-[11px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
                benteng
              </span>
            </div>
          </div>

          <div className="space-y-0.5">
            <p className="text-xs font-bold leading-tight">Target Harian</p>
            <p className="text-xs tnum" style={{ color: 'var(--text-muted)' }}>
              {profile.xp.toLocaleString('id-ID')} XP
            </p>
          </div>
        </div>

        {/* Right: Open Book-Leaf Shalat Rabt */}
        <div ref={prayerSectionRef} className="col-span-7 card-leaf p-4 flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between gap-1">
            <div>
              <p className="text-xs font-bold leading-tight">Baca di Shalat</p>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Rabt (Shalat)
              </p>
            </div>
            <span className="text-xs font-semibold tnum" style={{ color: 'var(--accent-fg)' }}>
              {Math.min(3, salahToday.length)}/3
            </span>
          </div>

          <div className="relative pl-4 space-y-2">
            {/* Animated Spine Progress Bar */}
            <div
              className="absolute left-1 top-2 bottom-2 w-1 rounded-full overflow-hidden"
              style={{ backgroundColor: 'var(--bg-subtle)' }}
            >
              <div
                className="spine-progress w-full rounded-full"
                style={{
                  height: `${Math.min(100, Math.round((salahToday.length / 3) * 100))}%`,
                  backgroundColor: 'var(--btn-primary-bg)',
                }}
              />
            </div>

            {['Subuh', 'Dhuha', 'Maghrib'].map((slot) => {
              const checked = salahToday.includes(slot);
              const animate = justCheckedPrayer === slot && checked;
              return (
                <button
                  key={slot}
                  type="button"
                  disabled={isSaving}
                  onClick={() => handlePrayerClick(slot)}
                  className="btn-base w-full py-1.5 px-3 rounded-full text-xs font-semibold flex items-center justify-between gap-2"
                  style={{
                    backgroundColor: checked ? 'var(--accent-tint)' : 'var(--bg-subtle)',
                    color: checked ? 'var(--accent-fg)' : 'var(--text-secondary)',
                  }}
                >
                  <span>{slot}</span>
                  <span className="w-4 h-4 rounded-full flex items-center justify-center">
                    {checked ? (
                      <IconCheck size={13} strokeWidth={2.6} animateDraw={animate} />
                    ) : (
                      <span
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: 'var(--border-strong)' }}
                      />
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* COMPACT JOURNEY TRIGGER */}
      <button
        type="button"
        onClick={() => setJourneyOpen(true)}
        className="btn-base card-leaf w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left"
      >
        <div className="min-w-0 space-y-0.5">
          <p className="text-xs font-bold">
            {profile.track === 'juz30_reverse'
              ? 'Peta Perjalanan Juz 30'
              : profile.track === 'juz1_forward'
              ? 'Peta Perjalanan Al-Qur’an'
              : 'Peta Perjalanan Surah'}
          </p>
          <p className="text-xs tnum" style={{ color: 'var(--text-muted)' }}>
            {completedTrackCount} dari {totalTrackSurahs} surah mantap · {trackProgressPct}%
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <div
            className="w-16 h-1.5 rounded-full overflow-hidden"
            style={{ backgroundColor: 'var(--bg-subtle)' }}
          >
            <div
              className="tikrar-bar h-full rounded-full"
              style={{
                width: `${Math.max(5, trackProgressPct)}%`,
                backgroundColor: 'var(--btn-primary-bg)',
              }}
            />
          </div>
          <span style={{ color: 'var(--text-muted)' }}>
            <IconChevronRight size={15} />
          </span>
        </div>
      </button>

      {/* JOURNEY MODAL SHEET (Outside-Tap & Esc Dismissible) */}
      <ModalSheet
        open={journeyOpen}
        onClose={() => setJourneyOpen(false)}
        ariaLabel="Peta Perjalanan Hafalan"
        align="bottom"
      >
        <div className="p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold tracking-[-0.02em]">Peta Perjalanan Hafalan</h2>
              <p className="text-xs tnum mt-0.5" style={{ color: 'var(--text-muted)' }}>
                {completedTrackCount} / {totalTrackSurahs} surah mantap ({trackProgressPct}%)
              </p>
            </div>
            <button
              type="button"
              onClick={() => setJourneyOpen(false)}
              aria-label="Tutup peta perjalanan"
              className="btn-base btn-ghost w-8 h-8 rounded-full flex items-center justify-center"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="M18 6 6 18M6 6l12 12" />
              </svg>
            </button>
          </div>

          <div className="relative pl-4 space-y-3.5">
            <div
              className="absolute left-[27px] top-3 bottom-3 w-[1.5px]"
              style={{ backgroundColor: 'var(--border-control)' }}
            />
            {pathNodes.map((s) => {
              const isCurrent = s.number === profile.activeSurah;
              const stage = surahStageMap.get(s.number);
              const isMutqin = !isCurrent && stage === 'manzil';
              const isSabqi = !isCurrent && stage === 'sabqi';

              return (
                <button
                  key={s.number}
                  type="button"
                  onClick={() => {
                    setJourneyOpen(false);
                    if (isCurrent) onOpenSabaq();
                    else onOpenMushaf(s.startPage, 'page');
                  }}
                  className={`btn-base relative w-full flex items-center justify-between gap-3 text-left ${
                    isCurrent ? 'p-2.5 -ml-2.5 rounded-[16px]' : 'py-1'
                  }`}
                  style={{
                    backgroundColor: isCurrent ? 'var(--accent-tint)' : 'transparent',
                  }}
                >
                  <div className={`flex items-center gap-3 ${isCurrent ? 'pl-2.5' : ''}`}>
                    <span
                      className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold z-10 shrink-0 tnum"
                      style={{
                        backgroundColor: isCurrent
                          ? 'var(--btn-primary-bg)'
                          : isMutqin
                          ? 'var(--accent-tint)'
                          : isSabqi
                          ? 'var(--warm-tint)'
                          : 'var(--bg-subtle)',
                        color: isCurrent
                          ? 'var(--btn-primary-fg)'
                          : isMutqin
                          ? 'var(--accent-fg)'
                          : isSabqi
                          ? 'var(--warm-fg)'
                          : 'var(--text-muted)',
                      }}
                    >
                      {isCurrent ? (
                        <span
                          className="w-2 h-2 rounded-full"
                          style={{ backgroundColor: 'var(--btn-primary-fg)' }}
                        />
                      ) : isMutqin ? (
                        <IconCheck size={12} />
                      ) : isSabqi ? (
                        <IconRepeat size={11} />
                      ) : (
                        s.number
                      )}
                    </span>
                    <div>
                      <p className="text-xs font-bold">QS. {s.nameLatin}</p>
                      <p className="text-xs tnum" style={{ color: 'var(--text-secondary)' }}>
                        {isCurrent
                          ? `Ayat ${profile.activeAyahStart}–${profile.activeAyahEnd} · Fokus Hari Ini`
                          : `Hal. ${s.startPage} · ${s.ayahCount} ayat`}
                      </p>
                    </div>
                  </div>
                  <span className="text-xs font-semibold shrink-0" style={{ color: 'var(--accent-fg)' }}>
                    {isCurrent ? 'Mulai →' : isMutqin ? 'Mantap' : isSabqi ? 'Ulang' : 'Buka'}
                  </span>
                </button>
              );
            })}

            {/* Khatam Goal Node */}
            <button
              type="button"
              onClick={() => {
                setJourneyOpen(false);
                onShowMilestone(
                  'Target Khatam Juz 30',
                  'Dengan ritme istiqamah setiap hari, insya Allah seluruh surah targetmu akan tersimpan kokoh di ingatan.'
                );
              }}
              className="btn-base relative w-full flex items-center gap-3 text-left py-1"
            >
              <span
                className="w-6 h-6 rounded-full flex items-center justify-center z-10 shrink-0"
                style={{ backgroundColor: 'var(--warm-tint)', color: 'var(--warm-fg)' }}
              >
                <IconStar size={12} />
              </span>
              <div>
                <p className="text-xs font-bold">Mahkota Khatam Target</p>
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  Ketuk untuk melihat motivasi perjalanan
                </p>
              </div>
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setJourneyOpen(false);
              onOpenOnboarding(2);
            }}
            className="btn-base btn-secondary w-full h-10 rounded-full text-xs font-semibold"
          >
            Ubah Arah & Jadwal Hafalan
          </button>
        </div>
      </ModalSheet>
    </section>
  );
}
