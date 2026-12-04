# UC CONTROL 2.1.1

Perbaikan dari pemakaian nyata (lihat RELEASE_NOTES-2.1.1.md):

- Tab **Pemulihan** = info saja (sumber, waktu/penyebab, terhenti di baris N, disarankan K dari salinan G-code
  + alasan, sistem koordinat, modal di baris N). **Muat G-code yang terhenti** hanya memuat file.
- **Mulai dari Baris** umum untuk G-code apa pun, satu job tanpa jeda (Z aman → titik mulai → spindle + spin-up →
  turun feed plunge → baris yang dipilih); info isi baris + panjang segmen.
- **Feed awal 50%** (75/100%) untuk setiap Mulai dari Baris, naik ke 100%; kembali 100% di akhir job.
- Set Zero tanpa konfirmasi saat ada catatan (Urungkan tetap ada); dialog saat app dibuka = info + Tutup.
- Mode aktif di ribbon (Router / Laser) berwarna hijau.

# UC CONTROL 2.1.0

Tampilan kerja baru, dua bahasa, preview laser, dan dukungan board grblHAL (UC-200) di samping GRBL Mythos (UC-100).

## Tampilan Kontrol Mesin

- Jendela terbuka **maximized** (taskbar tetap terlihat). Muat di layar 1366×768 tanpa scroll.
- Tiga kolom: **3D View** (area utama; Log / Konsol, Macro, Editor GCODE di panel bawah yang bisa diciutkan) ·
  **DRO lalu jog pad** (G54 / mm / inch, DRO, jog XY + Z + A, step + Jog Kontinu, indikator input) ·
  **override Jog% / Feed% / Tool%** (horizontal, selalu terlihat) dengan tab **Probe | Mesin | Tool**.
  Di layar lebar (≥1600 px) kolom kontrol membesar proporsional.
- Tab **Mesin**: Hard Limit, Homing, Router / Laser — ON / ganti mode meminta konfirmasi yang menyebut setting yang
  berubah. Tab **Tool**: ATC / TLS / TCZ (hanya GRBL Mythos); TLS meminta konfirmasi (bisa "Jangan tanya lagi").
- DRO punya tombol langsung **→ X0 / → Y0 / → Z0 / → A0**. → X0 dan → Y0 menaikkan Z dulu ke tinggi aman bila
  lebih rendah. Menu "⋯" (juga klik kanan pada angka DRO): item yang sama, plus "Ke posisi home X (G53 X-…)" yang juga
  menaikkan Z dulu.
- Grbl Settings langsung menampilkan tabel setting; tombol **Kalkulator** ($100–$103) membuka bantuan (i) di
  kalkulatornya. Tampilan lebih rapi; kontras mode gelap diperbaiki.

## Panel Probe

- Satu tempat untuk probe, di kolom kanan (bukan dialog — jog tetap bisa dipakai): tab **Z**, **XYZ Pojok** (4 pojok),
  **X Pinggir**, **Y Pinggir**, **Tengah** (lubang / boss, 1–2×, diameter terukur). Wizard probe OpenBuilds dihapus.
- Gambar per tab dengan panah arah yang mengikuti pilihan; hanya isian yang perlu; tebal plat / dinding dan diameter
  endmill **tanpa nilai bawaan** (wajib diisi); ringkasan G-code bisa dibuka.
- Tiap sentuhan: G38.2 cepat → mundur → G38.2 lambat (hasil dari sentuhan lambat). Gerak "geser" memakai G38.3:
  berhenti dan batal bila menyentuh sesuatu.
- Cek sentuh klip sebelum mulai; selain tab Z, jalur rencana digambar di 3D View dan konfirmasi menyebut arah gerak.
- Nol ditetapkan sekali di akhir (G10 L20, hanya sumbu yang diukur). Alarm / error / Hentikan / tidak menyentuh /
  kabel probe lepas (grblHAL `Pn:O`) → **nol tidak berubah**, dialog menjelaskan langkah perbaikan.

## Keandalan (perbaikan bench)

- Dialog "Job sedang berjalan – tutup aplikasi?" **tidak lagi menghentikan job**: Batal = job jalan terus. Bila koneksi
  ke controller hilang, aplikasi mengirim feed hold + soft reset sebelum menutup port.
- "JOB COMPLETE" baru muncul saat semua baris dijawab **dan** mesin Idle (bukan saat baris terakhir terkirim).
- `$#` tidak lagi memunculkan "Probe GAGAL". Dialog Alarm saat E-stop masih ditekan: "Lepas E-stop dulu, baru Clear Alarm".
- Job yang dihentikan sendiri tidak memunculkan "Pekerjaan belum selesai" saat app dibuka lagi.
- Klik di ribbon diabaikan sesaat setelah ribbon berubah (port putus / job mulai) — Hentikan dan E-stop selalu bisa.
- Ekspor Log & Info memberi tahu lokasi file; IP di Troubleshooting disamarkan; log koneksi menyebut "GRBL Mythos".

## GRBL Mythos (UC-100)

- Firmware Mythos dan variannya (3A / 4A / 4A-AS) terdeteksi dan ditampilkan di Troubleshooting.
- Indikator input di halaman utama: X Y Z Y2 PROBE E-STOP; E-stop yang terkunci ditandai gembok.
- `$309=1` (A = Y2, auto-square): kontrol A dikunci dan DRO menulis `A = Y2 (auto-square)`.
- Bantuan setting berbahasa Indonesia di Grbl Settings (ikon i) dengan 4 kalkulator.
- **Cek Ukuran** (Check Size) naik ke tinggi aman, keliling, lalu kembali ke posisi awal.

## grblHAL (UC-200) dan GRBL 1.1 Arduino

- E-STOP grblHAL (`Pn:E`, ALARM:10), status `Alarm:n`, teks alarm/error grblHAL lengkap.
- Grbl Settings memakai nama dan keterangan dari firmware grblHAL sendiri.
- **Ganti tool M6** di grblHAL: job berhenti di M6, kartu "Ganti tool", jog boleh, lalu Lanjutkan Job.
- Chip PROBE menandai kabel probe yang tidak terpasang (`Pn:O`).

## Lainnya

- **Bahasa Indonesia** (default) dan **English** — Troubleshooting > Bahasa. Termasuk Panel Probe, wizard kalibrasi,
  pesan log, dan halaman jog HP.
- **Preview laser** di 3D View: warna mengikuti daya S, gerak G0/S0 tidak digambar. File besar dimuat lebih cepat
  (raster 270 ribu baris: dari ±2,1 s menjadi ±1,3 s).
- **Ekspor Log & Info (.zip)** di Troubleshooting untuk dukungan teknis.
- Halaman jog HP kembali menampilkan status dan DRO (di 2.0.0/2.0.1 diam).
- Fitur OpenBuilds yang tidak dipakai dihapus (Interface, flasher bawaan); flash firmware UC-100 lewat
  flash.urbancreator.id. Installer ±34 MB lebih kecil.

---

# UC CONTROL 2.0.1 — Patch Stabilitas

Rilis ini fokus pada keandalan saat mengirim job ke mesin. Tidak ada fitur baru; perubahan cara aplikasi
dibuka dan ditutup ada di bagian "Perilaku aplikasi".
Sudah diuji di board UC-100 (GRBL Mythos 4A-AS).

## Job berhenti dengan benar

- **Restart / Restart Grbl** kini me-reset controller seketika, termasuk di tengah job. Sebelumnya reset baru
  terjadi setelah sisa job terkirim.
- **Stop, Restart, error, dan ALARM** sekarang benar-benar mengakhiri job. Sisa baris yang belum terkirim
  dibatalkan, dan log menyebut jumlahnya, misalnya `38 baris belum terkirim dibatalkan karena Restart`.
  Sebelumnya sisa job bisa jalan lagi setelah perintah berikutnya, misalnya setelah `$X`.
- Saat **ALARM**, hanya perintah `$` (`$X`, `$H`, `$$`, ...) yang diterima. Gerakan ditolak dengan pesan
  `Mesin ALARM — kirim $X/$H dulu`.
- **Clear Alarm** mengirim `$X` setelah controller siap, dan jawabannya tercatat dengan benar.
- Jawaban di log selalu berlabel perintahnya sendiri. Pesan spontan dari controller (banner, `ALARM:`,
  `[MSG:...]`) tampil tanpa label.

## Deteksi USB putus

- USB yang tercabut terdeteksi; koneksi yang tidak menjawab selama 3 detik (kecuali saat homing) juga
  dianggap putus. Job dihentikan dan bisa dilanjutkan lewat notifikasi 'Pekerjaan belum selesai'.
- Homing yang lama (controller memang diam selama homing) dan E-stop yang ditahan **tidak** dianggap putus.
- Job tidak pernah dilanjutkan otomatis setelah koneksi kembali.

## Konsol lebih jelas

- Setiap perintah yang tidak dikirim selalu disertai alasan di log, misalnya port terputus, controller
  belum siap, mesin ALARM, atau job sedang pause.
- Saat job berjalan atau pause, kotak konsol berwarna abu-abu dengan keterangan apa yang harus dilakukan.
  Tombol Send ikut nonaktif.
- **Jog berhenti selalu dengan jog cancel (0x85)**: tombol jog dilepas, ■ Stop Jog, dan Esc. Spindle / laser / coolant
  tetap menyala, seperti perilaku grbl. Bug lapangan: setelah perintah modal (M3 S…, M8, mm/inch), jog dilepas
  mengirim reset (ALARM:3). Selama mesin Jog, Hentikan juga 0x85; hanya tombol Abort (dan pin reset) yang me-reset.
- **Esc tidak lagi Abort/reset**: Esc = Stop Jog. Saat diam atau saat job, Esc tidak mengirim apa pun.
- serial.log mencatat setiap 0x18 / 0x85 / ! / ~ beserta sumbernya (mis. `[RT 0x85] sumber=jog lepas`); `?` hanya dihitung.
- Label **Homing** dan **Hard Limit** langsung ikut berubah saat `$22` / `$21` diubah dari konsol.

## Perilaku aplikasi

- UC CONTROL **tidak lagi berjalan otomatis** saat Windows login. Entri auto-start dari versi lama dihapus
  saat update.
- **Tidak ada mode tray/latar belakang.** Menutup jendela berarti aplikasi keluar total dan koneksi ke mesin
  ditutup. Bila job sedang berjalan, aplikasi bertanya dulu.
- Membuka ikon UC CONTROL saat aplikasi sudah terbuka akan memunculkan jendela yang ada, bukan membuka
  jendela kedua.
- Data aplikasi kini disimpan di folder `%APPDATA%\UrbanCreatorCONTROL`. Macro, backup setting, shortcut,
  dan data job yang belum selesai dari versi lama **disalin otomatis** saat 2.0.1 pertama kali dibuka.
  Folder lama tidak diubah.

## Perbaikan kecil

- Tombol di title bar tetap bisa diklik saat ada dialog terbuka.
- Tombol tutup (x) pada notifikasi "Pekerjaan belum selesai" bisa diklik di seluruh area pojoknya.
- Setting GRBL Mythos `$309`, `$319`, `$329` tampil dengan nama dan keterangan.
