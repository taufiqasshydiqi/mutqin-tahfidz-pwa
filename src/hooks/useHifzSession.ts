import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  where,
} from 'firebase/firestore';
import {
  auth,
  db,
  ensureSignedInWithGoogle,
  formatUserErrorMessage,
  handleFirestoreError,
  isEmbeddedPreview,
  OperationType,
} from '../firebase';
import {
  buildDefaultVisitorProfile,
  getCurrentWeekKey,
  type HifzProfileDoc,
  type LeagueEntryDoc,
  type MemorizationItemDoc,
  type StudyLogDoc,
} from '../lib/bentengEngine';
import { ensureUserProfileInitialized } from '../services/hifzRepository';

export function useHifzSession(watchLeague: boolean) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<HifzProfileDoc>(buildDefaultVisitorProfile);
  const [items, setItems] = useState<MemorizationItemDoc[]>([]);
  const [logs, setLogs] = useState<StudyLogDoc[]>([]);
  const [leagueEntries, setLeagueEntries] = useState<LeagueEntryDoc[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [showExternalAuthBanner, setShowExternalAuthBanner] = useState<boolean>(isEmbeddedPreview());
  const [authBannerNote, setAuthBannerNote] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);

  const reportListenerError = useCallback(
    (err: unknown, op: OperationType, path: string) => {
      try {
        handleFirestoreError(err, op, path);
      } catch (wrapped) {
        setSyncError(formatUserErrorMessage(wrapped));
      }
    },
    []
  );

  // Scoped user profile, items, and bounded study_logs listeners gated inside onAuthStateChanged
  useEffect(() => {
    let unsubProfile: (() => void) | null = null;
    let unsubItems: (() => void) | null = null;
    let unsubLogs: (() => void) | null = null;
    let authGeneration = 0;

    const cleanupListeners = () => {
      unsubProfile?.();
      unsubItems?.();
      unsubLogs?.();
      unsubProfile = null;
      unsubItems = null;
      unsubLogs = null;
    };

    const unsubAuth = onAuthStateChanged(auth, async (currentUser) => {
      authGeneration += 1;
      const myGeneration = authGeneration;
      cleanupListeners();
      setUser(currentUser);

      if (!currentUser) {
        setProfile(buildDefaultVisitorProfile());
        setItems([]);
        setLogs([]);
        setLeagueEntries([]);
        setSyncError(null);
        return;
      }

      setAuthBannerNote(null);
      try {
        await ensureUserProfileInitialized(currentUser);
      } catch (err) {
        if (myGeneration !== authGeneration) return;
        setSyncError(formatUserErrorMessage(err));
      }

      if (myGeneration !== authGeneration) return;

      unsubProfile = onSnapshot(
        doc(db, 'hifz_profiles', currentUser.uid),
        (snap) => {
          if (snap.exists()) {
            setProfile(snap.data() as HifzProfileDoc);
          }
        },
        (err) => reportListenerError(err, OperationType.GET, `hifz_profiles/${currentUser.uid}`)
      );

      unsubItems = onSnapshot(
        query(collection(db, 'memorization_items'), where('ownerId', '==', currentUser.uid)),
        (snap) => {
          const list: MemorizationItemDoc[] = snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<MemorizationItemDoc, 'id'>),
          }));
          setItems(list);
        },
        (err) => reportListenerError(err, OperationType.LIST, 'memorization_items')
      );

      unsubLogs = onSnapshot(
        query(
          collection(db, 'study_logs'),
          where('ownerId', '==', currentUser.uid),
          orderBy('createdAt', 'desc'),
          limit(20)
        ),
        (snap) => {
          const list: StudyLogDoc[] = snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<StudyLogDoc, 'id'>),
          }));
          setLogs(list);
        },
        (err) => reportListenerError(err, OperationType.LIST, 'study_logs')
      );
    });

    return () => {
      authGeneration += 1;
      cleanupListeners();
      unsubAuth();
    };
  }, [reportListenerError]);

  // Attach bounded current-week league listener ONLY when the league view is open & opted in
  const currentIsoWeek = getCurrentWeekKey();
  const activeWeekKey =
    profile.weekKey && profile.weekKey > currentIsoWeek ? profile.weekKey : currentIsoWeek;

  useEffect(() => {
    if (!user || !watchLeague || !profile.leagueOptIn) {
      return;
    }

    const q = query(
      collection(db, 'league_entries'),
      where('isPublic', '==', true),
      where('weekKey', '==', activeWeekKey),
      orderBy('weeklyXp', 'desc'),
      limit(15)
    );

    const unsubLeague = onSnapshot(
      q,
      (snap) => {
        const list: LeagueEntryDoc[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<LeagueEntryDoc, 'id'>),
        }));
        setLeagueEntries(list);
      },
      (err) => reportListenerError(err, OperationType.LIST, 'league_entries')
    );

    return () => unsubLeague();
  }, [user, watchLeague, profile.leagueOptIn, activeWeekKey, reportListenerError]);

  const handleSignIn = useCallback(async () => {
    const res = await ensureSignedInWithGoogle();
    if (!res.user) {
      if (res.needsExternalTab) setShowExternalAuthBanner(true);
      if (res.errorMessage) setAuthBannerNote(res.errorMessage);
    }
  }, []);

  const handleSignOut = useCallback(async () => {
    await signOut(auth);
  }, []);

  const withAuthenticatedProfile = useCallback(
    async (action: (authedProfile: HifzProfileDoc) => Promise<void>): Promise<boolean> => {
      setIsSaving(true);
      setSyncError(null);
      try {
        let activeUser = auth.currentUser;
        let workingProfile = profile;

        if (!activeUser) {
          const res = await ensureSignedInWithGoogle();
          if (!res.user) {
            if (res.needsExternalTab) setShowExternalAuthBanner(true);
            if (res.errorMessage) setAuthBannerNote(res.errorMessage);
            return false;
          }
          activeUser = res.user;
          workingProfile = await ensureUserProfileInitialized(activeUser);
        }

        await action(workingProfile);
        return true;
      } catch (err) {
        setSyncError(formatUserErrorMessage(err));
        return false;
      } finally {
        setIsSaving(false);
      }
    },
    [profile]
  );

  return {
    user,
    profile,
    setProfile,
    items,
    logs,
    leagueEntries,
    isSaving,
    showExternalAuthBanner,
    authBannerNote,
    syncError,
    clearSyncError: () => setSyncError(null),
    handleSignIn,
    handleSignOut,
    withAuthenticatedProfile,
  };
}
