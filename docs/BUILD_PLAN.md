# Rencana Pembangunan — self

> Versi 0.2 (2026-12-13). Acuan: [PRD.md](PRD.md) v0.3 (disetujui), gaya di [mockup/self-mockup.html](mockup/self-mockup.html). v0.2 menambah M5a (lokasi & tempat) dan M5b (rekap berita).

## Cara membaca dokumen ini

- Pekerjaan dipecah menjadi **milestone** (M0, M1, …). Satu milestone = satu hasil yang bisa kamu coba sendiri di HP.
- Setiap milestone punya **kriteria selesai**. Milestone baru dicentang di tabel Status setelah kamu mencobanya di HP dan setuju.
- Urutan disusun dari yang **paling berisiko** dulu. Kalau sesuatu gagal, kita tahu sedini mungkin sebelum banyak kode ditulis di atasnya.
- Fase 2–4 baru dirinci setelah Fase 1 dipakai sehari-hari.

## Status

| Milestone | Isi | Status |
|---|---|---|
| M0 | Lingkungan kerja + aplikasi pertama terpasang di HP | ☑ 2026-11-28 |
| M1 | **Spike** pemantau aplikasi (modul Kotlin) | ☑ 2026-12-09 — lanjut dengan rancangan ini (uji 7 hari; tombol "Ini belajar" saat aplikasi tertutup diuji di M4) |
| M2 | Kerangka aplikasi: navigasi, tema, kunci sidik jari | ☑ 2026-12-02 |
| M3 | Database lokal + linimasa Catatan | ☑ 2026-12-09 (restart HP belum diuji; data terbukti tersimpan di file) |
| M4 | Pemantau aplikasi penuh + mode observasi | ☐ |
| M5 | Shalat: jadwal, notifikasi dua langkah | ☐ |
| M5a | Lokasi & tempat: persinggahan, saran masjid | ☐ |
| M5b | Rekap berita harian: server + AI + layar Berita | ☐ |
| M6 | Tidur, kebiasaan (termasuk tersamar), puasa sunnah | ☐ |
| M7 | Jurnal + muhasabah pekanan | ☐ |
| M8 | Sampel notif bank, backup, onboarding, rapikan | ☐ |

**Mulai mode observasi secepatnya.** Begitu M4 terpasang di HP, hitungan 14 hari observasi berjalan. Baseline terkumpul sambil kita membangun M5–M8, sehingga waktu tidak terbuang.

---

## Alur kerja setiap milestone

1. **Rencana singkat**: Claude menjelaskan langkah dan file yang akan disentuh; kamu setujui.
2. **Tes dulu** untuk logika murni (penggabungan sesi, estimasi tidur, periode Hijriah, parser).
3. **Implementasi** kecil-kecil, sering dicoba di HP.
4. **Uji di HP Samsung** sesuai kriteria selesai, termasuk layar mati lama dan setelah restart bila menyangkut proses di latar belakang.
5. **Commit** dengan pesan yang jelas. `git push` hanya atas permintaanmu.
6. Laporan jujur: apa yang sudah teruji, apa yang belum.

---

## M0 — Lingkungan kerja

**Tujuan:** aplikasi "Halo, self" terpasang di HP Samsung lewat kabel USB, dan perubahan kode langsung terlihat di HP.

Langkah:
1. Pasang **JDK 17** dan **Android Studio** (beserta Android SDK, Platform Tools, dan emulator opsional). Atur variabel `JAVA_HOME` dan `ANDROID_HOME`.
2. Di HP: aktifkan **Developer options** (ketuk *Build number* 7×) lalu **USB debugging**. Cek dengan `adb devices`.
3. Buat proyek Expo + TypeScript di repo ini (versi SDK stabil terbaru saat itu), dengan Expo Router.
4. Jalankan **development build** pertama: `npx expo run:android`. Ini bukan Expo Go, karena kita akan memakai modul native.
5. Tambah `.gitignore`, skrip `npm` dasar, dan perbarui bagian perintah di CLAUDE.md.

**Selesai bila:**
- Aplikasi terpasang di HP dan terbuka tanpa error.
- Mengubah teks di kode → tampilan di HP ikut berubah dalam beberapa detik (*fast refresh*).

**Catatan:** build Android pertama di Windows bisa lama (unduh Gradle dan SDK). Wajar bila 10–20 menit.

---

## M1 — Spike pemantau aplikasi (risiko tertinggi)

**Tujuan:** membuktikan bahwa HP Samsung-mu bisa terus mendeteksi kapan YouTube/Facebook dibuka, dan aplikasi bisa mengirim notifikasi setelah N menit, **tanpa dimatikan One UI**.

*Spike* = percobaan teknis kecil yang boleh "kasar", untuk menjawab satu pertanyaan sebelum membangun di atasnya.

Langkah:
1. Buat **Expo Module** lokal `modules/usage-monitor` (Kotlin).
2. Minta izin **Usage access** (membuka halaman pengaturan Android) dan cek statusnya dari JS.
3. Jalankan **foreground service** dengan notifikasi tetap; setiap ±15 detik baca `UsageEvents` untuk mengetahui aplikasi yang sedang di depan.
4. Bila YouTube/Facebook di depan lebih dari **1 menit** (angka uji; nanti 5 menit), kirim notifikasi lokal dari sisi Kotlin.
5. Catat setiap sesi ke file log sederhana di HP, dan tampilkan di layar debug.
6. Service otomatis hidup lagi setelah HP restart (`BOOT_COMPLETED`).
7. Uji dengan dan tanpa *self* di daftar **Never sleeping apps**.

**Selesai bila:**
- Notifikasi muncul tepat saat YouTube/Facebook dibuka lebih dari 1 menit.
- Selama **3 hari** pemakaian normal (termasuk layar mati semalaman dan satu kali restart), sesi tercatat tanpa bolong yang tidak terjelaskan.
- Pemakaian baterai oleh *self* wajar (cek di Settings → Battery).

**Keputusan setelah M1:**
- **Lanjut** dengan desain ini, atau
- **Rencana cadangan**: pakai *AccessibilityService* (mendeteksi pergantian aplikasi seketika; aman untuk pemakaian pribadi tapi sulit lolos Play Store), atau ubah interval polling.

**Pertanyaan teknis yang ikut dijawab:** bisakah tombol di notifikasi ditangani langsung oleh Kotlin dan menulis ke database saat aplikasi tertutup? Ini penting untuk M4 dan M5.

---

## M2 — Kerangka aplikasi

**Tujuan:** aplikasi sudah terlihat seperti mockup (masih memakai data contoh).

Langkah:
1. **NativeWind** + token warna "biru subuh" (terang dan gelap) dari mockup; font Plus Jakarta Sans dan Amiri.
2. Menu bawah melayang **ikon saja** (5 tab) dengan `accessibilityLabel`; layar Aturan dari ikon roda gigi.
3. Komponen dasar: ubin (*tile*), chip, bottom sheet, toast, header.
4. **Kunci sidik jari** sejak awal (`expo-local-authentication`) saat aplikasi dibuka atau kembali dari latar belakang.
5. Siapkan **jest-expo** dan satu tes contoh.

**Selesai bila:**
- Kelima tab dan Aturan bisa dibuka; tampilan mirip mockup di mode terang dan gelap.
- Aplikasi meminta sidik jari saat dibuka.
- Target sentuh ≥ 48dp; lolos Pre-Delivery Checklist ui-ux-pro-max untuk layar yang ada.

---

## M3 — Database lokal + linimasa

**Tujuan:** data tersimpan permanen di HP dan tampil di layar Catatan.

Langkah:
1. **expo-sqlite + Drizzle ORM**: skema dan *migration* untuk tabel Fase 1 (`setting`, `app_rule`, `usage_session`, `habit`, `habit_log`, `prayer_log`, `sleep_log`, `journal`, `reflection`, `baseline`, `notif_sample`).
2. Konvensi: ID UUID, `created_at`/`updated_at`/`deleted_at`.
3. Layar **Catatan**: pilih hari (termasuk mundur), garis hari 24 jam, dan linimasa dari database.
4. Tambah catatan manual lewat bottom sheet (bisa untuk hari lalu).

**Selesai bila:**
- Data tetap ada setelah aplikasi ditutup paksa dan HP restart.
- Bisa menambah catatan untuk kemarin, dan catatan itu tampil di hari yang benar.
- Tes migration dan fungsi tanggal lulus.

---

## M4 — Pemantau aplikasi penuh + mode observasi (prioritas #1)

**Tujuan:** fitur inti "kurangi scroll" berjalan dan mulai mengumpulkan baseline.

Langkah:
1. Sambungkan modul M1 ke database: setiap sesi masuk `usage_session` (jeda < 2 menit digabung).
2. **Aturan per aplikasi** (YouTube, Facebook): mode tanya niat / hiburan / catat, batas 5 menit.
3. Notif **tanya niat** setelah 5 menit → `Belajar` · `Hiburan` · `Lainnya`. Jawaban Hiburan → **teguran tiap 5 menit** dengan `Berhenti` (ke home screen) · `5 menit lagi` · `Ternyata belajar`.
4. Melabeli sesi belakangan dari Beranda.
5. **Mode observasi 14 hari**: semua tercatat, teguran dimatikan; di akhir hari ke-14 tampil ringkasan baseline.
6. **Notifikasi status** (hiburan hari ini, shalat berikutnya).
7. **Deteksi celah data**: bila service mati, rentang itu ditandai "tidak tercatat" dan muncul peringatan di Beranda.

**Selesai bila:**
- Ubin Hiburan di Beranda sesuai dengan pemakaian nyata (dibandingkan dengan Digital Wellbeing, selisih kecil).
- Notif niat dan teguran muncul tepat waktu; tombolnya bekerja saat aplikasi tertutup.
- **Mode observasi dimulai di HP-mu.**

---

## M5 — Shalat (prioritas #2)

**Tujuan:** shalat tercatat lewat notifikasi dalam 2 ketukan.

Langkah:
1. Lokasi kasar (`expo-location`), disimpan; diperbarui saat pindah kota.
2. Jadwal dengan **adhan-js** parameter Kemenag (20°/18°) + koreksi menit.
3. Notifikasi dua langkah: `Sudah shalat` · `Ingatkan 15 mnt` → `Masjid · Jamaah` · `Jamaah` · `Sendiri`.
4. Ubin shalat di Beranda + sheet manual (jam, qabliyah, ba'diyah).
5. Jadwal notifikasi diperbarui otomatis setiap hari, juga setelah restart.

**Selesai bila:**
- Jadwal di aplikasi cocok dengan jadwal Kemenag untuk kotamu (selisih ≤ 2 menit).
- Dalam 3 hari, semua shalat bisa dicatat dari notifikasi tanpa membuka aplikasi.

---

## M5a — Lokasi & tempat (PRD §5.12)

**Tujuan:** aplikasi tahu tempat mana saja yang kamu singgahi dan berapa lama, dan notifikasi shalat menyarankan masjid saat kamu memang di masjid.

Langkah:
1. **Spike kecil (1–2 hari):** cara melacak lokasi di latar belakang yang hemat baterai dan bertahan di One UI. Dua kandidat: (a) `expo-location` dengan *background location task* dan geofencing, (b) Kotlin di dalam foreground service `usage-monitor` yang sudah ada. Baca dokumentasi SDK 58 dulu, lalu pilih satu.
2. Izin **lokasi akurat + latar belakang** di Aturan (opsional) dengan penjelasan singkat; fitur mati dengan rapi bila ditolak.
3. Tabel `place`, `location_point` (kedaluwarsa 14 hari), `place_visit`, lalu migration.
4. **Logika murni + tes dulu:** pengelompokan titik menjadi persinggahan (diam ≥ 10 menit, radius ±100 m), pencocokan ke tempat yang ditandai, perjalanan di antara persinggahan, dan celah data ("lokasi tidak tercatat"). Fixture berupa rute sintetis.
5. "Tandai tempat ini" (nama + jenis + radius), plus mengubah, menggabung, dan menghapus tempat di Aturan.
6. Catatan: segmen tempat di garis hari, persinggahan di linimasa, usulan "Tempat baru · beri nama?".
7. **Saran masjid:** bila pada jendela waktu shalat kamu berada di tempat berjenis masjid, notifikasi shalat menawarkan pilihan masjid dalam 1 ketukan. Teksnya hanya "di masjid", tanpa nama tempat.
8. Pastikan nama tempat dan koordinat tidak muncul di notifikasi status, layar terkunci, maupun log.

**Selesai bila:**
- Selama **3 hari** pemakaian normal (termasuk ke masjid, layar mati lama, dan satu kali restart), persinggahan tercatat tanpa bolong yang tidak terjelaskan.
- Saran masjid muncul tepat saat kamu shalat di masjid yang sudah ditandai, dan tidak muncul saat kamu di rumah.
- Pemakaian baterai *self* tetap wajar dibanding sebelum M5a (cek di Settings → Battery).
- Tes logika persinggahan lulus.

---

## M5b — Rekap berita harian (PRD §5.13)

**Tujuan:** setiap pagi ada satu rekap 5–10 berita yang dipilih AI sesuai seleramu, bisa dinilai dari notifikasi, dan penilaian itu memengaruhi rekap berikutnya.

**Sebelum mulai:** pertanyaan PRD §14 sudah dijawab 2026-12-15 (topik, 06.30, dipasang Claude lewat SSH).

**Dikerjakan 2026-12-15:** server (`server/`, 16 tes) dan sisi aplikasi (alarm 06.30 di `News.kt`, layar `berita`, ubin Beranda, antrean penilaian). Rekap dibuat penjadwal di proses server setelah 06.00 WIB, bukan cron. Yang dikirim hanya ID berita + penilaian + alasan.

Langkah server (folder `server/`, Node + Express 5 + better-sqlite3 + zod):
1. Kerangka server di folder `server/` **di repo ini** (bukan repo terpisah), dengan `package.json` dan `node_modules` sendiri. Keluarkan `server/` dari Metro (`metro.config.js`), `tsconfig` aplikasi, dan jest supaya kode Express tidak ikut terbaca saat build APK. Lalu buat tabel `source`, `article`, `digest`, `digest_item`, `feedback`, `preference_profile`.
2. Pengambil RSS + penggabungan berita yang sama. **Tes dulu** dengan fixture RSS.
3. Pemanggil Claude API: penilaian penting/tidak memakai profil selera, lalu penulisan rekap 2–3 kalimat. Cek dokumentasi model dan harga terbaru dulu; hitung perkiraan biaya per hari.
4. Pembaruan **profil selera** dari penilaian (ringkasan topik/sumber yang disukai dan tidak, plus contoh terbaru).
5. API: `GET /digest/:tanggal`, `POST /feedback`; token akses pribadi; validasi zod.
6. Pasang di VPS di belakang Caddy (HTTPS) dengan pm2, plus cron harian:
   - VPS meng-*clone* repo ini sekali memakai **deploy key** read-only (kunci SSH yang hanya boleh membaca repo ini), lalu menjalankan `server/` saja.
   - Rahasia (kunci Claude API, token akses, path database) ada di `server/.env` hanya di VPS, dan di-ignore git. Alamat server di sisi aplikasi disimpan di konfigurasi lokal di luar repo.
   - Skrip `deploy`: `git pull` → `npm ci` di `server/` → `pm2 restart`.

Langkah aplikasi:
7. Tabel `news_digest`, `news_item`, `news_feedback` (dengan antrean kirim), lalu migration.
8. **Spike kecil:** mengambil rekap pada jamnya lewat foreground service yang sudah ada, lalu memasang notifikasi berisi judul teratas + `Penting` · `Biasa` · `Tidak perlu`. Cadangan: notifikasi tanpa isi, rekap diambil saat aplikasi dibuka.
9. Ubin Berita di Beranda → layar daftar dengan ujung "Itu saja untuk hari ini", penilaian per berita, chip alasan, tautan ke artikel asli, arsip 30 hari.
10. Pengiriman penilaian saat ada koneksi; tidak ada data lain yang dikirim.

**Selesai bila:**
- Selama **7 hari** rekap datang pada jamnya (atau gagal dengan jujur: "rekap hari ini belum tersedia").
- Penilaian dari notifikasi tersimpan di HP dan sampai di server, termasuk yang dibuat saat offline.
- Setelah sepekan menilai, kamu merasa rekapnya makin relevan (penilaian subjektifmu, dibahas di muhasabah).
- Biaya AI per hari tercatat dan sesuai perkiraan.
- Tes RSS, penggabungan berita, dan validasi API lulus.

---

## M6 — Tidur, kebiasaan, puasa sunnah

Langkah:
1. **Estimasi tidur** dari kejadian layar nyala/mati (data dari modul usage-monitor); konfirmasi pagi `Benar` · `Ubah`.
2. Deteksi **tidur pagi** (layar mati ≥ 30 menit setelah Subuh, sebelum 11.00).
3. Kebiasaan manual 1 tap (titik/durasi), termasuk **kebiasaan tersamar** yang tidak pernah muncul di notifikasi.
4. Kalender Hijriah (pilih library + koreksi ±1 hari) dan pengingat **puasa Senin/Kamis/Ayyamul Bidh**.

**Selesai bila:**
- Estimasi tidur 5 malam berturut-turut cukup akurat (dikoreksi ≤ 1 kali).
- Kebiasaan tersamar tidak tampil di notifikasi, notifikasi status, maupun layar terkunci.
- Tes logika estimasi tidur dan tanggal Hijriah lulus.

---

## M7 — Jurnal + muhasabah pekanan

Langkah:
1. **Jurnal harian**: satu entri per hari, pemantik opsional, teks Arab RTL.
2. Pengingat setelah Isya: `Tulis jurnal` · `Tunda 1 jam` · `Lewati`.
3. Layar **Muhasabah** pekanan (Senin–Ahad): grid shalat, heatmap Subuh, layar vs pekan lalu dan baseline, tidur, cuplikan jurnal.
4. Refleksi 3 pertanyaan; **niat pekan depan** tampil di Beranda.
5. Pengingat **Ahad setelah Isya**.

**Selesai bila:**
- Satu siklus muhasabah nyata (Ahad malam) selesai dalam ±10 menit.
- Angka di ringkasan cocok dengan catatan harian pekan itu.

---

## M8 — Sampel notif bank, backup, onboarding, rapikan

Langkah:
1. Modul Kotlin **notif-reader**: hanya BSI, wondr by BNI, DANA; simpan mentah di HP; hapus otomatis setelah 90 hari.
2. **Ekspor/impor backup** lewat share sheet + pengingat pekanan.
3. **Onboarding** dengan pengecekan izin dan panduan "Never sleeping apps".
4. Rapikan: Pre-Delivery Checklist ui-ux-pro-max untuk semua layar, mode gelap, ukuran huruf besar.
5. **Dogfooding** (memakai sendiri) 2 pekan penuh; catat gangguan di daftar perbaikan.

**Selesai bila:**
- Sampel notifikasi dari ketiga aplikasi bank mulai terkumpul.
- Backup bisa dipulihkan ke instalasi baru tanpa kehilangan data.
- Ukuran keberhasilan PRD §13 terpenuhi selama 2 pekan dogfooding → **Fase 1 selesai**.

---

## Sesudah Fase 1 (dirinci nanti)

- **Fase 2 · Keuangan**: parser BSI/BNI/DANA dari sampel nyata, deteksi transfer antar akun, antrean "perlu dicek", ringkasan per bulan Hijriah.
- **Fase 3 · Rencana & ilmu**: planner pekan/bulan/tahun (mulai 1 Syawal) dengan target terhubung ke data, catatan kitab.
- **Fase 4 · Buka akses**: server di VPS, login Google, dashboard web, persiapan Play Store.

## Risiko yang dipantau

| Risiko | Kapan diuji | Rencana cadangan |
|---|---|---|
| One UI mematikan service | M1 | Panduan Never sleeping apps; AccessibilityService |
| Tombol notifikasi tidak tertangani saat app tertutup | M1, M4 | Tangani tombol di Kotlin (BroadcastReceiver) |
| Build Android di Windows bermasalah | M0 | EAS Build di cloud |
| Estimasi tidur meleset | M6 | Konfirmasi pagi selalu ada; ubah ambang |
| Awal bulan Hijriah beda dengan Kemenag | M6 | Koreksi ±1 hari manual |
| Lokasi latar belakang boros baterai / dimatikan One UI | M5a | Menumpang foreground service `usage-monitor`; geofence saja tanpa persinggahan otomatis |
| Rekap berita tidak terambil tepat waktu di HP | M5b | Notifikasi tanpa isi + ambil saat aplikasi dibuka; FCM bila perlu |
| Biaya atau kegagalan API AI | M5b | Model kelas Haiku, batasi jumlah artikel per hari; rekap tanpa AI (urutan sumber) sebagai cadangan |
