# CLAUDE.md — self

Aplikasi Android untuk **muhasabah harian**: pemantau penggunaan aplikasi dengan teguran, catatan shalat dan kebiasaan, tidur, jurnal, muhasabah pekanan, lalu keuangan dan planner Hijriah. Dipakai pemilik sendiri dulu, nanti mungkin dibuka (login Google).

- Kebutuhan lengkap: [docs/PRD.md](docs/PRD.md). Keputusan baru dicatat di §15 PRD, bukan hanya di chat.
- Mockup tampilan: [docs/mockup/self-mockup.html](docs/mockup/self-mockup.html) (juga dipublikasikan sebagai artifact).
- Rencana pembangunan: [docs/BUILD_PLAN.md](docs/BUILD_PLAN.md). Kerjakan per milestone sesuai urutan; centang Status hanya setelah pemilik mencobanya di HP.
- Status (2026-12-09): **M0–M3 selesai.** M1 lolos uji 7 hari (pemantau bertahan; HP Samsung restart otomatis dini hari, pemantau menyala lagi sendiri). Berikutnya **M4** (pemantau penuh + mode observasi). Urutan sesudahnya (2026-12-13): M5 → M5a lokasi & tempat → M5b rekap berita → M6–M8.

## Komunikasi

- Balas dalam **bahasa Indonesia**, sapa pemilik dengan "kamu/-mu".
- Istilah teknis tetap bahasa Inggris (foreground service, migration, fixture). Di kemunculan pertama: istilah, terjemahan, dan maksudnya dalam satu kalimat.
- Pemilik kuat di JS/TS dan Node (Express, better-sqlite3), tapi **baru di mobile**. Jelaskan bagian Android/React Native dengan pelan; jangan ajari ulang dasar JS.
- Beri usulan konkret lalu kerjakan; tanyakan hanya keputusan yang memang milik pemilik.

## Prinsip produk (wajib dicek di setiap fitur)

1. **Muhasabah, bukan gamifikasi**: tanpa skor, nilai, leaderboard, lencana, streak, atau warna vonis merah/hijau. Angka netral.
2. **Input wajib harian ≤ 1 menit**: otomatis dulu, user mengonfirmasi. Sebisa mungkin catat dari tombol notifikasi.
3. **Pemaaf**: bisa isi mundur; hari kosong = "tidak tercatat", bukan gagal.
4. **Local-first & privat**: data di HP; tidak ada data keluar HP sampai Fase 4. Satu pengecualian: penilaian rekap berita (PRD §5.13) dikirim ke VPS pribadi.
5. Setiap data harus terhubung ke tujuan atau keputusan.

## Stack

| Bagian | Pilihan |
|---|---|
| App | Expo (React Native) + TypeScript, Expo Router, **development build** (bukan Expo Go) |
| UI | NativeWind (Tailwind untuk RN) |
| DB | expo-sqlite + Drizzle ORM; semua tabel UUID, `created_at`/`updated_at`/`deleted_at` |
| Notifikasi | expo-notifications (lokal, kategori tombol aksi, maksimal 3 tombol) |
| Native | Expo Module Kotlin: `usage-monitor` (UsageStatsManager + foreground service), `notif-reader` (NotificationListenerService + whitelist) |
| Lain | adhan-js (Kemenag 20°/18°), expo-location (kasar), expo-local-authentication |
| Tes | jest-expo untuk logika murni |
| Server | Node + Express 5 + better-sqlite3 + zod di VPS pribadi, folder `server/`; mulai di M5b (rekap berita, Claude API kelas Haiku), sync di Fase 4 |

### Perintah

Versi saat ini: **Expo SDK 58**, React Native 0.88, Expo Router (route di `src/app/`). Android package: `com.fahmiburhan.self`.

```bash
npm run android          # development build + pasang ke HP (expo run:android), butuh JDK 17 + Android SDK
npm start                # dev server saja (setelah development build terpasang)
npm run typecheck        # tsc --noEmit
npm test                 # jest (jest-expo)
npm run doctor           # npx expo-doctor
npx expo install <pkg>   # SELALU pakai ini untuk menambah library (versi cocok dengan SDK)
npx expo install --check # cek versi library
```

Jalankan `typecheck` (dan nanti tes) sebelum menyatakan sebuah tugas selesai.

### Lingkungan build Windows (sudah dipasang 2026-11-28)

Nama pengguna Windows mengandung spasi ("Fahmi Burhan"), dan itu memicu tiga masalah build. Perbaikannya:

| Masalah | Perbaikan |
|---|---|
| Gradle: `Unable to establish loopback connection` (socket JDK di TEMP berpath pendek `FAHMIB~1`) | Variabel user `JAVA_TOOL_OPTIONS=-Djdk.net.unixdomain.tmpdir=C:\jdk-tmp` |
| NDK gagal link `libc++` (spasi di path SDK) | Junction `C:\Android\Sdk` → SDK asli; `ANDROID_HOME=C:\Android\Sdk` |
| ninja: `Filename longer than 260 characters` (CMake 3.22.1) | `android/local.properties` berisi `cmake.dir=C\:\\Android\\Sdk\\cmake\\3.31.6` |

- `android/local.properties` ditulis otomatis setiap prebuild oleh config plugin [plugins/with-windows-local-properties.js](plugins/with-windows-local-properties.js) (memilih CMake 3.31+ tertinggi). Jalankan prebuild dengan `ANDROID_HOME=C:\Android\Sdk`.
- Setelah mengubah plugin di `app.json` (font, biometrik, dll.), jalankan `npx.cmd expo prebuild --platform android --no-install` lalu build ulang.
- Saat Claude menjalankan Gradle, perintahnya perlu berjalan di luar sandbox (socket lokal diblokir sandbox).
- **Dev server (Metro) dijalankan di Terminal panel pemilik** (`npm.cmd start`), bukan sebagai proses latar belakang Claude. Metro yang dijalankan Claude di latar belakang tidak menangkap perubahan file, sehingga fast refresh tidak jalan.
- PowerShell pemilik memblokir skrip `.ps1` (execution policy), jadi pakai **`npm.cmd`** / **`npx.cmd`**, bukan `npm` / `npx`.
- Sebelum membuka aplikasi: `adb reverse tcp:8081 tcp:8081`.
- Build cepat untuk HP saja: tambahkan `-PreactNativeArchitectures=arm64-v8a`. HP uji adalah Galaxy A06 (SM-A065F, arm64). Di HP ini **Auto Blocker** Samsung harus mengizinkan perintah lewat kabel USB agar adb bisa terhubung.

### Build rilis dan kunci tanda tangan

- HP pemilik memakai **build rilis** (JS dibundel di APK, tidak butuh laptop): `gradlew.bat -p android assembleRelease -PreactNativeArchitectures=arm64-v8a` → `android/app/build/outputs/apk/release/app-release.apk` → `adb install -r`.
- Debug dan rilis ditandatangani **kunci pribadi yang sama** lewat plugin [plugins/with-personal-signing.js](plugins/with-personal-signing.js), jadi build development bisa dipasang menimpa rilis tanpa kehilangan data. Kunci: `~/.android-keys/self-release.jks`, kata sandi di `~/.gradle/gradle.properties` (`SELF_STORE_*`). Keduanya **di luar repo**; jangan pernah di-commit atau ditampilkan.
- Kunci hilang = tidak bisa memperbarui aplikasi tanpa uninstall (data ikut terhapus). Pemilik menyimpan cadangannya.
- Build rilis tidak `debuggable`, jadi `run-as` (membaca DB lewat adb) hanya bisa saat build debug terpasang. Pakai Aturan → Backup untuk mengambil data dari build rilis.

### Aturan Expo

- **Jangan percaya ingatan soal API Expo.** Expo sering mengubah API tiap SDK. Sebelum memakai API Expo/React Native, baca dokumentasi versi yang cocok: `https://docs.expo.dev/versions/v58.0.0/`, atau indeks `https://docs.expo.dev/llms.txt`.
- Folder `android/` dan `ios/` **dibuat otomatis** (Continuous Native Generation) dan di-ignore git. Jangan diedit manual. Perilaku native diatur lewat `app.json`, config plugin, atau modul lokal di `modules/` (Kotlin untuk `usage-monitor` dan `notif-reader`).
- Layar hanya di `src/app/`; komponen, hook, dan logika di luar folder itu (`src/components`, `src/lib`, …).

### Struktur UI (M2)

- Route: `src/app/_layout.tsx` (LockGate + Toast + Stack) → `(tabs)/` lima tab dengan `FloatingTabBar` (`expo-router/js-tabs`; API tab bar SDK 58 memakai `emitter` + `navigateToTab`, bukan `navigation`) → `aturan.tsx`, `debug-pemantau.tsx`.
- Komponen dasar di `src/components/ui` (`Text`, `Screen`, `Tile`/`TileRow`, `Chip`, `Button`, `IconButton`, `Sheet`, `useToast`). Pakai ini, jangan `Text` bawaan React Native (font dan warna token sudah terpasang).
- NativeWind **4.2.7** (Tailwind 3). Warna = kelas token (`bg-surface`, `text-ink`, `border-line`, …) dari `global.css`; nilai warna untuk ikon lewat `useColors()` dari `src/theme`. `global.css` dan `src/theme/palette.ts` harus sama (dijaga tes `palette.test.ts`).
- Font ditanam lewat config plugin `expo-font`; nama keluarga = nama file (`PlusJakartaSans_700Bold`, `Amiri_400Regular`), sudah dipetakan ke kelas `font-sans/semibold/bold/extrabold/arab`.
- Setelah mengubah `tailwind.config.js`, `global.css`, atau `babel.config.js`, mulai ulang Metro dengan `npm.cmd start -- --clear`.
- **Jangan pakai `navigationBarTranslucent` pada `Modal`**: di Android 16 bagian bawah modal (±60dp) tidak menerima sentuhan, ketukan tembus ke menu bawah di belakangnya.
- Database: `src/db/schema.ts` → `npx drizzle-kit generate --name <nama>` membuat migration di `drizzle/` (dibundel otomatis, dijalankan `DbGate`). Baca/tulis lewat `src/db/data.ts`. Untuk memeriksa isi DB di HP: `adb exec-out run-as com.fahmiburhan.self cat files/SQLite/self.db` (ambil juga `-wal` dan `-shm`).
- Template Expo menyertakan `.claude/settings.json` yang menyalakan plugin `expo@claude-plugins-official`. File itu **tidak** disalin ke repo; nyalakan hanya bila pemilik setuju.

## UI/UX

- Gunakan skill **ui-ux-pro-max** untuk keputusan tampilan (`--stack react-native`, domain `ux`), dan jalankan **Pre-Delivery Checklist** di `references/pro-rules.md` sebelum menyerahkan UI.
- Arah gaya: **Minimalism + unsur Ubin** (dipilih pemilik 2026-11-28). Dasarnya Minimalism (bersih, fungsional, hierarki tipografi jelas). Dari opsi Ubin diambil: menu bawah **ikon saja** (tab aktif = latar `ink` penuh), Beranda berupa **ubin bento** 2 kolom dengan angka besar, **garis hari** 24 jam di Catatan, dan **heatmap** di Muhasabah. Streak, lencana, dan pencapaian tetap tidak dipakai. Perbandingan opsi ada di [docs/mockup/self-opsi-gaya.html](docs/mockup/self-opsi-gaya.html).
- Menu ikon saja wajib punya `accessibilityLabel` per tab (dibacakan pembaca layar) dan ikon yang mudah dikenali.
- Palet "biru subuh" dari mockup, sebagai token semantik (light + dark): `bg #EEF1F5`, `surface #FFFFFF`, `ink #17212C`, `muted #56636F`, `line #D6DDE6`, `accent #3552A0`, `dawn #94600F` (aksen fajar, hemat: waktu shalat yang sudah masuk, hiburan). Nilai dark ada di mockup. Jangan menulis hex langsung di komponen.
- Font: **Plus Jakarta Sans** untuk UI; **Amiri** untuk teks Arab (judul kitab, kutipan) dengan `writingDirection: 'rtl'`.
- Ikon: satu keluarga outline (lucide-react-native), stroke konsisten, **tanpa emoji** sebagai ikon.
- Target sentuh ≥ 48dp (pakai `hitSlop` bila ikon kecil), `Pressable` dengan ripple/opacity, teks minimal 12sp, hormati font besar sistem dan reduced motion.
- Menu bawah 5 tab melayang (tidak menempel ke tepi), ikon saja: Beranda, Catatan, Rencana, Keuangan, Muhasabah. Aturan dibuka dari ikon roda gigi di Beranda.
- Warna kategori dipakai hemat, sebagai titik kecil atau segmen: shalat = `accent`, hiburan = `dawn`, tidur = `ink`, kebiasaan = `accent` pudar.
- Hormati safe area (status bar, gesture bar), dan uji di light + dark.

## Privasi (wajib)

- Notification listener hanya memproses package di whitelist (BSI, wondr by BNI, DANA). Selain itu langsung diabaikan, tidak disimpan, tidak di-log.
- **Kebiasaan tersamar dan jurnal** tidak boleh tampil di notifikasi, notifikasi status, layar terkunci, atau log.
- Jangan pernah me-log isi notifikasi, jurnal, nominal transaksi, atau lokasi ke console/logcat di build rilis.
- **Riwayat lokasi** (tempat, koordinat, persinggahan) diperlakukan seperti jurnal: tidak tampil di notifikasi atau layar terkunci (notifikasi shalat cukup "di masjid"), tidak di-log, dan tidak pernah dikirim ke server.
- Rekap berita: yang dikirim ke server hanya ID berita + penilaian + alasan. Kunci Claude API hanya di VPS.
- Host/domain VPS, token akses, dan data pribadi tidak ditulis ke repo.

## Android / Samsung

- HP uji utama **Samsung (One UI)**, yang agresif menidurkan aplikasi. Setiap fitur background diuji di HP asli, termasuk setelah layar mati lama dan setelah restart.
- Onboarding harus mengecek: Usage access, Notification access, izin notifikasi, lokasi kasar, dan "Never sleeping apps".
- Aplikasi harus mendeteksi celah data (service mati) dan menampilkannya jujur sebagai "tidak tercatat".

## Cara kerja

- Logika murni (penggabungan sesi, estimasi tidur, periode Hijriah, parser notif bank) dipisah dari UI dan dites dulu. Parser bank diuji dengan fixture dari sampel nyata (isi pribadinya disamarkan).
- Laporkan jujur apa yang belum teruji, terutama yang hanya bisa dicek di HP asli.
- `git push` hanya atas permintaan pemilik.
