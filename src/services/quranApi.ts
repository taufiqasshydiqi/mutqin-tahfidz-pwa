import {
  detectWordTajwid,
  OFFLINE_SEED_VERSES,
  SURAH_CATALOG,
  type AyahRecord,
} from '../data/quranCatalog.ts';

const surahMemoryCache = new Map<number, AyahRecord[]>();
const pageMemoryCache = new Map<number, { surahName: string; surahArabic: string; verses: AyahRecord[] }>();

const BASMALAH_PREFIX = 'بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ ';

export class QuranOfflineError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'QuranOfflineError';
  }
}

export function stripLeadingBasmalah(
  text: string,
  surahNumber: number,
  ayahNumber: number
): string {
  if (
    surahNumber !== 1 &&
    surahNumber !== 9 &&
    ayahNumber === 1 &&
    text.startsWith(BASMALAH_PREFIX)
  ) {
    return text.slice(BASMALAH_PREFIX.length).trim();
  }
  return text;
}

function tokenizeUthmani(text: string): AyahRecord['words'] {
  const rawTokens = text
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  return rawTokens.map((ar, idx) => ({
    ar,
    tajwid: detectWordTajwid(ar, idx === rawTokens.length - 1),
  }));
}

export async function fetchSurahVerses(surahNumber: number): Promise<AyahRecord[]> {
  if (surahMemoryCache.has(surahNumber)) {
    return surahMemoryCache.get(surahNumber)!;
  }

  try {
    const res = await fetch(
      `https://api.alquran.cloud/v1/surah/${surahNumber}/editions/quran-uthmani,id.indonesian`
    );
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    const arEdition = json?.data?.[0];
    const idEdition = json?.data?.[1];
    if (!arEdition?.ayahs?.length) throw new Error('Empty ayahs');

    const seeded = OFFLINE_SEED_VERSES[surahNumber] || [];
    const records: AyahRecord[] = arEdition.ayahs.map(
      (a: { numberInSurah: number; page: number; juz: number; text: string }, i: number) => {
        // Strip Bismillah prefix on ayah 1 except Al-Fatihah (1)
        const cleanText = stripLeadingBasmalah(a.text, surahNumber, a.numberInSurah);
        const seedMatch = seeded.find((s) => s.ayahNumber === a.numberInSurah);
        return {
          surahNumber,
          ayahNumber: a.numberInSurah,
          pageNumber: a.page,
          juzNumber: a.juz,
          textUthmani: cleanText,
          translationId: idEdition?.ayahs?.[i]?.text || seedMatch?.translationId || '',
          words: seedMatch?.words || tokenizeUthmani(cleanText),
        };
      }
    );

    surahMemoryCache.set(surahNumber, records);
    return records;
  } catch {
    const seeded = OFFLINE_SEED_VERSES[surahNumber];
    if (seeded) {
      return seeded;
    }
    const meta = SURAH_CATALOG.find((s) => s.number === surahNumber);
    const label = meta ? `QS. ${meta.nameLatin}` : `Surah #${surahNumber}`;
    throw new QuranOfflineError(
      `${label} belum tersimpan untuk mode offline. Sambungkan internet lalu muat ulang.`
    );
  }
}

export async function fetchMushafPage(
  pageNumber: number
): Promise<{ surahName: string; surahArabic: string; juzNumber: number; verses: AyahRecord[] }> {
  const clamped = Math.max(1, Math.min(604, pageNumber));
  if (pageMemoryCache.has(clamped)) {
    const hit = pageMemoryCache.get(clamped)!;
    return { ...hit, juzNumber: hit.verses[0]?.juzNumber || 30 };
  }

  try {
    const [arRes, idRes] = await Promise.all([
      fetch(`https://api.alquran.cloud/v1/page/${clamped}/quran-uthmani`),
      fetch(`https://api.alquran.cloud/v1/page/${clamped}/id.indonesian`).catch(() => null),
    ]);
    if (!arRes.ok) throw new Error('Page fetch failed');
    const arJson = await arRes.json();
    const idJson = idRes && idRes.ok ? await idRes.json() : null;
    const arAyahs = arJson?.data?.ayahs || [];
    const idAyahs = idJson?.data?.ayahs || [];
    if (!arAyahs.length) throw new Error('Empty page');

    const surahNames = new Set<string>();
    const surahArabics = new Set<string>();

    const verses: AyahRecord[] = arAyahs.map(
      (
        a: {
          numberInSurah: number;
          page: number;
          juz: number;
          text: string;
          surah: { number: number; englishName: string; name: string };
        },
        idx: number
      ) => {
        const meta = SURAH_CATALOG.find((s) => s.number === a.surah.number);
        surahNames.add(meta?.nameLatin || a.surah.englishName);
        surahArabics.add(meta?.nameArabic || a.surah.name);

        const cleanText = stripLeadingBasmalah(a.text, a.surah.number, a.numberInSurah);

        return {
          surahNumber: a.surah.number,
          ayahNumber: a.numberInSurah,
          pageNumber: a.page,
          juzNumber: a.juz,
          textUthmani: cleanText,
          translationId: idAyahs[idx]?.text || '',
          words: tokenizeUthmani(cleanText),
        };
      }
    );

    const payload = {
      surahName: Array.from(surahNames).join(' • '),
      surahArabic: Array.from(surahArabics).join(' • '),
      verses,
    };
    pageMemoryCache.set(clamped, payload);
    return { ...payload, juzNumber: verses[0]?.juzNumber || 30 };
  } catch {
    if (clamped === 582) {
      const v = OFFLINE_SEED_VERSES[78];
      return { surahName: 'An-Naba’', surahArabic: 'النبأ', juzNumber: 30, verses: v };
    }
    if (clamped === 604) {
      const v604 = [
        ...OFFLINE_SEED_VERSES[112],
        ...OFFLINE_SEED_VERSES[113],
        ...OFFLINE_SEED_VERSES[114],
      ];
      return {
        surahName: 'Al-Ikhlash • Al-Falaq • An-Nas',
        surahArabic: 'الإخلاص • الفلق • الناس',
        juzNumber: 30,
        verses: v604,
      };
    }
    throw new QuranOfflineError(
      `Halaman ${clamped} Mushaf belum tersimpan offline. Sambungkan internet untuk memuat halaman ini.`
    );
  }
}
