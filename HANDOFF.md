# UC CONTROL — handoff (2.1.1)

Status per 5 Desember 2026. Ditulis untuk siapa pun yang melanjutkan repo ini.

## Status rilis

- **2.1.1 — rilis (pengecualian freeze: evaluasi Pemulihan dari pemakaian nyata).** Tag `v2.1.1` di `master`.
  Installer Windows: `Urban Creator CONTROL-Setup-2.1.1.exe`, SHA-256
  `ec6f8bd006000d86f1ab88a516618bb251bb4adcdb4db825aef7b4e42e58f30a` (belum ditandatangani; dibangun dari commit
  `8d72027`; uji terpaket singkat).
- 2.1.0 (tag `v2.1.0`) tetap sebagai arsip dan tidak dipublikasikan; draft rilisnya dihapus. Installer 2.1.0 terakhir:
  `06139244…` (lolos bench penuh pada `de15a1021e…` + ribbon hijau).
- **FREEZE**: setelah 2.1.1 tidak ada perubahan di `master` kecuali bug kritis. Pekerjaan baru di branch `wip/*`.
- Rilis GitHub dibuat sebagai **draft** oleh workflow; dipublikasikan oleh orang, bukan oleh CI. Push tag di repo ini
  belum pernah memicu workflow — jalankan manual: `gh workflow run build.yml --ref v<versi>`.
- Branch `wip/2.1.0` dan `wip/2.1.1` di origin dibiarkan sebagai arsip.

## Firmware pasangan

| Board | Firmware | Catatan |
|---|---|---|
| UC-100 | GRBL Mythos **v53** — 3A, 4A, 4A-AS (`$I` `1.1f.20261123.53.3A` / `.4A` / `.4A-AS`) | Source read-only di `D:\GRBL_Mythos` (`CUSTOM_FIXED49_HOMING50\SOURCE`); HEX di `dist/current/`. Jangan ubah firmware dari repo ini. |
| UC-200 | grblHAL (BlackPill F401) | Nama/keterangan setting dibaca dari controller (`$ES`). |
| Mach3 BOB | grblHAL | Sama seperti UC-200. |

GRBL 1.1 Arduino biasa tetap jalan (fitur Mythos/grblHAL disembunyikan).

## Cara build dan uji

- **Node 22** (`C:\Users\<user>\AppData\Local\nvm\v22.15.0`), dari **tree git yang bersih**:
  `npx electron-builder --win` → `dist/Urban Creator CONTROL-Setup-<versi>.exe`. Paket memakai whitelist `files` di
  `package.json`; `checkPackagedFiles.js` (afterPack) gagal bila file wajib hilang atau ada file tak terlacak.
- Tes: `node --test test/*.test.js` (980 tes). Tes harus gagal dulu sebelum perbaikan, lalu lulus.
- **Uji build terpaket selalu dengan profil sementara**: `--user-data-dir=D:\Dev\uc-test-profiles\<nama>` (hapus
  setelahnya). Jangan pernah membuka/menyentuh `%APPDATA%\UrbanCreatorCONTROL` (data rilis pengguna). Port lain:
  `WEB_PORT=4300` (app terpasang memakai 4000; dev 4100).
- Dev app: `node_modules/electron/dist/electron.exe . --user-data-dir=D:\Dev\uc-test-profiles\dev-ui`.
- Git: kerja di `wip/*`; push cadangan dengan `[skip ci]`, tanpa force. Workflow `Build/release` hanya jalan untuk
  tag `v*` atau manual (`workflow_dispatch`). Tanpa secret DigiCert build Windows **tidak ditandatangani** (langkah
  signing dilewati, tidak gagal); run manual hanya membuat artifact; tag membuat draft rilis dengan
  `RELEASE_NOTES-<versi>.md` + SHA-256.
- Jangan commit rahasia (`.env`, kunci, `SM_API_KEY`).

## Arsitektur fitur baru (2.1.0) dan letak tes

| Fitur | Kode | Tes |
|---|---|---|
| **Pemulihan job** (2.1.1: tab = INFO) — catatan job terputus (`job-recovery-note.json`), terpisah dari rekaman job yang sedang jalan (`job-recovery.json`); baris = baris file asli (marks + lineOffset; lineOffset boleh negatif, baris dijepit ≥ 1); K disarankan dari panjang jalur salinan G-code (`getRecoveryCopy`, mundur 20 mm; perkiraan baris hanya tanpa salinan); "Muat G-code yang terhenti" hanya memuat file. Tanpa langkah wajib / gerbang; Set Zero tanpa konfirmasi (Urungkan) | `jobRecovery.js`, `app/wizards/resume/resume.js`, `app/js/recovery-preview.js`, `index.js` (`runJob`, `openRecoveryNoteFile`, `getRecoveryCopy`) | `job-recovery`, `recovery-panel`, `recovery-copy`, `recovery-discard`, `recovery-preview`, `reconnect-recovery-offer` |
| **Mulai dari Baris** (2.1.1: umum) — untuk program apa pun, mulai dari baris kursor / klik kanan (tanpa saran dari catatan); satu job: modal → Z aman → XY → spindle/coolant → spin-up → plunge → baris K, tanpa jeda; feed awal 50/75/100 % naik ke 100 % setelah K + 40; info isi baris + panjang segmen | `app/wizards/resume/resume.js` (`showStartFromLine`, `recoveryRunPayload`, `recoveryEntryPlan`, `recoveryFeed*`) | `start-from-line`, `recover-job-button`, `recovery-start-sim` |
| **Salinan G-code** — setiap job menyalin program utuh (atomik) ke `job-recovery-live.gcode` → `job-recovery-note.gcode`; dibuka bila file asli hilang/berubah; sumber (file / Editor / LightBurn / VTransfer / API); batas 50 MB | `jobRecovery.js` (`writeCopy`, `adoptCopy`, `modalsAtLine`), `index.js` (`runJobSourceOf`, `/runjob`, `/upload`) | `recovery-copy` |
| **Riwayat nol** — 10 nol terakhir (`wcs-history.json`), Urungkan, cek G54 terhadap job, Pulihkan (hanya dengan homing) | `wcsHistory.js`, `index.js` (`wcs*`), `app/js/wcs-zero.js` | `wcs-history`, `wcs-zero-client` |
| **Panel Probe** — Z / XYZ Pojok / X-Y Pinggir / Tengah; rencana G-code, G38.2 cepat→lambat, G38.3 untuk geser, nol sekali di akhir | `app/js/probe-plan.js`, `app/js/probe-panel.js` | `probe-panel-*`, `probe-illustrations`, `probe-result-source` |
| **Jog cancel** — setiap berhenti jog = `0x85` (tidak pernah `!` + `0x18` → ALARM:3); Esc hanya saat jog | `index.js` (`stop`, jog handlers), `app/js/jog*.js`, `tools/bench_jog_cancel.py` | `stop-jog-cancel`, `jog-stop-paths`, `jog-logic` |
| **Log realtime di serial.log** — tiap byte realtime dengan sumbernya (`[RT 0x85] sumber=…`), `?` diringkas | `index.js` (`rtLog`, `stopSource`) | `jog-stop-paths`, `sender-log-labels` |
| 3D View (kamera, simulasi) | `app/js/view-camera.js`, `app/lib/3dview/3dview.js`, `app/js/viewer.js` | `view-camera`, `sim-3d`, `laser-preview` |
| Bantuan Grbl Settings (Info, kalkulator, id/en) | `app/js/settings-help.js`, `app/settings-help.{id,en}.json` | `settings-help`, `settings-info` |

Simulator serial untuk tes pengirim: `test/helpers/serial-sim.js` (menjalankan fungsi asli `index.js` di vm + MockGrbl).

## Known issues / sengaja ditunda

- Label **LightBurn / VTransfer** diambil dari User-Agent pengirim; string User-Agent aslinya **belum diverifikasi**.
  Bila tidak cocok, dialog Pemulihan menampilkan "API".
- Klik jog baru saat jog masih berjalan **diantre** (tidak membatalkan jog yang sedang jalan).
- `$342`–`$345` (tool change otomatis Mythos) **tanpa rentang wajar** — firmware hanya menolak ≤ 0, batas tidak dikarang.
- Installer belum ditandatangani (SmartScreen: More info → Run anyway).

## Backlog 2.2.0

- Heightmap / auto-level.
- Auto-update.
- Code signing (sertifikat + secret DigiCert di repo).
- Uji Panel Probe di mesin 4040.
- Uji mati lampu sungguhan (Pemulihan dengan PC dan controller kehilangan daya).
- Opsi: jog baru membatalkan jog yang sedang berjalan.

## Parkir — GRBL Mythos

- Tes auto-square di 4040: arah Y2, squaring, tanda `$329`, `$319`.
- Panduan `$329` untuk pengguna.
- Rilis Mythos v54.

## Tangkapan layar

`docs/screenshots/*.webp` (1366×768, file demo netral `contoh-pocket.nc` / `contoh-laser.gcode`), dipakai di README dan
draft rilis. Ambil ulang dari build terpaket dengan profil sementara; periksa privasi (tanpa IP, nama user, path pribadi).

## Arsip

Backup build dan installer lama: `D:\Dev\urban-creator-control-backup\2.1.0\` (installer lama diberi akhiran hash,
`SHA256.txt`, `BENCH-2.1.0.md`, screenshot).
