import {
  JUZ_30_REVERSE_SURAHS,
  SURAH_CATALOG,
  type SurahMeta,
} from '../data/quranCatalog.ts';

export type TrackType = 'juz30_reverse' | 'juz1_forward' | 'custom_surah';
export type DailyMinutes = 15 | 30 | 60;

export interface HifzProfileDoc {
  ownerId: string;
  displayName: string;
  aliasName: string;
  useAlias: boolean;
  leagueOptIn: boolean;
  track: TrackType;
  dailyMinutes: DailyMinutes;
  activeSurah: number;
  activeAyahStart: number;
  activeAyahEnd: number;
  xp: number;
  weeklyXp: number;
  level: number;
  streakDays: number;
  lastActiveDate: string;
  udzurMode: boolean;
  tahdhirDoneDate: string;
  sabaqDoneDate: string;
  sabqiDoneDate: string;
  manzilDoneDate: string;
  salahChecksDate: string;
  salahChecks: string[];
  preferredQari: 'husary' | 'minshawi' | 'alafasy';
  tajwidColors: boolean;
  badges: string[];
  weekKey: string;
  lastLogId: string;
  updatedAt: string;
  lastUpdatedServer?: { toMillis?: () => number } | unknown;
  lastStreakServer?: { toMillis?: () => number } | unknown;
}

export interface MemorizationItemDoc {
  id: string;
  ownerId: string;
  pageNumber: number;
  juzNumber: number;
  surahNumber: number;
  surahName: string;
  ayahRange: string;
  fortressStage: 'sabqi' | 'manzil';
  fluencyScore: 1 | 2 | 3;
  intervalDays: number;
  reviewCount: number;
  mistakeCount: number;
  flaggedAyat: number[];
  lastReviewedDate: string;
  nextReviewDate: string;
  updatedAt: string;
}

export interface StudyLogDoc {
  id: string;
  ownerId: string;
  sessionType:
    | 'tahdhir'
    | 'sabaq'
    | 'sabqi'
    | 'manzil'
    | 'waqaf_quiz'
    | 'mutasyabihat_drill'
    | 'salah_rabt';
  title: string;
  xpEarned: number;
  accuracyScore: number;
  createdAt: string;
}

export interface LeagueEntryDoc {
  id: string;
  ownerId: string;
  publicLabel: string;
  isPublic: boolean;
  weeklyXp: number;
  level: number;
  streakDays: number;
  weekKey: string;
  updatedAt: string;
}

export interface BadgeDef {
  id: string;
  title: string;
  subtitle: string;
  tone: 'emerald' | 'amber' | 'coral' | 'sky';
}

export const BADGE_CATALOG: BadgeDef[] = [
  {
    id: 'benteng_pertama',
    title: 'Pembangun Benteng',
    subtitle: 'Menyelesaikan sesi Sabaq pertama',
    tone: 'emerald',
  },
  {
    id: 'penjaga_tahdhir',
    title: 'Ahli Tahdhir',
    subtitle: 'Menyiapkan memori pra-hafalan',
    tone: 'sky',
  },
  {
    id: 'waqaf_jaga',
    title: 'Penjaga Waqaf',
    subtitle: 'Lulus ujian Puzzle berkaidah Waqaf',
    tone: 'emerald',
  },
  {
    id: 'anti_tukar',
    title: 'Penakluk Mutasyabihat',
    subtitle: 'Menuntaskan drill ayat-ayat mirip',
    tone: 'coral',
  },
  {
    id: 'rabt_shalat',
    title: 'Pengikat Shalat',
    subtitle: 'Membaca hafalan di 3 waktu shalat',
    tone: 'amber',
  },
  {
    id: 'sabqi_kokoh',
    title: 'Sabqi Mutqin',
    subtitle: 'Menjaga hafalan baru tetap kokoh',
    tone: 'amber',
  },
];

export function getTodayIso(referenceDate: Date = new Date()): string {
  const y = referenceDate.getFullYear();
  const m = String(referenceDate.getMonth() + 1).padStart(2, '0');
  const day = String(referenceDate.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function addDaysIso(baseIso: string, days: number): string {
  const [y, m, d] = baseIso.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, (d || 1) + days);
  const ny = dt.getFullYear();
  const nm = String(dt.getMonth() + 1).padStart(2, '0');
  const nd = String(dt.getDate()).padStart(2, '0');
  return `${ny}-${nm}-${nd}`;
}

export function getCurrentWeekKey(referenceDate: Date = new Date()): string {
  const d = new Date(
    Date.UTC(referenceDate.getUTCFullYear(), referenceDate.getUTCMonth(), referenceDate.getUTCDate())
  );
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export function computeLevelFromXp(xp: number): { level: number; title: string; progressPct: number } {
  const level = Math.min(100, Math.floor(Math.max(0, xp) / 200) + 1);
  const progressPct = Math.round(((Math.max(0, xp) % 200) / 200) * 100);
  const titles = [
    'Perintis Tahfidz',
    'Penjaga Ayat',
    'Penata Tikrar',
    'Pengikat Rabt',
    'Penjaga Sabqi',
    'Penjaga Juz ’Amma',
    'Ahli Muraja’ah',
    'Hafizh Istiqamah',
  ];
  const title = titles[Math.min(titles.length - 1, level - 1)];
  return { level, title, progressPct };
}

export function getPortionVersesCount(dailyMinutes: DailyMinutes): number {
  if (dailyMinutes === 15) return 3;
  if (dailyMinutes === 30) return 5;
  return 8;
}

export function buildDefaultVisitorProfile(): HifzProfileDoc {
  return {
    ownerId: '',
    displayName: 'Penghafal Qur’an',
    aliasName: 'Hamba_Istiqamah',
    useAlias: true,
    leagueOptIn: true,
    track: 'juz30_reverse',
    dailyMinutes: 30,
    activeSurah: 78,
    activeAyahStart: 1,
    activeAyahEnd: 5,
    xp: 0,
    weeklyXp: 0,
    level: 1,
    streakDays: 1,
    lastActiveDate: '',
    udzurMode: false,
    tahdhirDoneDate: '',
    sabaqDoneDate: '',
    sabqiDoneDate: '',
    manzilDoneDate: '',
    salahChecksDate: '',
    salahChecks: [],
    preferredQari: 'husary',
    tajwidColors: true,
    badges: [],
    weekKey: getCurrentWeekKey(),
    lastLogId: '',
    updatedAt: new Date().toISOString(),
  };
}

export function computeNextBlock(
  track: TrackType,
  dailyMinutes: DailyMinutes,
  currentSurah: number,
  currentAyahEnd: number
): { surahNumber: number; ayahStart: number; ayahEnd: number; surahMeta: SurahMeta } {
  const stepSize = getPortionVersesCount(dailyMinutes);
  const curMeta =
    SURAH_CATALOG.find((s) => s.number === currentSurah) ||
    SURAH_CATALOG.find((s) => s.number === 78)!;

  if (currentAyahEnd < curMeta.ayahCount) {
    const nextStart = currentAyahEnd + 1;
    const nextEnd = Math.min(curMeta.ayahCount, nextStart + stepSize - 1);
    return {
      surahNumber: curMeta.number,
      ayahStart: nextStart,
      ayahEnd: nextEnd,
      surahMeta: curMeta,
    };
  }

  // Advance to next surah according to track
  let ordered: SurahMeta[] = SURAH_CATALOG;
  if (track === 'juz30_reverse') {
    ordered = JUZ_30_REVERSE_SURAHS;
  } else {
    ordered = [...SURAH_CATALOG].sort((a, b) => a.number - b.number);
  }

  const idx = ordered.findIndex((s) => s.number === curMeta.number);
  const nextSurah = ordered[(idx + 1) % ordered.length] || curMeta;
  return {
    surahNumber: nextSurah.number,
    ayahStart: 1,
    ayahEnd: Math.min(nextSurah.ayahCount, stepSize),
    surahMeta: nextSurah,
  };
}

/**
 * Adaptive Pondok Discipline ("Rem Sabaq"):
 * Activates automatically if any recent Sabqi item has fluencyScore === 1 (Terbata/Rawan)
 * OR if >= 3 Sabqi items are due/unreviewed today. Never penalizes streak.
 */
export function evaluateAdaptiveDiscipline(
  items: MemorizationItemDoc[],
  todayIso: string
): {
  sabqiQueue: MemorizationItemDoc[];
  manzilQueue: MemorizationItemDoc[];
  sabqiBrakeActive: boolean;
  weakItem: MemorizationItemDoc | null;
} {
  const sabqiItems = items
    .filter((i) => i.fortressStage === 'sabqi')
    .sort((a, b) => a.fluencyScore - b.fluencyScore || a.pageNumber - b.pageNumber);

  const manzilItems = items
    .filter((i) => i.fortressStage === 'manzil' && i.nextReviewDate <= todayIso)
    .sort((a, b) => a.fluencyScore - b.fluencyScore || a.nextReviewDate.localeCompare(b.nextReviewDate));

  const weakSabqi = sabqiItems.find((i) => i.fluencyScore === 1) || null;
  const unreviewedSabqiToday = sabqiItems.filter((i) => i.lastReviewedDate !== todayIso);

  const sabqiBrakeActive = Boolean(weakSabqi) || unreviewedSabqiToday.length >= 4;

  return {
    sabqiQueue: sabqiItems,
    manzilQueue: manzilItems,
    sabqiBrakeActive,
    weakItem: weakSabqi || unreviewedSabqiToday[0] || null,
  };
}

export function calculateNextSrsState(
  prev: Pick<MemorizationItemDoc, 'fortressStage' | 'intervalDays' | 'reviewCount' | 'mistakeCount'>,
  grade: 1 | 2 | 3,
  todayIso: string
): {
  fortressStage: 'sabqi' | 'manzil';
  fluencyScore: 1 | 2 | 3;
  intervalDays: number;
  reviewCount: number;
  mistakeCount: number;
  nextReviewDate: string;
} {
  const reviewCount = prev.reviewCount + 1;
  const mistakeCount = grade === 1 ? prev.mistakeCount + 1 : prev.mistakeCount;

  if (grade === 1) {
    return {
      fortressStage: 'sabqi',
      fluencyScore: 1,
      intervalDays: 1,
      reviewCount,
      mistakeCount,
      nextReviewDate: addDaysIso(todayIso, 1),
    };
  }

  if (grade === 2) {
    const promoted = prev.fortressStage === 'manzil' || reviewCount >= 5;
    const intervalDays = promoted
      ? Math.min(21, Math.max(3, Math.round(prev.intervalDays * 1.6)))
      : 1;
    return {
      fortressStage: promoted ? 'manzil' : 'sabqi',
      fluencyScore: 2,
      intervalDays,
      reviewCount,
      mistakeCount,
      nextReviewDate: addDaysIso(todayIso, intervalDays),
    };
  }

  // grade === 3 (Mutqin)
  const promoted = prev.fortressStage === 'manzil' || reviewCount >= 3;
  const intervalDays = promoted
    ? Math.min(30, Math.max(7, Math.round(Math.max(3, prev.intervalDays) * 2.2)))
    : 1;
  return {
    fortressStage: promoted ? 'manzil' : 'sabqi',
    fluencyScore: 3,
    intervalDays,
    reviewCount,
    mistakeCount,
    nextReviewDate: addDaysIso(todayIso, intervalDays),
  };
}
