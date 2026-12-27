import React, { lazy, Suspense, useEffect, useState } from 'react';
import { getStandaloneSignInUrl } from './firebase';
import { SURAH_CATALOG } from './data/quranCatalog';
import { getTodayIso } from './lib/bentengEngine';
import {
  evaluateMushafPageReview,
  graduateCurrentSabaqBlock,
  recordStudyActivity,
  saveCurriculumAndSeedPriorHifz,
  updateProfilePreferences,
} from './services/hifzRepository';
import { useHifzSession } from './hooks/useHifzSession';
import {
  IconCheck,
  IconFlame,
  IconFortress,
  IconHeatmap,
  IconMushafBook,
  IconShieldCheck,
  IconTrophy,
  IconWaqafGrid,
  MutqinBrandMark,
  MutqinWordmark,
} from './components/MutqinIcons';
import { BentengHomeView } from './components/BentengHomeView';

const SabaqStudio = lazy(() =>
  import('./components/SabaqStudio').then((m) => ({ default: m.SabaqStudio }))
);
const WaqafQuizView = lazy(() =>
  import('./components/WaqafQuizView').then((m) => ({ default: m.WaqafQuizView }))
);
const MushafExplorer = lazy(() =>
  import('./components/MushafExplorer').then((m) => ({ default: m.MushafExplorer }))
);
const ProgressLeagueView = lazy(() =>
  import('./components/ProgressLeagueView').then((m) => ({ default: m.ProgressLeagueView }))
);
const OnboardingSheet = lazy(() =>
  import('./components/OnboardingSheet').then((m) => ({ default: m.OnboardingSheet }))
);

type TabKey = 'home' | 'sabaq' | 'quiz' | 'mushaf' | 'league';

function TabLoadingFallback() {
  return (
    <div
      className="m-card p-8 text-center text-xs"
      style={{ color: 'var(--color-text-tertiary)' }}
    >
      Memuat tampilan…
    </div>
  );
}

export function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [activeTab, setActiveTab] = useState<TabKey>('home');
  const [mushafTarget, setMushafTarget] = useState<{
    page: number;
    subtab: 'page' | 'heatmap' | 'mutasyabihat';
  }>({ page: 604, subtab: 'page' });
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [celebration, setCelebration] = useState<{ title: string; body: string } | null>(null);

  const {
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
    clearSyncError,
    handleSignIn,
    handleSignOut,
    withAuthenticatedProfile,
  } = useHifzSession(activeTab === 'league');

  useEffect(() => {
    document.documentElement.setAttribute('data-mutqin-theme', theme);
  }, [theme]);

  const today = getTodayIso();
  const activeSurahMeta =
    SURAH_CATALOG.find((s) => s.number === profile.activeSurah) ||
    SURAH_CATALOG.find((s) => s.number === 78)!;

  async function handleTogglePrayerSlot(slotName: string) {
    const currentList = profile.salahChecksDate === today ? profile.salahChecks : [];
    const exists = currentList.includes(slotName);
    const nextList = exists
      ? currentList.filter((s) => s !== slotName)
      : [...currentList, slotName];

    await withAuthenticatedProfile(async (authedProfile) => {
      if (!exists) {
        await recordStudyActivity({
          profile: authedProfile,
          sessionType: 'salah_rabt',
          title: `Membaca hafalan dalam Shalat ${slotName}`,
          xpReward: 15,
          newBadgeId: nextList.length >= 3 ? 'rabt_shalat' : undefined,
          profilePatch: {
            salahChecksDate: today,
            salahChecks: nextList,
          },
        });
      } else {
        await updateProfilePreferences({
          salahChecksDate: today,
          salahChecks: nextList,
        });
      }
    });
  }

  return (
    <div
      data-mutqin-theme={theme}
      className="min-h-screen sm:py-5 sm:px-4 transition-colors duration-200"
      style={{
        backgroundColor: 'var(--color-bg-subtle)',
        color: 'var(--color-text-primary)',
      }}
    >
      {/* CLEAN MINIMALIST 420px MOBILE APP SHELL matching approved prototype */}
      <div
        className="max-w-[420px] mx-auto min-h-screen sm:min-h-[780px] sm:rounded-[32px] sm:border sm:shadow-xl flex flex-col relative overflow-x-clip transition-colors duration-200"
        style={{
          backgroundColor: 'var(--color-bg-canvas)',
          borderColor: 'var(--color-border-subtle)',
        }}
      >
        {/* TOP HEADER */}
        <header
          className="sticky top-0 z-20 px-5 pt-4 pb-3 border-b backdrop-blur-md sm:rounded-t-[32px]"
          style={{
            backgroundColor: 'var(--color-nav-glass)',
            borderColor: 'var(--color-border-subtle)',
          }}
        >
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setActiveTab('home')}
              className="flex items-center gap-2.5 cursor-pointer"
            >
              <MutqinBrandMark size={28} />
              <MutqinWordmark className="text-lg" />
            </button>

            {/* Understated Tabular Metrics matching prototype HUD */}
            <div className="flex items-center gap-2 text-xs font-semibold tnum">
              <button
                type="button"
                onClick={() =>
                  withAuthenticatedProfile((authedProfile) =>
                    updateProfilePreferences({
                      udzurMode: !authedProfile.udzurMode,
                    })
                  )
                }
                title="Pelindung Streak / Mode Udzur Syar'i"
                className="m-btn inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full"
                style={{
                  backgroundColor: profile.udzurMode
                    ? 'var(--color-sky-subtle)'
                    : 'var(--color-amber-subtle)',
                  color: profile.udzurMode
                    ? 'var(--color-sky-text)'
                    : 'var(--color-amber-text)',
                }}
              >
                {profile.udzurMode ? <IconShieldCheck size={13} /> : <IconFlame size={13} />}
                <span>{profile.streakDays}</span>
              </button>

              <div
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full"
                style={{
                  backgroundColor: 'var(--color-bg-subtle)',
                  color: 'var(--color-text-secondary)',
                }}
              >
                <span>{profile.xp.toLocaleString('id-ID')}</span>
                <span>XP</span>
              </div>

              {!user && (
                <button
                  type="button"
                  onClick={handleSignIn}
                  className="m-btn px-2.5 py-1 rounded-full font-semibold"
                  style={{
                    backgroundColor: 'var(--color-accent-subtle)',
                    color: 'var(--color-accent-text)',
                  }}
                >
                  Masuk
                </button>
              )}
            </div>
          </div>

          {/* Embedded Preview / Blocked Popup Sign-In Fallback */}
          {!user && (showExternalAuthBanner || authBannerNote) && (
            <div
              className="mt-2.5 px-3 py-2 rounded-[10px] flex flex-wrap items-center justify-between gap-2 text-xs"
              style={{
                backgroundColor: 'var(--color-bg-subtle)',
                color: 'var(--color-text-secondary)',
              }}
            >
              <span>{authBannerNote || 'Untuk masuk dengan Google di pratinjau:'}</span>
              <a
                href={getStandaloneSignInUrl()}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold underline"
                style={{ color: 'var(--color-accent-text)' }}
              >
                Open in Browser to Sign In ↗
              </a>
            </div>
          )}

          {/* Friendly Cloud Sync Error Banner */}
          {syncError && (
            <div
              role="alert"
              className="mt-2.5 px-3 py-2 rounded-[10px] flex items-center justify-between gap-2 text-xs"
              style={{
                backgroundColor: 'var(--color-coral-subtle)',
                color: 'var(--color-coral-text)',
              }}
            >
              <span>{syncError}</span>
              <button
                type="button"
                onClick={clearSyncError}
                className="font-semibold px-1.5 py-0.5 rounded-[6px] shrink-0 cursor-pointer"
                aria-label="Tutup pesan kesalahan"
              >
                ✕
              </button>
            </div>
          )}
        </header>

        {/* MAIN VIEWPORT */}
        <main className="flex-1 px-5 pt-5 pb-28 space-y-5">
          {activeTab === 'home' && (
            <BentengHomeView
              profile={profile}
              items={items}
              today={today}
              isSaving={isSaving}
              onOpenOnboarding={() => setShowOnboarding(true)}
              onOpenSabaq={() => setActiveTab('sabaq')}
              onOpenQuiz={() => setActiveTab('quiz')}
              onOpenMushaf={(page, subtab) => {
                setMushafTarget({ page, subtab });
                setActiveTab('mushaf');
              }}
              onTogglePrayerSlot={handleTogglePrayerSlot}
              onShowMilestone={(title, body) => setCelebration({ title, body })}
              onRecordTahdhir={async ({ surahNameLatin, ayahStart, ayahEnd }) => {
                const ok = await withAuthenticatedProfile(async (authedProfile) => {
                  await recordStudyActivity({
                    profile: authedProfile,
                    sessionType: 'tahdhir',
                    title: `Tahdhir QS. ${surahNameLatin} : ${ayahStart}–${ayahEnd}`,
                    xpReward: 20,
                    newBadgeId: 'penjaga_tahdhir',
                    profilePatch: { tahdhirDoneDate: today },
                  });
                });
                if (ok) {
                  setCelebration({
                    title: 'Tahdhir Malam Tuntas',
                    body: `Memori auditori untuk QS. ${surahNameLatin} ${ayahStart}–${ayahEnd} sudah siap untuk Sabaq esok pagi (+20 XP).`,
                  });
                }
              }}
            />
          )}

          {activeTab === 'sabaq' && (
            <Suspense fallback={<TabLoadingFallback />}>
              <SabaqStudio
                profile={profile}
                isSaving={isSaving}
                onSelectQari={(qari) => {
                  if (user) {
                    void withAuthenticatedProfile(() =>
                      updateProfilePreferences({ preferredQari: qari })
                    );
                  } else {
                    setProfile((prev) => ({ ...prev, preferredQari: qari }));
                  }
                }}
                onToggleTajwid={() => {
                  if (user) {
                    void withAuthenticatedProfile((p) =>
                      updateProfilePreferences({ tajwidColors: !p.tajwidColors })
                    );
                  } else {
                    setProfile((prev) => ({ ...prev, tajwidColors: !prev.tajwidColors }));
                  }
                }}
                onSelectCustomBlock={(surah, start, end) => {
                  if (user) {
                    void withAuthenticatedProfile(() =>
                      updateProfilePreferences({
                        activeSurah: surah,
                        activeAyahStart: start,
                        activeAyahEnd: end,
                      })
                    );
                  } else {
                    setProfile((prev) => ({
                      ...prev,
                      activeSurah: surah,
                      activeAyahStart: start,
                      activeAyahEnd: end,
                    }));
                  }
                }}
                onGraduateSabaq={async (pageNumber, juzNumber) => {
                  const label = `QS. ${activeSurahMeta.nameLatin} ${profile.activeAyahStart}–${profile.activeAyahEnd}`;
                  const ok = await withAuthenticatedProfile((authedProfile) =>
                    graduateCurrentSabaqBlock({
                      profile: authedProfile,
                      pageNumber,
                      juzNumber,
                      existingItems: items,
                    })
                  );
                  if (ok) {
                    setCelebration({
                      title: 'Sabaq Lulus Mutqin',
                      body: `${label} resmi masuk ke antrean Sabqi harianmu (+50 XP).`,
                    });
                  }
                }}
              />
            </Suspense>
          )}

          {activeTab === 'quiz' && (
            <Suspense fallback={<TabLoadingFallback />}>
              <WaqafQuizView
                activeSurah={profile.activeSurah}
                isSaving={isSaving}
                onCompleteQuiz={async (title, xpReward, badgeId) => {
                  await withAuthenticatedProfile((authedProfile) =>
                    recordStudyActivity({
                      profile: authedProfile,
                      sessionType: 'waqaf_quiz',
                      title,
                      xpReward,
                      newBadgeId: badgeId,
                      profilePatch: { manzilDoneDate: today },
                    })
                  );
                }}
              />
            </Suspense>
          )}

          {activeTab === 'mushaf' && (
            <Suspense fallback={<TabLoadingFallback />}>
              <MushafExplorer
                initialPage={mushafTarget.page}
                initialSubtab={mushafTarget.subtab}
                items={items}
                isSaving={isSaving}
                onEvaluatePage={async (params) => {
                  const ok = await withAuthenticatedProfile((authedProfile) =>
                    evaluateMushafPageReview({
                      profile: authedProfile,
                      ...params,
                    })
                  );
                  if (ok) {
                    const gradeText =
                      params.grade === 3
                        ? 'Mutqin • Interval diperpanjang (+35 XP)'
                        : params.grade === 2
                        ? 'Lancar • Ulang berkala (+25 XP)'
                        : 'Ulang 1 hari lagi (+25 XP)';
                    setCelebration({
                      title: 'Evaluasi Tersimpan',
                      body: `Halaman ${params.pageNumber} (${params.surahName}): ${gradeText}.`,
                    });
                  }
                }}
                onCompleteMutasyabihatDrill={async (pairTitle) => {
                  const ok = await withAuthenticatedProfile((authedProfile) =>
                    recordStudyActivity({
                      profile: authedProfile,
                      sessionType: 'mutasyabihat_drill',
                      title: `Drill Mutasyabihat: ${pairTitle}`,
                      xpReward: 30,
                      newBadgeId: 'anti_tukar',
                    })
                  );
                  if (ok) {
                    setCelebration({
                      title: 'Drill Mutasyabihat Tuntas',
                      body: `Perbedaan lanjutan ayat ${pairTitle} berhasil dikunci (+30 XP).`,
                    });
                  }
                }}
              />
            </Suspense>
          )}

          {activeTab === 'league' && (
            <Suspense fallback={<TabLoadingFallback />}>
              <ProgressLeagueView
                user={user}
                profile={profile}
                logs={logs}
                leagueEntries={leagueEntries}
                theme={theme}
                onToggleTheme={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
                onOpenCurriculum={() => setShowOnboarding(true)}
                onSignIn={handleSignIn}
                onSignOut={handleSignOut}
                onUpdatePreferences={async (patch) => {
                  await withAuthenticatedProfile(() => updateProfilePreferences(patch));
                }}
              />
            </Suspense>
          )}
        </main>

        {/* CLEAN MINIMALIST MONOLINE BOTTOM TAB BAR contained within 420px shell */}
        <nav
          className="fixed sm:sticky bottom-0 left-0 right-0 max-w-[420px] mx-auto w-full z-20 px-3 py-2 border-t backdrop-blur-md sm:rounded-b-[32px]"
          style={{
            backgroundColor: 'var(--color-nav-glass)',
            borderColor: 'var(--color-border-subtle)',
          }}
        >
          <div className="grid grid-cols-5 gap-1">
            {(
              [
                ['home', 'Benteng', <IconFortress key="f" />],
                ['sabaq', 'Sabaq', <IconMushafBook key="s" />],
                ['quiz', 'Waqaf', <IconWaqafGrid key="w" />],
                ['mushaf', 'Mushaf', <IconHeatmap key="m" />],
                ['league', 'Progres', <IconTrophy key="l" />],
              ] as const
            ).map(([key, label, icon]) => {
              const active = activeTab === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setActiveTab(key)}
                  className="m-btn py-1.5 rounded-[10px] flex flex-col items-center gap-1"
                  style={{
                    backgroundColor: active ? 'var(--color-accent-subtle)' : 'transparent',
                    color: active ? 'var(--color-accent-text)' : 'var(--color-text-tertiary)',
                  }}
                >
                  {icon}
                  <span className="text-xs font-medium">{label}</span>
                </button>
              );
            })}
          </div>
        </nav>

        {/* CLEAN ONBOARDING SHEET */}
        {showOnboarding && (
          <Suspense fallback={null}>
            <OnboardingSheet
              profile={profile}
              existingSurahNumbers={items.map((i) => i.surahNumber)}
              isSaving={isSaving}
              onClose={() => setShowOnboarding(false)}
              onSave={async (params) => {
                const ok = await withAuthenticatedProfile((authedProfile) =>
                  saveCurriculumAndSeedPriorHifz({
                    existingProfile: authedProfile,
                    existingItems: items,
                    ...params,
                  })
                );
                if (ok) {
                  setShowOnboarding(false);
                  setCelebration({
                    title: 'Kurikulum Disimpan',
                    body: 'Antrean Tahdhir, Sabaq, Sabqi, dan Manzil telah diperbarui.',
                  });
                }
              }}
            />
          </Suspense>
        )}

        {/* CLEAN CELEBRATION DIALOG matching prototype */}
        {celebration && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={celebration.title}
            className="overlay-contain fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-5"
          >
            <div className="w-full max-w-[380px] m-card p-6 text-center space-y-4 animate-view">
              <div
                className="w-12 h-12 mx-auto rounded-full flex items-center justify-center"
                style={{
                  backgroundColor: 'var(--color-accent-subtle)',
                  color: 'var(--color-accent-text)',
                }}
              >
                <IconCheck size={24} strokeWidth={2} />
              </div>
              <div className="space-y-1">
                <h2 className="text-base font-bold tracking-[-0.015em]">{celebration.title}</h2>
                <p
                  className="text-xs leading-relaxed"
                  style={{ color: 'var(--color-text-secondary)' }}
                >
                  {celebration.body}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCelebration(null)}
                className="m-btn m-btn-primary w-full py-2.5 rounded-[12px] text-xs font-semibold text-white"
                style={{ backgroundColor: 'var(--color-accent-solid)' }}
              >
                Lanjutkan
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default App;
