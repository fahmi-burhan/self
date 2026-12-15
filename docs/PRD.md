# PRD — self

> Nama kerja: **self**. Versi dokumen: 0.3 (2026-12-13). Status: **disetujui pemilik**. v0.3 menambah §5.12 Lokasi & tempat dan §5.13 Rekap berita harian.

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
6. **Local-first & privat.** Data tinggal di HP. Sampai Fase 4 tidak ada data yang keluar dari HP, dengan **satu pengecualian sempit**: rekap berita (§5.13) diambil dari VPS pribadi, dan yang dikirim balik hanya penilaian berita. Hal yang sangat pribadi bisa disamarkan dan dikunci.
7. **Review pekanan adalah fitur inti**, bukan tambahan.

## 3. Platform & pengguna

- **Android saja** untuk fitur otomatis (usage access, notification listener). HP uji utama: **Samsung (One UI)**.
- iOS: tidak didukung (API yang dibutuhkan tidak tersedia).
- Web: hanya dashboard baca + input manual, di Fase 4.
- Pengguna Fase 1–3: pemilik saja (APK dipasang langsung, bukan dari Play Store).

## 4. Fase

| Fase | Isi | Server? |
|---|---|---|
| **1. Kendali diri** | Mode observasi, pemantau aplikasi + teguran, kebiasaan (termasuk tersamar), shalat, tidur, muhasabah pekanan, **jurnal harian**, kunci aplikasi, perekam sampel notif bank, ekspor backup, **lokasi & tempat**, **rekap berita harian** | Hanya untuk rekap berita (§5.13) |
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
- "Di masjid" dipilih **manual**. Setelah §5.12 berjalan, aplikasi bisa **menyarankan** masjid bila kamu terdeteksi berada di tempat berjenis masjid; kamu tetap yang mengonfirmasi.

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
7. *(Opsional, bisa dilewati)* Izin **lokasi akurat + lokasi latar belakang** untuk §5.12, dengan penjelasan apa yang dicatat dan bahwa datanya tidak keluar dari HP

Aplikasi menampilkan peringatan di beranda bila salah satu izin dicabut atau service berhenti.

### 5.12 Lokasi & tempat

**Tujuan:** tahu ke mana saja waktu harimu pergi (rumah, masjid, kerja, perjalanan) dan membantu mencatat shalat di masjid. Bentuknya **catatan tempat yang disinggahi beserta durasinya**, bukan jejak rute GPS sepanjang hari.

- **Tempat ditandai sendiri.** Saat berada di suatu tempat, user mengetuk "Tandai tempat ini", lalu memberi nama dan jenis: `masjid` · `rumah` · `kerja` · `lain`. Radius bawaan ±75 m, bisa diubah per tempat. Tempat bisa diubah, digabung, dan dihapus.
- **Persinggahan otomatis.** Diam ≥ 10 menit dalam radius ±100 m tercatat sebagai satu persinggahan (mulai–selesai). Bila titiknya cocok dengan tempat yang ditandai, persinggahan diberi nama tempat itu. Bila tidak, tampil di Catatan sebagai "Tempat baru · beri nama?" (tanpa notifikasi; boleh diabaikan). Waktu di antara persinggahan dihitung sebagai **perjalanan**.
- **Saran masjid untuk shalat.** Bila pada jendela waktu shalat user berada di tempat berjenis masjid, notifikasi shalat langsung menawarkan pilihan masjid sehingga cukup 1 ketukan. Saran tetap harus dikonfirmasi; tidak ada pencatatan shalat otomatis. Bentuk tombol tepatnya dirinci saat implementasi (batas 3 tombol per notifikasi).
- **Tampilan:**
  - Catatan: segmen tempat di garis hari dan persinggahan di linimasa.
  - Muhasabah pekanan: durasi per jenis tempat, waktu perjalanan, dan berapa kali shalat di masjid yang terdeteksi vs yang dicatat.
  - **Tanpa peta.** Memuat peta berarti meminta potongan peta (*tile*) dari server luar sehingga area lokasimu ikut terkirim. Peta bisa ditambah belakangan sebagai pilihan.
- **Retensi:** titik lokasi mentah disimpan **14 hari**, lalu hanya ringkasan persinggahannya yang tersimpan permanen.
- **Privasi** (setara jurnal):
  - Nama tempat dan koordinat tidak tampil di notifikasi, notifikasi status, atau layar terkunci. Notifikasi shalat hanya menyebut "di masjid", tanpa nama masjid.
  - Tidak pernah di-log.
  - Ikut dikunci (§5.10).
  - **Tidak disinkronkan ke server**, termasuk di Fase 4, kecuali dengan izin eksplisit dan enkripsi *end-to-end*.
- **Izin:** butuh lokasi **akurat** dan **latar belakang**. Fitur ini opsional. Bila izinnya ditolak, fitur mati dan jadwal shalat tetap memakai lokasi kasar.
- **Hemat baterai** (dipilih pemilik 2026-12-15, opsi "pembaruan berkala"): tidak memakai GPS terus-menerus dan tanpa geofence. Lokasi menumpang *foreground service* `usage-monitor` (tipe `specialUse|location`):
  - pembaruan tiap 5 menit kualitas BALANCED (Wi-Fi/seluler, ±20–50 m), hanya dicatat bila pindah ≥ 100 m;
  - titik pasif dari lokasi yang diminta aplikasi lain (tanpa biaya baterai tambahan);
  - satu titik saat layar dinyalakan (paling sering 10 menit sekali) dan saat waktu shalat masuk.
- **Celah data:** GPS mati, izin dicabut, atau service mati ditampilkan sebagai "lokasi tidak tercatat", bukan perjalanan.

### 5.13 Rekap berita harian

**Tujuan:** mengganti kebiasaan "cek kabar" di portal berita dan media sosial (yang tanpa ujung) dengan **satu rekap tertutup berisi 5–10 berita penting per hari**. Ini melayani prioritas #1 (mengurangi scroll). Ukurannya: waktu di aplikasi berita/sosmed dibandingkan sebelum fitur ini, dari data §5.2.

**Di server (VPS pribadi):**
1. Penjadwal di proses server (bukan cron) setiap hari setelah **06.00 WIB** mengambil berita dari **RSS** (daftar di `server/src/sources.ts`); bila server sempat mati, rekap dibuat begitu hidup lagi. Bahannya hanya judul dan cuplikan RSS; isi halaman artikel tidak diambil (*scraping*).
2. Berita yang sama dari beberapa sumber digabung.
3. **AI** (model Claude kelas Haiku; model dan biaya dicek saat membangun) menilai pentingnya tiap berita memakai **profil selera** dari penilaian sebelumnya, beserta contoh berita yang pernah dinilai "Penting" dan "Tidak perlu".
4. AI menulis rekap **2–3 kalimat** per berita dengan bahasa sendiri, plus **tautan ke artikel asli** dan nama sumbernya.
5. Hasilnya disimpan sebagai rekap hari itu: 5–10 berita, termasuk **1–2 slot "di luar kebiasaanmu"** (ditandai) agar profil selera tidak makin sempit (*filter bubble*).

**Di aplikasi:**
- **Notifikasi harian pukul 06.30** berisi judul berita teratas dan tombol `Penting` · `Biasa` · `Tidak perlu`. Mengetuk notifikasi membuka layar Berita.
- Pengambilan: alarm 06.30 di modul Kotlin mengambil rekap dari server lalu memasang notifikasi; bila gagal dicoba lagi 3× tiap 20 menit, lalu notifikasi tanpa isi dan rekap diambil saat aplikasi dibuka. Push FCM baru dipertimbangkan bila ini tidak andal. Alamat server dan token diisi di layar Berita dan disimpan di HP.
- **Ubin Berita** di Beranda membuka **layar daftar**. Tidak ada tab baru; menu bawah tetap 5 tab.
- Daftar punya **ujung yang jelas** ("Itu saja untuk hari ini"), tanpa "muat lebih banyak" dan tanpa feed tak berujung. Rekap hari-hari sebelumnya bisa dibuka lagi (30 hari terakhir).
- **Penilaian per berita: `Penting` · `Biasa` · `Tidak perlu`**, ditambah chip alasan opsional (`Topik tidak relevan` · `Sudah tahu` · `Judul memancing`). Penilaian bersifat opsional; berita yang tidak dinilai tidak dianggap apa-apa.
- Rekap dan penilaian disimpan di SQLite HP. Penilaian dikirim ke server saat ada koneksi (antrean, bisa tertunda).

**Data yang keluar dari HP:** hanya ID berita, pilihan penilaian, chip alasan, dan waktunya. Data lain (pemakaian aplikasi, shalat, lokasi, jurnal, keuangan) **tidak** dikirim. Koneksi lewat HTTPS dengan token akses pribadi. Token dan alamat server tidak ditulis ke repo.

**Bukan bagian fitur ini:** komentar, berbagi, membaca artikel penuh di dalam aplikasi (tautan dibuka di browser), atau rekap lebih dari sekali sehari.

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
| Lokasi | **expo-location** (akurasi kasar) untuk jadwal shalat; lokasi akurat + latar belakang + geofence untuk §5.12 (library final dipilih saat milestone: expo-location atau Kotlin di `usage-monitor`) | Jadwal shalat, tempat & persinggahan |
| Kunci | **expo-local-authentication** | Sidik jari / PIN perangkat |
| Native Android | **Expo Module (Kotlin)** buatan sendiri: `usage-monitor` (UsageStatsManager + foreground service), `notif-reader` (NotificationListenerService + whitelist) | Tidak ada library siap pakai yang cukup andal |
| Jadwal shalat | **adhan-js** (parameter Kemenag) | Dihitung offline di HP |
| Kalender Hijriah | Library konversi (ditentukan saat implementasi) + koreksi manual ±1 hari | |
| Tes | **jest-expo** untuk logika murni (sesi, estimasi tidur, periode Hijriah, parser) | |
| Server | Node + Express 5 + better-sqlite3 + zod, VPS pribadi, folder `server/` di repo ini. Dimulai lebih awal untuk rekap berita (§5.13); sync Fase 4 dibangun di atasnya | Sama dengan proyek pemilik yang lain |
| AI (server) | Claude API, model kelas Haiku, hanya di server untuk rekap berita | Kunci API hanya di VPS, tidak pernah di HP atau repo |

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
- `place` — nama, jenis (masjid/rumah/kerja/lain), lintang, bujur, radius
- `location_point` — waktu, lintang, bujur, akurasi (lokal saja, kedaluwarsa 14 hari)
- `place_visit` — tempat (boleh kosong = belum dinamai), mulai, selesai, titik pusat
- `news_digest` — tanggal, waktu diterima
- `news_item` — digest, urutan, judul, rekap, sumber, tautan, slot "di luar kebiasaan" (ya/tidak)
- `news_feedback` — berita, pilihan (penting/biasa/tidak perlu), alasan, status kirim
- Server: `source`, `article` (RSS mentah), `digest`, `digest_item`, `feedback`, `preference_profile`
- Fase 2: `account`, `transaction`, `category`
- Fase 3: `period`, `goal`, `book`, `reading_log`

## 10. Privasi & keamanan

- Notification listener hanya memproses package di whitelist; selain itu langsung diabaikan.
- Sampai Fase 4 tidak ada pengiriman data keluar HP, selain ekspor backup yang dilakukan user sendiri dan **penilaian rekap berita** (§5.13) ke VPS pribadi.
- Kebiasaan tersamar, jurnal, dan **nama tempat/koordinat** tidak pernah tampil di notifikasi atau layar terkunci.
- Riwayat lokasi tidak pernah dikirim ke server mana pun dan tidak pernah di-log.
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
| Pelacakan lokasi boros baterai atau dimatikan One UI | Geofence + pembaruan berdaya rendah, menumpang foreground service yang sudah ada; cek pemakaian baterai di HP |
| Lokasi latar belakang sulit lolos Play Store | Fitur opsional; *prominent disclosure* di Fase 4; bisa dimatikan tanpa mengganggu fitur lain |
| Rekap berita jadi sumber scroll baru | Maksimal 10 berita, daftar berujung, tanpa feed; dipantau lewat waktu di aplikasi berita/sosmed |
| Profil selera membuat berita makin sempit | 1–2 slot "di luar kebiasaanmu" setiap hari |
| Server/AI gagal di pagi hari | Notifikasi tidak dikirim; layar Berita menampilkan "rekap hari ini belum tersedia", tanpa mengulang terus-menerus |

## 13. Ukuran keberhasilan produk

Ini mengukur **aplikasinya**, bukan menilai penggunanya.

- Setelah 4 pekan, pemilik masih memakainya setiap hari.
- Rata-rata input wajib harian ≤ 1 menit.
- Muhasabah pekanan dilakukan ≥ 3 dari 4 pekan.
- Data penggunaan aplikasi tercatat ≥ 95% hari (service tidak mati).
- Waktu hiburan bergerak turun dibanding **baseline 14 hari observasi**.

## 14. Pertanyaan terbuka

Belum ada. Pertanyaan rekap berita (topik, jam kirim, subdomain) dijawab 2026-12-15, lihat §15.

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
| 2026-12-13 | Catat shalat manual: sakelar Berjamaah, Di masjid, Qabliyah, Ba'diyah (nyala = ya, mati = tidak) plus catatan bebas. Ba'diyah tidak ditawarkan untuk Subuh dan Ashar. Tombol notifikasi shalat tetap |
| 2026-12-15 | Shalat boleh dicatat sebelum waktunya masuk (mis. jamak taqdim) asal alasannya ditulis di catatan; tanpa pilihan baru. Isya sore sebelum waktunya tetap dihitung hari itu |
| 2026-12-15 | Notifikasi shalat bisa diketuk: membuka sheet shalat itu di Catatan untuk diubah. Notifikasi waktu shalat dilewati bila shalatnya sudah dicatat |
| 2026-12-15 | Pengingat "Kemarin belum tercatat" pukul 07.00 (bisa dimatikan di Aturan): shalat maktubah dan tidur malam kemarin yang kosong; diam bila lengkap. Di Beranda ada ubin yang sama dengan pilihan Isi / Biarkan. Tidur hari lain bisa diisi dari Catatan |
| 2026-12-15 | Layar dan sheet memberi ruang setinggi keyboard (Android edge-to-edge tidak mengecilkan jendela) |
| 2026-12-15 | Suara notifikasi: bunyi notifikasi bawaan HP + getar (tanpa suara khusus). Pemilik memilih bunyi per jenis dari bunyi bawaan HP lewat Aturan → Suara & getar (membuka pengaturan Android). Status pemantauan tetap senyap |
| 2026-12-13 | Tambah **Lokasi & tempat** (§5.12): catatan tempat yang disinggahi beserta durasinya, bukan jejak rute; tempat ditandai sendiri; tanpa peta; titik mentah 14 hari; tidak pernah ke server; fitur opsional. Geofence yang ditunda (2026-11-28) dihidupkan lagi untuk saran masjid saat shalat, tetap dikonfirmasi user |
| 2026-12-13 | Tambah **Rekap berita harian** (§5.13): server di VPS mengambil RSS, AI memilih 5–10 berita dan menulis rekapnya, termasuk 1–2 slot di luar kebiasaan. Penilaian 3 pilihan (Penting · Biasa · Tidak perlu), bukan bintang 1–5, agar muat di tombol notifikasi |
| 2026-12-13 | Pengecualian prinsip local-first: sebelum Fase 4, satu-satunya data yang keluar HP adalah penilaian rekap berita ke VPS pribadi |
| 2026-12-13 | Urutan: M4 → M5 (shalat) → M5a Lokasi & tempat → M5b Rekap berita → M6–M8. M5 didahulukan dari lokasi karena saran masjid memakai notifikasi shalat |
| 2026-12-15 | Lokasi (§5.12) memakai opsi "pembaruan berkala": tiap 5 menit bila pindah ≥ 100 m (BALANCED) + titik pasif + titik saat layar menyala dan waktu shalat, menumpang service pemantau. Geofence tidak dipakai |
| 2026-12-15 | Topik rekap berita: nasional, yang viral di media sosial, dan internasional dengan sudut sistem pemerintahan dan sistem sosial (geopolitik, negeri-negeri Muslim termasuk Palestina, kebijakan negara besar, keluarga dan moral publik). Sumber awal 18 RSS (Antara, CNN Indonesia, Tempo, detik, kumparan, BBC Indonesia, Republika, CNBC Indonesia, Google Trends ID, VIVA, Al Jazeera, Middle East Eye) |
| 2026-12-15 | Rekap berita dikirim pukul 06.30; model `claude-haiku-5-5` (± $0,10/1 juta token masuk, < 1 sen dolar per hari). Server dipasang di VPS oleh Claude lewat SSH; kunci Claude API diisi pemilik sendiri di `server/.env` |
| 2026-12-15 | Server tetap di folder `server/` di repo ini, bukan repo terpisah: kontrak API (zod) dipakai bersama aplikasi dan server. VPS meng-clone repo dengan deploy key read-only; rahasia hanya di `server/.env` di VPS. Dipisah nanti bila Fase 4 menjadikannya produk multi-user atau visibilitas repo perlu dibedakan |
