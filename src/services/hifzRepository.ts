import type { UserInfo } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import { SURAH_CATALOG } from '../data/quranCatalog';
import {
  addDaysIso,
  BADGE_CATALOG,
  buildDefaultVisitorProfile,
  calculateNextSrsState,
  computeLevelFromXp,
  computeNextBlock,
  getCurrentWeekKey,
  getPortionVersesCount,
  getTodayIso,
  type DailyMinutes,
  type HifzProfileDoc,
  type LeagueEntryDoc,
  type MemorizationItemDoc,
  type StudyLogDoc,
  type TrackType,
} from '../lib/bentengEngine';

const ALLOWED_PRAYER_SLOTS = new Set(['Subuh', 'Dhuha', 'Dzuhur', 'Ashar', 'Maghrib', 'Isya']);
const ALLOWED_BADGE_IDS = new Set(BADGE_CATALOG.map((b) => b.id));

// Per-UID in-flight deduplication & sequential write queue preventing concurrent first-sign-in races
const profileInitInFlight = new Map<string, Promise<HifzProfileDoc>>();
const userWriteChain = new Map<string, Promise<void>>();

function enqueueUserWrite<T>(uid: string, task: () => Promise<T>): Promise<T> {
  const prev = userWriteChain.get(uid) || Promise.resolve();
  const next = prev.catch(() => {}).then(task);
  userWriteChain.set(
    uid,
    next.then(
      () => {},
      () => {}
    )
  );
  return next;
}

function sanitizeAlias(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_ -]/g, '').trim().slice(0, 40);
  return cleaned || 'Hamba_Istiqamah';
}

function sanitizeDisplayName(raw: string): string {
  const cleaned = raw.trim().slice(0, 60);
  return cleaned || 'Penghafal Qur’an';
}

function sanitizeFlaggedAyat(list: number[]): number[] {
  const uniq: number[] = [];
  for (const val of list) {
    const n = Math.trunc(val);
    if (Number.isInteger(n) && n >= 1 && n <= 286 && !uniq.includes(n)) {
      uniq.push(n);
      if (uniq.length >= 10) break;
    }
  }
  return uniq;
}

function extractTimestampMillis(ts: unknown): number {
  if (
    ts &&
    typeof ts === 'object' &&
    'toMillis' in ts &&
    typeof (ts as { toMillis: unknown }).toMillis === 'function'
  ) {
    return (ts as { toMillis: () => number }).toMillis();
  }
  return 0;
}

function computeNextStreakState(
  profile: HifzProfileDoc,
  todayIso: string
): { streakDays: number; incremented: boolean } {
  if (profile.lastActiveDate === todayIso) {
    return { streakDays: Math.max(1, Math.trunc(profile.streakDays)), incremented: false };
  }
  const yesterday = addDaysIso(todayIso, -1);
  const lastStreakMs = extractTimestampMillis(profile.lastStreakServer);
  const elapsedOk = lastStreakMs > 0 && Date.now() - lastStreakMs >= 20 * 3600 * 1000;

  if (
    profile.lastActiveDate !== '' &&
    todayIso > profile.lastActiveDate &&
    (profile.lastActiveDate === yesterday || profile.udzurMode)
  ) {
    if (elapsedOk) {
      return { streakDays: Math.trunc(profile.streakDays) + 1, incremented: true };
    }
    return { streakDays: Math.max(1, Math.trunc(profile.streakDays)), incremented: false };
  }

  return { streakDays: 1, incremented: false };
}

async function syncLeagueEntryFromLatestProfileInternal(uid: string): Promise<void> {
  const profilePath = `hifz_profiles/${uid}`;
  const entryPath = `league_entries/${uid}`;
  let snapData: HifzProfileDoc | null = null;

  try {
    const snap = await getDoc(doc(db, 'hifz_profiles', uid));
    if (snap.exists()) {
      snapData = snap.data() as HifzProfileDoc;
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, profilePath);
  }

  if (!snapData) return;

  const publicLabel = snapData.useAlias ? snapData.aliasName : snapData.displayName;
  const payload: Omit<LeagueEntryDoc, 'id'> = {
    ownerId: uid,
    publicLabel,
    isPublic: Boolean(snapData.leagueOptIn),
    weeklyXp: Math.trunc(snapData.weeklyXp),
    level: Math.trunc(snapData.level),
    streakDays: Math.trunc(snapData.streakDays),
    weekKey: snapData.weekKey || getCurrentWeekKey(),
    updatedAt: new Date().toISOString(),
  };

  try {
    await setDoc(doc(db, 'league_entries', uid), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, entryPath);
  }
}

export function ensureUserProfileInitialized(
  user: UserInfo & { uid: string }
): Promise<HifzProfileDoc> {
  const existingPromise = profileInitInFlight.get(user.uid);
  if (existingPromise) return existingPromise;

  const initTask = enqueueUserWrite(user.uid, async () => {
    const path = `hifz_profiles/${user.uid}`;
    try {
      const snap = await getDoc(doc(db, 'hifz_profiles', user.uid));
      if (snap.exists()) {
        return snap.data() as HifzProfileDoc;
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, path);
    }

    const base = buildDefaultVisitorProfile();
    const shortUid = user.uid.slice(0, 4).toUpperCase();
    const nowIso = new Date().toISOString();

    const created: HifzProfileDoc = {
      ...base,
      ownerId: user.uid,
      displayName: sanitizeDisplayName(user.displayName || 'Penghafal Qur’an'),
      aliasName: sanitizeAlias(`Hafizh_${shortUid}`),
      xp: 0,
      weeklyXp: 0,
      level: 1,
      streakDays: 1,
      lastActiveDate: getTodayIso(),
      salahChecks: [],
      badges: [],
      weekKey: getCurrentWeekKey(),
      lastLogId: '',
      updatedAt: nowIso,
    };

    try {
      await setDoc(doc(db, 'hifz_profiles', user.uid), {
        ...created,
        lastUpdatedServer: serverTimestamp(),
        lastStreakServer: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }

    await syncLeagueEntryFromLatestProfileInternal(user.uid);
    return created;
  }).finally(() => {
    profileInitInFlight.delete(user.uid);
  });

  profileInitInFlight.set(user.uid, initTask);
  return initTask;
}

export async function saveCurriculumAndSeedPriorHifz(params: {
  existingProfile: HifzProfileDoc;
  track: TrackType;
  dailyMinutes: DailyMinutes;
  startingSurah: number;
  priorMemorizedSurahs: number[];
  existingItems: MemorizationItemDoc[];
}): Promise<void> {
  const u = auth.currentUser;
  if (!u) throw new Error('Unauthenticated');

  return enqueueUserWrite(u.uid, async () => {
    const today = getTodayIso();
    const nowIso = new Date().toISOString();
    const surahMeta =
      SURAH_CATALOG.find((s) => s.number === params.startingSurah) ||
      SURAH_CATALOG.find((s) => s.number === 78)!;
    const portion = getPortionVersesCount(params.dailyMinutes);

    const batch = writeBatch(db);
    batch.update(doc(db, 'hifz_profiles', u.uid), {
      track: params.track,
      dailyMinutes: params.dailyMinutes,
      activeSurah: Math.trunc(surahMeta.number),
      activeAyahStart: 1,
      activeAyahEnd: Math.trunc(Math.min(surahMeta.ayahCount, portion)),
      updatedAt: nowIso,
      lastUpdatedServer: serverTimestamp(),
    });

    const existingIds = new Set(params.existingItems.map((i) => i.id));
    params.priorMemorizedSurahs.forEach((sNum, idx) => {
      const meta = SURAH_CATALOG.find((s) => s.number === sNum);
      if (!meta) return;
      const itemId = `${u.uid}_p${meta.startPage}_s${meta.number}`;
      if (existingIds.has(itemId)) return;
      existingIds.add(itemId);

      const itemPayload: Omit<MemorizationItemDoc, 'id'> = {
        ownerId: u.uid,
        pageNumber: Math.trunc(meta.startPage),
        juzNumber: Math.trunc(meta.juz),
        surahNumber: Math.trunc(meta.number),
        surahName: meta.nameLatin.slice(0, 60),
        ayahRange: `1-${meta.ayahCount}`,
        fortressStage: 'manzil',
        fluencyScore: 3,
        intervalDays: 7 + (idx % 5),
        reviewCount: 4,
        mistakeCount: 0,
        flaggedAyat: [],
        lastReviewedDate: today,
        nextReviewDate: addDaysIso(today, idx % 3),
        updatedAt: nowIso,
      };
      batch.set(doc(db, 'memorization_items', itemId), itemPayload);
    });

    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `hifz_profiles/${u.uid}`);
    }

    await syncLeagueEntryFromLatestProfileInternal(u.uid);
  });
}

export async function recordStudyActivity(params: {
  profile: HifzProfileDoc;
  sessionType: StudyLogDoc['sessionType'];
  title: string;
  xpReward: number;
  accuracyScore?: number;
  profilePatch?: Partial<HifzProfileDoc>;
  newBadgeId?: string;
}): Promise<void> {
  const u = auth.currentUser;
  if (!u) throw new Error('Unauthenticated');

  return enqueueUserWrite(u.uid, async () => {
    let latest = params.profile;
    try {
      const snap = await getDoc(doc(db, 'hifz_profiles', u.uid));
      if (snap.exists()) {
        latest = snap.data() as HifzProfileDoc;
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `hifz_profiles/${u.uid}`);
    }

    const lastWriteMs = extractTimestampMillis(latest.lastUpdatedServer);
    if (latest.xp > 0 && lastWriteMs > 0 && Date.now() - lastWriteMs < 2200) {
      await new Promise((r) => setTimeout(r, 2200 - (Date.now() - lastWriteMs)));
    }

    const today = getTodayIso();
    const currentWeek = getCurrentWeekKey();
    const nowIso = new Date().toISOString();
    const boundedReward = Math.max(1, Math.min(50, Math.trunc(params.xpReward)));
    const newXp = Math.trunc(latest.xp) + boundedReward;
    const prevWeek = latest.weekKey || currentWeek;
    const isNewWeek = currentWeek > prevWeek;
    const nextWeekKey = isNewWeek ? currentWeek : prevWeek;
    const newWeeklyXp = isNewWeek ? boundedReward : Math.trunc(latest.weeklyXp) + boundedReward;
    const { level } = computeLevelFromXp(newXp);
    const streakInfo = computeNextStreakState(latest, today);

    const badgeSet = new Set((latest.badges || []).filter((b) => ALLOWED_BADGE_IDS.has(b)));
    if (params.newBadgeId && ALLOWED_BADGE_IDS.has(params.newBadgeId) && badgeSet.size < 6) {
      badgeSet.add(params.newBadgeId);
    }

    const cleanPatch: Record<string, unknown> = {};
    if (params.profilePatch) {
      if (params.profilePatch.tahdhirDoneDate !== undefined) {
        cleanPatch.tahdhirDoneDate = params.profilePatch.tahdhirDoneDate;
      }
      if (params.profilePatch.sabaqDoneDate !== undefined) {
        cleanPatch.sabaqDoneDate = params.profilePatch.sabaqDoneDate;
      }
      if (params.profilePatch.sabqiDoneDate !== undefined) {
        cleanPatch.sabqiDoneDate = params.profilePatch.sabqiDoneDate;
      }
      if (params.profilePatch.manzilDoneDate !== undefined) {
        cleanPatch.manzilDoneDate = params.profilePatch.manzilDoneDate;
      }
      if (params.profilePatch.salahChecksDate !== undefined) {
        cleanPatch.salahChecksDate = params.profilePatch.salahChecksDate;
      }
      if (params.profilePatch.salahChecks !== undefined) {
        cleanPatch.salahChecks = Array.from(
          new Set(params.profilePatch.salahChecks.filter((s) => ALLOWED_PRAYER_SLOTS.has(s)))
        ).slice(0, 5);
      }
      if (params.profilePatch.activeSurah !== undefined) {
        cleanPatch.activeSurah = Math.trunc(params.profilePatch.activeSurah);
      }
      if (params.profilePatch.activeAyahStart !== undefined) {
        cleanPatch.activeAyahStart = Math.trunc(params.profilePatch.activeAyahStart);
      }
      if (params.profilePatch.activeAyahEnd !== undefined) {
        cleanPatch.activeAyahEnd = Math.trunc(params.profilePatch.activeAyahEnd);
      }
    }

    const logRef = doc(collection(db, 'study_logs'));
    const logPayload: Omit<StudyLogDoc, 'id'> = {
      ownerId: u.uid,
      sessionType: params.sessionType,
      title: (params.title.trim() || 'Sesi Tahfidz').slice(0, 120),
      xpEarned: boundedReward,
      accuracyScore: Math.max(0, Math.min(100, Math.round(params.accuracyScore ?? 100))),
      createdAt: nowIso,
    };

    const updateFields: Record<string, unknown> = {
      ...cleanPatch,
      xp: newXp,
      weeklyXp: newWeeklyXp,
      weekKey: nextWeekKey,
      level,
      streakDays: streakInfo.streakDays,
      lastActiveDate: today,
      badges: Array.from(badgeSet),
      lastLogId: logRef.id,
      updatedAt: nowIso,
      lastUpdatedServer: serverTimestamp(),
    };

    if (streakInfo.incremented) {
      updateFields.lastStreakServer = serverTimestamp();
    }

    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'hifz_profiles', u.uid), updateFields);
      batch.set(logRef, logPayload);
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'study_logs');
    }

    await syncLeagueEntryFromLatestProfileInternal(u.uid);
  });
}

export async function graduateCurrentSabaqBlock(params: {
  profile: HifzProfileDoc;
  pageNumber: number;
  juzNumber: number;
  existingItems: MemorizationItemDoc[];
}): Promise<void> {
  const u = auth.currentUser;
  if (!u) throw new Error('Unauthenticated');

  const today = getTodayIso();
  const nowIso = new Date().toISOString();
  const curMeta =
    SURAH_CATALOG.find((s) => s.number === params.profile.activeSurah) ||
    SURAH_CATALOG.find((s) => s.number === 78)!;

  const pageNum = Math.max(1, Math.min(604, Math.trunc(params.pageNumber)));
  const juzNum = Math.max(1, Math.min(30, Math.trunc(params.juzNumber)));
  const surahNum = Math.trunc(curMeta.number);
  const itemId = `${u.uid}_p${pageNum}_s${surahNum}`;
  const existing = params.existingItems.find((i) => i.id === itemId);

  const itemPayload: Omit<MemorizationItemDoc, 'id'> = {
    ownerId: u.uid,
    pageNumber: pageNum,
    juzNumber: juzNum,
    surahNumber: surahNum,
    surahName: curMeta.nameLatin.slice(0, 60),
    ayahRange: `${params.profile.activeAyahStart}-${params.profile.activeAyahEnd}`.slice(0, 24),
    fortressStage: 'sabqi',
    fluencyScore: 2,
    intervalDays: 1,
    reviewCount: Math.trunc((existing?.reviewCount || 0) + 1),
    mistakeCount: Math.trunc(existing?.mistakeCount || 0),
    flaggedAyat: sanitizeFlaggedAyat(existing?.flaggedAyat || []),
    lastReviewedDate: today,
    nextReviewDate: addDaysIso(today, 1),
    updatedAt: nowIso,
  };

  await enqueueUserWrite(u.uid, async () => {
    try {
      await setDoc(doc(db, 'memorization_items', itemId), itemPayload);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `memorization_items/${itemId}`);
    }
  });

  const next = computeNextBlock(
    params.profile.track,
    params.profile.dailyMinutes,
    params.profile.activeSurah,
    params.profile.activeAyahEnd
  );

  await recordStudyActivity({
    profile: params.profile,
    sessionType: 'sabaq',
    title: `Lulus Sabaq QS. ${curMeta.nameLatin} : ${params.profile.activeAyahStart}–${params.profile.activeAyahEnd}`,
    xpReward: 50,
    accuracyScore: 100,
    newBadgeId: 'benteng_pertama',
    profilePatch: {
      sabaqDoneDate: today,
      activeSurah: next.surahNumber,
      activeAyahStart: next.ayahStart,
      activeAyahEnd: next.ayahEnd,
    },
  });
}

export async function evaluateMushafPageReview(params: {
  profile: HifzProfileDoc;
  pageNumber: number;
  juzNumber: number;
  surahNumber: number;
  surahName: string;
  ayahRange: string;
  grade: 1 | 2 | 3;
  flaggedAyat: number[];
  existingItem?: MemorizationItemDoc;
}): Promise<void> {
  const u = auth.currentUser;
  if (!u) throw new Error('Unauthenticated');

  const today = getTodayIso();
  const nowIso = new Date().toISOString();
  const pageNum = Math.max(1, Math.min(604, Math.trunc(params.pageNumber)));
  const juzNum = Math.max(1, Math.min(30, Math.trunc(params.juzNumber)));
  const surahNum = Math.max(
    1,
    Math.min(114, Math.trunc(params.existingItem?.surahNumber ?? params.surahNumber))
  );
  const itemId = `${u.uid}_p${pageNum}_s${surahNum}`;

  const nextSrs = calculateNextSrsState(
    {
      fortressStage: params.existingItem?.fortressStage || 'sabqi',
      intervalDays: params.existingItem?.intervalDays || 1,
      reviewCount: params.existingItem?.reviewCount || 0,
      mistakeCount: params.existingItem?.mistakeCount || 0,
    },
    params.grade,
    today
  );

  const payload: Omit<MemorizationItemDoc, 'id'> = {
    ownerId: u.uid,
    pageNumber: pageNum,
    juzNumber: juzNum,
    surahNumber: surahNum,
    surahName: (params.surahName.trim() || 'Mushaf').slice(0, 60),
    ayahRange: (params.ayahRange.trim() || '1-5').slice(0, 24),
    fortressStage: nextSrs.fortressStage,
    fluencyScore: nextSrs.fluencyScore,
    intervalDays: Math.trunc(nextSrs.intervalDays),
    reviewCount: Math.trunc(nextSrs.reviewCount),
    mistakeCount: Math.trunc(nextSrs.mistakeCount),
    flaggedAyat: sanitizeFlaggedAyat(params.flaggedAyat),
    lastReviewedDate: today,
    nextReviewDate: nextSrs.nextReviewDate,
    updatedAt: nowIso,
  };

  await enqueueUserWrite(u.uid, async () => {
    try {
      await setDoc(doc(db, 'memorization_items', itemId), payload);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `memorization_items/${itemId}`);
    }
  });

  const isSabqi = (params.existingItem?.fortressStage || 'sabqi') === 'sabqi';
  await recordStudyActivity({
    profile: params.profile,
    sessionType: isSabqi ? 'sabqi' : 'manzil',
    title: `Muraja’ah Hal. ${pageNum} (${params.surahName})`,
    xpReward: params.grade === 3 ? 35 : 25,
    accuracyScore: params.grade === 3 ? 100 : params.grade === 2 ? 85 : 65,
    newBadgeId: params.grade === 3 ? 'sabqi_kokoh' : undefined,
    profilePatch: isSabqi ? { sabqiDoneDate: today } : { manzilDoneDate: today },
  });
}

export async function updateProfilePreferences(
  patch: Partial<HifzProfileDoc>
): Promise<void> {
  const u = auth.currentUser;
  if (!u) throw new Error('Unauthenticated');

  return enqueueUserWrite(u.uid, async () => {
    const updateFields: Record<string, unknown> = {
      updatedAt: new Date().toISOString(),
      lastUpdatedServer: serverTimestamp(),
    };

    if (patch.aliasName !== undefined) {
      updateFields.aliasName = sanitizeAlias(patch.aliasName);
    }
    if (patch.displayName !== undefined) {
      updateFields.displayName = sanitizeDisplayName(patch.displayName);
    }
    if (patch.useAlias !== undefined) updateFields.useAlias = Boolean(patch.useAlias);
    if (patch.leagueOptIn !== undefined) updateFields.leagueOptIn = Boolean(patch.leagueOptIn);
    if (patch.udzurMode !== undefined) updateFields.udzurMode = Boolean(patch.udzurMode);
    if (patch.preferredQari !== undefined) updateFields.preferredQari = patch.preferredQari;
    if (patch.tajwidColors !== undefined) updateFields.tajwidColors = Boolean(patch.tajwidColors);
    if (patch.activeSurah !== undefined) updateFields.activeSurah = Math.trunc(patch.activeSurah);
    if (patch.activeAyahStart !== undefined) {
      updateFields.activeAyahStart = Math.trunc(patch.activeAyahStart);
    }
    if (patch.activeAyahEnd !== undefined) {
      updateFields.activeAyahEnd = Math.trunc(patch.activeAyahEnd);
    }
    if (patch.salahChecksDate !== undefined) updateFields.salahChecksDate = patch.salahChecksDate;
    if (patch.salahChecks !== undefined) {
      updateFields.salahChecks = Array.from(
        new Set(patch.salahChecks.filter((s) => ALLOWED_PRAYER_SLOTS.has(s)))
      ).slice(0, 5);
    }

    try {
      await updateDoc(doc(db, 'hifz_profiles', u.uid), updateFields);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `hifz_profiles/${u.uid}`);
    }

    await syncLeagueEntryFromLatestProfileInternal(u.uid);
  });
}
