export interface SurahMeta {
  number: number;
  nameLatin: string;
  nameArabic: string;
  meaningId: string;
  ayahCount: number;
  startPage: number;
  endPage: number;
  juz: number;
  tafahhumTheme: string;
}

export interface WordToken {
  ar: string;
  tr?: string;
  tajwid?: 'ghunnah' | 'mad_wajib' | 'mad_aridh' | 'qalqalah' | 'ikhfa' | null;
}

export interface AyahRecord {
  surahNumber: number;
  ayahNumber: number;
  pageNumber: number;
  juzNumber: number;
  textUthmani: string;
  translationId: string;
  words: WordToken[];
  endWaqaf?: string;
}

export interface GlossaryItem {
  key: string;
  term: string;
  plain: string;
  desc: string;
}

export interface MutasyabihatPair {
  id: string;
  title: string;
  category: string;
  leftRef: string;
  leftPage: number;
  leftPrefixAr: string;
  leftPrefixCleanAr: string;
  leftPrefixSurah: number;
  leftPrefixAyah: number;
  leftHighlightAr: string;
  leftHighlightCleanAr: string;
  leftHighlightSurah: number;
  leftHighlightAyah: number;
  rightRef: string;
  rightPage: number;
  rightPrefixAr: string;
  rightPrefixCleanAr: string;
  rightPrefixSurah?: number;
  rightPrefixAyah?: number;
  rightHighlightAr: string;
  rightHighlightCleanAr: string;
  rightHighlightSurah: number;
  rightHighlightAyah: number;
  pondokKey: string;
  drillQuestion: string;
  drillPromptAr: string;
  drillPromptCleanAr: string;
  drillPromptSurah: number;
  drillPromptAyah: number;
  drillOptions: {
    labelAr: string;
    cleanAr: string;
    surahNumber?: number;
    ayahNumber?: number;
    isCorrect: boolean;
    note: string;
  }[];
}

export interface QariOption {
  id: 'husary' | 'minshawi' | 'alafasy';
  name: string;
  role: string;
  everyAyahFolder: string;
}

export const QARI_OPTIONS: QariOption[] = [
  {
    id: 'husary',
    name: 'Syaikh Mahmoud Khalil Al-Husary',
    role: 'Standar Talqin & Makhraj Pondok',
    everyAyahFolder: 'Husary_128kbps',
  },
  {
    id: 'minshawi',
    name: 'Syaikh Muhammad Siddiq Al-Minshawi',
    role: 'Murattal Tenang & Jelas',
    everyAyahFolder: 'Minshawy_Murattal_128kbps',
  },
  {
    id: 'alafasy',
    name: 'Syaikh Mishary Rashid Alafasy',
    role: 'Irama Muraja’ah Populer',
    everyAyahFolder: 'Alafasy_128kbps',
  },
];

export function getEveryAyahAudioUrl(
  qariId: QariOption['id'],
  surahNumber: number,
  ayahNumber: number
): string {
  const qari = QARI_OPTIONS.find((q) => q.id === qariId) || QARI_OPTIONS[0];
  const s = String(surahNumber).padStart(3, '0');
  const a = String(ayahNumber).padStart(3, '0');
  return `https://everyayah.com/data/${qari.everyAyahFolder}/${s}${a}.mp3`;
}

// Complete Juz 30 (Surahs 78-114) + Key Popular Memorization Surahs
export const SURAH_CATALOG: SurahMeta[] = [
  { number: 1, nameLatin: 'Al-Fatihah', nameArabic: 'الفاتحة', meaningId: 'Pembukaan', ayahCount: 7, startPage: 1, endPage: 1, juz: 1, tafahhumTheme: 'Induk Al-Qur’an: pujian kepada Allah, tauhid ibadah, dan doa memohon jalan lurus.' },
  { number: 2, nameLatin: 'Al-Baqarah', nameArabic: 'البقرة', meaningId: 'Sapi Betina', ayahCount: 286, startPage: 2, endPage: 49, juz: 1, tafahhumTheme: 'Ciri orang bertakwa, kisah Bani Israil, Ayat Kursi (255), dan fondasi syariat Islam.' },
  { number: 18, nameLatin: 'Al-Kahf', nameArabic: 'الكهف', meaningId: 'Penghuni Gua', ayahCount: 110, startPage: 293, endPage: 304, juz: 15, tafahhumTheme: 'Empat ujian besar: ujian iman (pemuda gua), harta, ilmu (Musa & Khidir), dan kekuasaan (Dzulqarnain).' },
  { number: 36, nameLatin: 'Yasin', nameArabic: 'يس', meaningId: 'Yasin', ayahCount: 83, startPage: 440, endPage: 445, juz: 22, tafahhumTheme: 'Kebenaran risalah Nabi ﷺ, tanda kekuasaan Allah di alam semesta, dan kepastian kebangkitan.' },
  { number: 55, nameLatin: 'Ar-Rahman', nameArabic: 'الرحمن', meaningId: 'Yang Maha Pengasih', ayahCount: 78, startPage: 531, endPage: 534, juz: 27, tafahhumTheme: 'Pengantin Al-Qur’an: rentetan nikmat Allah di dunia dan dua tingkatan surga.' },
  { number: 56, nameLatin: 'Al-Waqi’ah', nameArabic: 'الواقعة', meaningId: 'Hari Kiamat', ayahCount: 96, startPage: 534, endPage: 537, juz: 27, tafahhumTheme: 'Tiga golongan manusia di Hari Kiamat: As-Sabiqun, Golongan Kanan, dan Golongan Kiri.' },
  { number: 67, nameLatin: 'Al-Mulk', nameArabic: 'الملك', meaningId: 'Kerajaan', ayahCount: 30, startPage: 562, endPage: 564, juz: 29, tafahhumTheme: 'Pelindung dari siksa kubur: kesempurnaan ciptaan langit berlapis dan peringatan bagi pendusta.' },
  { number: 78, nameLatin: 'An-Naba’', nameArabic: 'النبأ', meaningId: 'Berita Besar', ayahCount: 40, startPage: 582, endPage: 583, juz: 30, tafahhumTheme: 'Pertanyaan besar tentang Hari Kebangkitan, bukti kekuasaan Allah di bumi, serta balasan neraka vs surga.' },
  { number: 79, nameLatin: 'An-Nazi’at', nameArabic: 'النازعات', meaningId: 'Malaikat Pencabut', ayahCount: 46, startPage: 583, endPage: 584, juz: 30, tafahhumTheme: 'Sumpah malaikat pencabut nyawa, kisah kesombongan Fir’aun di hadapan Musa, dan dahsyatnya Kiamat.' },
  { number: 80, nameLatin: '’Abasa', nameArabic: 'عبس', meaningId: 'Ia Bermuka Masam', ayahCount: 42, startPage: 585, endPage: 585, juz: 30, tafahhumTheme: 'Teguran lembut mendahulukan pencari hidayah (Ibnu Ummi Maktum) dan asal-usul penciptaan manusia.' },
  { number: 81, nameLatin: 'At-Takwir', nameArabic: 'التكوير', meaningId: 'Menggulung', ayahCount: 29, startPage: 586, endPage: 586, juz: 30, tafahhumTheme: 'Dua belas peristiwa kosmik tergulungnya matahari dan kemuliaan Jibril membawa wahyu Al-Qur’an.' },
  { number: 82, nameLatin: 'Al-Infitar', nameArabic: 'الانفطار', meaningId: 'Terbelah', ayahCount: 19, startPage: 587, endPage: 587, juz: 30, tafahhumTheme: 'Terbelahnya langit, malaikat Kiraman Katibin pencatat amal, dan kontras langsung Abrar vs Fujjar.' },
  { number: 83, nameLatin: 'Al-Muthaffifin', nameArabic: 'المطففين', meaningId: 'Orang-Orang Curang', ayahCount: 36, startPage: 587, endPage: 589, juz: 30, tafahhumTheme: 'Ancaman bagi pengurang takaran, catatan Sijjin bagi Fujjar (ayat 7) dan ’Illiyyin bagi Abrar (ayat 18).' },
  { number: 84, nameLatin: 'Al-Insyiqaq', nameArabic: 'الانشقاق', meaningId: 'Terbelah', ayahCount: 25, startPage: 589, endPage: 589, juz: 30, tafahhumTheme: 'Kepatuhan langit & bumi kepada Rabbnya, serta penerima kitab dari tangan kanan vs dari belakang punggung.' },
  { number: 85, nameLatin: 'Al-Buruj', nameArabic: 'البروج', meaningId: 'Gugusan Bintang', ayahCount: 22, startPage: 590, endPage: 590, juz: 30, tafahhumTheme: 'Keteguhan iman Ashabul Ukhdud (parit berapi) dan kemuliaan Al-Qur’an di Lauhul Mahfuzh.' },
  { number: 86, nameLatin: 'Ath-Thariq', nameArabic: 'الطارق', meaningId: 'Yang Datang di Malam Hari', ayahCount: 17, startPage: 591, endPage: 591, juz: 30, tafahhumTheme: 'Bintang penembus kegelapan, setiap jiwa ada penjaganya, dan Al-Qur’an pemisah hak dan batil.' },
  { number: 87, nameLatin: 'Al-A’la', nameArabic: 'الأعلى', meaningId: 'Yang Paling Tinggi', ayahCount: 19, startPage: 591, endPage: 592, juz: 30, tafahhumTheme: 'Menyucikan nama Rabb Yang Maha Tinggi, janji kemudahan menghafal bagi Nabi ﷺ, dan penyucian jiwa.' },
  { number: 88, nameLatin: 'Al-Ghasyiyah', nameArabic: 'الغاشية', meaningId: 'Hari Pembalasan', ayahCount: 26, startPage: 592, endPage: 592, juz: 30, tafahhumTheme: 'Wajah tertunduk lelah di neraka vs wajah berseri di surga, serta ajakan merenungi unta, langit, gunung, bumi.' },
  { number: 89, nameLatin: 'Al-Fajr', nameArabic: 'الفجر', meaningId: 'Waktu Fajar', ayahCount: 30, startPage: 593, endPage: 594, juz: 30, tafahhumTheme: 'Sumpah waktu fajar, kehancuran kaum ’Ad, Tsamud, Fir’aun, dan panggilan lembut bagi jiwa yang tenang.' },
  { number: 90, nameLatin: 'Al-Balad', nameArabic: 'البلد', meaningId: 'Negeri (Makkah)', ayahCount: 20, startPage: 594, endPage: 594, juz: 30, tafahhumTheme: 'Perjuangan hidup manusia dan jalan mendaki (Al-’Aqabah): memerdekakan budak dan menyantuni yatim.' },
  { number: 91, nameLatin: 'Asy-Syams', nameArabic: 'الشمس', meaningId: 'Matahari', ayahCount: 15, startPage: 595, endPage: 595, juz: 30, tafahhumTheme: 'Tujuh sumpah alam semesta tentang keberuntungan orang yang menyucikan jiwa (Qad aflaha man zakkaha).' },
  { number: 92, nameLatin: 'Al-Lail', nameArabic: 'الليل', meaningId: 'Malam', ayahCount: 21, startPage: 595, endPage: 596, juz: 30, tafahhumTheme: 'Dua jalan usaha manusia: jalan kemudahan bagi penderma bertakwa vs kesempitan bagi si kikir.' },
  { number: 93, nameLatin: 'Adh-Dhuha', nameArabic: 'الضحى', meaningId: 'Waktu Dhuha', ayahCount: 11, startPage: 596, endPage: 596, juz: 30, tafahhumTheme: 'Penghiburan Allah bahwa Dia tidak meninggalkan Nabi-Nya, serta adab terhadap yatim dan peminta.' },
  { number: 94, nameLatin: 'Asy-Syarh', nameArabic: 'الشرح', meaningId: 'Melapangkan', ayahCount: 8, startPage: 596, endPage: 596, juz: 30, tafahhumTheme: 'Kelapangan dada dan janji ganda: sesungguhnya bersama kesulitan ada kemudahan.' },
  { number: 95, nameLatin: 'At-Tin', nameArabic: 'التين', meaningId: 'Buah Tin', ayahCount: 8, startPage: 597, endPage: 597, juz: 30, tafahhumTheme: 'Penciptaan manusia dalam bentuk sebaik-baiknya (Ahsani taqwim) yang terjaga dengan iman dan amal saleh.' },
  { number: 96, nameLatin: 'Al-’Alaq', nameArabic: 'العلق', meaningId: 'Segumpal Darah', ayahCount: 19, startPage: 597, endPage: 597, juz: 30, tafahhumTheme: 'Wahyu pertama Iqra’, kemuliaan ilmu dengan pena, dan perintah sujud mendekatkan diri (Wasjud waqtarib).' },
  { number: 97, nameLatin: 'Al-Qadr', nameArabic: 'القدر', meaningId: 'Kemuliaan', ayahCount: 5, startPage: 598, endPage: 598, juz: 30, tafahhumTheme: 'Malam turunnya Al-Qur’an yang lebih baik dari seribu bulan hingga terbit fajar.' },
  { number: 98, nameLatin: 'Al-Bayyinah', nameArabic: 'البينة', meaningId: 'Bukti Nyata', ayahCount: 8, startPage: 598, endPage: 599, juz: 30, tafahhumTheme: 'Kemurnian ibadah yang ikhlas (Mukhlisina lahud-din), shalat, zakat, dan balasan surga ’Adn.' },
  { number: 99, nameLatin: 'Az-Zalzalah', nameArabic: 'الزلزلة', meaningId: 'Kegoncangan', ayahCount: 8, startPage: 599, endPage: 599, juz: 30, tafahhumTheme: 'Guncangan bumi mengeluarkan bebannya dan keadilan timbangan amal seberat dzarrah sekalipun.' },
  { number: 100, nameLatin: 'Al-’Adiyat', nameArabic: 'العاديات', meaningId: 'Kuda Perang', ayahCount: 11, startPage: 599, endPage: 600, juz: 30, tafahhumTheme: 'Kuda perang yang berlari kencang sebagai cermin sifat manusia yang lalai bersyukur dan cinta harta.' },
  { number: 101, nameLatin: 'Al-Qari’ah', nameArabic: 'القارعة', meaningId: 'Hari Kiamat', ayahCount: 11, startPage: 600, endPage: 600, juz: 30, tafahhumTheme: 'Manusia bagai laron bertebaran, gunung bagai bulu dihamburkan, dan berat-ringannya timbangan amal.' },
  { number: 102, nameLatin: 'At-Takatsur', nameArabic: 'التكاثر', meaningId: 'Bermegah-megahan', ayahCount: 8, startPage: 600, endPage: 600, juz: 30, tafahhumTheme: 'Kelalaian berlomba memperbanyak dunia hingga masuk kubur, dan pertanggungjawaban atas segala nikmat.' },
  { number: 103, nameLatin: 'Al-’Ashr', nameArabic: 'العصر', meaningId: 'Masa / Waktu', ayahCount: 3, startPage: 601, endPage: 601, juz: 30, tafahhumTheme: 'Empat pilar keselamatan dari kerugian: iman, amal saleh, saling menasihati dalam kebenaran dan kesabaran.' },
  { number: 104, nameLatin: 'Al-Humazah', nameArabic: 'الهمزة', meaningId: 'Pengumpat', ayahCount: 9, startPage: 601, endPage: 601, juz: 30, tafahhumTheme: 'Ancaman neraka Huthamah bagi pencela, pengumpat, dan penumpuk harta yang mengira hartanya mengekalkannya.' },
  { number: 105, nameLatin: 'Al-Fil', nameArabic: 'الفيل', meaningId: 'Gajah', ayahCount: 5, startPage: 601, endPage: 601, juz: 30, tafahhumTheme: 'Perlindungan Allah atas Ka’bah dari pasukan bergajah melalui burung Ababil dan batu Sijjil.' },
  { number: 106, nameLatin: 'Quraisy', nameArabic: 'قريش', meaningId: 'Suku Quraisy', ayahCount: 4, startPage: 602, endPage: 602, juz: 30, tafahhumTheme: 'Perintah menyembah Rabb pemilik Ka’bah yang memberi makan dari lapar dan aman dari ketakutan.' },
  { number: 107, nameLatin: 'Al-Ma’un', nameArabic: 'الماعون', meaningId: 'Barang Berguna', ayahCount: 7, startPage: 602, endPage: 602, juz: 30, tafahhumTheme: 'Ciri pendusta agama: menghardik yatim, lalai dari shalatnya (’an shalatihim sahun), riya, dan enggan menolong.' },
  { number: 108, nameLatin: 'Al-Kautsar', nameArabic: 'الكوثر', meaningId: 'Nikmat Berlimpah', ayahCount: 3, startPage: 602, endPage: 602, juz: 30, tafahhumTheme: 'Anugerah telaga Al-Kautsar, perintah shalat dan berkurban hanya karena Allah.' },
  { number: 109, nameLatin: 'Al-Kafirun', nameArabic: 'الكافرون', meaningId: 'Orang-Orang Kafir', ayahCount: 6, startPage: 603, endPage: 603, juz: 30, tafahhumTheme: 'Ketegasan pemurnian tauhid dan batas akidah: bagimu agamamu dan bagiku agamaku.' },
  { number: 110, nameLatin: 'An-Nashr', nameArabic: 'النصر', meaningId: 'Pertolongan', ayahCount: 3, startPage: 603, endPage: 603, juz: 30, tafahhumTheme: 'Kemenangan Fathu Makkah disambut dengan tasbih, tahmid, dan istighfar.' },
  { number: 111, nameLatin: 'Al-Lahab', nameArabic: 'المسد', meaningId: 'Gejolak Api', ayahCount: 5, startPage: 603, endPage: 603, juz: 30, tafahhumTheme: 'Kebinasaan Abu Lahab dan istrinya yang memusuhi dakwah, harta tak mampu menyelamatkannya.' },
  { number: 112, nameLatin: 'Al-Ikhlash', nameArabic: 'الإخلاص', meaningId: 'Memurnikan Keesaan', ayahCount: 4, startPage: 604, endPage: 604, juz: 30, tafahhumTheme: 'Sepertiga Al-Qur’an: kemurnian tauhid Allah Yang Maha Esa, tempat bergantung segala sesuatu.' },
  { number: 113, nameLatin: 'Al-Falaq', nameArabic: 'الفلق', meaningId: 'Waktu Subuh', ayahCount: 5, startPage: 604, endPage: 604, juz: 30, tafahhumTheme: 'Memohon perlindungan kepada Rabb penguasa subuh dari kejahatan makhluk, malam gelap, sihir, dan pendengki.' },
  { number: 114, nameLatin: 'An-Nas', nameArabic: 'الناس', meaningId: 'Manusia', ayahCount: 6, startPage: 604, endPage: 604, juz: 30, tafahhumTheme: 'Perlindungan kepada Rabb, Raja, dan Sembahan manusia dari bisikan tersembunyi di dalam dada.' },
];

export const JUZ_30_REVERSE_SURAHS = SURAH_CATALOG.filter((s) => s.juz === 30).sort(
  (a, b) => b.number - a.number
);

// Detect key Tajwid highlights automatically on Arabic word tokens
export function detectWordTajwid(word: string, isLastWord: boolean): WordToken['tajwid'] {
  // Ghunnah Musyaddadah: Nun or Mim with Shaddah (نّ / مّ)
  if (/[\u0646\u0645]\u0651/.test(word)) return 'ghunnah';
  // Mad Wajib / Jaiz Muttashil / Lazim: Maddah sign (ٓ \u0653)
  if (/\u0653/.test(word)) return 'mad_wajib';
  // Qalqalah letters (ق ط ب ج د) with Sukun (\u0652)
  if (/[\u0642\u0637\u0628\u062C\u062F]\u0652/.test(word)) return 'qalqalah';
  // Mad 'Aridh Lissukun on verse-ending word with long vowel before final consonant
  if (isLastWord && /[\u0627\u0648\u064A\u0670][^\s]$/.test(word.replace(/[\u06D6-\u06ED]/g, ''))) {
    return 'mad_aridh';
  }
  return null;
}

// Offline seed verses for instant zero-latency rendering even without internet
export const OFFLINE_SEED_VERSES: Record<number, AyahRecord[]> = {
  78: [
    {
      surahNumber: 78,
      ayahNumber: 1,
      pageNumber: 582,
      juzNumber: 30,
      textUthmani: 'عَمَّ يَتَسَآءَلُونَ',
      translationId: 'Tentang apakah mereka saling bertanya-tanya?',
      words: [
        { ar: 'عَمَّ', tr: 'Tentang apakah', tajwid: 'ghunnah' },
        { ar: 'يَتَسَآءَلُونَ', tr: 'mereka saling bertanya', tajwid: 'mad_wajib' },
      ],
    },
    {
      surahNumber: 78,
      ayahNumber: 2,
      pageNumber: 582,
      juzNumber: 30,
      textUthmani: 'عَنِ ٱلنَّبَإِ ٱلْعَظِيمِ',
      translationId: 'Tentang berita yang besar (hari Kebangkitan),',
      words: [
        { ar: 'عَنِ', tr: 'Tentang', tajwid: null },
        { ar: 'ٱلنَّبَإِ', tr: 'berita', tajwid: 'ghunnah' },
        { ar: 'ٱلْعَظِيمِ', tr: 'yang besar', tajwid: 'mad_aridh' },
      ],
    },
    {
      surahNumber: 78,
      ayahNumber: 3,
      pageNumber: 582,
      juzNumber: 30,
      textUthmani: 'ٱلَّذِى هُمْ فِيهِ مُخْتَلِفُونَ',
      translationId: 'yang dalam hal itu mereka berselisih.',
      words: [
        { ar: 'ٱلَّذِى', tr: 'yang', tajwid: null },
        { ar: 'هُمْ', tr: 'mereka', tajwid: null },
        { ar: 'فِيهِ', tr: 'tentangnya', tajwid: null },
        { ar: 'مُخْتَلِفُونَ', tr: 'berselisih', tajwid: 'mad_aridh' },
      ],
    },
    {
      surahNumber: 78,
      ayahNumber: 4,
      pageNumber: 582,
      juzNumber: 30,
      textUthmani: 'كَلَّا سَيَعْلَمُونَ',
      translationId: 'Tidak! Kelak mereka akan mengetahui,',
      words: [
        { ar: 'كَلَّا', tr: 'Tidak!', tajwid: null },
        { ar: 'سَيَعْلَمُونَ', tr: 'Kelak mereka tahu', tajwid: 'mad_aridh' },
      ],
    },
    {
      surahNumber: 78,
      ayahNumber: 5,
      pageNumber: 582,
      juzNumber: 30,
      textUthmani: 'ثُمَّ كَلَّا سَيَعْلَمُونَ',
      translationId: 'sekali lagi tidak! Kelak mereka akan mengetahui.',
      words: [
        { ar: 'ثُمَّ', tr: 'kemudian', tajwid: 'ghunnah' },
        { ar: 'كَلَّا', tr: 'sekali lagi tidak!', tajwid: null },
        { ar: 'سَيَعْلَمُونَ', tr: 'kelak mereka tahu', tajwid: 'mad_aridh' },
      ],
    },
    {
      surahNumber: 78,
      ayahNumber: 6,
      pageNumber: 582,
      juzNumber: 30,
      textUthmani: 'أَلَمْ نَجْعَلِ ٱلْأَرْضَ مِهَـٰدًا',
      translationId: 'Bukankah Kami telah menjadikan bumi sebagai hamparan,',
      words: [
        { ar: 'أَلَمْ', tr: 'Bukankah', tajwid: null },
        { ar: 'نَجْعَلِ', tr: 'Kami jadikan', tajwid: 'qalqalah' },
        { ar: 'ٱلْأَرْضَ', tr: 'bumi', tajwid: null },
        { ar: 'مِهَـٰدًا', tr: 'sebagai hamparan', tajwid: null },
      ],
    },
    {
      surahNumber: 78,
      ayahNumber: 7,
      pageNumber: 582,
      juzNumber: 30,
      textUthmani: 'وَٱلْجِبَالَ أَوْتَادًا',
      translationId: 'dan gunung-gunung sebagai pasak?',
      words: [
        { ar: 'وَٱلْجِبَالَ', tr: 'dan gunung-gunung', tajwid: null },
        { ar: 'أَوْتَادًا', tr: 'sebagai pasak', tajwid: null },
      ],
    },
    {
      surahNumber: 78,
      ayahNumber: 8,
      pageNumber: 582,
      juzNumber: 30,
      textUthmani: 'وَخَلَقْنَـٰكُمْ أَزْوَٰجًا',
      translationId: 'Dan Kami menciptakan kamu berpasang-pasangan,',
      words: [
        { ar: 'وَخَلَقْنَـٰكُمْ', tr: 'Dan Kami ciptakan kamu', tajwid: 'qalqalah' },
        { ar: 'أَزْوَٰجًا', tr: 'berpasang-pasangan', tajwid: null },
      ],
    },
    {
      surahNumber: 78,
      ayahNumber: 9,
      pageNumber: 582,
      juzNumber: 30,
      textUthmani: 'وَجَعَلْنَا نَوْمَكُمْ سُبَاتًا',
      translationId: 'dan Kami menjadikan tidurmu untuk istirahat,',
      words: [
        { ar: 'وَجَعَلْنَا', tr: 'dan Kami jadikan', tajwid: null },
        { ar: 'نَوْمَكُمْ', tr: 'tidurmu', tajwid: null },
        { ar: 'سُبَاتًا', tr: 'untuk istirahat', tajwid: null },
      ],
    },
    {
      surahNumber: 78,
      ayahNumber: 10,
      pageNumber: 582,
      juzNumber: 30,
      textUthmani: 'وَجَعَلْنَا ٱلَّيْلَ لِبَاسًا',
      translationId: 'dan Kami menjadikan malam sebagai pakaian,',
      words: [
        { ar: 'وَجَعَلْنَا', tr: 'dan Kami jadikan', tajwid: null },
        { ar: 'ٱلَّيْلَ', tr: 'malam', tajwid: null },
        { ar: 'لِبَاسًا', tr: 'sebagai pakaian', tajwid: null },
      ],
    },
    {
      surahNumber: 78,
      ayahNumber: 11,
      pageNumber: 582,
      juzNumber: 30,
      textUthmani: 'وَجَعَلْنَا ٱلنَّهَارَ مَعَاشًا',
      translationId: 'dan Kami menjadikan siang untuk mencari penghidupan,',
      words: [
        { ar: 'وَجَعَلْنَا', tr: 'dan Kami jadikan', tajwid: null },
        { ar: 'ٱلنَّهَارَ', tr: 'siang', tajwid: 'ghunnah' },
        { ar: 'مَعَاشًا', tr: 'untuk penghidupan', tajwid: null },
      ],
    },
  ],
  112: [
    {
      surahNumber: 112,
      ayahNumber: 1,
      pageNumber: 604,
      juzNumber: 30,
      textUthmani: 'قُلْ هُوَ ٱللَّهُ أَحَدٌ',
      translationId: 'Katakanlah (Muhammad), “Dialah Allah, Yang Maha Esa.”',
      words: [
        { ar: 'قُلْ', tr: 'Katakanlah', tajwid: null },
        { ar: 'هُوَ', tr: 'Dialah', tajwid: null },
        { ar: 'ٱللَّهُ', tr: 'Allah', tajwid: null },
        { ar: 'أَحَدٌ', tr: 'Yang Maha Esa', tajwid: 'qalqalah' },
      ],
    },
    {
      surahNumber: 112,
      ayahNumber: 2,
      pageNumber: 604,
      juzNumber: 30,
      textUthmani: 'ٱللَّهُ ٱلصَّمَدُ',
      translationId: 'Allah tempat meminta segala sesuatu.',
      words: [
        { ar: 'ٱللَّهُ', tr: 'Allah', tajwid: null },
        { ar: 'ٱلصَّمَدُ', tr: 'tempat bergantung', tajwid: 'qalqalah' },
      ],
    },
    {
      surahNumber: 112,
      ayahNumber: 3,
      pageNumber: 604,
      juzNumber: 30,
      textUthmani: 'لَمْ يَلِدْ وَلَمْ يُولَدْ',
      translationId: '(Allah) tidak beranak dan tidak pula diperanakkan.',
      words: [
        { ar: 'لَمْ', tr: 'Tidak', tajwid: null },
        { ar: 'يَلِدْ', tr: 'beranak', tajwid: 'qalqalah' },
        { ar: 'وَلَمْ', tr: 'dan tidak', tajwid: null },
        { ar: 'يُولَدْ', tr: 'diperanakkan', tajwid: 'qalqalah' },
      ],
    },
    {
      surahNumber: 112,
      ayahNumber: 4,
      pageNumber: 604,
      juzNumber: 30,
      textUthmani: 'وَلَمْ يَكُن لَّهُۥ كُفُوًا أَحَدٌۢ',
      translationId: 'Dan tidak ada sesuatu yang setara dengan Dia.',
      words: [
        { ar: 'وَلَمْ', tr: 'dan tidak', tajwid: null },
        { ar: 'يَكُن', tr: 'ada', tajwid: null },
        { ar: 'لَّهُۥ', tr: 'bagi-Nya', tajwid: null },
        { ar: 'كُفُوًا', tr: 'yang setara', tajwid: null },
        { ar: 'أَحَدٌۢ', tr: 'seorang pun', tajwid: 'qalqalah' },
      ],
    },
  ],
  113: [
    {
      surahNumber: 113,
      ayahNumber: 1,
      pageNumber: 604,
      juzNumber: 30,
      textUthmani: 'قُلْ أَعُوذُ بِرَبِّ ٱلْفَلَقِ',
      translationId: 'Katakanlah, “Aku berlindung kepada Tuhan yang menguasai subuh (fajar),',
      words: [
        { ar: 'قُلْ', tr: 'Katakanlah', tajwid: null },
        { ar: 'أَعُوذُ', tr: 'aku berlindung', tajwid: null },
        { ar: 'بِرَبِّ', tr: 'kepada Tuhan', tajwid: null },
        { ar: 'ٱلْفَلَقِ', tr: 'waktu subuh', tajwid: 'qalqalah' },
      ],
    },
    {
      surahNumber: 113,
      ayahNumber: 2,
      pageNumber: 604,
      juzNumber: 30,
      textUthmani: 'مِن شَرِّ مَا خَلَقَ',
      translationId: 'dari kejahatan (makhluk yang) Dia ciptakan,',
      words: [
        { ar: 'مِن', tr: 'dari', tajwid: null },
        { ar: 'شَرِّ', tr: 'kejahatan', tajwid: null },
        { ar: 'مَا', tr: 'apa yang', tajwid: null },
        { ar: 'خَلَقَ', tr: 'Dia ciptakan', tajwid: 'qalqalah' },
      ],
    },
    {
      surahNumber: 113,
      ayahNumber: 3,
      pageNumber: 604,
      juzNumber: 30,
      textUthmani: 'وَمِن شَرِّ غَاسِقٍ إِذَا وَقَبَ',
      translationId: 'dan dari kejahatan malam apabila telah gelap gulita,',
      words: [
        { ar: 'وَمِن', tr: 'dan dari', tajwid: null },
        { ar: 'شَرِّ', tr: 'kejahatan', tajwid: null },
        { ar: 'غَاسِقٍ', tr: 'malam gelap', tajwid: null },
        { ar: 'إِذَا', tr: 'apabila', tajwid: null },
        { ar: 'وَقَبَ', tr: 'telah gelap gulita', tajwid: 'qalqalah' },
      ],
    },
    {
      surahNumber: 113,
      ayahNumber: 4,
      pageNumber: 604,
      juzNumber: 30,
      textUthmani: 'وَمِن شَرِّ ٱلنَّفَّـٰثَـٰتِ فِى ٱلْعُقَدِ',
      translationId: 'dan dari kejahatan (perempuan-perempuan) penyihir yang meniup pada buhul-buhul,',
      words: [
        { ar: 'وَمِن', tr: 'dan dari', tajwid: null },
        { ar: 'شَرِّ', tr: 'kejahatan', tajwid: null },
        { ar: 'ٱلنَّفَّـٰثَـٰتِ', tr: 'peniup-peniup', tajwid: 'ghunnah' },
        { ar: 'فِى', tr: 'pada', tajwid: null },
        { ar: 'ٱلْعُقَدِ', tr: 'buhul-buhul', tajwid: 'qalqalah' },
      ],
    },
    {
      surahNumber: 113,
      ayahNumber: 5,
      pageNumber: 604,
      juzNumber: 30,
      textUthmani: 'وَمِن شَرِّ حَاسِدٍ إِذَا حَسَدَ',
      translationId: 'dan dari kejahatan orang yang dengki apabila dia dengki.”',
      words: [
        { ar: 'وَمِن', tr: 'dan dari', tajwid: null },
        { ar: 'شَرِّ', tr: 'kejahatan', tajwid: null },
        { ar: 'حَاسِدٍ', tr: 'orang dengki', tajwid: null },
        { ar: 'إِذَا', tr: 'apabila', tajwid: null },
        { ar: 'حَسَدَ', tr: 'ia dengki', tajwid: 'qalqalah' },
      ],
    },
  ],
  114: [
    {
      surahNumber: 114,
      ayahNumber: 1,
      pageNumber: 604,
      juzNumber: 30,
      textUthmani: 'قُلْ أَعُوذُ بِرَبِّ ٱلنَّاسِ',
      translationId: 'Katakanlah, “Aku berlindung kepada Tuhannya manusia,',
      words: [
        { ar: 'قُلْ', tr: 'Katakanlah', tajwid: null },
        { ar: 'أَعُوذُ', tr: 'aku berlindung', tajwid: null },
        { ar: 'بِرَبِّ', tr: 'kepada Tuhan', tajwid: null },
        { ar: 'ٱلنَّاسِ', tr: 'manusia', tajwid: 'ghunnah' },
      ],
    },
    {
      surahNumber: 114,
      ayahNumber: 2,
      pageNumber: 604,
      juzNumber: 30,
      textUthmani: 'مَلِكِ ٱلنَّاسِ',
      translationId: 'Raja manusia,',
      words: [
        { ar: 'مَلِكِ', tr: 'Raja', tajwid: null },
        { ar: 'ٱلنَّاسِ', tr: 'manusia', tajwid: 'ghunnah' },
      ],
    },
    {
      surahNumber: 114,
      ayahNumber: 3,
      pageNumber: 604,
      juzNumber: 30,
      textUthmani: 'إِلَـٰهِ ٱلنَّاسِ',
      translationId: 'sembahan manusia,',
      words: [
        { ar: 'إِلَـٰهِ', tr: 'Sembahan', tajwid: null },
        { ar: 'ٱلنَّاسِ', tr: 'manusia', tajwid: 'ghunnah' },
      ],
    },
    {
      surahNumber: 114,
      ayahNumber: 4,
      pageNumber: 604,
      juzNumber: 30,
      textUthmani: 'مِن شَرِّ ٱلْوَسْوَاسِ ٱلْخَنَّاسِ',
      translationId: 'dari kejahatan (bisikan) setan yang bersembunyi,',
      words: [
        { ar: 'مِن', tr: 'dari', tajwid: null },
        { ar: 'شَرِّ', tr: 'kejahatan', tajwid: null },
        { ar: 'ٱلْوَسْوَاسِ', tr: 'bisikan setan', tajwid: null },
        { ar: 'ٱلْخَنَّاسِ', tr: 'yang bersembunyi', tajwid: 'ghunnah' },
      ],
    },
    {
      surahNumber: 114,
      ayahNumber: 5,
      pageNumber: 604,
      juzNumber: 30,
      textUthmani: 'ٱلَّذِى يُوَسْوِسُ فِى صُدُورِ ٱلنَّاسِ',
      translationId: 'yang membisikkan (kejahatan) ke dalam dada manusia,',
      words: [
        { ar: 'ٱلَّذِى', tr: 'yang', tajwid: null },
        { ar: 'يُوَسْوِسُ', tr: 'membisikkan', tajwid: null },
        { ar: 'فِى', tr: 'ke dalam', tajwid: null },
        { ar: 'صُدُورِ', tr: 'dada', tajwid: null },
        { ar: 'ٱلنَّاسِ', tr: 'manusia', tajwid: 'ghunnah' },
      ],
    },
    {
      surahNumber: 114,
      ayahNumber: 6,
      pageNumber: 604,
      juzNumber: 30,
      textUthmani: 'مِنَ ٱلْجِنَّةِ وَٱلنَّاسِ',
      translationId: 'dari (golongan) jin dan manusia.”',
      words: [
        { ar: 'مِنَ', tr: 'dari', tajwid: null },
        { ar: 'ٱلْجِنَّةِ', tr: 'golongan jin', tajwid: 'ghunnah' },
        { ar: 'وَٱلنَّاسِ', tr: 'dan manusia', tajwid: 'ghunnah' },
      ],
    },
  ],
};

// Verified official Mushaf Standar Indonesia (LPMQ Kemenag RI) end-of-ayah waqaf marks
export const KEMENAG_END_WAQAF: Record<string, string> = {
  // QS. Al-Mu'minun (23)
  '23:1': 'ۙ',
  '23:9': 'ۘ',
  // QS. Al-Haqqah (69)
  '69:40': 'ۙ',
  '69:41': 'ۙ',
  // QS. An-Naba' (78:1-36)
  '78:1': 'ۚ',
  '78:2': 'ۙ',
  '78:3': 'ۗ',
  '78:4': 'ۙ',
  '78:5': '',
  '78:6': 'ۙ',
  '78:7': 'ۖ',
  '78:8': 'ۙ',
  '78:9': 'ۙ',
  '78:10': 'ۙ',
  '78:11': 'ۚ',
  '78:12': 'ۙ',
  '78:13': 'ۖ',
  '78:14': 'ۙ',
  '78:15': 'ۙ',
  '78:16': 'ۗ',
  '78:17': 'ۙ',
  '78:18': 'ۙ',
  '78:19': 'ۙ',
  '78:20': 'ۗ',
  '78:21': 'ۙ',
  '78:22': 'ۙ',
  '78:23': 'ۚ',
  '78:24': 'ۙ',
  '78:25': 'ۙ',
  '78:26': 'ۗ',
  '78:27': 'ۙ',
  '78:28': 'ۗ',
  '78:29': 'ۙ',
  '78:30': '',
  '78:31': 'ۙ',
  '78:32': 'ۙ',
  '78:33': 'ۙ',
  '78:34': 'ۗ',
  '78:35': '',
  '78:36': 'ۙ',
  // QS. At-Takwir (81)
  '81:19': 'ۙ',
  '81:20': 'ۙ',
  // QS. Al-Infitar (82)
  '82:13': 'ۙ',
  '82:14': '',
  // QS. Al-Muthaffifin (83)
  '83:22': 'ۙ',
  '83:23': 'ۙ',
  // QS. At-Takatsur (102)
  '102:3': 'ۙ',
  // QS. Al-Ma'un (107)
  '107:1': 'ۗ',
  '107:2': 'ۙ',
  '107:3': 'ۗ',
  '107:4': 'ۙ',
  '107:5': 'ۙ',
  '107:6': 'ۙ',
  '107:7': '',
  // QS. Al-Kafirun (109)
  '109:1': 'ۙ',
  '109:2': 'ۙ',
  '109:3': 'ۚ',
  '109:4': 'ۙ',
  '109:5': 'ۗ',
  '109:6': '',
  // QS. Al-Ikhlash (112)
  '112:1': 'ۚ',
  '112:2': 'ۚ',
  '112:3': 'ۙ',
  '112:4': '',
  // QS. Al-Falaq (113)
  '113:1': 'ۙ',
  '113:2': 'ۙ',
  '113:3': 'ۙ',
  '113:4': 'ۙ',
  '113:5': '',
  // QS. An-Nas (114)
  '114:1': 'ۙ',
  '114:2': 'ۙ',
  '114:3': 'ۙ',
  '114:4': 'ۖ',
  '114:5': 'ۙ',
  '114:6': '',
};

export function getEndOfAyahWaqaf(surahNumber: number, ayahNumber: number): string {
  return KEMENAG_END_WAQAF[`${surahNumber}:${ayahNumber}`] ?? '';
}

export const GLOSSARY_ITEMS: GlossaryItem[] = [
  {
    key: 'tahdhir',
    term: 'Tahdhir',
    plain: 'Dengar',
    desc: 'Mendengarkan bacaan porsi esok hari sebelum tidur agar menghafal jadi jauh lebih cepat.',
  },
  {
    key: 'sabaq',
    term: 'Sabaq',
    plain: 'Hafal',
    desc: 'Potongan ayat baru hari ini, dibagi sedikit demi sedikit sesuai waktumu.',
  },
  {
    key: 'sabqi',
    term: 'Sabqi',
    plain: 'Ulang',
    desc: 'Mengulang hafalan 7 hari terakhir setiap hari agar berpindah ke memori jangka panjang.',
  },
  {
    key: 'rabt',
    term: 'Rabt',
    plain: 'Shalat & Sambung',
    desc: 'Menyambung akhir ayat ke awal ayat berikutnya lalu membacanya saat shalat.',
  },
  {
    key: 'manzil',
    term: 'Manzil',
    plain: 'Jaga Lama',
    desc: 'Jadwal otomatis mengulang surah yang sudah lama hafal agar tetap terjaga.',
  },
  {
    key: 'waqaf',
    term: 'Waqaf & Ibtida’',
    plain: 'Batas Berhenti Aman',
    desc: 'Tanda berhenti resmi Mushaf (seperti \u00A0ۚ, \u00A0ۙ, \u00A0ۗ) di tengah maupun akhir ayat agar makna selalu utuh saat berhenti atau mengulang.',
  },
  {
    key: 'mutasyabihat',
    term: 'Mutasyabihat',
    plain: 'Ayat Mirip',
    desc: 'Pasangan ayat yang awal bunyinya hampir sama agar tidak tertukar saat membaca.',
  },
  {
    key: 'udzur',
    term: 'Udzur Syar’i',
    plain: 'Mode Istirahat',
    desc: 'Pelindung catatan harian saat sakit, safar, atau haid dengan target simakan audio ringan.',
  },
];

export const MUTASYABIHAT_PAIRS: MutasyabihatPair[] = [
  {
    id: 'infitar_muthaffifin',
    title: 'Lanjutan Innal-Abrara Lafi Na’im',
    category: 'Juz 30 · Paling Sering Tertukar',
    leftRef: 'QS. Al-Infitar : 13–14',
    leftPage: 587,
    leftPrefixAr: 'إِنَّ ٱلْأَبْرَارَ لَفِى نَعِيمٍ',
    leftPrefixCleanAr: 'إِنَّ ٱلْأَبْرَارَ لَفِى نَعِيمٍ',
    leftPrefixSurah: 82,
    leftPrefixAyah: 13,
    leftHighlightAr: 'وَإِنَّ ٱلْفُجَّارَ لَفِى جَحِيمٍ',
    leftHighlightCleanAr: 'وَإِنَّ ٱلْفُجَّارَ لَفِى جَحِيمٍ',
    leftHighlightSurah: 82,
    leftHighlightAyah: 14,
    rightRef: 'QS. Al-Muthaffifin : 22–23',
    rightPage: 588,
    rightPrefixAr: 'إِنَّ ٱلْأَبْرَارَ لَفِى نَعِيمٍ',
    rightPrefixCleanAr: 'إِنَّ ٱلْأَبْرَارَ لَفِى نَعِيمٍ',
    rightPrefixSurah: 83,
    rightPrefixAyah: 22,
    rightHighlightAr: 'عَلَى ٱلْأَرَآئِكِ يَنظُرُونَ',
    rightHighlightCleanAr: 'عَلَى ٱلْأَرَآئِكِ يَنظُرُونَ',
    rightHighlightSurah: 83,
    rightHighlightAyah: 23,
    pondokKey:
      'Di Al-Muthaffifin, golongan Fujjar sudah dibahas lebih dulu di ayat 7, sehingga setelah menyebut Abrar di ayat 22 langsung masuk gambaran kenikmatan surga: ’Alal-ara’iki yanzhurun.',
    drillQuestion: 'Saat membaca QS. Al-Muthaffifin ayat 22, apa kelanjutan ayat ke-23 yang benar?',
    drillPromptAr: 'إِنَّ ٱلْأَبْرَارَ لَفِى نَعِيمٍ',
    drillPromptCleanAr: 'إِنَّ ٱلْأَبْرَارَ لَفِى نَعِيمٍ',
    drillPromptSurah: 83,
    drillPromptAyah: 22,
    drillOptions: [
      {
        labelAr: 'عَلَى ٱلْأَرَآئِكِ يَنظُرُونَ',
        cleanAr: 'عَلَى ٱلْأَرَآئِكِ يَنظُرُونَ',
        surahNumber: 83,
        ayahNumber: 23,
        isCorrect: true,
        note: 'Tepat! Di Al-Muthaffifin langsung masuk suasana kenikmatan di atas dipan.',
      },
      {
        labelAr: 'وَإِنَّ ٱلْفُجَّارَ لَفِى جَحِيمٍ',
        cleanAr: 'وَإِنَّ ٱلْفُجَّارَ لَفِى جَحِيمٍ',
        surahNumber: 82,
        ayahNumber: 14,
        isCorrect: false,
        note: 'Itu adalah lanjutan di QS. Al-Infitar ayat 14, bukan Al-Muthaffifin.',
      },
    ],
  },
  {
    id: 'kafirun_cycle',
    title: 'Urutan Laa A’budu vs Walaa Antum ’Abidun',
    category: 'Juz 30 · Pengulangan Internal',
    leftRef: 'QS. Al-Kafirun : 2–3',
    leftPage: 603,
    leftPrefixAr: 'لَآ أَعْبُدُ مَا تَعْبُدُونَ',
    leftPrefixCleanAr: 'لَآ أَعْبُدُ مَا تَعْبُدُونَ',
    leftPrefixSurah: 109,
    leftPrefixAyah: 2,
    leftHighlightAr: 'وَلَآ أَنتُمْ عَـٰبِدُونَ مَآ أَعْبُدُ',
    leftHighlightCleanAr: 'وَلَآ أَنتُمْ عَـٰبِدُونَ مَآ أَعْبُدُ',
    leftHighlightSurah: 109,
    leftHighlightAyah: 3,
    rightRef: 'QS. Al-Kafirun : 4–5',
    rightPage: 603,
    rightPrefixAr: 'وَلَآ أَنَا۠ عَابِدٌ مَّا عَبَدتُّمْ',
    rightPrefixCleanAr: 'وَلَآ أَنَا۠ عَابِدٌ مَّا عَبَدتُّمْ',
    rightPrefixSurah: 109,
    rightPrefixAyah: 4,
    rightHighlightAr: 'وَلَآ أَنتُمْ عَـٰبِدُونَ مَآ أَعْبُدُ',
    rightHighlightCleanAr: 'وَلَآ أَنتُمْ عَـٰبِدُونَ مَآ أَعْبُدُ',
    rightHighlightSurah: 109,
    rightHighlightAyah: 5,
    pondokKey:
      'Ayat 2 memakai kata kerja (Laa a’budu ma ta’budun — waktu sekarang), sedangkan ayat 4 memakai isim fa’il & fi’il madhi (Walaa ana ’abidum-ma ’abadtum — ketetapan selamanya). Ayat 3 dan 5 identik sebagai penutup masing-masing pasangan.',
    drillQuestion: 'Apa bunyi ayat ke-4 QS. Al-Kafirun setelah ayat ke-3 selesai?',
    drillPromptAr: 'وَلَآ أَنتُمْ عَـٰبِدُونَ مَآ أَعْبُدُ',
    drillPromptCleanAr: 'وَلَآ أَنتُمْ عَـٰبِدُونَ مَآ أَعْبُدُ',
    drillPromptSurah: 109,
    drillPromptAyah: 3,
    drillOptions: [
      {
        labelAr: 'وَلَآ أَنَا۠ عَابِدٌ مَّا عَبَدتُّمْ',
        cleanAr: 'وَلَآ أَنَا۠ عَابِدٌ مَّا عَبَدتُّمْ',
        surahNumber: 109,
        ayahNumber: 4,
        isCorrect: true,
        note: 'Mutqin! Masuk pasangan kedua dengan Walaa ana ’abidum-ma ’abadtum.',
      },
      {
        labelAr: 'لَآ أَعْبُدُ مَا تَعْبُدُونَ',
        cleanAr: 'لَآ أَعْبُدُ مَا تَعْبُدُونَ',
        surahNumber: 109,
        ayahNumber: 2,
        isCorrect: false,
        note: 'Itu adalah ayat ke-2 di awal surah.',
      },
    ],
  },
  {
    id: 'maun_muminun_salah',
    title: 'Huruf Jar ’An Shalatihim vs ’Ala Shalawatihim',
    category: 'Makna & Akidah · Krusial',
    leftRef: 'QS. Al-Ma’un : 4–5',
    leftPage: 602,
    leftPrefixAr: 'فَوَيْلٌ لِّلْمُصَلِّينَ',
    leftPrefixCleanAr: 'فَوَيْلٌ لِّلْمُصَلِّينَ',
    leftPrefixSurah: 107,
    leftPrefixAyah: 4,
    leftHighlightAr: 'ٱلَّذِينَ هُمْ عَن صَلَاتِهِمْ سَاهُونَ',
    leftHighlightCleanAr: 'ٱلَّذِينَ هُمْ عَن صَلَاتِهِمْ سَاهُونَ',
    leftHighlightSurah: 107,
    leftHighlightAyah: 5,
    rightRef: 'QS. Al-Mu’minun : 1 & 9',
    rightPage: 342,
    rightPrefixAr: 'قَدْ أَفْلَحَ ٱلْمُؤْمِنُونَ',
    rightPrefixCleanAr: 'قَدْ أَفْلَحَ ٱلْمُؤْمِنُونَ',
    rightPrefixSurah: 23,
    rightPrefixAyah: 1,
    rightHighlightAr: 'وَٱلَّذِينَ هُمْ عَلَىٰ صَلَوَٰتِهِمْ يُحَافِظُونَ',
    rightHighlightCleanAr: 'وَٱلَّذِينَ هُمْ عَلَىٰ صَلَوَٰتِهِمْ يُحَافِظُونَ',
    rightHighlightSurah: 23,
    rightHighlightAyah: 9,
    pondokKey:
      'Di Al-Ma’un dipakai kata ’AN (berpaling/lalai DARI shalatnya — celaan), bukan FII (lupa di dalam shalat). Sedangkan orang mukmin di Al-Mu’minun memakai ’ALAA (menjaga ATAS shalat-shalatnya).',
    drillQuestion: 'Lengkapi ayat ke-5 QS. Al-Ma’un dengan huruf jar yang tepat:',
    drillPromptAr: 'فَوَيْلٌ لِّلْمُصَلِّينَ',
    drillPromptCleanAr: 'فَوَيْلٌ لِّلْمُصَلِّينَ',
    drillPromptSurah: 107,
    drillPromptAyah: 4,
    drillOptions: [
      {
        labelAr: 'ٱلَّذِينَ هُمْ عَن صَلَاتِهِمْ سَاهُونَ',
        cleanAr: 'ٱلَّذِينَ هُمْ عَن صَلَاتِهِمْ سَاهُونَ',
        surahNumber: 107,
        ayahNumber: 5,
        isCorrect: true,
        note: 'Tepat! Memakai huruf ’AN (lalai dari shalatnya).',
      },
      {
        labelAr: 'وَٱلَّذِينَ هُمْ عَلَىٰ صَلَوَٰتِهِمْ يُحَافِظُونَ',
        cleanAr: 'وَٱلَّذِينَ هُمْ عَلَىٰ صَلَوَٰتِهِمْ يُحَافِظُونَ',
        surahNumber: 23,
        ayahNumber: 9,
        isCorrect: false,
        note: 'Itu adalah QS. Al-Mu’minun ayat 9 tentang orang mukmin yang menjaga shalatnya.',
      },
    ],
  },
  {
    id: 'haqqah_takwir_rasul',
    title: 'Innahu Laqaulu Rasulin Karim (Al-Haqqah vs At-Takwir)',
    category: 'Juz 29 vs Juz 30',
    leftRef: 'QS. Al-Haqqah : 40–41',
    leftPage: 568,
    leftPrefixAr: 'إِنَّهُۥ لَقَوْلُ رَسُولٍ كَرِيمٍ',
    leftPrefixCleanAr: 'إِنَّهُۥ لَقَوْلُ رَسُولٍ كَرِيمٍ',
    leftPrefixSurah: 69,
    leftPrefixAyah: 40,
    leftHighlightAr: 'وَمَا هُوَ بِقَوْلِ شَاعِرٍ ۚ قَلِيلًا مَّا تُؤْمِنُونَ',
    leftHighlightCleanAr: 'وَمَا هُوَ بِقَوْلِ شَاعِرٍ ۚ قَلِيلًا مَّا تُؤْمِنُونَ',
    leftHighlightSurah: 69,
    leftHighlightAyah: 41,
    rightRef: 'QS. At-Takwir : 19–20',
    rightPage: 586,
    rightPrefixAr: 'إِنَّهُۥ لَقَوْلُ رَسُولٍ كَرِيمٍ',
    rightPrefixCleanAr: 'إِنَّهُۥ لَقَوْلُ رَسُولٍ كَرِيمٍ',
    rightPrefixSurah: 81,
    rightPrefixAyah: 19,
    rightHighlightAr: 'ذِى قُوَّةٍ عِندَ ذِى ٱلْعَرْشِ مَكِينٍ',
    rightHighlightCleanAr: 'ذِى قُوَّةٍ عِندَ ذِى ٱلْعَرْشِ مَكِينٍ',
    rightHighlightSurah: 81,
    rightHighlightAyah: 20,
    pondokKey:
      'Di Al-Haqqah yang dimaksud Rasul Karim adalah Nabi Muhammad ﷺ (sehingga ayat berikutnya membantah tuduhan penyair/sya’ir). Di At-Takwir yang dimaksud Rasul Karim adalah Malaikat Jibril (sehingga lanjutannya: pemilik kekuatan di sisi Pemilik ’Arsy).',
    drillQuestion: 'Di QS. At-Takwir ayat 19, apa sambungan ayat ke-20 setelah Innahu laqaulu rasulin karim?',
    drillPromptAr: 'إِنَّهُۥ لَقَوْلُ رَسُولٍ كَرِيمٍ',
    drillPromptCleanAr: 'إِنَّهُۥ لَقَوْلُ رَسُولٍ كَرِيمٍ',
    drillPromptSurah: 81,
    drillPromptAyah: 19,
    drillOptions: [
      {
        labelAr: 'ذِى قُوَّةٍ عِندَ ذِى ٱلْعَرْشِ مَكِينٍ',
        cleanAr: 'ذِى قُوَّةٍ عِندَ ذِى ٱلْعَرْشِ مَكِينٍ',
        surahNumber: 81,
        ayahNumber: 20,
        isCorrect: true,
        note: 'Tepat! Menyifati Malaikat Jibril ’alaihis salam di Surah At-Takwir.',
      },
      {
        labelAr: 'وَمَا هُوَ بِقَوْلِ شَاعِرٍ ۚ قَلِيلًا مَّا تُؤْمِنُونَ',
        cleanAr: 'وَمَا هُوَ بِقَوْلِ شَاعِرٍ ۚ قَلِيلًا مَّا تُؤْمِنُونَ',
        surahNumber: 69,
        ayahNumber: 41,
        isCorrect: false,
        note: 'Itu adalah lanjutan di QS. Al-Haqqah ayat 41.',
      },
    ],
  },
];
