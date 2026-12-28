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
  IconFlame,
  IconFortress,
  IconHeatmap,
  IconMoon,
  IconMushafBook,
  IconShieldCheck,
  IconSun,
  IconTrophy,
  IconWaqafGrid,
  MutqinBrandMark,
  MutqinWordmark,
} from './components/MutqinIcons';
import { BentengHomeView } from './components/BentengHomeView';
import { GlossaryModal } from './components/GlossaryModal';
import { ModalSheet } from './components/ModalSheet';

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

const NAV_TABS: readonly { key: TabKey; label: string; icon: React.ReactNode }[] = [
  { key: 'home', label: 'Hari Ini', icon: <IconFortress size={18} /> },
  { key: 'sabaq', label: 'Hafal', icon: <IconMushafBook size={18} /> },
  { key: 'quiz', label: 'Uji', icon: <IconWaqafGrid size={18} /> },
  { key: 'mushaf', label: 'Mushaf', icon: <IconHeatmap size={18} /> },
  { key: 'league', label: 'Saya', icon: <IconTrophy size={18} /> },
];

function TabLoadingFallback() {
  return (
    <div
      className="card-leaf p-8 text-center text-xs"
      style={{ color: 'var(--text-muted)' }}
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
  const [onboardingState, setOnboardingState] = useState<{ open: boolean; slide: 0 | 1 | 2 }>({
    open: false,
    slide: 0,
  });
  const [glossaryState, setGlossaryState] = useState<{ open: boolean; key?: string }>({
    open: false,
  });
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

  // Theme switch with transition suppression (zero color smear, crisp Sun/Moon icon morph after paint)
  function toggleThemeSmooth() {
    const suppress = document.createElement('style');
    suppress.textContent = '*, *::before, *::after { transition: none !important; }';
    document.head.appendChild(suppress);
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
    requestAnimationFrame(() => {
      void document.body.offsetHeight;
      suppress.remove();
    });
  }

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

  const activeNavIdx = Math.max(
    0,
    NAV_TABS.findIndex((t) => t.key === activeTab)
  );

  return (
    <div
      data-mutqin-theme={theme}
      className="min-h-screen sm:py-5 sm:px-4"
      style={{
        backgroundColor: 'var(--bg-subtle)',
        color: 'var(--text-primary)',
      }}
    >
      {/* SCULPTURAL 420px MOBILE-FIRST APP SHELL */}
      <div
        className="max-w-[420px] mx-auto min-h-screen sm:min-h-[780px] sm:rounded-[34px] flex flex-col relative overflow-x-clip"
        style={{
          backgroundColor: 'var(--bg-canvas)',
          boxShadow: 'var(--shadow-float)',
          border: '1px solid var(--border-hairline)',
        }}
      >
        {/* CALM TOP HEADER */}
        <header
          className="sticky top-0 z-20 px-5 pt-4 pb-3 border-b backdrop-blur-md sm:rounded-t-[34px]"
          style={{
            backgroundColor: 'var(--bg-dock)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('home')}
              className="btn-base flex items-center gap-2.5"
            >
              <MutqinBrandMark size={28} />
              <MutqinWordmark className="text-lg" />
            </button>

            <div className="flex items-center gap-1.5 text-xs font-semibold tnum">
              {/* Streak / Udzur Shield Toggle Pill */}
              <button
                type="button"
                onClick={() =>
                  withAuthenticatedProfile((authedProfile) =>
                    updateProfilePreferences({
                      udzurMode: !authedProfile.udzurMode,
                    })
                  )
                }
                title="Pelindung Catatan / Mode Istirahat (Udzur Syar’i)"
                className="btn-base inline-flex items-center gap-1.5 px-2.5 h-8 rounded-full"
                style={{
                  backgroundColor: profile.udzurMode ? 'var(--sky-tint)' : 'var(--warm-tint)',
                  color: profile.udzurMode ? 'var(--sky-fg)' : 'var(--warm-fg)',
                }}
              >
                {profile.udzurMode ? <IconShieldCheck size={13} /> : <IconFlame size={13} />}
                <span>{profile.streakDays}</span>
              </button>

              {/* Glossary Shortcut */}
              <button
                type="button"
                onClick={() => setGlossaryState({ open: true })}
                aria-label="Buka Kamus Istilah Tahfidz"
                title="Kamus Istilah Tahfidz"
                className="btn-base w-8 h-8 rounded-full flex items-center justify-center font-bold"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  color: 'var(--text-secondary)',
                }}
              >
                ?
              </button>

              {/* Theme Toggle with Dual-Layer Icon Cross-Fade */}
              <button
                type="button"
                onClick={toggleThemeSmooth}
                aria-label={theme === 'light' ? 'Aktifkan Mode Gelap' : 'Aktifkan Mode Terang'}
                className="btn-base w-8 h-8 rounded-full flex items-center justify-center"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  color: 'var(--text-secondary)',
                }}
              >
                <span className="icon-morph-stack w-4 h-4">
                  <span
                    className="icon-morph-layer"
                    data-shown={theme === 'light' ? 'true' : 'false'}
                  >
                    <IconMoon size={14} />
                  </span>
                  <span
                    className="icon-morph-layer"
                    data-shown={theme === 'dark' ? 'true' : 'false'}
                  >
                    <IconSun size={14} />
                  </span>
                </span>
              </button>

              {!user && (
                <button
                  type="button"
                  onClick={handleSignIn}
                  className="btn-base px-2.5 h-8 rounded-full font-semibold"
                  style={{
                    backgroundColor: 'var(--accent-tint)',
                    color: 'var(--accent-fg)',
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
              className="mt-2.5 px-3 py-2 rounded-[14px] flex flex-wrap items-center justify-between gap-2 text-xs"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                color: 'var(--text-secondary)',
              }}
            >
              <span>{authBannerNote || 'Untuk masuk dengan Google di pratinjau:'}</span>
              <a
                href={getStandaloneSignInUrl()}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold underline"
                style={{ color: 'var(--accent-fg)' }}
              >
                Open in Browser to Sign In ↗
              </a>
            </div>
          )}

          {/* Friendly Cloud Sync Error Banner */}
          {syncError && (
            <div
              role="alert"
              className="mt-2.5 px-3 py-2 rounded-[14px] flex items-center justify-between gap-2 text-xs"
              style={{
                backgroundColor: 'var(--rose-tint)',
                color: 'var(--rose-fg)',
              }}
            >
              <span>{syncError}</span>
              <button
                type="button"
                onClick={clearSyncError}
                className="btn-base font-semibold px-1.5 py-0.5 rounded-full shrink-0"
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
              onOpenOnboarding={(slide = 0) => setOnboardingState({ open: true, slide })}
              onOpenGlossary={(key) => setGlossaryState({ open: true, key })}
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
                    title: `Tahdhir (Dengar) QS. ${surahNameLatin} : ${ayahStart}–${ayahEnd}`,
                    xpReward: 20,
                    newBadgeId: 'penjaga_tahdhir',
                    profilePatch: { tahdhirDoneDate: today },
                  });
                });
                if (ok) {
                  setCelebration({
                    title: 'Tahdhir (Dengar) Tuntas',
                    body: `QS. ${surahNameLatin} ${ayahStart}–${ayahEnd} sudah disimak untuk persiapan esok pagi (+20 XP).`,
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
                      title: 'Sabaq (Hafal) Tersimpan',
                      body: `${label} kini masuk jadwal Sabqi (Ulang) untuk 7 hari ke depan (+50 XP).`,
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
                onOpenGlossary={(key) => setGlossaryState({ open: true, key })}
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
                        ? 'Mantap · diulang 14 hari lagi (+35 XP)'
                        : params.grade === 2
                        ? 'Lancar · diulang berkala (+25 XP)'
                        : 'Dijadwalkan ulang besok (+25 XP)';
                    setCelebration({
                      title: 'Evaluasi Tercatat',
                      body: `Halaman ${params.pageNumber} (${params.surahName}): ${gradeText}.`,
                    });
                  }
                }}
                onCompleteMutasyabihatDrill={async (pairTitle) => {
                  const ok = await withAuthenticatedProfile((authedProfile) =>
                    recordStudyActivity({
                      profile: authedProfile,
                      sessionType: 'mutasyabihat_drill',
                      title: `Latih Ayat Mirip: ${pairTitle}`,
                      xpReward: 30,
                      newBadgeId: 'anti_tukar',
                    })
                  );
                  if (ok) {
                    setCelebration({
                      title: 'Latihan Ayat Mirip Tuntas',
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
                onToggleTheme={toggleThemeSmooth}
                onOpenCurriculum={() => setOnboardingState({ open: true, slide: 2 })}
                onOpenGlossary={() => setGlossaryState({ open: true })}
                onSignIn={handleSignIn}
                onSignOut={handleSignOut}
                onUpdatePreferences={async (patch) => {
                  await withAuthenticatedProfile(() => updateProfilePreferences(patch));
                }}
              />
            </Suspense>
          )}
        </main>

        {/* FLOATING PILL BOTTOM NAVIGATION DOCK WITH GLIDING EMERALD INDICATOR */}
        <nav
          aria-label="Navigasi utama"
          className="fixed sm:sticky bottom-3 left-0 right-0 max-w-[388px] mx-auto w-[calc(100%-24px)] z-20 p-1.5 rounded-full backdrop-blur-md"
          style={{
            backgroundColor: 'var(--bg-dock)',
            boxShadow: 'var(--shadow-float)',
            border: '1px solid var(--border-hairline)',
          }}
        >
          <div className="relative grid grid-cols-5">
            <span
              aria-hidden="true"
              className="glide-thumb pointer-events-none absolute top-0 bottom-0 left-0 rounded-full"
              style={{
                width: '20%',
                backgroundColor: 'var(--accent-tint)',
                transform: `translateX(${activeNavIdx * 100}%)`,
              }}
            />
            {NAV_TABS.map((tab) => {
              const active = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  className="btn-base relative z-10 py-1.5 rounded-full flex flex-col items-center gap-0.5"
                  style={{
                    color: active ? 'var(--accent-fg)' : 'var(--text-muted)',
                  }}
                >
                  {tab.icon}
                  <span className={`text-[11px] leading-tight ${active ? 'font-bold' : 'font-medium'}`}>
                    {tab.label}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>

        {/* 3-STEP BEGINNER ONBOARDING & CURRICULUM MODAL */}
        <Suspense fallback={null}>
          <OnboardingSheet
            open={onboardingState.open}
            initialSlide={onboardingState.slide}
            profile={profile}
            existingSurahNumbers={items.map((i) => i.surahNumber)}
            isSaving={isSaving}
            onClose={() => setOnboardingState((s) => ({ ...s, open: false }))}
            onSave={async (params) => {
              const ok = await withAuthenticatedProfile((authedProfile) =>
                saveCurriculumAndSeedPriorHifz({
                  existingProfile: authedProfile,
                  existingItems: items,
                  ...params,
                })
              );
              if (ok) {
                setOnboardingState((s) => ({ ...s, open: false }));
                setCelebration({
                  title: 'Jadwal Hafalan Tersimpan',
                  body: 'Urutan Tahdhir (Dengar), Sabaq (Hafal), Sabqi (Ulang), dan Manzil sudah disesuaikan.',
                });
              }
            }}
          />
        </Suspense>

        {/* KAMUS ISTILAH TAHFIDZ MODAL */}
        <GlossaryModal
          open={glossaryState.open}
          highlightKey={glossaryState.key}
          onClose={() => setGlossaryState({ open: false })}
        />

        {/* ANIMATED CELEBRATION TOAST MODAL (Outside-Tap & Esc Dismissible) */}
        <ModalSheet
          open={Boolean(celebration)}
          onClose={() => setCelebration(null)}
          ariaLabel={celebration?.title || 'Pencapaian'}
          maxWidthClass="max-w-[360px]"
        >
          {celebration && (
            <div className="p-6 text-center space-y-4">
              <div className="relative w-12 h-12 mx-auto">
                <span
                  className="pointer-events-none absolute inset-0 rounded-full anim-burst-ring"
                  style={{ border: '2px solid var(--accent-dot)' }}
                />
                <div
                  className="w-12 h-12 rounded-full flex items-center justify-center"
                  style={{
                    backgroundColor: 'var(--accent-tint)',
                    color: 'var(--accent-fg)',
                  }}
                >
                  <svg width="24" height="24" viewBox="0 0 46 46" fill="none" aria-hidden="true">
                    <circle
                      cx="23"
                      cy="23"
                      r="20"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      opacity="0.35"
                      className="svg-circle-draw"
                    />
                    <polyline
                      points="14 23.5 20.5 29.5 32 17"
                      stroke="currentColor"
                      strokeWidth="3.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="svg-check-draw"
                    />
                  </svg>
                </div>
              </div>
              <div className="space-y-1">
                <h2 className="text-base font-bold tracking-[-0.02em]">{celebration.title}</h2>
                <p
                  className="text-xs leading-relaxed"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  {celebration.body}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCelebration(null)}
                className="btn-base btn-primary w-full h-10 rounded-full text-xs font-semibold"
              >
                Lanjutkan
              </button>
            </div>
          )}
        </ModalSheet>
      </div>
    </div>
  );
}

export default App;
