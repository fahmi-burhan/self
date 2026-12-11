# PRD — self

> Nama kerja: **self**. Versi dokumen: 0.2 (2026-11-28). Status: **disetujui pemilik**.

## 1. Ringkasan

**self** adalah aplikasi Android untuk **muhasabah harian**. Aplikasi ini mencatat apa yang benar-benar terjadi dalam sehari (ibadah, tidur, penggunaan HP, kebiasaan buruk, keuangan, bacaan) dengan input sesedikit mungkin, lalu membantu pemiliknya merenung, menulis jurnal, dan merencanakan perbaikan.

Aplikasi ini dipakai sendiri dulu. Ke depannya mungkin dibuka untuk orang lain dengan login akun Google.

### Prioritas (urutan dari pemilik)

1. **Mengurangi scroll dan kebiasaan buruk** ← inti Fase 1
2. **Shalat di masjid berjamaah**
3. **Kontrol keuangan** (pelengkap)

## 2. Prinsip desain

Setiap fitur harus lolos semua prinsip ini. Fitur yang tidak lolos ditunda atau dibuang.

1. **Muhasabah, bukan gamifikasi.** Tidak ada skor, nilai, leaderboard, lencana, atau streak yang "putus". Angka ditampilkan apa adanya, tanpa vonis warna merah/hijau.
2. **Input wajib harian ≤ 1 menit total.** Otomatis dulu (sistem menebak), user cukup mengonfirmasi atau mengoreksi. Jurnal tidak dihitung karena sifatnya opsional.
3. **Catat dari notifikasi.** Sebisa mungkin pencatatan dilakukan lewat tombol aksi di notifikasi, tanpa membuka aplikasi.
4. **Pemaaf.** Data bisa diisi mundur. Hari yang kosong ditampilkan sebagai "tidak tercatat", bukan "gagal".
5. **Setiap data terhubung ke tujuan.** Kalau tidak ada keputusan yang berubah karena sebuah angka, angka itu tidak dicatat.
6. **Local-first & privat.** Data tinggal di HP. Sampai Fase 4 tidak ada data yang keluar dari HP. Hal yang sangat pribadi bisa disamarkan dan dikunci.
7. **Review pekanan adalah fitur inti**, bukan tambahan.

## 3. Platform & pengguna

- **Android saja** untuk fitur otomatis (usage access, notification listener). HP uji utama: **Samsung (One UI)**.
- iOS: tidak didukung (API yang dibutuhkan tidak tersedia).
- Web: hanya dashboard baca + input manual, di Fase 4.
- Pengguna Fase 1–3: pemilik saja (APK dipasang langsung, bukan dari Play Store).

## 4. Fase

| Fase | Isi | Server? |
|---|---|---|
| **1. Kendali diri** | Mode observasi, pemantau aplikasi + teguran, kebiasaan (termasuk tersamar), shalat, tidur, muhasabah pekanan, **jurnal harian**, kunci aplikasi, perekam sampel notif bank, ekspor backup | Tidak |
| **2. Keuangan** | Parser notifikasi BSI/BNI/DANA, input manual, kategori, ringkasan bulanan | Tidak |
| **3. Rencana & ilmu** | Planner pekan/bulan/tahun/multi-tahun berbasis kalender Hijriah, catatan bacaan kitab | Tidak |
| **4. Buka akses** | Server sync di VPS, login Google, dashboard web, multi-user | Ya |

---

## 5. Fase 1 — Kendali diri

### 5.1 Mode observasi (2 pekan pertama)

Selama **14 hari pertama**, aplikasi **hanya mencatat** tanpa teguran apa pun. Tujuannya mendapatkan *baseline* (angka awal) yang jujur tentang kebiasaan sebelum ada intervensi.

- Pengingat shalat, konfirmasi tidur, dan jurnal tetap aktif. Yang dimatikan hanya teguran aplikasi.
- Beranda menampilkan *"Mode observasi · hari 9 dari 14"*.
- Di akhir hari ke-14: ringkasan baseline, lalu user mengaktifkan teguran (bisa juga mengubah batas lebih dulu).
- Baseline disimpan dan menjadi pembanding tetap di muhasabah dan planner.

### 5.2 Pemantau aplikasi & teguran (prioritas #1)

**Aplikasi awal:** YouTube dan Facebook, keduanya dengan mode **tanya niat**. Aplikasi lain bisa ditambahkan kapan saja.

| Mode | Perilaku |
|---|---|
| **Tanya niat** (default) | Setelah **5 menit** sesi berjalan, muncul notif *"YouTube untuk apa?"* → `Belajar` · `Hiburan` · `Lainnya`. Selama belum dijawab, pertanyaan diulang tiap 5 menit. Bila dijawab **Hiburan**, teguran muncul setiap 5 menit berikutnya. Bila **Belajar/Lainnya**, tidak ada teguran lanjutan di sesi itu. Sesi yang tidak dijawab bisa dilabeli belakangan |
| **Selalu hiburan** | Langsung dihitung hiburan; teguran setelah 5 menit dan tiap 5 menit berikutnya |
| **Hanya dicatat** | Dicatat tanpa notif apa pun |

- **Batas sesi default: 5 menit** untuk semua aplikasi, bisa diubah per aplikasi.
- **Batas harian**: opsional, tidak aktif secara default.
- **Sesi** adalah rentang waktu sebuah aplikasi berada di layar depan. Jeda kurang dari 2 menit tetap dihitung sebagai sesi yang sama.

**Teguran:**
> *"Sudah 10 menit hiburan di YouTube. Lanjut atau berhenti?"*
> `Berhenti` (kembali ke home screen) · `5 menit lagi` · `Ternyata belajar`

Teguran bersifat **pengingat, bukan pemblokiran paksa** (lihat §11).

**Notifikasi status (persistent).** Pemantauan membutuhkan *foreground service* (service yang berjalan terus dengan notifikasi tetap). Notifikasi itu sekalian dipakai untuk informasi: *"Hiburan hari ini: 29 mnt · Maghrib 17.54"*.

### 5.3 Kebiasaan (baik, buruk, netral)

Kebiasaan bisa berasal dari tiga sumber:

- **Otomatis dari aplikasi**: waktu hiburan dari §5.2.
- **Turunan dari data lain**: contohnya **tidur pagi**, yaitu segmen tidur yang dimulai setelah waktu Subuh dan sebelum pukul 11.00, terdeteksi dari §5.5 lalu dikonfirmasi.
- **Manual 1 tap**: daftar yang ditentukan user, misalnya Dhuha, Tahajjud, tilawah, puasa sunnah, atau kebiasaan buruk lain. Sebagian berupa titik waktu (cukup jam), sebagian berupa durasi (mulai–selesai, bisa lewat timer).

**Kebiasaan tersamar (untuk hal yang sangat pribadi).** User bisa memberi kebiasaan **nama samaran** (misalnya "Kebiasaan A") dengan ikon netral. Nama aslinya opsional dan hanya terlihat setelah membuka kunci.
- Tidak pernah muncul di notifikasi, notifikasi status, atau pratinjau layar terkunci.
- Di ringkasan hanya tampil dengan nama samaran.
- Dicatat manual (tanpa deteksi otomatis).

Puasa sunnah: pengingat malam sebelumnya (Senin/Kamis, Ayyamul Bidh berdasarkan kalender Hijriah) dengan tombol `Niat puasa` · `Tidak`.

### 5.4 Shalat (prioritas #2)

- **Jadwal otomatis** dihitung di HP dari **lokasi saat ini** (izin lokasi kasar/*coarse*). Lokasi diperbarui saat aplikasi mendeteksi perpindahan kota (misalnya safar), dan disimpan agar jadwal tetap bisa dihitung offline. Parameter **Kemenag** (Subuh 20°, Isya 18°) dengan koreksi menit manual.
- **Pencatatan dari notifikasi, dua langkah:**
  1. Saat waktu masuk (atau beberapa menit setelahnya, bisa diatur): *"Dzuhur 11.42"* → `Sudah shalat` · `Ingatkan 15 mnt`
  2. Setelah `Sudah shalat`, notifikasi berganti: `Masjid · Jamaah` · `Jamaah (bukan masjid)` · `Sendiri`
- Jam shalat diambil dari waktu tombol ditekan, dan bisa dikoreksi.
- **Qabliyah/ba'diyah** dan catatan lain diisi di aplikasi (opsional, bisa belakangan).
- "Di masjid" **manual** (geofence ditunda).

### 5.5 Tidur & bangun

Jam tangan dilepas saat tidur, jadi data wearable tidak dipakai.

- **Estimasi**: celah layar mati terpanjang antara 20.00–12.00 menjadi kandidat tidur malam. Celah ≥ 30 menit setelah Subuh menjadi kandidat tidur pagi.
- **Konfirmasi pagi**: notifikasi saat HP pertama kali dibuka setelah Subuh: *"Tidur 22.48 – 03.58?"* → `Benar` · `Ubah`.
- Data ini dipakai juga untuk mendeteksi **tidur pagi** (§5.3).

### 5.6 Jurnal harian

Tempat menulis bebas setiap hari. Sifatnya **opsional**: tidak ada pengingat yang mendesak dan tidak ada penanda "hari ini belum menulis".

- **Satu entri per hari** (bisa diedit, bisa diisi mundur), teks bebas tanpa batas panjang. Mendukung teks Arab (RTL) di dalam paragraf.
- **Pemantik opsional** yang bisa diganti atau disembunyikan, misalnya "Apa yang terjadi hari ini?", "Apa yang membuatmu lalai?", "Satu faedah hari ini".
- **Pengingat lembut** setelah Isya (jam bisa diatur atau dimatikan): `Tulis jurnal` · `Tunda 1 jam` · `Lewati`.
- Di layar Catatan, jurnal tampil di atas linimasa hari itu, sehingga data dan cerita hari itu terbaca bersama.
- **Muhasabah pekanan** menampilkan cuplikan jurnal pekan itu sebagai bahan refleksi.
- Jurnal termasuk data yang ikut dikunci (§5.10).

### 5.7 Muhasabah pekanan

**Pekan berjalan Senin–Ahad.** Muhasabah dilakukan **Ahad malam setelah Isya** (jam bisa diatur), dengan pengingat notifikasi.

**Isi ringkasan** (angka netral, dibandingkan dengan pekan lalu dan baseline, tanpa vonis):
- Waktu per aplikasi dan per niat (hiburan/belajar), sesi terpanjang, jam paling rawan scroll
- Shalat: jumlah per waktu × (masjid-jamaah / jamaah / sendiri / tidak tercatat)
- Tidur: rata-rata jam tidur dan bangun, jumlah tidur pagi
- Kebiasaan manual yang tercatat (yang tersamar tampil dengan nama samaran)
- Cuplikan jurnal pekan itu

**Tiga pertanyaan refleksi** (teks bebas, boleh dilewati):
1. Apa yang patut disyukuri pekan ini?
2. Apa yang perlu diperbaiki?
3. **Satu niat** untuk pekan depan. Niat ini ditampilkan di beranda sepanjang pekan, dan di Fase 3 menjadi bahan planner.

Ada juga **review harian ringan** (opsional, ≤ 1 menit): melabeli sesi yang belum diberi niat dan mengisi yang terlewat.

### 5.8 Perekam sampel notifikasi keuangan

Notification listener aktif **hanya untuk aplikasi di whitelist** (awal: BSI, BNI/wondr, DANA). Notifikasi dari aplikasi lain diabaikan saat itu juga dan tidak disimpan.

Di Fase 1, notifikasi dari ketiga aplikasi itu **hanya disimpan mentah di HP** sebagai bahan pembuatan parser di Fase 2. Sampel bisa dihapus kapan saja dan otomatis terhapus setelah 90 hari.

### 5.9 Backup

Karena data hanya ada di HP: **ekspor/impor file backup** (satu berkas) ke penyimpanan HP atau Google Drive lewat share sheet Android, plus pengingat backup pekanan.

### 5.10 Kunci aplikasi

**Aktif sejak awal** (bisa dimatikan di Aturan): kunci dengan **sidik jari / PIN perangkat** (biometrik Android) saat membuka aplikasi. Pratinjau aplikasi di layar *recent apps* disamarkan saat kunci aktif.

### 5.11 Onboarding (khusus Samsung/One UI)

Panduan langkah demi langkah dengan pengecekan status:
1. Izin **Usage access**
2. Izin **Notification access** (beserta penjelasan bahwa hanya aplikasi whitelist yang dibaca)
3. Izin **notifikasi**
4. Izin **lokasi kasar** untuk jadwal shalat
5. Battery → Background usage limits → masukkan *self* ke **Never sleeping apps**
6. Pengenalan mode observasi 2 pekan

Aplikasi menampilkan peringatan di beranda bila salah satu izin dicabut atau service berhenti.

---

## 6. Fase 2 — Keuangan

- **Parser** untuk BSI, BNI/wondr, dan DANA berdasarkan sampel nyata dari §5.8. Parser diuji dengan *fixture* (contoh data uji) dari sampel tersebut.
- **Deteksi transfer antar akun sendiri** (misalnya top-up DANA dari BSI) agar tidak terhitung dua kali.
- Transaksi hasil parser masuk dengan status **"perlu dicek"** sampai dikonfirmasi user (1 tap, kategori ditebak).
- **Input manual** untuk tunai, dengan catatan.
- Kategori sederhana dan **ringkasan bulanan** per bulan Hijriah (§7.1).
- Gmail **ditunda** (scope `gmail.readonly` termasuk restricted scope dan butuh security assessment bila publik).

## 7. Fase 3 — Rencana & ilmu

### 7.1 Planner

- Periode: **pekan (Senin–Ahad), bulan, tahun, multi-tahun**.
- **Kalender Hijriah**:
  - **Tahun pribadi dimulai 1 Syawal (Idul Fitri)** dan berakhir di akhir Ramadhan. Contoh: tahun 1447/1448 = 1 Syawal 1447 – 29/30 Ramadhan 1448.
  - **Bulan = bulan Hijriah** (Syawal sebagai bulan ke-1 tahun pribadi).
  - Awal bulan dihitung otomatis, dengan **koreksi ±1 hari** untuk menyesuaikan hasil sidang isbat Kemenag.
- Periode yang sudah berjalan **dikunci** agar perbandingan tetap valid. Perubahan berlaku mulai periode berikutnya.
- **Target terhubung ke metrik**, contohnya:
  - "Subuh di masjid berjamaah ≥ 20× bulan ini" → dari data shalat
  - "Hiburan ≤ 30 mnt/hari rata-rata" → dari pemantau aplikasi
  - "Selesai *Al-Arba'in an-Nawawiyah*" → dari catatan bacaan
  - "Menabung Rp X bulan ini" → dari keuangan
  - Target kualitatif tanpa metrik juga boleh, dinilai sendiri di akhir periode.
- Progres ditampilkan sebagai **rencana vs kenyataan** (misalnya "11 dari 20"), tanpa nilai atau warna vonis.
- **Ringkasan akhir periode**: rencana vs kenyataan, ditambah refleksi. Ringkasan akhir tahun jatuh menjelang Idul Fitri, sehingga bisa menjadi muhasabah tahunan di akhir Ramadhan.

### 7.2 Keilmuan (kitab & buku)

- **Input manual**, mendukung **teks Arab (RTL)**: judul, pengarang, jumlah jilid.
- Progres per **jilid / bab / halaman / nomor hadits**.
- Sesi baca: timer atau catat durasi belakangan.
- **Faedah/catatan** per sesi. Faedah juga bisa ditulis dari jurnal.

## 8. Fase 4 — Buka akses

- Server sync di **VPS pribadi** (Node + Express 5 + better-sqlite3 + zod, di belakang Caddy, dijalankan pm2, dengan backup).
- **Login Google**, hanya profil dasar (tanpa scope Gmail).
- Dashboard web: baca ringkasan + input manual.
- Notifikasi mentah **tidak pernah** dikirim ke server; yang disinkronkan hanya data hasil olahan. Jurnal dan kebiasaan tersamar disinkronkan hanya bila user mengizinkan (pertimbangkan enkripsi end-to-end).
- Persiapan Play Store: *prominent disclosure* (penjelasan jelas sebelum minta izin) untuk usage access, notification listener, dan lokasi; deklarasi foreground service; kebijakan privasi (UU PDP).

---

## 9. Stack teknis

| Bagian | Pilihan | Alasan |
|---|---|---|
| Aplikasi | **Expo (React Native) + TypeScript**, Expo Router | Basis pemilik JS/TS; satu bahasa untuk app, web, dan server |
| Build | **Development build** (`npx expo run:android`), bukan Expo Go | Modul native tidak bisa jalan di Expo Go |
| UI | **NativeWind** (Tailwind untuk React Native), gaya **Minimalism + Ubin** | Pemilik sudah terbiasa Tailwind; arah UI dari skill ui-ux-pro-max |
| DB di HP | **expo-sqlite** + **Drizzle ORM** (migration + tipe) | SQLite bawaan Android; skema bisa dipakai ulang di server |
| Notifikasi | **expo-notifications** (notifikasi lokal + kategori tombol aksi) | Tanpa server |
| Lokasi | **expo-location** (akurasi kasar) | Jadwal shalat |
| Kunci | **expo-local-authentication** | Sidik jari / PIN perangkat |
| Native Android | **Expo Module (Kotlin)** buatan sendiri: `usage-monitor` (UsageStatsManager + foreground service), `notif-reader` (NotificationListenerService + whitelist) | Tidak ada library siap pakai yang cukup andal |
| Jadwal shalat | **adhan-js** (parameter Kemenag) | Dihitung offline di HP |
| Kalender Hijriah | Library konversi (ditentukan saat implementasi) + koreksi manual ±1 hari | |
| Tes | **jest-expo** untuk logika murni (sesi, estimasi tidur, periode Hijriah, parser) | |
| Server (Fase 4) | Node + Express 5 + better-sqlite3 + zod, VPS pribadi | Sama dengan proyek pemilik yang lain |

**Konvensi data untuk persiapan sync:** semua tabel memakai ID UUID, kolom `created_at`/`updated_at`, dan *soft delete* (`deleted_at`), sejak Fase 1.

### Model data (konseptual)

- `setting` — lokasi terakhir, parameter shalat, jadwal muhasabah, koreksi Hijriah, tanggal mulai observasi, kunci aplikasi
- `app_rule` — package, mode (niat / hiburan / catat), batas sesi, batas harian
- `usage_session` — package, mulai, selesai, label niat
- `habit` — nama, nama samaran, tersamar (ya/tidak), jenis (baik/buruk/netral), bentuk (titik/durasi), sumber (otomatis/turunan/manual)
- `habit_log` — habit, mulai, selesai, catatan
- `prayer_log` — tanggal, waktu shalat, jam, tempat (masjid/lain), jamaah (ya/tidak), qabliyah, ba'diyah, catatan
- `sleep_log` — mulai, selesai, jenis (malam/pagi/siang), sumber (estimasi/terkonfirmasi/manual)
- `journal` — tanggal, isi, pemantik yang dipakai
- `reflection` — pekan, syukur, perbaikan, niat
- `baseline` — ringkasan 14 hari observasi
- `notif_sample` — package, waktu, judul, teks (lokal saja, kedaluwarsa 90 hari)
- Fase 2: `account`, `transaction`, `category`
- Fase 3: `period`, `goal`, `book`, `reading_log`

## 10. Privasi & keamanan

- Notification listener hanya memproses package di whitelist; selain itu langsung diabaikan.
- Sampai Fase 4 tidak ada pengiriman data keluar HP (selain ekspor backup yang dilakukan user sendiri).
- Kebiasaan tersamar dan jurnal tidak pernah tampil di notifikasi atau layar terkunci.
- Kunci aplikasi opsional dengan biometrik.
- Data ibadah, jurnal, dan keuangan tidak pernah ditampilkan ke orang lain dan tidak ada fitur berbagi.
- Fase 4: HTTPS, data per user terisolasi, user bisa menghapus akun beserta datanya.

## 11. Bukan tujuan (non-goals)

- Skor, peringkat, lencana, atau streak yang menghukum.
- **Pemblokiran paksa** aplikasi (cukup teguran + tombol kembali ke home screen).
- Deteksi otomatis judul buku yang dibaca.
- Membaca Gmail (minimal sampai setelah Fase 4).
- Dukungan iOS.

## 12. Risiko & mitigasi

| Risiko | Mitigasi |
|---|---|
| One UI menidurkan service → data bolong tanpa disadari | Onboarding "Never sleeping apps", detektor celah data, peringatan di beranda |
| Beban input membuat user berhenti | Batas ≤ 1 menit/hari, catat dari notifikasi, isi mundur, jurnal opsional |
| Teguran tiap 5 menit terasa mengganggu (notification fatigue) | Hanya untuk sesi berlabel hiburan, batas bisa diubah per aplikasi, dievaluasi di muhasabah |
| Data pribadi terlihat orang lain | Kebiasaan tersamar, kunci aplikasi, tidak tampil di notifikasi |
| Awal bulan Hijriah berbeda dari ketetapan Kemenag | Koreksi ±1 hari manual |
| Format notif bank berubah | Parser diuji dengan fixture; transaksi yang gagal diparse masuk antrean "perlu dicek" |
| Data hilang karena hanya di HP | Ekspor backup + pengingat pekanan (Fase 1), sync server (Fase 4) |
| Pemula di mobile/native | Modul native kecil dan terisolasi, diuji di HP asli per langkah |

## 13. Ukuran keberhasilan produk

Ini mengukur **aplikasinya**, bukan menilai penggunanya.

- Setelah 4 pekan, pemilik masih memakainya setiap hari.
- Rata-rata input wajib harian ≤ 1 menit.
- Muhasabah pekanan dilakukan ≥ 3 dari 4 pekan.
- Data penggunaan aplikasi tercatat ≥ 95% hari (service tidak mati).
- Waktu hiburan bergerak turun dibanding **baseline 14 hari observasi**.

## 14. Pertanyaan terbuka

Belum ada. Semua pertanyaan gelombang pertama dan kedua sudah dijawab (lihat §15).

## 15. Log keputusan

| Tanggal | Keputusan |
|---|---|
| 2026-11-28 | Murni muhasabah: tanpa skor dan leaderboard |
| 2026-11-28 | Prioritas: kurangi scroll → shalat berjamaah di masjid → keuangan |
| 2026-11-28 | "Kirim notif" = aplikasi mengirim pengingat/teguran (fitur utama) |
| 2026-11-28 | YouTube/Facebook diberi label niat per sesi; kebiasaan buruk bisa non-aplikasi |
| 2026-11-28 | "Di masjid" manual setelah "Sudah shalat"; geofence ditunda |
| 2026-11-28 | Buku Arab tanpa ISBN → input manual, RTL |
| 2026-11-28 | Bank awal: BSI, BNI, DANA; Gmail ditunda |
| 2026-11-28 | Bisa isi mundur; periode yang berjalan dikunci |
| 2026-11-28 | Stack: Expo + TypeScript + expo-sqlite (local-first); server Fase 4 di VPS pribadi |
| 2026-11-28 | Tidur diestimasi dari HP (jam tangan dilepas saat tidur) |
| 2026-11-28 | Batas sesi default 5 menit; aplikasi awal hanya YouTube dan Facebook |
| 2026-11-28 | Kebiasaan buruk pribadi dicatat dengan nama samaran |
| 2026-11-28 | Muhasabah Ahad malam; pekan Senin–Ahad |
| 2026-11-28 | Lokasi jadwal shalat dari posisi saat ini |
| 2026-11-28 | 2 pekan pertama mode observasi (tanpa teguran) untuk baseline |
| 2026-11-28 | Tahun pribadi Hijriah mulai 1 Syawal; bulan = bulan Hijriah |
| 2026-11-28 | Tambah fitur jurnal harian (opsional) di Fase 1 |
| 2026-11-28 | Arah UI: Minimalism (skill ui-ux-pro-max), palet "biru subuh" (gaya final masih dibandingkan dengan opsi lain) |
| 2026-11-28 | Pengingat muhasabah Ahad setelah Isya |
| 2026-11-28 | Pengingat jurnal setelah Isya, dengan tombol tunda |
| 2026-11-28 | Kunci sidik jari aktif sejak awal |
| 2026-11-28 | Teguran hiburan tetap tiap 5 menit, jarak tidak diperpanjang |
| 2026-11-28 | PRD v0.2 disetujui pemilik |
| 2026-11-28 | Gaya final: Minimalism + unsur Ubin (menu bawah ikon saja, ubin bento di Beranda, garis hari, heatmap). Tanpa streak; prinsip §2.1 tetap |
| 2026-12-10 | HP pemilik memakai build rilis bertanda tangan kunci pribadi (tanpa laptop); kebiasaan bisa ditambah, diubah, diurutkan, dan dihapus dari Aturan |
| 2026-12-11 | Shalat: tempat (masjid/bukan) dan cara (jamaah/sendiri) dicatat terpisah. Notifikasi: Sudah shalat → Masjid · jamaah / Masjid · sendiri / Bukan masjid → (Berjamaah / Sendiri) |
| 2026-12-11 | Shalat hari sebelumnya bisa dicatat dari Catatan; Isya boleh dicatat lewat tengah malam dan ditawarkan di Beranda sampai Subuh |
| 2026-12-11 | Sesi aplikasi yang sama dengan jeda ≤ 3 menit (pindah aplikasi sebentar, layar mati sebentar) dianggap satu sesi; niat dan teguran berlanjut, jeda ikut terhitung |
| 2026-12-11 | Sesi aplikasi yang masih berjalan atau sedang jeda langsung tampil di Beranda (total) dan linimasa Catatan sebagai "masih berjalan"; tersimpan ke database setelah aplikasinya ditutup > 3 menit |
| 2026-12-11 | Pertanyaan niat (mode Tanya niat) diulang tiap kelipatan batas selama belum dijawab, memperbarui notifikasi yang sama. Bila Hiburan dijawab terlambat, teguran pertama datang di kelipatan batas berikutnya (tidak beruntun) |
