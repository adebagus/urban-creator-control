# C14 — Kompatibilitas grblHAL (UC-200) dan GRBL 1.1 Arduino

Audit 28 Nov 2026 (2.1.0). Rujukan protokol: sumber grblHAL core (`alarms.c`, `errors.c`, `report.c`, `system.h`, branch master) dan perilaku GRBL 1.1 standar. GRBL Mythos (UC-100) tetap acuan utama aplikasi.

## Hasil audit per butir

| Butir | grblHAL | Keadaan di app sebelum C14 | Tindakan |
|---|---|---|---|
| Banner | `GrblHAL 1.1f ['$' or '$HELP' for help]` | dikenali: platform `grblHAL`, versi dari banner | tidak diubah (tes ditambah) |
| `$I` | `[VER:…]`, `[OPT:…]`, `[NEWOPT:ENUMS,…]`, `[FIRMWARE:grblHAL]`, `[DRIVER:…]`, `[BOARD:…]` | dikenali; tidak pernah dianggap Mythos | tidak diubah (tes ditambah) |
| Status | `Idle, Run, Hold:n, Jog, Home, Alarm[:n], Check, Door:n, Sleep, Tool` | `<Alarm:10\|…>` (opsi *alarm substate*) **tidak** dianggap Alarm oleh server (status koneksi 5 terlewat) | **diperbaiki**: semua `Alarm…` dianggap Alarm |
| `Pn:` | `R` reset, `H` hold, `S` start, `D` door, `E` **E-stop**, `O` probe terlepas, `P` probe, huruf sumbu = limit | `E` diabaikan; chip E-STOP hanya untuk Mythos (`Pn:R`) | **diperbaiki**: chip E-STOP grblHAL dari `Pn:E`; baris E-stop di Troubleshooting juga untuk grblHAL |
| ALARM 10 (E-stop) | terkunci sampai reset setelah tombol dilepas | teks ada; tidak ada status "terkunci" | **diperbaiki**: chip E-STOP bergembok selama ALARM:10; Buka Kunci (reset + `$X`) membukanya |
| ALARM 11–22 | milik grblHAL | 10–18 ada, 19–22 kosong ("undefined") | **dilengkapi**; kode tak dikenal kini terbaca "Unknown alarm code…" |
| Error > 40 | sampai 92 dan 253 | sampai 79 sebagian | **dilengkapi** (57, 58, 65, 66, 70–76, 80–92, 253); kode tak dikenal "Unknown error code…" |
| `$ES` / `$EG` / `$EA` | enumerasi setting / grup / alarm | `$ES` sudah dipakai (hanya grblHAL dengan ENUMS); `$EG`/`$EA` tidak dipakai | Grbl Settings kini **mengutamakan nama & keterangan dari `$ES`**; `$EA` tidak perlu karena tabel alarm sudah lengkap |
| Bantuan setting (C12) | — | bantuan Indonesia $0–$133 tampil di semua firmware; bantuan khusus Mythos ($29, $309, $319, $329, $341, $347, $394) hanya di Mythos | tidak diubah (tes ditambah) |
| ATC / TLS / TCZ | perintah Mythos (`$341` mode Mythos, `$TLS`, `$TCZ`) — di grblHAL `$TLS`/`$TCZ` = `error:3` | selalu tampil | **diubah**: grup hanya tampil bila Mythos terdeteksi; baris indikator naik; ikut berganti saat ganti board tanpa restart |
| Watchdog homing | grblHAL tetap menjawab `?` selama homing (`Home`) | watchdog 3 detik diperpanjang hanya saat `$H`; jawaban grblHAL memperbarui jendelanya | tidak diubah (aman) |
| Status `Tool` (M6) | controller menunggu Cycle Start dari sender | tidak dianggap sibuk (tutup app tanpa konfirmasi) | **diperbaiki**: `Tool` = sibuk |

## Usulan yang disetujui (28 Nov) dan sudah dikerjakan

1. **Ganti tool M6 di grblHAL.** Pada M6 grblHAL menangguhkan input dan masuk status `Tool`; yang datang sesudahnya dijalankan dalam status itu (untuk jog). Karena itu sender kini **menahan sisa job setelah baris M6** (hanya grblHAL; Mythos/GRBL tidak berubah) sampai: *Lanjutkan Job* (`~`), tombol Cycle Start mesin (board keluar dari `Tool`), atau — bila M6 diabaikan board — dua laporan Idle setelah M6 dijawab. Selama status `Tool`: kartu "Ganti tool (M6)", jog aktif (dikirim langsung, tidak di belakang job; progres job dan catatan pemulihan tidak terpengaruh), *Lanjutkan Job* aktif. Reset/Hentikan/alarm mengakhiri tahanan.
2. **`Pn:O` (kabel probe tidak terpasang)**: chip PROBE bergaris putus-putus dengan tooltip "Kabel probe tidak terpasang".

## GRBL 1.1 Arduino

Banner `Grbl 1.1h ['$' for help]` → platform `gnea`, bukan Mythos: ATC/TLS/TCZ tersembunyi, chip terakhir "RESET" (`Pn:R`), tidak pernah "terkunci", bantuan khusus Mythos tidak tampil. Alarm 1–9 dan error 1–38 sama dengan grblHAL/Mythos.

## Tes

`test/grblhal-compat.test.js` (mock lewat handler serial asli): banner + `$I` grblHAL/Arduino/Mythos, `<Alarm:10|…>`, `ALARM:10`, teks alarm/error, `Tool` sibuk, chip E-STOP per firmware, grup ATC Mythos → grblHAL → GRBL → Mythos, bantuan setting. `test/grbl-settings-enum.test.js`: nama dari `$ES` di atas template. Skenario bench: `test/MANUAL-REGRESSION-CHECKLIST.md`, bagian "C14 — UC-200".
