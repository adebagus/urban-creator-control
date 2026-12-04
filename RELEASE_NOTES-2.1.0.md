# UC CONTROL 2.1.0

**Bahasa Indonesia** · [English below](#english)

![Tampilan utama / Main screen](https://github.com/adebagus/urban-creator-control/raw/v2.1.0/docs/screenshots/01-utama-terang.webp)

| | |
|---|---|
| ![Pemulihan / Recovery](https://github.com/adebagus/urban-creator-control/raw/v2.1.0/docs/screenshots/04-pemulihan.webp) | ![Panel Probe / Probe panel](https://github.com/adebagus/urban-creator-control/raw/v2.1.0/docs/screenshots/03-panel-probe-xyz.webp) |

Rilis untuk controller UC-100 (GRBL Mythos 53: 3A / 4A / 4A-AS) dan UC-200 (grblHAL). Sudah lolos bench penuh di kedua board.

## Yang baru

- **Pemulihan job terputus** (tombol *Pemulihan* di bar tab): catatan tetap ada sampai dihapus; penyebab, baris terhenti,
  baris mulai yang disarankan (±20 mm jalur ke belakang, dengan alasan), modal di baris itu. Langkah sesuai mesin
  (homing / tanpa homing), cek nol G54, urutan mulai yang aman (Z naik → di atas titik mulai → spindle → **jeda** →
  turun pelan), feed 50 % lalu naik ke 100 %. Setiap job disimpan salinannya, jadi job dari **Editor G-code** atau
  **LightBurn / VTransfer** juga bisa dilanjutkan.
- **Riwayat nol** (10 terakhir) dan **Urungkan** setelah Set Zero.
- **Panel Probe** di kolom kanan: Z, XYZ Pojok, X/Y Pinggir, Tengah (lubang / boss) — satu gambar per tab, nol hanya
  berubah bila probe selesai.
- **3D View** seperti gSender (putar / geser / zoom ke kursor, sudut Atas–Depan–Kanan–Iso), preview laser, simulasi
  1x/2x/5x/10x dengan Jeda.
- Tampilan tiga kolom, **Indonesia / English**, file terakhir di dialog Buka, bantuan **Info** + kalkulator di Grbl Settings.
- Keandalan: jog berhenti selalu dengan *jog cancel* (0x85, tanpa ALARM:3), "JOB COMPLETE" baru saat mesin benar-benar
  selesai, menutup app tidak lagi menghentikan job.
- grblHAL (UC-200): E-stop, ganti tool M6, nama setting dari controller.

## Instalasi

Installer **belum ditandatangani** (belum ada sertifikat code signing). Windows SmartScreen akan memperingatkan:
klik **More info → Run anyway** (Info selengkapnya → Tetap jalankan). Cocokkan SHA-256 di bawah sebelum menjalankan.

---

## English

Release for the UC-100 (GRBL Mythos 53: 3A / 4A / 4A-AS) and UC-200 (grblHAL) controllers. Fully bench-tested on both boards.

### What's new

- **Interrupted-job recovery** (*Recovery* button on the tab bar): the note stays until deleted; cause, stopped line,
  suggested start line (±20 mm of path back, with the reason), the modal state at that line. Steps that fit the machine
  (homing / no homing), a G54 zero check, a safe start order (Z up → over the start → spindle → **pause** → slow plunge),
  feed 50 % ramping to 100 %. Every job keeps a copy of its G-code, so jobs from the **G-code editor** or
  **LightBurn / VTransfer** can be continued too.
- **Work-zero history** (last 10) and **Undo** after Set Zero.
- **Probe panel** in the right column: Z, XYZ Corner, X/Y Edge, Centre (hole / boss) — one drawing per tab; the zero
  changes only when a probe completes.
- **3D View** like gSender (rotate / pan / zoom to the cursor, Top–Front–Right–Iso), laser preview, simulation
  1x/2x/5x/10x with Pause.
- Three-column layout, **Indonesian / English**, recent files in the Open dialog, **Info** help + calculators in Grbl Settings.
- Reliability: a jog always stops with *jog cancel* (0x85, no ALARM:3), "JOB COMPLETE" only once the machine is really
  done, closing the app no longer stops a job.
- grblHAL (UC-200): E-stop, M6 tool change, setting names from the controller.

### Installing

The installer is **not code-signed yet** (no signing certificate). Windows SmartScreen will warn: click
**More info → Run anyway**. Check the SHA-256 below before running it.
