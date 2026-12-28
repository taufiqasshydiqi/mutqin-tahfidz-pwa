import type { AyahRecord } from '../data/quranCatalog';

/**
 * Sharia-Compliant Waqf & Ibtida' Puzzle Engine
 *
 * Rules enforced:
 * 1. Short/medium verses without internal permissible Waqf signs are NEVER split mid-verse.
 *    They are tested exclusively as complete verse continuations (Sambung Antar-Ayat Utuh).
 * 2. Long verses are split ONLY at official Madinah Mushaf permissible Waqf signs:
 *    - \u06D8 (ۘ Waqaf Lazim)
 *    - \u06D7 (ۗ Al-Waqfu Aula)
 *    - \u06D6 (ۖ Al-Washlu Aula)
 *    - \u06DA (ۚ Waqaf Jaiz)
 * 3. Strictly FORBIDDEN to split at \u06D9 (ۙ Laa Waqfa Fih) or arbitrary word counts.
 */

export interface WaqafSegment {
  id: number;
  textAr: string;
  waqfSign: string;
  waqfName: string;
}

export interface WaqafPuzzleChallenge {
  id: string;
  reference: string;
  subtitle: string;
  segments: WaqafSegment[];
}

export interface WholeVerseQuizQuestion {
  promptRef: string;
  promptAr: string;
  promptCleanAr: string;
  promptSurah: number;
  promptAyah: number;
  correctNextAr: string;
  correctRef: string;
  choices: {
    textAr: string;
    cleanAr: string;
    surahNumber: number;
    ayahNumber: number;
    refLabel: string;
    isCorrect: boolean;
  }[];
}

const WAQF_LABELS: Record<string, string> = {
  '\u06D8': 'Berhenti wajib (\u00A0ۘ)',
  '\u06D7': 'Baik berhenti (\u00A0ۗ)',
  '\u06D6': 'Lanjut lebih baik (\u00A0ۖ)',
  '\u06DA': 'Berhenti aman (\u00A0ۚ)',
};

// Curated verified Waqf-bounded challenges on famous long verses
export const VERIFIED_WAQAF_PUZZLES: WaqafPuzzleChallenge[] = [
  {
    id: 'ayat_kursi_part1',
    reference: 'Ayat Kursi (Al-Baqarah : 255)',
    subtitle: 'Susun 4 penggalan pertama Ayat Kursi sesuai batas berhenti aman',
    segments: [
      {
        id: 1,
        textAr: 'ٱللَّهُ لَآ إِلَـٰهَ إِلَّا هُوَ ٱلْحَىُّ ٱلْقَيُّومُ ۚ',
        waqfSign: 'ۚ',
        waqfName: 'Berhenti aman (\u00A0ۚ)',
      },
      {
        id: 2,
        textAr: 'لَا تَأْخُذُهُۥ سِنَةٌ وَلَا نَوْمٌ ۚ',
        waqfSign: 'ۚ',
        waqfName: 'Berhenti aman (\u00A0ۚ)',
      },
      {
        id: 3,
        textAr: 'لَّهُۥ مَا فِى ٱلسَّمَـٰوَٰتِ وَمَا فِى ٱلْأَرْضِ ۗ',
        waqfSign: 'ۗ',
        waqfName: 'Baik berhenti (\u00A0ۗ)',
      },
      {
        id: 4,
        textAr: 'مَن ذَا ٱلَّذِى يَشْفَعُ عِندَهُۥٓ إِلَّا بِإِذْنِهِۦ ۚ',
        waqfSign: 'ۚ',
        waqfName: 'Berhenti aman (\u00A0ۚ)',
      },
    ],
  },
  {
    id: 'ayat_kursi_part2',
    reference: 'Ayat Kursi — Bagian 2 (Al-Baqarah : 255)',
    subtitle: 'Susun 4 penggalan penutup Ayat Kursi sesuai batas berhenti aman',
    segments: [
      {
        id: 1,
        textAr: 'يَعْلَمُ مَا بَيْنَ أَيْدِيهِمْ وَمَا خَلْفَهُمْ ۖ',
        waqfSign: 'ۖ',
        waqfName: 'Lanjut baik (\u00A0ۖ)',
      },
      {
        id: 2,
        textAr: 'وَلَا يُحِيطُونَ بِشَىْءٍ مِّنْ عِلْمِهِۦٓ إِلَّا بِمَا شَآءَ ۚ',
        waqfSign: 'ۚ',
        waqfName: 'Berhenti aman (\u00A0ۚ)',
      },
      {
        id: 3,
        textAr: 'وَسِعَ كُرْسِيُّهُ ٱلسَّمَـٰوَٰتِ وَٱلْأَرْضَ ۖ',
        waqfSign: 'ۖ',
        waqfName: 'Lanjut baik (\u00A0ۖ)',
      },
      {
        id: 4,
        textAr: 'وَلَا يَـُٔودُهُۥ حِفْظُهُمَا ۚ وَهُوَ ٱلْعَلِىُّ ٱلْعَظِيمُ',
        waqfSign: '۝',
        waqfName: 'Akhir Ayat 255',
      },
    ],
  },
  {
    id: 'al_baqarah_286',
    reference: 'Penutup Al-Baqarah (Al-Baqarah : 286)',
    subtitle: 'Susun doa penutup Surah Al-Baqarah sesuai tanda berhenti resmi',
    segments: [
      {
        id: 1,
        textAr: 'لَا يُكَلِّفُ ٱللَّهُ نَفْسًا إِلَّا وُسْعَهَا ۚ',
        waqfSign: 'ۚ',
        waqfName: 'Berhenti aman (\u00A0ۚ)',
      },
      {
        id: 2,
        textAr: 'لَهَا مَا كَسَبَتْ وَعَلَيْهَا مَا ٱكْتَسَبَتْ ۗ',
        waqfSign: 'ۗ',
        waqfName: 'Baik berhenti (\u00A0ۗ)',
      },
      {
        id: 3,
        textAr: 'رَبَّنَا لَا تُؤَاخِذْنَآ إِن نَّسِينَآ أَوْ أَخْطَأْنَا ۚ',
        waqfSign: 'ۚ',
        waqfName: 'Berhenti aman (\u00A0ۚ)',
      },
      {
        id: 4,
        textAr: 'رَبَّنَا وَلَا تَحْمِلْ عَلَيْنَآ إِصْرًا كَمَا حَمَلْتَهُۥ عَلَى ٱلَّذِينَ مِن قَبْلِنَا ۚ',
        waqfSign: 'ۚ',
        waqfName: 'Berhenti aman (\u00A0ۚ)',
      },
    ],
  },
];

/**
 * Extracts Waqf-safe segments from a verse ONLY if it contains >= 2 official permissible Waqf boundaries
 * and never splits on \u06D9 (Laa Waqfa). Returns null for short/medium verses so they use Whole-Verse mode.
 */
function countArabicWords(text: string): number {
  return text
    .replace(/[\u06D6-\u06DC\u06DF-\u06E8\u06EA-\u06ED]/g, '')
    .split(/\s+/)
    .filter(Boolean).length;
}

export function extractSafeWaqfSegments(
  verse: AyahRecord,
  surahName: string
): WaqafPuzzleChallenge | null {
  const regex = /([^\u06D6\u06D7\u06D8\u06DA]+)([\u06D6\u06D7\u06D8\u06DA])/g;
  const rawClauses: { text: string; mark: string }[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let pending = '';

  while ((match = regex.exec(verse.textUthmani)) !== null) {
    const clauseText = match[1].trim();
    const mark = match[2];
    const piece = `${clauseText} ${mark}`.replace(/\s+/g, ' ').trim();
    const combined = pending ? `${pending} ${piece}` : piece;

    if (countArabicWords(combined) >= 2) {
      rawClauses.push({ text: combined, mark });
      pending = '';
    } else {
      pending = combined;
    }
    lastIndex = regex.lastIndex;
  }

  const tailText = verse.textUthmani.slice(lastIndex).trim();
  const finalTail = [pending, tailText].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();

  if (finalTail) {
    if (countArabicWords(finalTail) >= 2 || rawClauses.length === 0) {
      rawClauses.push({ text: finalTail, mark: '۝' });
    } else {
      const prev = rawClauses[rawClauses.length - 1];
      prev.text = `${prev.text} ${finalTail}`.replace(/\s+/g, ' ').trim();
      prev.mark = '۝';
    }
  }

  if (rawClauses.length < 3) {
    return null;
  }

  // Merge clauses beyond index 4 into the 5th segment so the verse is never truncated mid-ayah
  const normalized =
    rawClauses.length <= 5
      ? rawClauses
      : [
          ...rawClauses.slice(0, 4),
          {
            text: rawClauses
              .slice(4)
              .map((c) => c.text)
              .join(' '),
            mark: rawClauses[rawClauses.length - 1].mark,
          },
        ];

  const segments: WaqafSegment[] = normalized.map((c, idx) => ({
    id: idx + 1,
    textAr: c.text,
    waqfSign: c.mark,
    waqfName: c.mark === '۝' ? `Akhir Ayat ${verse.ayahNumber}` : WAQF_LABELS[c.mark] || 'Batas aman',
  }));

  return {
    id: `dynamic_${verse.surahNumber}_${verse.ayahNumber}`,
    reference: `QS. ${surahName} : ${verse.ayahNumber}`,
    subtitle: 'Susun penggalan ayat panjang ini tepat pada batas berhenti aman',
    segments,
  };
}

/**
 * Builds a 100% Whole-Verse Continuation Quiz (Sambung Antar-Ayat Utuh)
 * Never cuts any verse in the middle, guaranteeing zero corruption of meaning.
 */
export function buildWholeVerseQuiz(
  verses: AyahRecord[],
  surahName: string,
  seedIndex = 0
): WholeVerseQuizQuestion | null {
  if (verses.length < 3) return null;
  const maxPromptIdx = verses.length - 2;
  const promptIdx = Math.max(0, Math.min(maxPromptIdx, seedIndex % (maxPromptIdx + 1)));
  const promptVerse = verses[promptIdx];
  const nextVerse = verses[promptIdx + 1];

  const distractors = verses
    .filter((v) => v.ayahNumber !== promptVerse.ayahNumber && v.ayahNumber !== nextVerse.ayahNumber)
    .slice(0, 2);

  const rawChoices = [
    {
      textAr: `${nextVerse.textUthmani} ﴿${nextVerse.ayahNumber}﴾`,
      cleanAr: nextVerse.textUthmani,
      surahNumber: nextVerse.surahNumber,
      ayahNumber: nextVerse.ayahNumber,
      refLabel: `QS. ${surahName} : ${nextVerse.ayahNumber}`,
      isCorrect: true,
    },
    ...distractors.map((d) => ({
      textAr: `${d.textUthmani} ﴿${d.ayahNumber}﴾`,
      cleanAr: d.textUthmani,
      surahNumber: d.surahNumber,
      ayahNumber: d.ayahNumber,
      refLabel: `QS. ${surahName} : ${d.ayahNumber}`,
      isCorrect: false,
    })),
  ];

  // Deterministic rotation so correct choice isn't always first
  const rotateBy = (promptVerse.ayahNumber + verses.length) % rawChoices.length;
  const choices = [
    ...rawChoices.slice(rotateBy),
    ...rawChoices.slice(0, rotateBy),
  ];

  return {
    promptRef: `QS. ${surahName} : ${promptVerse.ayahNumber}`,
    promptAr: `${promptVerse.textUthmani} ﴿${promptVerse.ayahNumber}﴾`,
    promptCleanAr: promptVerse.textUthmani,
    promptSurah: promptVerse.surahNumber,
    promptAyah: promptVerse.ayahNumber,
    correctNextAr: `${nextVerse.textUthmani} ﴿${nextVerse.ayahNumber}﴾`,
    correctRef: `QS. ${surahName} : ${nextVerse.ayahNumber}`,
    choices,
  };
}
