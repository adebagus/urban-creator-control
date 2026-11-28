# Bench akhir UC CONTROL 2.1.0 — UC-100 (Mythos) + UC-200 (grblHAL)

Jalankan berurutan dengan installer `Urban Creator CONTROL-Setup-2.1.0.exe`. Centang yang lolos, catat yang gagal
(nomor butir + apa yang terlihat + serial.log / "Ekspor Log & Info"). **Jangan push / tag sebelum semua lolos.**
Rincian per fitur ada di `test/MANUAL-REGRESSION-CHECKLIST.md` (bagian yang disebut di tiap butir).

## A. Instal & aplikasi (tanpa board)

- [ ] A1 Pasang 2.1.0 di atas 2.0.1: macro, backup setting, dan shortcut tetap ada.
- [ ] A2 File `.obc` tidak lagi terasosiasi ke UC CONTROL (klik kanan file .obc > Open with).
- [ ] A3 App terbuka **maximized**, taskbar terlihat; tombol maximize/restore di title bar bekerja; tutup = keluar
      total (Task Manager: tidak ada proses tersisa); buka dua kali = satu jendela.
- [ ] A4 Troubleshooting > Bahasa: English → seluruh jendela English (ribbon, DRO, dialog, log); kembali ke Indonesia.
- [ ] A5 Mode Gelap: tombol nonaktif tampak redup, tombol aktif terang (bandingkan dengan mode terang).
- [ ] A6 Panel bawah: klik tab Log → panel terbuka; "Ciutkan panel" → tertutup; status diingat setelah restart app.
- [ ] A7 Buka file G-code router → preview normal; buka raster LightBurn → **Preview Laser** (C13 di checklist).
- [ ] A8 Troubleshooting > Ekspor Log & Info → zip tersimpan (info.txt, firmware.txt, settings.txt, serial.log).

## B. UC-100 — GRBL Mythos 4A-AS (COM8)

- [ ] B1 Hubungkan: Troubleshooting > Firmware "GRBL Mythos 1.1f · 4A-AS (build …)". Grup **Ganti Tool** (ATC/TLS/TCZ)
      tampil di kolom tengah di bawah MODE.
- [ ] B2 Indikator: tekan limit X/Y/Z/Y2 → chip merah; probe → PROBE kuning; E-stop → E-STOP merah, lepas → gembok
      sampai `$X`/`$H`. (C11)
- [ ] B3 `$309=1`: A+/A−/setzero A/→ A0/⋯ A nonaktif (redup di kedua tema), DRO "A = Y2 (auto-square)". Ubah `$309`
      → catatan "Restart controller" sampai reset. (C7)
- [ ] B4 Mesin: Homing OFF→ON minta konfirmasi; Batal = tidak berubah; Ya = `$22=1`, tombol ON. Hard Limit sama.
      OFF langsung. Router ↔ Laser: konfirmasi menyebut `$32`/`$44`; tombol mode ikut `$$`.
- [ ] B5 DRO → X0 dengan Z di bawah 5 mm: Z naik ke Z5 dulu, lalu X0; Z tidak turun. Z di atas 5: langsung X0.
      → Y0 sama. → Z0 langsung. Stop Jog di tengah gerak → berhenti. Kecepatan ikut slider Jog.
- [ ] B6 Klik kanan angka DRO / tombol ⋯ → menu lama (Ke X0 mesin, Wizard Probe) masih bekerja.
- [ ] B7 **Probe Z Zero** (plat + klip): pertama kali minta tebal plat (kosong, Simpan nonaktif sampai diisi);
      cek sentuh → Mulai aktif; probe turun, Z = tebal plat, naik 5 mm. Ulangi tanpa plat (gagal) → ALARM:5, pesan
      Indonesia, Z kerja tidak berubah, Buka Kunci memulihkan.
- [ ] B8 TLS: dialog konfirmasi; "Jangan tanya lagi" → klik berikutnya langsung; Wizard & Alat > "Tanya dulu sebelum
      TLS" mengaktifkan lagi. `$#` menampilkan `[TLS:…]` sesuai posisi saat klik.
- [ ] B9 Cek Ukuran: naik ke tinggi aman, keliling, kembali ke XY awal dan Z semula. (C10)
- [ ] B10 Job pendek: Jalankan, Jeda, Lanjutkan, Hentikan; serial.log = isi file. Mulai dari Baris. (P9/P12)
- [ ] B11 Grbl Settings: langsung tabel; ikon (i) bantuan Indonesia; kalkulator mengisi kolom; Save ke firmware.
- [ ] B12 Halaman jog HP (scan QR / `/jog`): port, DRO, jog, status bar bekerja; bahasa ikut pengaturan HP.

## C. UC-200 — grblHAL BlackPill F401

Jalankan seluruh bagian **"C14 — UC-200"** di `test/MANUAL-REGRESSION-CHECKLIST.md` (sambung, `$I`, Grbl Settings,
limit, probe, E-stop + ALARM:10, homing, job, **M6 + kartu Ganti tool + jog + Lanjutkan Job**, `$341=4`, `Pn:O`,
ganti board tanpa restart). Tambahan:

- [ ] C1 Grup Ganti Tool **tidak tampil**; kolom tengah berakhir di MODE.
- [ ] C2 → X0 / Probe Z Zero bekerja sama seperti di UC-100.

## D. Penutup

- [ ] D1 Tutup app saat job berjalan → konfirmasi; saat Idle → langsung keluar; port lepas bersih.
- [ ] D2 Semua butir lolos → baru push, tag `v2.1.0`, FREEZE.
