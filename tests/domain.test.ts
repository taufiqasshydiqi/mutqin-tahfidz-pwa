import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import {
  addDaysIso,
  calculateNextSrsState,
  computeLevelFromXp,
  computeNextBlock,
  evaluateAdaptiveDiscipline,
  getCurrentWeekKey,
  type MemorizationItemDoc,
} from '../src/lib/bentengEngine.ts';
import {
  buildWholeVerseQuiz,
  extractSafeWaqfSegments,
  VERIFIED_WAQAF_PUZZLES,
} from '../src/lib/waqafPuzzle.ts';
import {
  fetchMushafPage,
  fetchSurahVerses,
  QuranOfflineError,
  stripLeadingBasmalah,
} from '../src/services/quranApi.ts';
import { OFFLINE_SEED_VERSES, type AyahRecord } from '../src/data/quranCatalog.ts';
import { createMutqinServer } from '../server.js';

function normalizeSpaces(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

test('extractSafeWaqfSegments preserves 100% of verse text including 1-word clauses, 1-word tails, and >5 clauses', () => {
  const sampleVerse: AyahRecord = {
    surahNumber: 2,
    ayahNumber: 255,
    pageNumber: 42,
    juzNumber: 3,
    textUthmani:
      'ٱللَّهُ لَآ إِلَـٰهَ إِلَّا هُوَ ٱلْحَىُّ ٱلْقَيُّومُ ۚ بَلَىٰ ۖ لَا تَأْخُذُهُۥ سِنَةٌ وَلَا نَوْمٌ ۚ لَّهُۥ مَا فِى ٱلسَّمَـٰوَٰتِ وَمَا فِى ٱلْأَرْضِ ۗ مَن ذَا ٱلَّذِى يَشْفَعُ عِندَهُۥٓ إِلَّا بِإِذْنِهِۦ ۚ يَعْلَمُ مَا بَيْنَ أَيْدِيهِمْ ۖ وَلَا يُحِيطُونَ بِشَىْءٍ ۚ ٱلْعَظِيمُ',
    translationId: '',
    words: [],
  };

  const result = extractSafeWaqfSegments(sampleVerse, 'Al-Baqarah');
  assert.ok(result, 'Long verse with official Waqf signs must produce a Waqf puzzle');
  assert.ok(result.segments.length >= 3 && result.segments.length <= 5);

  const reconstructed = normalizeSpaces(result.segments.map((s) => s.textAr).join(' '));
  assert.equal(reconstructed, normalizeSpaces(sampleVerse.textUthmani));
  assert.ok(reconstructed.includes('بَلَىٰ ۖ'), '1-word internal Waqf clause must not be dropped');
  assert.ok(reconstructed.endsWith('ٱلْعَظِيمُ'), '1-word trailing tail must not be dropped');
});

test('extractSafeWaqfSegments NEVER splits on Laa Waqfa (ۙ) or short verses without >=2 official Waqf boundaries', () => {
  const laaWaqfaVerse: AyahRecord = {
    surahNumber: 16,
    ayahNumber: 32,
    pageNumber: 270,
    juzNumber: 14,
    textUthmani: 'ٱلَّذِينَ تَتَوَفَّىٰهُمُ ٱلْمَلَـٰٓئِكَةُ طَيِّبِينَ ۙ يَقُولُونَ سَلَـٰمٌ عَلَيْكُمُ ۙ ٱدْخُلُوا۟ ٱلْجَنَّةَ',
    translationId: '',
    words: [],
  };

  assert.equal(
    extractSafeWaqfSegments(laaWaqfaVerse, 'An-Nahl'),
    null,
    'Verses containing only Laa Waqfa (ۙ) must return null and use Whole-Verse quiz mode'
  );
  assert.equal(VERIFIED_WAQAF_PUZZLES.length >= 3, true);
});

test('buildWholeVerseQuiz produces valid whole-verse choices without splitting any verse', () => {
  const verses = OFFLINE_SEED_VERSES[78];
  const q = buildWholeVerseQuiz(verses, 'An-Naba’', 0);
  assert.ok(q);
  assert.equal(q.choices.length, 3);
  assert.equal(q.choices.filter((c) => c.isCorrect).length, 1);
  assert.equal(q.correctRef, 'QS. An-Naba’ : 2');
});

test('getCurrentWeekKey follows UTC ISO-8601 week numbering across year boundaries', () => {
  assert.equal(getCurrentWeekKey(new Date('2025-12-29T00:00:00Z')), '2026-W01');
  assert.equal(getCurrentWeekKey(new Date('2026-01-04T23:59:59Z')), '2026-W01');
  assert.equal(getCurrentWeekKey(new Date('2026-12-27T12:00:00Z')), '2026-W52');
  assert.equal(getCurrentWeekKey(new Date('2026-12-28T00:00:00Z')), '2026-W53');
  assert.equal(getCurrentWeekKey(new Date('2027-01-01T12:00:00Z')), '2026-W53');
  assert.equal(getCurrentWeekKey(new Date('2027-01-03T23:59:59Z')), '2026-W53');
  assert.equal(getCurrentWeekKey(new Date('2027-01-04T00:00:00Z')), '2027-W01');
  assert.ok(
    getCurrentWeekKey(new Date('2027-01-04T00:00:00Z')) >
      getCurrentWeekKey(new Date('2026-12-31T12:00:00Z')),
    'ISO week keys must increase monotonically across year boundaries'
  );
});

test('calculateNextSrsState and evaluateAdaptiveDiscipline enforce Sabqi brake and promotion rules', () => {
  const today = '2026-12-27';
  const weak = calculateNextSrsState(
    { fortressStage: 'manzil', intervalDays: 14, reviewCount: 5, mistakeCount: 0 },
    1,
    today
  );
  assert.equal(weak.fortressStage, 'sabqi');
  assert.equal(weak.intervalDays, 1);
  assert.equal(weak.mistakeCount, 1);
  assert.equal(weak.nextReviewDate, addDaysIso(today, 1));

  const promoted = calculateNextSrsState(
    { fortressStage: 'sabqi', intervalDays: 1, reviewCount: 2, mistakeCount: 0 },
    3,
    today
  );
  assert.equal(promoted.fortressStage, 'manzil');
  assert.equal(promoted.intervalDays, 7);

  const items: MemorizationItemDoc[] = [
    {
      id: 'u_p582_s78',
      ownerId: 'u',
      pageNumber: 582,
      juzNumber: 30,
      surahNumber: 78,
      surahName: 'An-Naba’',
      ayahRange: '1-5',
      fortressStage: 'sabqi',
      fluencyScore: 1,
      intervalDays: 1,
      reviewCount: 1,
      mistakeCount: 1,
      flaggedAyat: [3],
      lastReviewedDate: today,
      nextReviewDate: addDaysIso(today, 1),
      updatedAt: '2026-12-27T00:00:00.000Z',
    },
  ];
  const discipline = evaluateAdaptiveDiscipline(items, today);
  assert.equal(discipline.sabqiBrakeActive, true);
  assert.equal(discipline.weakItem?.pageNumber, 582);

  assert.equal(computeLevelFromXp(0).level, 1);
  assert.equal(computeLevelFromXp(400).level, 3);
  assert.equal(computeNextBlock('juz1_forward', 30, 1, 7).surahNumber, 2);
});

test('quranApi throws explicit QuranOfflineError instead of returning wrong surah/page offline', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async () => {
    throw new TypeError('network offline');
  }) as typeof fetch;

  try {
    // Seeded pages/surahs still succeed offline
    const page604 = await fetchMushafPage(604);
    assert.equal(page604.verses[0].surahNumber, 112);

    const surah78 = await fetchSurahVerses(78);
    assert.equal(surah78[0].surahNumber, 78);

    // Unseeded surahs and pages MUST reject explicitly instead of substituting Surah 78 / Page 604
    await assert.rejects(() => fetchSurahVerses(67), QuranOfflineError);
    await assert.rejects(() => fetchMushafPage(587), QuranOfflineError);
  } finally {
    globalThis.fetch = originalFetch;
  }

  assert.equal(
    stripLeadingBasmalah('بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ عَمَّ يَتَسَآءَلُونَ', 78, 1),
    'عَمَّ يَتَسَآءَلُونَ'
  );
  assert.equal(
    stripLeadingBasmalah('بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ ', 1, 1),
    'بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ '
  );
});

test('Node static server returns immutable headers on /assets, JSON health, and 404 on missing assets', async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'mutqin-srv-'));
  await fs.mkdir(path.join(tmpDir, 'assets'), { recursive: true });
  await fs.writeFile(path.join(tmpDir, 'index.html'), '<!doctype html><title>Mutqin</title>');
  await fs.writeFile(path.join(tmpDir, 'sw.js'), '// sw');
  await fs.writeFile(path.join(tmpDir, 'assets', 'app-abc.js'), 'console.log(1);');

  const server = createMutqinServer(tmpDir);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    assert.deepEqual(await healthRes.json(), { status: 'ok', app: 'mutqin' });

    const assetRes = await fetch(`${baseUrl}/assets/app-abc.js`);
    assert.equal(assetRes.status, 200);
    assert.equal(assetRes.headers.get('cache-control'), 'public, max-age=31536000, immutable');

    const swRes = await fetch(`${baseUrl}/sw.js`);
    assert.equal(swRes.status, 200);
    assert.equal(swRes.headers.get('cache-control'), 'no-cache');

    const missingChunkRes = await fetch(`${baseUrl}/assets/stale-chunk.js`);
    assert.equal(missingChunkRes.status, 404);

    const missingApiRes = await fetch(`${baseUrl}/api/unknown`);
    assert.equal(missingApiRes.status, 404);

    const spaRouteRes = await fetch(`${baseUrl}/mushaf/604`);
    assert.equal(spaRouteRes.status, 200);
    assert.match(await spaRouteRes.text(), /Mutqin/);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
});
