# CLAUDE.md — self

Aplikasi Android untuk **muhasabah harian**: pemantau penggunaan aplikasi dengan teguran, catatan shalat dan kebiasaan, tidur, jurnal, muhasabah pekanan, lalu keuangan dan planner Hijriah. Dipakai pemilik sendiri dulu, nanti mungkin dibuka (login Google).

- Kebutuhan lengkap: [docs/PRD.md](docs/PRD.md). Keputusan baru dicatat di §15 PRD, bukan hanya di chat.
- Mockup tampilan: [docs/mockup/self-mockup.html](docs/mockup/self-mockup.html) (juga dipublikasikan sebagai artifact).
- Rencana pembangunan: [docs/BUILD_PLAN.md](docs/BUILD_PLAN.md). Kerjakan per milestone sesuai urutan; centang Status hanya setelah pemilik mencobanya di HP.
- Status: **perencanaan selesai**, berikutnya M0 (lingkungan kerja). Belum ada kode aplikasi.

## Komunikasi

- Balas dalam **bahasa Indonesia**, sapa pemilik dengan "kamu/-mu".
- Istilah teknis tetap bahasa Inggris (foreground service, migration, fixture). Di kemunculan pertama: istilah, terjemahan, dan maksudnya dalam satu kalimat.
- Pemilik kuat di JS/TS dan Node (Express, better-sqlite3), tapi **baru di mobile**. Jelaskan bagian Android/React Native dengan pelan; jangan ajari ulang dasar JS.
- Beri usulan konkret lalu kerjakan; tanyakan hanya keputusan yang memang milik pemilik.

## Prinsip produk (wajib dicek di setiap fitur)

1. **Muhasabah, bukan gamifikasi**: tanpa skor, nilai, leaderboard, lencana, streak, atau warna vonis merah/hijau. Angka netral.
2. **Input wajib harian ≤ 1 menit**: otomatis dulu, user mengonfirmasi. Sebisa mungkin catat dari tombol notifikasi.
3. **Pemaaf**: bisa isi mundur; hari kosong = "tidak tercatat", bukan gagal.
4. **Local-first & privat**: data di HP; tidak ada data keluar HP sampai Fase 4.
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
| Server (Fase 4) | Node + Express 5 + better-sqlite3 + zod di VPS pribadi |

### Perintah

Versi saat ini: **Expo SDK 58**, React Native 0.88, Expo Router (route di `src/app/`). Android package: `com.fahmiburhan.self`.

```bash
npm run android          # development build + pasang ke HP (expo run:android), butuh JDK 17 + Android SDK
npm start                # dev server saja (setelah development build terpasang)
npm run typecheck        # tsc --noEmit
npm run doctor           # npx expo-doctor
npx expo install <pkg>   # SELALU pakai ini untuk menambah library (versi cocok dengan SDK)
npx expo install --check # cek versi library
```

Jalankan `typecheck` (dan nanti tes) sebelum menyatakan sebuah tugas selesai.

### Aturan Expo

- **Jangan percaya ingatan soal API Expo.** Expo sering mengubah API tiap SDK. Sebelum memakai API Expo/React Native, baca dokumentasi versi yang cocok: `https://docs.expo.dev/versions/v58.0.0/`, atau indeks `https://docs.expo.dev/llms.txt`.
- Folder `android/` dan `ios/` **dibuat otomatis** (Continuous Native Generation) dan di-ignore git. Jangan diedit manual. Perilaku native diatur lewat `app.json`, config plugin, atau modul lokal di `modules/` (Kotlin untuk `usage-monitor` dan `notif-reader`).
- Layar hanya di `src/app/`; komponen, hook, dan logika di luar folder itu (`src/components`, `src/lib`, …).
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
- Host/domain VPS dan data pribadi tidak ditulis ke repo.

## Android / Samsung

- HP uji utama **Samsung (One UI)**, yang agresif menidurkan aplikasi. Setiap fitur background diuji di HP asli, termasuk setelah layar mati lama dan setelah restart.
- Onboarding harus mengecek: Usage access, Notification access, izin notifikasi, lokasi kasar, dan "Never sleeping apps".
- Aplikasi harus mendeteksi celah data (service mati) dan menampilkannya jujur sebagai "tidak tercatat".

## Cara kerja

- Logika murni (penggabungan sesi, estimasi tidur, periode Hijriah, parser notif bank) dipisah dari UI dan dites dulu. Parser bank diuji dengan fixture dari sampel nyata (isi pribadinya disamarkan).
- Laporkan jujur apa yang belum teruji, terutama yang hanya bisa dicek di HP asli.
- `git push` hanya atas permintaan pemilik.
