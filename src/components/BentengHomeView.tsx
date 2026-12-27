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
  IconRepeat,
  IconShieldCheck,
  IconStar,
} from './MutqinIcons';
import { SegmentedTabs } from './SegmentedTabs';

type TimeSlot = 'pagi' | 'siang' | 'malam';

const TIME_SLOT_OPTIONS = [
  { value: 'pagi' as const, label: 'Pagi • Sabaq' },
  { value: 'siang' as const, label: 'Siang • Sabqi' },
  { value: 'malam' as const, label: 'Malam • Tahdhir' },
];

const TRACK_LABELS: Record<HifzProfileDoc['track'], string> = {
  juz30_reverse: 'Jalur Juz 30 Mundur',
  juz1_forward: 'Jalur Juz 1 Maju',
  custom_surah: 'Jalur Surah Pilihan',
};

interface BentengHomeViewProps {
  profile: HifzProfileDoc;
  items: MemorizationItemDoc[];
  today: string;
  isSaving: boolean;
  onOpenOnboarding: () => void;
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
  onOpenSabaq,
  onOpenQuiz,
  onOpenMushaf,
  onTogglePrayerSlot,
  onShowMilestone,
  onRecordTahdhir,
}: BentengHomeViewProps) {
  const [timeSlot, setTimeSlot] = useState<TimeSlot>('pagi');
  const [tahdhirPlaying, setTahdhirPlaying] = useState(false);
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
  const fortressesCompletedCount = [
    profile.tahdhirDoneDate === today,
    profile.sabaqDoneDate === today,
    profile.sabqiDoneDate === today,
    salahToday.length >= 2,
    profile.manzilDoneDate === today,
  ].filter(Boolean).length;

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
    return orderedTrackSurahs.slice(start, start + 3);
  }, [orderedTrackSurahs, profile.activeSurah]);

  const totalTrackSurahs = profile.track === 'juz30_reverse' ? JUZ_30_REVERSE_SURAHS.length : orderedTrackSurahs.length;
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

  const pathTitle =
    profile.track === 'juz30_reverse'
      ? 'Peta Perjalanan Juz 30'
      : profile.track === 'juz1_forward'
      ? 'Peta Perjalanan Al-Qur’an'
      : 'Peta Perjalanan Surah';

  const milestoneTitle =
    profile.track === 'juz30_reverse'
      ? 'Mahkota Khatam Juz 30'
      : 'Mahkota Khatam Target';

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

  return (
    <section className="space-y-5 animate-view">
      {/* Udzur Notice (Clean Minimal Banner) */}
      {profile.udzurMode && (
        <div
          className="p-3.5 rounded-[16px] border flex items-start gap-3"
          style={{
            backgroundColor: 'var(--color-sky-subtle)',
            borderColor: 'color-mix(in srgb, var(--color-sky-solid) 25%, transparent)',
          }}
        >
          <span className="mt-0.5 shrink-0" style={{ color: 'var(--color-sky-text)' }}>
            <IconShieldCheck size={18} />
          </span>
          <div className="text-xs space-y-0.5">
            <p className="font-semibold" style={{ color: 'var(--color-sky-text)' }}>
              Mode Udzur Aktif • Streak {profile.streakDays} Hari Terlindungi
            </p>
            <p style={{ color: 'var(--color-text-secondary)', lineHeight: 1.5 }}>
              Misi menyesuaikan ke simakan audio & muraja’ah memori tanpa target Sabaq baru.
            </p>
          </div>
        </div>
      )}

      {/* Concentric Time-of-Day Segmented Control */}
      <SegmentedTabs options={TIME_SLOT_OPTIONS} value={timeSlot} onChange={setTimeSlot} />

      {/* PRIMARY FOCUS CARD (Exactly 1 filled CTA per screen) */}
      <div className="m-card p-5 space-y-4">
        {discipline.sabqiBrakeActive && discipline.weakItem ? (
          <>
            <div className="flex items-center justify-between">
              <span
                className="text-xs font-semibold px-2.5 py-1 rounded-full"
                style={{
                  backgroundColor: 'var(--color-coral-subtle)',
                  color: 'var(--color-coral-text)',
                }}
              >
                Rem Sabaq Adaptif
              </span>
              <span
                className="text-xs tnum"
                style={{ color: 'var(--color-text-tertiary)' }}
              >
                Hal. {discipline.weakItem.pageNumber}
              </span>
            </div>
            <div className="space-y-1">
              <h1 className="text-lg font-bold tracking-[-0.015em]">
                Perkuat Sabqi Sebelum Menambah Ayat
              </h1>
              <p
                className="text-xs leading-relaxed"
                style={{ color: 'var(--color-text-secondary)' }}
              >
                Halaman <strong>{discipline.weakItem.pageNumber}</strong> (
                {discipline.weakItem.surahName}) masih perlu penguatan. Sesuai disiplin pondok,
                mari kokohkan halaman ini terlebih dahulu tanpa mengurangi streak.
              </p>
            </div>
            <div className="flex items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => onOpenMushaf(discipline.weakItem!.pageNumber, 'mutasyabihat')}
                className="m-btn flex-1 py-2.5 px-4 rounded-[12px] text-xs font-semibold text-white"
                style={{ backgroundColor: 'var(--color-coral-cta)' }}
              >
                Latih Mutasyabihat
              </button>
              <button
                type="button"
                onClick={() => onOpenMushaf(discipline.weakItem!.pageNumber, 'page')}
                className="m-btn m-btn-secondary py-2.5 px-4 rounded-[12px] text-xs font-semibold border"
                style={{ borderColor: 'var(--color-border-subtle)' }}
              >
                Buka Mushaf
              </button>
            </div>
          </>
        ) : timeSlot === 'pagi' ? (
          <>
            <div className="flex items-center justify-between">
              <span
                className="text-xs font-semibold px-2.5 py-1 rounded-full"
                style={{
                  backgroundColor: 'var(--color-accent-subtle)',
                  color: 'var(--color-accent-text)',
                }}
              >
                Benteng 2 • Sabaq Pagi
              </span>
              <span
                className="text-xs font-medium tnum"
                style={{ color: 'var(--color-text-tertiary)' }}
              >
                ~{Math.max(8, Math.round(profile.dailyMinutes * 0.4))} mnt • +50 XP
              </span>
            </div>
            <div className="space-y-1">
              <h1 className="text-lg font-bold tracking-[-0.015em]">
                QS. {activeSurahMeta.nameLatin} : Ayat {profile.activeAyahStart}–
                {profile.activeAyahEnd}
              </h1>
              <p
                className="text-xs leading-relaxed"
                style={{ color: 'var(--color-text-secondary)' }}
              >
                {profile.tahdhirDoneDate === today
                  ? 'Tahdhir telah selesai. Lanjutkan 4 tahapan menghafal terpandu mulai dari Talqin hingga uji mandiri.'
                  : 'Lanjutkan 4 tahapan menghafal terpandu mulai dari Talqin makhraj, Tikrar bertahap, Rabt, hingga uji mandiri.'}
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenSabaq}
              className="m-btn m-btn-primary w-full py-3 rounded-[12px] text-xs font-semibold text-white flex items-center justify-center gap-2"
              style={{ backgroundColor: 'var(--color-accent-solid)' }}
            >
              <span>Mulai Sesi Sabaq</span>
              <IconArrowRight size={14} />
            </button>
          </>
        ) : timeSlot === 'siang' ? (
          <>
            <div className="flex items-center justify-between">
              <span
                className="text-xs font-semibold px-2.5 py-1 rounded-full"
                style={{
                  backgroundColor: 'var(--color-amber-subtle)',
                  color: 'var(--color-amber-text)',
                }}
              >
                Benteng 3 • Sabqi Harian
              </span>
              <span
                className="text-xs font-medium tnum"
                style={{ color: 'var(--color-text-tertiary)' }}
              >
                {discipline.sabqiQueue.length > 0
                  ? `${discipline.sabqiQueue.length} Hal. Sabqi`
                  : `Hal. ${activeSurahMeta.startPage}`}
              </span>
            </div>
            <div className="space-y-1">
              <h1 className="text-lg font-bold tracking-[-0.015em]">
                {discipline.sabqiQueue[0]
                  ? `Jaga Sabqi Hal. ${discipline.sabqiQueue[0].pageNumber} (${discipline.sabqiQueue[0].surahName})`
                  : 'Jaga Hafalan 7 Halaman Terakhir'}
              </h1>
              <p
                className="text-xs leading-relaxed"
                style={{ color: 'var(--color-text-secondary)' }}
              >
                Uji kelancaran pada tampilan Mushaf tertutup untuk mengunci memori jangka pendek
                melewati kurva lupa 72 jam.
              </p>
            </div>
            <div className="flex items-center gap-2.5 pt-1">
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
                className="m-btn m-btn-primary flex-1 py-2.5 px-4 rounded-[12px] text-xs font-semibold text-white"
                style={{ backgroundColor: 'var(--color-accent-solid)' }}
              >
                Mulai Uji Mushaf
              </button>
              <button
                type="button"
                onClick={onOpenQuiz}
                className="m-btn m-btn-secondary py-2.5 px-4 rounded-[12px] text-xs font-semibold border"
                style={{ borderColor: 'var(--color-border-subtle)' }}
              >
                Kuis Waqaf
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="flex items-center justify-between">
              <span
                className="text-xs font-semibold px-2.5 py-1 rounded-full"
                style={{
                  backgroundColor: 'var(--color-bg-subtle)',
                  color: 'var(--color-text-secondary)',
                }}
              >
                Benteng 1 • Tahdhir Malam
              </span>
              <span
                className="text-xs font-medium tnum"
                style={{ color: 'var(--color-text-tertiary)' }}
              >
                10 mnt • +20 XP
              </span>
            </div>
            <div className="space-y-1">
              <h1 className="text-lg font-bold tracking-[-0.015em]">
                Pra-Dengar Besok: QS. {lookAheadBlock.surahMeta.nameLatin}{' '}
                {lookAheadBlock.ayahStart}–{lookAheadBlock.ayahEnd}
              </h1>
              <p
                className="text-xs leading-relaxed"
                style={{ color: 'var(--color-text-secondary)' }}
              >
                Simak lantunan Qari 5x sebelum istirahat malam agar esok pagi waktu menghafal
                terpangkas separuh.
              </p>
            </div>
            <button
              type="button"
              disabled={isSaving}
              onClick={handlePlayAndCompleteTahdhir}
              className="m-btn m-btn-primary w-full py-3 rounded-[12px] text-xs font-semibold text-white"
              style={{ backgroundColor: 'var(--color-accent-solid)' }}
            >
              {tahdhirPlaying ? 'Hentikan Audio Tahdhir' : 'Putar Audio Tahdhir (5x Loop)'}
            </button>
          </>
        )}
      </div>

      {/* BENTENG LIMA DAILY STRUCTURE (Clean Hairline List) */}
      <div className="m-card p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onOpenOnboarding}
            className="text-left cursor-pointer group"
            title="Ubah pengaturan kurikulum"
          >
            <h2 className="text-sm font-semibold tracking-[-0.01em]">Rangkaian Benteng Lima</h2>
            <p className="text-xs mt-0.5 tnum" style={{ color: 'var(--color-text-tertiary)' }}>
              {TRACK_LABELS[profile.track]} • Porsi {profile.dailyMinutes} mnt/hari
            </p>
          </button>
          <span
            className="text-xs font-semibold tnum px-2.5 py-1 rounded-full shrink-0"
            style={{
              backgroundColor: 'var(--color-accent-subtle)',
              color: 'var(--color-accent-text)',
            }}
          >
            {fortressesCompletedCount} / 5 Selesai
          </span>
        </div>

        <div className="m-divide">
          {/* 1. Tahdhir */}
          <div
            onClick={() => setTimeSlot('malam')}
            className="py-3 first:pt-1 flex items-center justify-between gap-3 cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span
                className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold tnum shrink-0"
                style={{
                  backgroundColor:
                    profile.tahdhirDoneDate === today
                      ? 'var(--color-accent-subtle)'
                      : 'var(--color-bg-subtle)',
                  color:
                    profile.tahdhirDoneDate === today
                      ? 'var(--color-accent-text)'
                      : 'var(--color-text-secondary)',
                }}
              >
                {profile.tahdhirDoneDate === today ? <IconCheck size={13} /> : '1'}
              </span>
              <div className="min-w-0">
                <p className="text-xs font-semibold truncate">1. Tahdhir Pra-Hafalan</p>
                <p
                  className="text-xs truncate"
                  style={{ color: 'var(--color-text-tertiary)' }}
                >
                  QS. {lookAheadBlock.surahMeta.nameLatin} {lookAheadBlock.ayahStart}–
                  {lookAheadBlock.ayahEnd}
                  {profile.tahdhirDoneDate === today ? ' telah disimak' : ' siap disimak'}
                </p>
              </div>
            </div>
            <span
              className="text-xs font-medium tnum shrink-0"
              style={{
                color:
                  profile.tahdhirDoneDate === today
                    ? 'var(--color-accent-text)'
                    : 'var(--color-text-tertiary)',
              }}
            >
              {profile.tahdhirDoneDate === today ? 'Selesai' : 'Simak'}
            </span>
          </div>

          {/* 2. Sabaq */}
          <div
            onClick={onOpenSabaq}
            className="py-3 flex items-center justify-between gap-3 cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span
                className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold tnum shrink-0"
                style={{
                  backgroundColor: discipline.sabqiBrakeActive
                    ? 'var(--color-coral-subtle)'
                    : profile.sabaqDoneDate === today
                    ? 'var(--color-accent-subtle)'
                    : 'var(--color-accent-solid)',
                  color: discipline.sabqiBrakeActive
                    ? 'var(--color-coral-text)'
                    : profile.sabaqDoneDate === today
                    ? 'var(--color-accent-text)'
                    : '#FFFFFF',
                }}
              >
                {profile.sabaqDoneDate === today ? <IconCheck size={13} /> : '2'}
              </span>
              <div className="min-w-0">
                <p className="text-xs font-semibold truncate">2. Sabaq Baru (4 Tahap)</p>
                <p
                  className="text-xs truncate tnum"
                  style={{ color: 'var(--color-text-secondary)' }}
                >
                  {discipline.sabqiBrakeActive && discipline.weakItem
                    ? `Ditunda sementara • Fokus Sabqi Hal. ${discipline.weakItem.pageNumber}`
                    : `QS. ${activeSurahMeta.nameLatin} Ayat ${profile.activeAyahStart}–${profile.activeAyahEnd} • Hal. ${activeSurahMeta.startPage}`}
                </p>
              </div>
            </div>
            <span style={{ color: 'var(--color-text-tertiary)' }}>
              <IconChevronRight size={15} />
            </span>
          </div>

          {/* 3. Sabqi */}
          <div
            onClick={() =>
              onOpenMushaf(
                discipline.sabqiQueue[0]?.pageNumber || activeSurahMeta.startPage,
                'page'
              )
            }
            className="py-3 flex items-center justify-between gap-3 cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span
                className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold tnum shrink-0"
                style={{
                  backgroundColor:
                    profile.sabqiDoneDate === today
                      ? 'var(--color-accent-subtle)'
                      : 'var(--color-amber-subtle)',
                  color:
                    profile.sabqiDoneDate === today
                      ? 'var(--color-accent-text)'
                      : 'var(--color-amber-text)',
                }}
              >
                {profile.sabqiDoneDate === today ? <IconCheck size={13} /> : '3'}
              </span>
              <div className="min-w-0">
                <p className="text-xs font-semibold truncate">3. Sabqi (7 Halaman Terakhir)</p>
                <p
                  className="text-xs truncate tnum"
                  style={{ color: 'var(--color-text-secondary)' }}
                >
                  {discipline.sabqiQueue.length > 0
                    ? `${discipline.sabqiQueue.length} halaman aktif • Wajib harian`
                    : 'Luluskan Sabaq untuk mengisi Sabqi'}
                </p>
              </div>
            </div>
            <span style={{ color: 'var(--color-text-tertiary)' }}>
              <IconChevronRight size={15} />
            </span>
          </div>

          {/* 4. Rabt & Bacaan Shalat */}
          <div className="py-3 space-y-2.5">
            <div className="flex items-center gap-3">
              <span
                className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold tnum shrink-0"
                style={{
                  backgroundColor:
                    salahToday.length >= 2
                      ? 'var(--color-accent-subtle)'
                      : 'var(--color-bg-subtle)',
                  color:
                    salahToday.length >= 2
                      ? 'var(--color-accent-text)'
                      : 'var(--color-text-secondary)',
                }}
              >
                {salahToday.length >= 2 ? <IconCheck size={13} /> : '4'}
              </span>
              <div className="min-w-0">
                <p className="text-xs font-semibold truncate">4. Rabt & Bacaan dalam Shalat</p>
                <p
                  className="text-xs truncate"
                  style={{ color: 'var(--color-text-tertiary)' }}
                >
                  Tandai shalat yang memakai ayat Sabqi
                </p>
              </div>
            </div>

            <div className="pl-9 grid grid-cols-3 gap-1.5 text-xs">
              {['Subuh', 'Dhuha', 'Maghrib'].map((slot) => {
                const checked = salahToday.includes(slot);
                return (
                  <button
                    key={slot}
                    type="button"
                    disabled={isSaving}
                    onClick={() => onTogglePrayerSlot(slot)}
                    className="m-btn py-1.5 px-2 rounded-[8px] border font-medium flex items-center justify-center gap-1.5"
                    style={{
                      backgroundColor: checked
                        ? 'var(--color-accent-subtle)'
                        : 'transparent',
                      borderColor: checked
                        ? 'transparent'
                        : 'var(--color-border-subtle)',
                      color: checked
                        ? 'var(--color-accent-text)'
                        : 'var(--color-text-tertiary)',
                    }}
                  >
                    {checked && <IconCheck size={12} strokeWidth={2.5} />}
                    <span>{slot}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 5. Manzil */}
          <div
            onClick={onOpenQuiz}
            className="py-3 last:pb-0 flex items-center justify-between gap-3 cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span
                className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold tnum shrink-0"
                style={{
                  backgroundColor:
                    profile.manzilDoneDate === today
                      ? 'var(--color-accent-subtle)'
                      : 'var(--color-bg-subtle)',
                  color:
                    profile.manzilDoneDate === today
                      ? 'var(--color-accent-text)'
                      : 'var(--color-text-secondary)',
                }}
              >
                {profile.manzilDoneDate === today ? <IconCheck size={13} /> : '5'}
              </span>
              <div className="min-w-0">
                <p className="text-xs font-semibold truncate">5. Manzil (Spaced Repetition)</p>
                <p
                  className="text-xs truncate tnum"
                  style={{ color: 'var(--color-text-tertiary)' }}
                >
                  {discipline.manzilQueue.length > 0
                    ? `${discipline.manzilQueue.length} halaman jatuh tempo muraja’ah`
                    : 'Uji ketelitian dengan Puzzle Waqaf'}
                </p>
              </div>
            </div>
            {profile.manzilDoneDate === today ? (
              <span className="text-xs font-medium shrink-0" style={{ color: 'var(--color-accent-text)' }}>
                Mutqin
              </span>
            ) : (
              <span style={{ color: 'var(--color-text-tertiary)' }}>
                <IconChevronRight size={15} />
              </span>
            )}
          </div>
        </div>
      </div>

      {/* MINIMALIST GEOMETRIC LEARNING PATH matching prototype */}
      <div className="m-card p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold tracking-[-0.01em]">{pathTitle}</h2>
            <p className="text-xs tnum mt-0.5" style={{ color: 'var(--color-text-tertiary)' }}>
              {completedTrackCount} dari {totalTrackSurahs} Surah Mutqin ({trackProgressPct}%)
            </p>
          </div>
          {/* Slim progress bar matching prototype */}
          <div
            className="w-20 h-1.5 rounded-full overflow-hidden shrink-0"
            style={{ backgroundColor: 'var(--color-bg-subtle)' }}
          >
            <div
              className="h-full rounded-full transition-all"
              style={{
                width: `${Math.max(4, trackProgressPct)}%`,
                backgroundColor: 'var(--color-accent-solid)',
              }}
            />
          </div>
        </div>

        <div className="relative pl-4 space-y-4">
          {/* Vertical Hairline Spine */}
          <div
            className="absolute left-[27px] top-3 bottom-3 w-[1.5px]"
            style={{ backgroundColor: 'var(--color-border-subtle)' }}
          />

          {pathNodes.map((s) => {
            const isCurrent = s.number === profile.activeSurah;
            const stage = surahStageMap.get(s.number);
            const isMutqin = !isCurrent && stage === 'manzil';
            const isSabqi = !isCurrent && stage === 'sabqi';

            if (isCurrent) {
              return (
                <div
                  key={s.number}
                  onClick={onOpenSabaq}
                  className="relative flex items-center justify-between gap-3 cursor-pointer p-2.5 -ml-2.5 rounded-[14px] border"
                  style={{
                    backgroundColor: 'var(--color-bg-subtle)',
                    borderColor: 'var(--color-border-subtle)',
                  }}
                >
                  <div className="flex items-center gap-3.5 pl-2.5">
                    <div
                      className="w-6 h-6 rounded-full flex items-center justify-center z-10"
                      style={{
                        backgroundColor: 'var(--color-accent-solid)',
                        color: '#FFFFFF',
                        boxShadow: '0 0 0 4px var(--color-accent-subtle)',
                      }}
                    >
                      <div className="w-2 h-2 rounded-full bg-white" />
                    </div>
                    <div>
                      <p className="text-xs font-bold">QS. {s.nameLatin}</p>
                      <p
                        className="text-xs tnum"
                        style={{ color: 'var(--color-text-secondary)' }}
                      >
                        Ayat {profile.activeAyahStart}–{profile.activeAyahEnd} • Target Hari Ini
                      </p>
                    </div>
                  </div>
                  <span
                    className="text-xs font-semibold shrink-0"
                    style={{ color: 'var(--color-accent-text)' }}
                  >
                    Mulai →
                  </span>
                </div>
              );
            }

            return (
              <div
                key={s.number}
                onClick={() => onOpenMushaf(s.startPage, 'page')}
                className="relative flex items-center justify-between gap-3 cursor-pointer"
              >
                <div className="flex items-center gap-3.5">
                  <div
                    className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold z-10"
                    style={{
                      backgroundColor: isMutqin
                        ? 'var(--color-accent-subtle)'
                        : isSabqi
                        ? 'var(--color-amber-subtle)'
                        : 'var(--color-bg-surface)',
                      color: isMutqin
                        ? 'var(--color-accent-text)'
                        : isSabqi
                        ? 'var(--color-amber-text)'
                        : 'var(--color-text-tertiary)',
                      border:
                        !isMutqin && !isSabqi
                          ? '1px solid var(--color-border-strong)'
                          : 'none',
                      boxShadow: '0 0 0 4px var(--color-bg-surface)',
                    }}
                  >
                    {isMutqin ? (
                      <IconCheck size={13} />
                    ) : isSabqi ? (
                      <IconRepeat size={12} />
                    ) : (
                      s.number
                    )}
                  </div>
                  <div>
                    <p className="text-xs font-semibold">QS. {s.nameLatin}</p>
                    <p
                      className="text-xs tnum"
                      style={{ color: 'var(--color-text-tertiary)' }}
                    >
                      Surah {s.number} • {s.ayahCount} Ayat
                    </p>
                  </div>
                </div>

                {isMutqin ? (
                  <span
                    className="text-xs font-medium px-2 py-0.5 rounded-[6px]"
                    style={{
                      backgroundColor: 'var(--color-accent-subtle)',
                      color: 'var(--color-accent-text)',
                    }}
                  >
                    Mutqin
                  </span>
                ) : isSabqi ? (
                  <span
                    className="text-xs font-medium px-2 py-0.5 rounded-[6px]"
                    style={{
                      backgroundColor: 'var(--color-amber-subtle)',
                      color: 'var(--color-amber-text)',
                    }}
                  >
                    Sabqi
                  </span>
                ) : (
                  <span
                    className="text-xs tnum"
                    style={{ color: 'var(--color-text-tertiary)' }}
                  >
                    Hal. {s.startPage}
                  </span>
                )}
              </div>
            );
          })}

          {/* Milestone Node matching prototype */}
          <div
            onClick={() =>
              onShowMilestone(
                milestoneTitle,
                `Selesaikan target surah pada jalur ini untuk membuka lencana kemutqinan dan bonus +250 XP.`
              )
            }
            className={`relative flex items-center justify-between gap-3 cursor-pointer ${
              trackProgressPct >= 100 ? 'opacity-100' : 'opacity-75'
            }`}
          >
            <div className="flex items-center gap-3.5">
              <div
                className="w-6 h-6 rounded-full flex items-center justify-center z-10 border"
                style={{
                  backgroundColor:
                    trackProgressPct >= 100
                      ? 'var(--color-amber-subtle)'
                      : 'var(--color-bg-surface)',
                  borderColor:
                    trackProgressPct >= 100
                      ? 'var(--color-amber-solid)'
                      : 'var(--color-border-strong)',
                  color:
                    trackProgressPct >= 100
                      ? 'var(--color-amber-text)'
                      : 'var(--color-text-tertiary)',
                  boxShadow: '0 0 0 4px var(--color-bg-surface)',
                }}
              >
                <IconStar size={12} />
              </div>
              <div>
                <p className="text-xs font-semibold">{milestoneTitle}</p>
                <p className="text-xs tnum" style={{ color: 'var(--color-text-tertiary)' }}>
                  Hadiah +250 XP
                </p>
              </div>
            </div>
            <span className="text-xs tnum" style={{ color: 'var(--color-text-tertiary)' }}>
              {trackProgressPct >= 100 ? 'Tercapai' : 'Terkunci'}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
