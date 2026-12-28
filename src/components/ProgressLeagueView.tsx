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
  onOpenGlossary: () => void;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onUpdatePreferences: (patch: Partial<HifzProfileDoc>) => Promise<void>;
}

const VECTOR_BADGES = [
  {
    id: 'penjaga_tahdhir',
    label: 'Ahli Subuh',
    bg: 'var(--accent-tint)',
    color: 'var(--accent-fg)',
    icon: <IconSunrise size={16} />,
  },
  {
    id: 'benteng_pertama',
    label: '5 Benteng',
    bg: 'var(--warm-tint)',
    color: 'var(--warm-fg)',
    icon: <IconFortress size={16} />,
  },
  {
    id: 'anti_tukar',
    label: 'Anti-Tukar',
    bg: 'var(--rose-tint)',
    color: 'var(--rose-fg)',
    icon: <IconScale size={16} />,
  },
  {
    id: 'waqaf_jaga',
    label: 'Jaga Waqaf',
    bg: 'var(--accent-tint)',
    color: 'var(--accent-fg)',
    icon: <IconWaqafGrid size={16} />,
  },
  {
    id: 'rabt_shalat',
    label: 'Rabt Shalat',
    bg: 'var(--sky-tint)',
    color: 'var(--sky-fg)',
    icon: <IconLink size={16} />,
  },
  {
    id: 'sabqi_kokoh',
    label: 'Sabqi Kokoh',
    bg: 'var(--warm-tint)',
    color: 'var(--warm-fg)',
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
  onOpenGlossary,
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
    <section className="space-y-4 v3-enter">
      {/* Sculpted Profile Card */}
      <div className="card-leaf p-5 space-y-3.5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-11 h-11 rounded-full flex items-center justify-center text-sm font-bold shrink-0"
              style={{
                backgroundColor: 'var(--accent-tint)',
                color: 'var(--accent-fg)',
              }}
            >
              {getInitials(profile.displayName)}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold leading-snug tracking-[-0.015em]">
                Level {lvlInfo.level} · {lvlInfo.title}
              </p>
              <p className="text-xs truncate" style={{ color: 'var(--text-muted)' }}>
                {user ? 'Sinkronisasi Cloud Aktif' : 'Belum masuk akun cloud'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'light' ? 'Aktifkan Mode Gelap' : 'Aktifkan Mode Terang'}
              className="btn-base btn-secondary w-9 h-9 rounded-full flex items-center justify-center"
            >
              <span className="icon-morph-stack w-4 h-4">
                <span className="icon-morph-layer" data-shown={theme === 'light' ? 'true' : 'false'}>
                  <IconMoon size={15} />
                </span>
                <span className="icon-morph-layer" data-shown={theme === 'dark' ? 'true' : 'false'}>
                  <IconSun size={15} />
                </span>
              </span>
            </button>
            <button
              type="button"
              onClick={onOpenCurriculum}
              className="btn-base btn-secondary h-9 px-3 rounded-full text-xs font-semibold shrink-0"
            >
              Jadwal
            </button>
          </div>
        </div>

        {/* Account Sync & Beginner Glossary Shortcut */}
        <div
          className="pt-3 border-t flex flex-wrap items-center justify-between gap-2 text-xs"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          {user ? (
            <>
              <span className="truncate" style={{ color: 'var(--text-secondary)' }}>
                {user.email || profile.displayName}
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={onOpenGlossary}
                  className="btn-base btn-ghost px-2.5 py-1 rounded-full font-medium"
                >
                  Kamus
                </button>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="btn-base px-2.5 py-1 rounded-full font-medium"
                  style={{
                    backgroundColor: 'var(--bg-subtle)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  Keluar
                </button>
              </div>
            </>
          ) : (
            <>
              <span style={{ color: 'var(--text-secondary)' }}>
                Simpan progres lintas perangkat
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={onOpenGlossary}
                  className="btn-base btn-ghost px-2.5 py-1.5 rounded-full font-medium"
                >
                  Kamus
                </button>
                <button
                  type="button"
                  onClick={onSignIn}
                  className="btn-base btn-primary px-3.5 py-1.5 rounded-full font-semibold"
                >
                  Masuk Google
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Daily Quests */}
      <div className="card-leaf p-5 space-y-3.5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold tracking-[-0.015em]">Target Harian</h2>
          <span className="text-xs tnum" style={{ color: 'var(--text-muted)' }}>
            Reset {hoursUntilMidnight}j lagi
          </span>
        </div>

        <div className="space-y-3 text-xs">
          {[
            {
              label: 'Selesaikan Sabaq (Hafal) Hari Ini',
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
                      color: pct === 100 ? 'var(--accent-fg)' : 'var(--text-secondary)',
                    }}
                  >
                    {q.done} / {q.total}
                  </span>
                </div>
                <div
                  className="h-1.5 rounded-full overflow-hidden"
                  style={{ backgroundColor: 'var(--bg-subtle)' }}
                >
                  <div
                    className="tikrar-bar h-full rounded-full"
                    style={{
                      width: `${pct}%`,
                      backgroundColor:
                        pct === 100 ? 'var(--btn-primary-bg)' : 'var(--warm-dot)',
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Vector Badges */}
      <div className="card-leaf p-5 space-y-3.5">
        <h2 className="text-sm font-bold tracking-[-0.015em]">Lencana Kemantapan</h2>
        <div className="grid grid-cols-3 gap-2 text-center text-xs">
          {VECTOR_BADGES.map((b) => {
            const unlocked = profile.badges.includes(b.id);
            return (
              <div
                key={b.id}
                className="p-2.5 rounded-[16px] space-y-2"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  opacity: unlocked ? 1 : 0.55,
                  transitionProperty: 'opacity',
                  transitionDuration: '200ms',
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

      {/* Opt-In Weekly League with Tactile Switch & Smooth Collapse */}
      <div className="card-leaf p-5 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold tracking-[-0.015em]">Liga Pekanan</h2>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Opsional & mendukung nama samaran
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={profile.leagueOptIn}
            aria-label="Aktifkan atau nonaktifkan Liga Pekanan"
            onClick={() => onUpdatePreferences({ leagueOptIn: !profile.leagueOptIn })}
            className="btn-base w-11 h-6 rounded-full p-0.5 flex items-center shrink-0"
            style={{
              backgroundColor: profile.leagueOptIn
                ? 'var(--btn-primary-bg)'
                : 'var(--bg-subtle)',
            }}
          >
            <span
              className="switch-knob w-5 h-5 rounded-full"
              style={{
                backgroundColor: profile.leagueOptIn
                  ? 'var(--btn-primary-fg)'
                  : 'var(--text-muted)',
                transform: profile.leagueOptIn ? 'translateX(20px)' : 'translateX(0px)',
              }}
            />
          </button>
        </div>

        <div className="collapse-grid" data-open={profile.leagueOptIn ? 'true' : 'false'}>
          <div className="collapse-inner space-y-3">
            <div
              className="px-3.5 py-2.5 rounded-[16px] text-xs space-y-2"
              style={{ backgroundColor: 'var(--bg-subtle)' }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="truncate" style={{ color: 'var(--text-secondary)' }}>
                  Samaran: <strong>{profile.aliasName}</strong>
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setAliasDraft(profile.aliasName);
                      setEditingAlias((v) => !v);
                    }}
                    className="btn-base font-medium"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    Ubah
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdatePreferences({ useAlias: !profile.useAlias })}
                    className="btn-base font-semibold"
                    style={{ color: 'var(--accent-fg)' }}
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
                    className="flex-1 text-base sm:text-xs px-3 py-1.5 rounded-full border outline-none"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-control)',
                    }}
                  />
                  <button
                    type="submit"
                    className="btn-base btn-primary px-3.5 py-1.5 rounded-full text-xs font-semibold"
                  >
                    Simpan
                  </button>
                </form>
              )}
            </div>

            {!user ? (
              <p className="text-xs py-1" style={{ color: 'var(--text-muted)' }}>
                Masuk dengan Google untuk melihat papan peringkat mingguan bersama penghafal
                lainnya.
              </p>
            ) : sortedLeague.length === 0 ? (
              <p className="text-xs py-1" style={{ color: 'var(--text-muted)' }}>
                Selesaikan satu misi minggu ini untuk mencatatkan skor pertamamu di Liga.
              </p>
            ) : (
              <div className="v3-divide text-xs tnum">
                {sortedLeague.map((entry, idx) => {
                  const isMe = user && entry.ownerId === user.uid;
                  return (
                    <div
                      key={entry.id}
                      className={`py-2.5 flex items-center justify-between ${
                        isMe ? 'px-3 -mx-3 rounded-[14px]' : ''
                      }`}
                      style={{
                        backgroundColor: isMe ? 'var(--accent-tint)' : 'transparent',
                      }}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className="w-4 font-bold"
                          style={{
                            color:
                              idx === 0
                                ? 'var(--warm-fg)'
                                : isMe
                                ? 'var(--accent-fg)'
                                : 'var(--text-muted)',
                          }}
                        >
                          {idx + 1}
                        </span>
                        <span
                          className={`truncate ${isMe ? 'font-bold' : 'font-medium'}`}
                          style={{
                            color: isMe ? 'var(--accent-fg)' : 'var(--text-primary)',
                          }}
                        >
                          {entry.publicLabel} {isMe ? '(Kamu)' : ''}
                        </span>
                      </div>
                      <span
                        className={`shrink-0 ${isMe ? 'font-bold' : 'font-semibold'}`}
                        style={{
                          color: isMe ? 'var(--accent-fg)' : 'var(--text-primary)',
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
        </div>

        <div className="collapse-grid" data-open={!profile.leagueOptIn ? 'true' : 'false'}>
          <div className="collapse-inner">
            <div
              className="p-3.5 rounded-[16px] text-xs leading-relaxed"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                color: 'var(--text-secondary)',
              }}
            >
              Mode Fokus Pribadi aktif. Papan peringkat disembunyikan untuk menjaga ketenangan
              menghafal.
            </div>
          </div>
        </div>
      </div>

      {/* Activity History */}
      {logs.length > 0 && (
        <div className="card-leaf p-5 space-y-3">
          <h2 className="text-sm font-bold tracking-[-0.015em]">Riwayat Setoran & Latihan</h2>
          <div className="v3-divide text-xs">
            {logs.slice(0, 6).map((l) => (
              <div key={l.id} className="py-2.5 flex items-center justify-between gap-2">
                <span className="font-medium truncate">{l.title}</span>
                <span
                  className="font-semibold tnum shrink-0"
                  style={{ color: 'var(--accent-fg)' }}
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
