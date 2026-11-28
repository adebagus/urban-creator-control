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

## Usulan (belum dikerjakan — perlu keputusan)

1. **Ganti tool M6 di grblHAL.** Dengan `$341=0` grblHAL berhenti di status `Tool` dan menunggu *Cycle Start* dari sender. Di app sekarang konsol terkunci selama job dan tombol *Lanjutkan Job* hanya aktif saat jeda, jadi job hanya bisa dilanjutkan dengan tombol fisik Cycle Start di mesin. Usul: saat status `Tool`, tampilkan kartu "Ganti tool T#: pasang tool, lalu Lanjutkan" dan aktifkan *Lanjutkan Job* (mengirim `~`), plus izinkan jog untuk mendekati posisi ganti tool (grblHAL mengizinkan jog di status `Tool`). Menyentuh kontrol job — dikerjakan setelah disetujui dan diuji di UC-200.
2. **`Pn:O` (probe terlepas)**: bisa ditampilkan sebagai chip PROBE abu-abu bergaris "terlepas" agar operator tahu kabel probe belum terpasang sebelum Probe Z Zero (C5).

## GRBL 1.1 Arduino

Banner `Grbl 1.1h ['$' for help]` → platform `gnea`, bukan Mythos: ATC/TLS/TCZ tersembunyi, chip terakhir "RESET" (`Pn:R`), tidak pernah "terkunci", bantuan khusus Mythos tidak tampil. Alarm 1–9 dan error 1–38 sama dengan grblHAL/Mythos.

## Tes

`test/grblhal-compat.test.js` (mock lewat handler serial asli): banner + `$I` grblHAL/Arduino/Mythos, `<Alarm:10|…>`, `ALARM:10`, teks alarm/error, `Tool` sibuk, chip E-STOP per firmware, grup ATC Mythos → grblHAL → GRBL → Mythos, bantuan setting. `test/grbl-settings-enum.test.js`: nama dari `$ES` di atas template. Skenario bench: `test/MANUAL-REGRESSION-CHECKLIST.md`, bagian "C14 — UC-200".
