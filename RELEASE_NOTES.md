# UC CONTROL 2.1.0

Tampilan kerja baru, dua bahasa, preview laser, dan dukungan board grblHAL (UC-200) di samping GRBL Mythos (UC-100).

## Tampilan Kontrol Mesin

- Jendela terbuka **maximized** (taskbar tetap terlihat). Muat di layar 1366×768.
- **3D View jadi area utama** di kiri. Log / Konsol, Macro, dan Editor GCODE ada di panel bawah yang bisa diciutkan.
  Di layar lebar (≥1600 px) kontrol membesar proporsional dan panel Log menempel di bawah kontrol.
- Kolom tengah: DRO, slider Jog/Feed/Tool, **Mesin** (Hard Limit, Homing), **Mode** (Router / Laser),
  **Ganti Tool** (ATC / TLS / TCZ, hanya GRBL Mythos). Kolom kanan: jog, indikator input, Probe Z Zero.
- **Hard Limit / Homing ON** dan **Router / Laser** meminta konfirmasi yang menyebut setting yang berubah.
- **Probe Z Zero** sekali klik: tebal plat diisi sekali (tanpa nilai bawaan), cek sentuh klip sebelum mulai,
  pesan jelas bila probe tidak menyentuh (ALARM:5).
- DRO punya tombol langsung **→ X0 / → Y0 / → Z0 / → A0**. → X0 dan → Y0 menaikkan Z dulu ke tinggi aman bila
  lebih rendah. Menu lama tetap ada di tombol "⋯" dan klik kanan pada angka DRO.
- **TLS** meminta konfirmasi (bisa "Jangan tanya lagi"). Grbl Settings langsung menampilkan tabel setting.
- Tampilan lebih rapi (sudut membulat, oranye hanya untuk yang aktif); kontras mode gelap diperbaiki.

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

- **Bahasa Indonesia** (default) dan **English** — Troubleshooting > Bahasa. Termasuk wizard probe/kalibrasi,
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
- Tombol Esc (Abort) menulis `Reset (Esc)` di log.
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
