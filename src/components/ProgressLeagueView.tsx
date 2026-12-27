import React, { useState } from 'react';
import type { User } from 'firebase/auth';
import {
  computeLevelFromXp,
  getTodayIso,
  type HifzProfileDoc,
  type LeagueEntryDoc,
  type StudyLogDoc,
} from '../lib/bentengEngine';
import {
  IconFortress,
  IconLink,
  IconMoon,
  IconScale,
  IconShieldCheck,
  IconSun,
  IconSunrise,
  IconWaqafGrid,
} from './MutqinIcons';

interface ProgressLeagueViewProps {
  user: User | null;
  profile: HifzProfileDoc;
  logs: StudyLogDoc[];
  leagueEntries: LeagueEntryDoc[];
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onOpenCurriculum: () => void;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onUpdatePreferences: (patch: Partial<HifzProfileDoc>) => Promise<void>;
}

const VECTOR_BADGES = [
  {
    id: 'penjaga_tahdhir',
    label: 'Ahli Subuh',
    bg: 'var(--color-accent-subtle)',
    color: 'var(--color-accent-text)',
    icon: <IconSunrise size={16} />,
  },
  {
    id: 'benteng_pertama',
    label: '5 Benteng',
    bg: 'var(--color-amber-subtle)',
    color: 'var(--color-amber-text)',
    icon: <IconFortress size={16} />,
  },
  {
    id: 'anti_tukar',
    label: 'Anti-Tukar',
    bg: 'var(--color-coral-subtle)',
    color: 'var(--color-coral-text)',
    icon: <IconScale size={16} />,
  },
  {
    id: 'waqaf_jaga',
    label: 'Jaga Waqaf',
    bg: 'var(--color-accent-subtle)',
    color: 'var(--color-accent-text)',
    icon: <IconWaqafGrid size={16} />,
  },
  {
    id: 'rabt_shalat',
    label: 'Rabt Shalat',
    bg: 'var(--color-sky-subtle)',
    color: 'var(--color-sky-text)',
    icon: <IconLink size={16} />,
  },
  {
    id: 'sabqi_kokoh',
    label: 'Sabqi Kokoh',
    bg: 'var(--color-amber-subtle)',
    color: 'var(--color-amber-text)',
    icon: <IconShieldCheck size={16} />,
  },
] as const;

function getInitials(name: string): string {
  const parts = (name || 'M').trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return (parts[0] || 'M').slice(0, 2).toUpperCase();
}

export function ProgressLeagueView({
  user,
  profile,
  logs,
  leagueEntries,
  theme,
  onToggleTheme,
  onOpenCurriculum,
  onSignIn,
  onSignOut,
  onUpdatePreferences,
}: ProgressLeagueViewProps) {
  const [aliasDraft, setAliasDraft] = useState(profile.aliasName);
  const [editingAlias, setEditingAlias] = useState(false);

  const today = getTodayIso();
  const lvlInfo = computeLevelFromXp(profile.xp);
  const salahDoneCount =
    profile.salahChecksDate === today ? profile.salahChecks.length : 0;

  const sortedLeague = [...leagueEntries]
    .filter((e) => e.isPublic)
    .sort((a, b) => b.weeklyXp - a.weeklyXp)
    .slice(0, 15);

  const hoursUntilMidnight = Math.max(1, 24 - new Date().getHours());

  return (
    <section className="space-y-4 animate-view">
      {/* Minimal Profile Card matching prototype */}
      <div className="m-card p-5 space-y-3.5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold shrink-0"
              style={{
                backgroundColor: 'var(--color-accent-subtle)',
                color: 'var(--color-accent-text)',
              }}
            >
              {getInitials(profile.displayName)}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold leading-snug">
                Level {lvlInfo.level} • {lvlInfo.title}
              </p>
              <p className="text-xs truncate" style={{ color: 'var(--color-text-tertiary)' }}>
                {user ? 'Sinkronisasi Cloud Aktif' : 'Belum masuk akun cloud'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'light' ? 'Aktifkan Dark Mode' : 'Aktifkan Light Mode'}
              title={theme === 'light' ? 'Dark Mode' : 'Light Mode'}
              className="m-btn m-btn-secondary w-8 h-8 rounded-[10px] border flex items-center justify-center"
              style={{
                backgroundColor: 'var(--color-bg-surface)',
                borderColor: 'var(--color-border-subtle)',
                color: 'var(--color-text-secondary)',
              }}
            >
              {theme === 'light' ? <IconMoon size={15} /> : <IconSun size={15} />}
            </button>
            <button
              type="button"
              onClick={onOpenCurriculum}
              className="m-btn m-btn-secondary px-2.5 py-1.5 rounded-[10px] text-xs font-semibold border shrink-0"
              style={{ borderColor: 'var(--color-border-subtle)' }}
            >
              Kurikulum
            </button>
          </div>
        </div>

        {/* Compact Account Sync Bar */}
        <div
          className="pt-3 border-t flex items-center justify-between gap-2 text-xs"
          style={{ borderColor: 'var(--color-border-subtle)' }}
        >
          {user ? (
            <>
              <span className="truncate" style={{ color: 'var(--color-text-secondary)' }}>
                {user.email || profile.displayName}
              </span>
              <button
                type="button"
                onClick={onSignOut}
                className="m-btn px-2.5 py-1 rounded-[8px] font-medium shrink-0"
                style={{
                  backgroundColor: 'var(--color-bg-subtle)',
                  color: 'var(--color-text-secondary)',
                }}
              >
                Keluar
              </button>
            </>
          ) : (
            <>
              <span style={{ color: 'var(--color-text-secondary)' }}>
                Simpan progres lintas perangkat
              </span>
              <button
                type="button"
                onClick={onSignIn}
                className="m-btn m-btn-primary px-3 py-1.5 rounded-[10px] font-semibold text-white shrink-0"
                style={{ backgroundColor: 'var(--color-accent-solid)' }}
              >
                Sign in with Google
              </button>
            </>
          )}
        </div>
      </div>

      {/* Clean Daily Quests matching prototype */}
      <div className="m-card p-5 space-y-3.5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold">Target Harian</h2>
          <span className="text-xs tnum" style={{ color: 'var(--color-text-tertiary)' }}>
            Reset {hoursUntilMidnight}j lagi
          </span>
        </div>

        <div className="space-y-3 text-xs">
          {[
            {
              label: 'Selesaikan Sabaq 4-Tahap Hari Ini',
              done: profile.sabaqDoneDate === today ? 1 : 0,
              total: 1,
            },
            {
              label: 'Baca hafalan baru dalam 3 waktu Shalat',
              done: Math.min(3, salahDoneCount),
              total: 3,
            },
          ].map((q, i) => {
            const pct = Math.min(100, Math.round((q.done / q.total) * 100));
            return (
              <div key={i} className="space-y-1.5">
                <div className="flex justify-between font-medium tnum">
                  <span>{q.label}</span>
                  <span
                    style={{
                      color:
                        pct === 100 ? 'var(--color-accent-text)' : 'var(--color-text-secondary)',
                    }}
                  >
                    {q.done} / {q.total}
                  </span>
                </div>
                <div
                  className="h-1.5 rounded-full overflow-hidden"
                  style={{ backgroundColor: 'var(--color-bg-subtle)' }}
                >
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${pct}%`,
                      backgroundColor:
                        pct === 100 ? 'var(--color-accent-solid)' : 'var(--color-amber-solid)',
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Geometric Vector Badges matching prototype 3-column circular medallion grid */}
      <div className="m-card p-5 space-y-3.5">
        <h2 className="text-sm font-semibold">Lencana Kemutqinan</h2>
        <div className="grid grid-cols-3 gap-2 text-center text-xs">
          {VECTOR_BADGES.map((b) => {
            const unlocked = profile.badges.includes(b.id);
            return (
              <div
                key={b.id}
                className="p-2.5 rounded-[12px] space-y-2 transition-opacity"
                style={{
                  backgroundColor: 'var(--color-bg-subtle)',
                  opacity: unlocked ? 1 : 0.55,
                }}
              >
                <div
                  className="w-8 h-8 mx-auto rounded-full flex items-center justify-center"
                  style={{
                    backgroundColor: b.bg,
                    color: b.color,
                  }}
                >
                  {b.icon}
                </div>
                <p className="font-semibold leading-tight">{b.label}</p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Opt-In Weekly League with Alias matching prototype */}
      <div className="m-card p-5 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold">Liga Mingguan</h2>
            <p className="text-xs" style={{ color: 'var(--color-text-tertiary)' }}>
              Opsional & mendukung nama samaran
            </p>
          </div>
          <button
            type="button"
            onClick={() => onUpdatePreferences({ leagueOptIn: !profile.leagueOptIn })}
            className="m-btn px-2.5 py-1 rounded-[8px] text-xs font-semibold shrink-0"
            style={{
              backgroundColor: profile.leagueOptIn
                ? 'var(--color-accent-subtle)'
                : 'var(--color-bg-subtle)',
              color: profile.leagueOptIn
                ? 'var(--color-accent-text)'
                : 'var(--color-text-secondary)',
            }}
          >
            {profile.leagueOptIn ? 'Aktif' : 'Nonaktif'}
          </button>
        </div>

        {profile.leagueOptIn ? (
          <div className="space-y-3">
            <div
              className="px-3 py-2 rounded-[12px] text-xs space-y-2"
              style={{ backgroundColor: 'var(--color-bg-subtle)' }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="truncate" style={{ color: 'var(--color-text-secondary)' }}>
                  Sembunyikan nama asli ({profile.aliasName})
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setAliasDraft(profile.aliasName);
                      setEditingAlias((v) => !v);
                    }}
                    className="font-medium cursor-pointer"
                    style={{ color: 'var(--color-text-tertiary)' }}
                  >
                    Ubah
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdatePreferences({ useAlias: !profile.useAlias })}
                    className="font-semibold cursor-pointer"
                    style={{ color: 'var(--color-accent-text)' }}
                  >
                    {profile.useAlias ? 'Aktif' : 'Nonaktif'}
                  </button>
                </div>
              </div>

              {editingAlias && (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    await onUpdatePreferences({ aliasName: aliasDraft });
                    setEditingAlias(false);
                  }}
                  className="flex items-center gap-2 pt-1"
                >
                  <input
                    type="text"
                    maxLength={40}
                    value={aliasDraft}
                    onChange={(e) => setAliasDraft(e.target.value)}
                    placeholder="Contoh: Hamba_Istiqamah"
                    className="flex-1 text-base sm:text-xs px-2.5 py-1.5 rounded-[8px] border outline-none"
                    style={{
                      backgroundColor: 'var(--color-bg-surface)',
                      borderColor: 'var(--color-border-subtle)',
                    }}
                  />
                  <button
                    type="submit"
                    className="m-btn px-3 py-1.5 rounded-[8px] font-semibold text-white"
                    style={{ backgroundColor: 'var(--color-accent-solid)' }}
                  >
                    Simpan
                  </button>
                </form>
              )}
            </div>

            {!user ? (
              <p className="text-xs py-1" style={{ color: 'var(--color-text-tertiary)' }}>
                Masuk dengan Google untuk melihat papan peringkat mingguan bersama penghafal
                lainnya.
              </p>
            ) : sortedLeague.length === 0 ? (
              <p className="text-xs py-1" style={{ color: 'var(--color-text-tertiary)' }}>
                Selesaikan satu misi minggu ini untuk mencatatkan skor pertamamu di Liga.
              </p>
            ) : (
              <div className="m-divide text-xs tnum">
                {sortedLeague.map((entry, idx) => {
                  const isMe = user && entry.ownerId === user.uid;
                  return (
                    <div
                      key={entry.id}
                      className={`py-2.5 flex items-center justify-between ${
                        isMe ? 'px-2.5 -mx-2.5 rounded-[10px]' : ''
                      }`}
                      style={{
                        backgroundColor: isMe ? 'var(--color-accent-subtle)' : 'transparent',
                      }}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className="w-4 font-semibold"
                          style={{
                            color:
                              idx === 0
                                ? 'var(--color-amber-text)'
                                : isMe
                                ? 'var(--color-accent-text)'
                                : 'var(--color-text-tertiary)',
                          }}
                        >
                          {idx + 1}
                        </span>
                        <span
                          className={`truncate ${isMe ? 'font-semibold' : 'font-medium'}`}
                          style={{
                            color: isMe ? 'var(--color-accent-text)' : 'var(--color-text-primary)',
                          }}
                        >
                          {entry.publicLabel} {isMe ? '(Kamu)' : ''}
                        </span>
                      </div>
                      <span
                        className={`shrink-0 ${isMe ? 'font-bold' : 'font-semibold'}`}
                        style={{
                          color: isMe ? 'var(--color-accent-text)' : 'var(--color-text-primary)',
                        }}
                      >
                        {entry.weeklyXp.toLocaleString('id-ID')} XP
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          <div
            className="p-3.5 rounded-[12px] text-xs"
            style={{
              backgroundColor: 'var(--color-bg-subtle)',
              color: 'var(--color-text-secondary)',
            }}
          >
            Mode Fokus Pribadi aktif. Papan peringkat disembunyikan untuk menjaga ketenangan
            menghafal.
          </div>
        )}
      </div>

      {/* Study Activity History */}
      {logs.length > 0 && (
        <div className="m-card p-5 space-y-3">
          <h2 className="text-sm font-semibold">Riwayat Setoran & Latihan</h2>
          <div className="m-divide text-xs">
            {logs.slice(0, 6).map((l) => (
              <div key={l.id} className="py-2.5 flex items-center justify-between gap-2">
                <span className="font-medium truncate">{l.title}</span>
                <span
                  className="font-semibold tnum shrink-0"
                  style={{ color: 'var(--color-accent-text)' }}
                >
                  +{l.xpEarned} XP
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
