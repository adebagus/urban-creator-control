# Bench akhir UC CONTROL 2.1.0 — UC-100 (Mythos) + UC-200 (grblHAL)

Installer: `Urban Creator CONTROL-Setup-2.1.0.exe` (build sesudah bench 28 Nov). Centang yang lolos, catat yang gagal
(nomor butir + apa yang terlihat + serial.log / "Ekspor Log & Info"). **Jangan push / tag sebelum semua lolos.**
Bench pertama (28 Nov, UC-100): B1–B12, A4/A5/A7/A8 lolos — tidak diulang kecuali disebut di bawah.

## Urutan bench ulang (wajib)

1. **A1** tutup aplikasi saat job (blocker)
2. **B1** selesai job = Idle
3. **E** Panel Probe — semua tab (bench meja)
4. **C** UC-200
5. Sisanya (B2–B11, L) cepat

## A1. Tutup aplikasi saat job berjalan (BLOCKER bench 28 Nov)

Job panjang (mis. raster laser ±7000 baris, atau router di udara). Saat mesin bergerak:

- [ ] A1.1 Klik X (tutup) → dialog "Job sedang berjalan – tutup aplikasi sekarang?". **Biarkan terbuka ≥ 15 detik.**
      Mesin tetap bergerak, Log tetap bertambah (`ok`), DRO tetap berubah.
- [ ] A1.2 Klik **Batal** → job jalan terus, **tidak ada** "Koneksi ke controller terputus", port tetap COM8.
- [ ] A1.3 Alt+F4 / klik kanan taskbar > Close → dialog yang sama (tidak dua dialog). Batal → job jalan terus.
- [ ] A1.4 Tutup lagi → **Tetap Tutup** → mesin berhenti terkendali (feed hold lalu reset; laser/spindle mati), app keluar,
      serial.log: "sending feed hold (!) then soft reset". Buka app lagi → "Pekerjaan belum selesai" muncul (job terputus).
- [ ] A1.5 Saat Idle: X → langsung keluar tanpa dialog.
- [ ] A1.6 Dialog native lain saat job: Buka G-CODE (dialog file) dibuka lalu dibatalkan, Ekspor Log & Info disimpan
      → job tetap jalan, tidak ada "terputus".
- [ ] A1.7 (opsional) Cabut USB saat job → "terputus" dalam ±3 s; serial.log "Port lost: feed hold (!) + soft reset"
      tertulis sebelum port ditutup.

## B. Perbaikan bench 28 Nov (UC-100)

- [ ] B1 Job pendek di udara: saat baris terakhir **terkirim** mesin masih Run → **belum** ada "JOB COMPLETE"/"SELESAI",
      tombol Jeda/Hentikan masih ada, Jalankan belum aktif. Mesin Idle → baru "JOB COMPLETE" (sekali), Jalankan aktif.
      Hentikan pada jeda itu → tercatat dihentikan (bukan selesai).
- [ ] B2 Ketik `$#` → **tidak ada** "[ PROBE ] Probe GAGAL". Probe Z di Panel Probe → "Probe selesai." tetap muncul.
- [ ] B3 Tekan E-stop (tahan) → dialog Alarm berisi **"Lepas E-stop dulu, baru Clear Alarm."**, tombol Clear Alarm
      nonaktif; lepas E-stop → tombol aktif (tanpa tutup dialog). Alarm berulang tidak menumpuk dialog.
- [ ] B4 Menu ⋯ DRO X: "Ke X0 (koordinat kerja) – Z naik dulu" (sama dengan → X0); "Ke posisi home X (G53 X-4.000)"
      dengan Z di bawah 5 mm → Z naik dulu. Sama untuk Y. Ke A0 mesin bekerja (A bukan Y2).
- [ ] B5 Troubleshooting > Jaringan: `192.168.1.x / fe80:x:x:x` (tidak ada alamat lengkap).
- [ ] B6 Log koneksi: "Firmware terdeteksi: **GRBL Mythos 4A-AS** versi 1.1f …" (UC-200: "grblHAL").
- [ ] B7 Ekspor Log & Info → dialog "Log & Info berhasil disimpan" + lokasi file; "Buka folder" membuka Explorer.
- [ ] B8 Pindai Jaringan: dialog berbahasa Indonesia (English bila bahasa English).
- [ ] B9 Saat port putus / job mulai, ribbon berganti: klik di ribbon dalam 1 detik diabaikan (tombol redup sebentar);
      tombol **Hentikan Job** dan E-stop tetap selalu bisa diklik.
- [ ] B10 Hentikan Job sendiri → tutup/buka app → **tidak** muncul "Pekerjaan belum selesai" (Mulai dari Baris tetap bisa
      dipakai manual). Putus koneksi / alarm / tutup paksa → tetap muncul.
- [ ] B11 Grbl Settings: kolom Utility $100–$103 tombol **Kalkulator** → dialog (i) langsung di bagian Kalkulator;
      $103 kalkulator langkah/derajat. Tidak ada wizard OpenBuilds (GT3) lagi.

## L. Tata letak (3 kolom) dan ribbon baru

- [ ] L1 1366×768: kolom tengah G54/mm/inch → DRO (→ X0 … ⋯) → jog pad → step + Jog Kontinu → indikator, **tanpa scroll**.
- [ ] L2 Kolom kanan: Jog% / Feed% / Tool% (+ Tool S, Coolant) horizontal selalu terlihat, lalu Panel Probe (tanpa tab).
      Label "…mm/min" di samping trek Feed, tidak menumpuk.
- [ ] L3 Ribbon Kontrol Mesin, urutan: … Kontrol | **Mode** (Router / Laser, yang aktif disorot) | **Mesin** (Hard Limit /
      Homing: ikon hijau ON, abu OFF + label ON/OFF) | **Ganti Tool** (ATC / TLS / TCZ — UC-100 saja; UC-200 tidak ada) |
      Wizard (Surfacing) | Tema | E-Stop. Di 1366 semua muat, tanpa label terlipat.
- [ ] L4 Tidak terhubung: Mode / Mesin redup dan tidak bisa diklik, tidak hilang; hubungkan / putus → tombol
      Jalankan / Hentikan tidak bergeser karena grup ini.
- [ ] L5 Konfirmasi tetap: Laser → dialog menyebut $32/$44; Hard Limit / Homing ON → dialog; TLS → dialog "Jangan tanya lagi".
- [ ] L6 Tanpa dropdown (satu klik = satu aksi): Buka G-CODE → dialog (Pilih file… + **File terakhir**, buka satu dari
      daftar); Cek Ukuran → langsung jalan; Tool Mati → M5 + M9; Jalankan (file dengan ganti tool) / Pulihkan Backup /
      Diagnostik → dialog daftar.
- [ ] L7 Tool Nyala: klik = M3 S<Tool S> (kosong: $30). **˅ uji daya** (satu-satunya ˅): 25 / 10 / 5 % → M3 S sesuai $30
      (mis. $30=1000 → S250/S100/S50); 100 % → konfirmasi "spindle akan berputar penuh" dulu. Mode Laser ($32=1): pesan
      "Di mode Laser, GRBL hanya menyalakan laser saat bergerak…", **tidak ada** yang dikirim (cek Log).
- [ ] L8 Troubleshooting: Diagnostik (dialog), Bahasa ID | EN, Tanya dulu TLS (ON/OFF), Cek Ukuran Z aman (Z5 / G53 — G53
      perlu Homing), Jog HP, Shortcut Keyboard, Log Job, Kalibrasi X / Y / Z (/ Servo), Flash UC-100.
- [ ] L9 Ribbon Probe → Panel Probe berkedip oranye. Menu ⋯ DRO "Probe X (panel)" → tab X.
- [ ] L10 Layar lebar (1920): kolom tengah & kanan membesar proporsional, tanpa ruang kosong besar; 3D View ≥ ~850 px;
      mode gelap kontras seperti A5.
- [ ] L11 Jog tetap bisa dipakai saat Panel Probe terbuka. Isian yang tersembunyi → "↓ isian lain".
- [ ] L12 Panel bawah terbuka di Editor GCODE: tombol editor di dalam panel (tidak menimpa status bar).
- [ ] L13 Mode default Router: app baru dibuka / tidak terhubung / sebelum $ terbaca → **Router** disorot (juga setelah putus dari board yang $32=1). Tidak ada $32/$44 di Log tanpa klik + konfirmasi; ubah $32 di tabel Grbl Settings lalu Simpan → dialog konfirmasi dulu.
- [ ] L14 Terhubung, $32=0, buka file laser (M4 atau S berubah, mis. LightBurn) → saran "File ini tampak untuk laser – pindah ke mode Laser?"; **Tidak, tetap** → tidak ada yang dikirim; tombol pindah → dialog konfirmasi $32/$44 biasa. Buka file yang sama lagi → tidak ditanya lagi. $32=1 + file router (M3 S… saja) → saran ke Router. File dibuka sebelum terhubung → saran muncul setelah $ terbaca.

## C. UC-200 — grblHAL BlackPill F401

Jalankan bagian **"C14 — UC-200"** di `test/MANUAL-REGRESSION-CHECKLIST.md` (sambung, `$I`, Grbl Settings, limit,
probe, E-stop + ALARM:10, homing, job, **M6 + kartu Ganti tool + jog + Lanjutkan Job**, `$341=4`, `Pn:O`, ganti board
tanpa restart). Tambahan:

- [ ] C1 Grup Ganti Tool tidak tampil di ribbon; Mode / Mesin normal.
- [ ] C2 → X0 dan Panel Probe tab Z bekerja seperti di UC-100.
- [ ] C3 Cabut kabel probe (`Pn:O`): chip PROBE garis putus-putus; Mulai di Panel Probe → "Kabel probe tidak terpasang",
      tidak ada gerak.
- [ ] C4 E-stop ditekan (`Pn:E`) + alarm → dialog "Lepas E-stop dulu".

## E. Panel Probe — bench meja

Board **tanpa motor** (atau motor dilepas/di udara), klip probe di tangan, plat di meja. Setiap **G38.2** berjalan
sampai klip menyentuh plat — Anda yang menyentuhkan. Tiap sentuhan: **sentuh sebentar lalu lepas** (mesin mundur
"jarak mundur" lalu probe lambat menunggu sentuhan kedua). **Jangan** sentuh selama langkah "geser" (G38.3): sentuhan
di situ sengaja membatalkan probe.

Nilai contoh (Umum bawaan: jarak maks 25, feed cepat 150, lambat 25, mundur 2, tinggi aman 5):

**Cara cek hasil (semua tab):** setelah "Probe selesai", Log menulis `[ PROBE ] ... (G10 L20 P0 …)`. Ketik `$#` → baris
`[PRB:x,y,z:1]` = posisi **mesin** sentuhan lambat terakhir. Kirim `G53 G0 <sumbu><nilai PRB>` untuk sumbu itu → DRO
sumbu itu harus = **kompensasi** di tabel (±0,002). Untuk sumbu lain gunakan catatan PRB dari Log (`[PRB:` di serial.log,
sentuhan lambat = PRB kedua tiap sumbu).

- [ ] E0 Umum: kolom tebal plat / dinding / diameter kosong saat pertama → "wajib diisi", Mulai nonaktif. Cek sentuh:
      Mulai aktif hanya setelah PROBE menyala lalu padam (klip dilepas). Mesin harus Idle.
- [ ] E0a **Koma desimal:** tab Z, tebal plat **9,8** (koma) → Mulai, sentuh 2× → Log
      `G10 L20 P0 Z…` memakai **titik**; `G53 G0 Z<PRB z>` → DRO Z = **9.800**. Ulangi dengan **9.8** (titik) → sama.
      Tab XYZ: dinding **5,1**, endmill **6,35** → kompensasi X di titik sentuh **−8.275** (kiri-depan).
      Isi **1.234,5** → pesan format angka, Mulai nonaktif, tidak ada yang dikirim.
- [ ] E0b Ilustrasi: nomor panah tampak atas = urutan di dialog konfirmasi (XYZ 1–7); tampak samping menunjukkan tebal plat
      dan kedalaman turun sesuai isian; berubah saat pojok / sisi / lubang-boss diganti; terbaca di mode gelap.

### E1 Tab Z (tebal plat 10)

| # | Gerak | Anda |
|---|---|---|
| 1 | Z− cepat (maks 25) | **sentuh**, lepas |
| 2 | Z− lambat (maks 4) | **sentuh**, lepas |

- [ ] Hasil: Z0 = permukaan; kompensasi Z di titik sentuh = **10.000**; akhir Z naik ke **12.000** (tebal + mundur, ≥ 5).

### E2 Tab XYZ Pojok (tebal plat Z 10, dinding X 5, Y 5, endmill 6, geser keluar 10, turun 6)

Ulangi untuk **kiri-depan** dan **kanan-belakang**. Konfirmasi harus menyebut arah sesuai pojok; jalur oranye/kuning
tergambar di 3D View.

| # | Gerak (kiri-depan / kanan-belakang) | Anda |
|---|---|---|
| 1 | Z− cepat | **sentuh**, lepas |
| 2 | Z− lambat | **sentuh**, lepas |
| 3 | geser X− 10 / X+ 10 (G38.3) | **jangan** sentuh |
| 4 | turun Z− 6 (G38.3) | **jangan** sentuh |
| 5 | X+ cepat / X− cepat | **sentuh**, lepas |
| 6 | X+ lambat / X− lambat | **sentuh**, lepas |
| 7 | naik Z 6, kembali ke X awal (G53) | — |
| 8 | geser Y− 10 / Y+ 10 (G38.3) | **jangan** sentuh |
| 9 | turun Z− 6 (G38.3) | **jangan** sentuh |
| 10 | Y+ cepat / Y− cepat | **sentuh**, lepas |
| 11 | Y+ lambat / Y− lambat | **sentuh**, lepas |
| 12 | naik Z 6, kembali ke Y awal, G10, Z ke ≥ 5 | — |

- [ ] Kompensasi di titik sentuh: kiri-depan **X −8.000, Y −8.000, Z 10.000**; kanan-belakang **X +8.000, Y +8.000, Z 10.000**
      (radius 3 + dinding 5). Satu baris G10 di akhir.
- [ ] Gagal di tengah: ulangi kiri-depan, di langkah 3 **sentuh** → dialog "menyentuh sesuatu saat bergeser", **nol tidak
      berubah** (DRO & `$#` G54 sama seperti sebelum Mulai), termasuk Z yang sudah diukur.

### E3 Tab X Pinggir / Y Pinggir (endmill 6, plat samping 0, turun 5)

| # | X− (kiri) | Y+ (belakang) | Anda |
|---|---|---|---|
| 1 | turun Z− 5 (G38.3) | turun Z− 5 (G38.3) | **jangan** sentuh |
| 2 | X+ cepat | Y− cepat | **sentuh**, lepas |
| 3 | X+ lambat | Y− lambat | **sentuh**, lepas |
| 4 | naik Z 5, lalu naik 5 lagi | sama | — |

- [ ] Kompensasi: X− → **X −3.000**; Y+ → **Y +3.000** (radius 3). Hanya sumbu itu yang berubah (Z dan sumbu lain tetap).
- [ ] Plat samping 3 mm: X− → **X −6.000**.

### E4 Tab Tengah (lubang, perkiraan Ø 20, endmill 6, 1×; lalu boss, turun 5)

Lubang:

| # | Gerak | Anda |
|---|---|---|
| 1–2 | X− cepat, X− lambat | **sentuh** tiap kali |
| 3 | kembali ke X awal (G53) | — |
| 4–5 | X+ cepat, X+ lambat | **sentuh** tiap kali |
| 6 | ke tengah X (G53) | — |
| 7–8 | Y− cepat, Y− lambat | **sentuh** |
| 9 | kembali ke Y awal | — |
| 10–11 | Y+ cepat, Y+ lambat | **sentuh** |
| 12 | ke tengah Y, G10 X0 Y0, naik 5 | — |

- [ ] DRO akhir: **X 0.000, Y 0.000** (mesin berhenti di titik tengah). Status panel: "Diameter terukur: X … Y …".
- [ ] Boss: tiap sisi didahului geser keluar + turun (G38.3, **jangan** sentuh), lalu cepat+lambat (**sentuh**), naik. Akhir X0 Y0.
- [ ] 2×: urutan diulang sekali lagi dari tengah hasil pertama.

### E5 Kegagalan

- [ ] E5.1 Klip menempel saat Mulai → "Indikator PROBE menyala sebelum probe dimulai", tidak ada gerak.
- [ ] E5.2 Jangan sentuh di Z− cepat → ALARM:5 → dialog "tidak menyentuh dalam 25 mm" + **Buka Kunci**; nol tidak berubah.
- [ ] E5.3 Klik **Hentikan** di panel saat probe → "dihentikan sebelum selesai", nol tidak berubah.
- [ ] E5.4 Sentuh di langkah geser (G38.3) → dialog "menyentuh sesuatu saat bergeser", nol tidak berubah.
- [ ] E5.5 Mode gelap: panel, tab, gambar terbaca.
- [ ] E5.6 (bench 30 Nov, ALARM:4) Tiap sentuhan: setelah mundur ada **G4 P0.3** di konsol, lalu G38 lambat baru dikirim setelah PROBE padam. Tahan klip menempel setelah sentuhan cepat ~1 s lalu lepas → tunggu, lanjut normal. Tahan terus → setelah ±2 s "Probe masih tersentuh setelah mundur – perbesar Jarak mundur / periksa klip.", **tanpa** ALARM:4, nol tidak berubah.

## J. Jog berhenti = 0x85 (bug lapangan 4 Des, ALARM:3)

- [ ] J1 Tool Nyala (M3 S1000) → jog kontinu X+ → lepas → **Idle**, spindle tetap berputar, tanpa ALARM:3. Ulangi dengan M4, M8, sesudah klik mm/inch, sesudah Tool Mati.
- [ ] J2 Jog bertahap 10 / 100 mm, klik tombol ■ Stop Jog di tengah jalan → Idle. Klik jog baru saat jog berjalan → jog berikutnya mengantre, tanpa alarm.
- [ ] J3 Esc saat jog kontinu → berhenti (0x85), Idle. Esc saat diam / saat job → tidak terjadi apa-apa (log: "tidak ada yang dikirim").
- [ ] J4 Saat jog: Hentikan di ribbon → berhenti tanpa reset. Tombol Abort (tangan merah) → reset (ALARM:3 wajar di sini).
- [ ] J5 serial.log: "[RT 0x85] sumber=jog lepas", "[RT 0x85] sumber=tombol Stop Jog", "[RT 0x18] sumber=tombol Abort"; "?" hanya sebagai "(? xN …)".
- [ ] J6 `tools\bench_jog_cancel.py COM8` (app ditutup): A1–A4 Idle; B (opsional) ALARM.

## U. Usulan UI (Des 2026)

- [ ] U1 Bar tab kanan atas: **Indonesia | English**, yang aktif oranye gelap. Terhubung ke mesin, buka file, ganti
      bahasa → tetap terhubung (status bar), file + isi editor (termasuk suntingan) tetap ada, judul jendela tetap.
- [ ] U2 Kolom tengah 1366×768: tombol jog ±76 px, kolom 0.1/1/10/100 mm + JOG KONTINU di kanan pad, **tanpa scroll**.
      Jog bertahap & kontinu, Stop Jog ■, pilihan langkah tetap berfungsi.
- [ ] U3 Panel Probe satu gambar: Z & X/Y Pinggir tampak samping (angka tidak terbalik untuk sisi +), XYZ Pojok &
      Tengah tampak atas + label kecil (tebal plat / turun / Ø). Nomor langkah = dialog konfirmasi.
- [ ] U4 3D View: tarik kiri putar, tarik kanan/tengah geser, roda zoom ke arah kursor; layar sentuh 1 jari putar,
      2 jari geser/zoom. Atas / Depan / Kanan / Iso; Reset Tampilan = pas ke file (sudut tetap). Tutup & buka app →
      sudut terakhir kembali. Preview laser tetap berwarna, jalur rencana probe tetap tergambar, file raster besar lancar.
- [ ] U5 Buka G-CODE: maks 5 file terakhir, yang sudah dihapus dari disk tidak muncul, satu baris (folder dipotong
      "…" di tengah, path lengkap di tooltip), **Bersihkan daftar**. Dialog tidak melebihi layar 1366×768.

## P. Pemulihan job terputus (Des 2026)

- [ ] P1 Jalankan job, tutup paksa app (Task Manager) / cabut listrik PC di tengah job → buka lagi: tombol
      **Pemulihan** oranye + titik; dialog otomatis sekali: file, waktu, penyebab "mati lampu / crash", terhenti di baris
      N dari M, disarankan mulai K, posisi kerja, sistem koordinat (G54…), modal terakhir. Tutup → buka lagi lewat tombol →
      data sama. Restart app → dialog otomatis tidak muncul lagi, tombol tetap menyala.
- [ ] P2 Cabut USB di tengah job → penyebab "Koneksi terputus"; ALARM (hard limit) → "ALARM"; Hentikan Job → catatan
      ada tapi tombol tidak menyala (redup, bisa dibuka).
- [ ] P3 Catatan hilang hanya lewat **Hapus catatan** (ada konfirmasi) atau job file yang sama selesai sampai JOB COMPLETE.
      Menjalankan file lain sampai selesai → catatan tetap.
- [ ] P4 UC-100 ($22=1): langkah 1 Homing (tombol) → ✓ setelah homing selesai, panel muncul lagi; 2 Probe Z (opsional);
      Lanjut aktif. Mesin $22=0: langkah Probe XYZ pojok yang sama + penjelasan; Lanjut sebelum ✓ → "Saya sudah set nol
      sendiri".
- [ ] P5 Set Zero X di DRO → notifikasi ±10 s "Nol X (G54) diubah — **Urungkan**" → Urungkan → G10 L2 P1 X<lama> di log,
      DRO kembali. Selama ada catatan aktif, Set Zero (tombol / Shift+Enter / shortcut) minta konfirmasi "Ada job terputus…".
- [ ] P6 Dialog Pemulihan: G54 sama → ✅ "Nol kerja masih sama"; ubah G54 → ⚠️ "Nol berubah (X +…)" + **Pulihkan nol dari
      catatan job** (hanya $22=1 dan sudah homing di sesi ini; $22=0 → "Tidak bisa dipulihkan tanpa homing — probe ulang XYZ").
      Troubleshooting → **Riwayat Nol**: 10 terakhir + Pulihkan (aturan sama). Tidak ada tulisan ke G55–G59.
- [ ] P7 Mulai dari Baris (pemulihan): K = ±20 mm jalur sebelum N (pilihan 0/10/20/50, alasannya tertulis); file laser → 0 mm.
      3D View: sebelum K abu-abu, K..N kuning, titik mulai ditandai.
- [ ] P8 Klik Mulai: Z naik → modal (unit/G90/G54/plane/T) → ke atas titik awal → spindle + S → tunggu spin-up (G4 P2 bila
      $394=0) → coolant → **dialog jeda** "Mata pisau di atas titik mulai…". Lanjutkan → turun dengan F plunge (bukan G0)
      → baris K. Batal → M5 + M9 saja, Z tetap di atas, tanpa reset/ALARM, catatan tetap.
- [ ] P9 Feed override 50% saat potong mulai (slider Feed), naik +10%/detik ke 100% setelah lewat baris N; geser slider
      sendiri → otomatis berhenti. Pilihan 75% / 100% di dialog.
- [ ] P10 Dialog Pemulihan, baris **Alasan**: file pendek-pendek → "Mundur ±20,x mm jalur dari baris N → mulai dari awal
      baris K" (K beberapa baris sebelum N); garis panjang (mis. 85 mm) → "Baris N panjang 85 mm → mulai dari awal baris N".
      K tidak pernah sama dengan N kecuali baris N sendiri ≥ 20 mm. File belum dibuka → "Perkiraan 10 baris sebelum…".
- [ ] P11 Mesin tanpa homing ($22=0): tombol **Saya sudah set nol sendiri** → konfirmasi "Nol kerja sudah di-set
      sendiri?" → Ya → langkah ✓ "(nol di-set sendiri)", **Lanjut** aktif tanpa probe.
- [ ] P12 (bench penutup) Job dari **Editor G-code** (ketik/tempel, tanpa file) dan dari **LightBurn** (kirim lewat API),
      matikan app (Task Manager) di tengah job → buka lagi: Sumber "Editor G-code" / "LightBurn"; **Buka file & Mulai dari
      Baris** memuat salinan (jumlah baris sama dengan job), K dari panjang jalur, lanjut memotong di tempat yang benar.
      Job file biasa: file asli dibuka; file asli dihapus/diubah → salinan. Hapus catatan → salinan ikut hilang.
- [ ] P13 Baris "Modal di baris N" = isi file sampai baris N (F/S/M3/M8/T dari file), bukan F0 S0 M5. Urutan mulai
      (dialog Lanjutkan) memulihkan S/M3/M8/T yang sama.
- [ ] P14 Tanpa homing: langkah 1 berisi tiga cara — **Probe XYZ Pojok** / **Probe Tengah + Probe Z** / **Set nol manual
      (jog ke titik lama) + Probe Z** — plus **Saya sudah set nol sendiri**. Cara manual: Set Zero X dan Y → panel muncul
      lagi; Lanjut aktif hanya setelah X, Y dan Z semuanya di-set.

## S. Simulasi 3D View & GRBL Settings (Des 2026)

- [ ] S1 File router & file laser: Simulasi → mata bit berjalan dari awal ke akhir; G0 secepat $110–$112 (tidak merayap).
      1x/2x/5x/10x, **Jeda**/Lanjut, Stop. Putar/zoom saat simulasi, preview laser menyala → tetap jalan. Konsol: tidak
      ada perintah terkirim ke controller. Ganti tema saat simulasi → satu penanda saja. Setelah Stop / selesai: status
      bar kembali "Antrean job: 0" (bukan "Sim Line: N").
- [ ] S2 GRBL Settings (UC-100): tiap setting ber-keterangan punya tombol **Info** di bawah nama parameter (bukan ikon (i)
      di samping $); klik → dialog bantuan (+ kalkulator untuk $100–$103, $110–$113, $2/$3/$23/$44–$46). $16, $44–$46,
      $342–$345 kini ada keterangannya. Bahasa English → teks bantuan English. Mode gelap: kotak kalkulator terbaca.
      $341: "Rentang wajar: 0, 1, 3 (2 ditolak)"; isi 2 → sorotan kuning.
- [ ] S3 UC-200 (grblHAL): setting yang hanya dijelaskan controller ($ES) juga punya **Info** (nama, satuan, rentang,
      pilihan); setting khusus Mythos ($16, $341–$347, $394, $44–$46) tidak memakai teks Mythos.

## D. Penutup

- [ ] D1 Tutup app saat Idle → langsung keluar; port lepas bersih.
- [ ] D2 Semua butir lolos → baru push, tag `v2.1.0`, FREEZE.
