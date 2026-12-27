# Mutqin — Aplikasi Penghafal Al-Qur'an (Benteng Lima)

**Mutqin** adalah Progressive Web App (PWA) *mobile-first* untuk membantu menghafal dan menjaga hafalan Al-Qur'an menggunakan metode pondok tahfidz **Benteng Lima (*Al-Husun Al-Khamsah*)**, dilengkapi desain Clean Minimalist, kuis berkaidah *Waqaf & Ibtida'*, Mushaf 604 halaman + Heatmap, dan sinkronisasi cloud Firebase.

- **Live App (Google Cloud Run)**: https://mutqin-615597168292.asia-east1.run.app

## Fitur Utama

1. **Kurikulum Benteng Lima (*Al-Husun Al-Khamsah*)**
   - **Tahdhir**: Pra-dengar audio Qari untuk porsi ayat esok hari.
   - **Sabaq 4-Tahap**: *Talqin* (audio & terjemah per kata), *Tikrar* (penyembunyian kata bertahap), *Rabt* (sambung blok + jembatan ayat berikutnya), dan *Setor Mandiri* (rekam & bandingkan suara).
   - **Sabqi & Rem Sabaq Adaptif**: Menjaga hafalan 7 halaman terakhir dan otomatis mengerem penambahan ayat baru bila ada halaman yang terbata, tanpa mengurangi streak.
   - **Rabt dalam Shalat**: Penanda bacaan hafalan pada waktu shalat harian.
   - **Manzil (Spaced Repetition)**: Jadwal muraja'ah otomatis hafalan lama.
2. **Penguji Mandiri Berkaidah Waqaf (*Syar'i Safe*)**
   - Pemotongan klausa pada ayat panjang hanya pada tanda Waqaf resmi Mushaf Madinah (`ۘ ۗ ۖ ۚ`) dan tidak pernah memotong tanda `ۙ` (*Laa Waqfa*).
   - Ayat pendek & sedang diuji utuh melalui mode **Sambung Antar-Ayat Utuh**.
3. **Mushaf Madinah 604 Halaman, Heatmap & Detektor Mutasyabihat**
   - Mode tutup ayat (*blind recall*), penandaan ayat rawan per surah, peta kemutqinan Juz 30, dan latihan perbandingan ayat mirip (*Mutasyabihat*).
4. **Mode Udzur Syar'i & Liga Istiqamah Opt-In**
   - Pelindung streak saat sakit/safar/udzur, lencana kemutqinan vektor, serta papan peringkat mingguan opsional dengan nama samaran (*alias*).

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite 6, Tailwind CSS v4, Service Worker PWA
- **Backend / Static Server**: Native Node.js 22 (`node:http`) — zero server dependencies
- **Cloud & Database**: Firebase Auth (Google Sign-In), Cloud Firestore Enterprise (`mutqin-db`), Google Cloud Run (`asia-east1`)
- **Testing & Security**: `node:test` (`tests/domain.test.ts`), ESLint for `firestore.rules`

## Menjalankan Secara Lokal

```bash
# 1. Install dependensi
bun install   # atau: npm install

# 2. Jalankan mode development
npm run dev

# 3. Jalankan tes otomatis & pengecekan tipe
npm test
npx tsc --noEmit
npm run lint:rules

# 4. Build produksi & jalankan server statis
npm run build
npm start
```
