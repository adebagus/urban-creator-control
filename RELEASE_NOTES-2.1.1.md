# UC CONTROL 2.1.1

**Bahasa Indonesia** · [English below](#english)

![Pemulihan / Recovery](https://github.com/adebagus/urban-creator-control/raw/v2.1.1/docs/screenshots/04-pemulihan.webp)

Perbaikan Pemulihan dan Mulai dari Baris dari pemakaian nyata. Pasangan firmware sama dengan 2.1.0
(UC-100 GRBL Mythos 53: 3A / 4A / 4A-AS; UC-200 grblHAL).

## Yang berubah

- **Tab Pemulihan = info saja**: sumber file, waktu dan penyebab, terhenti di baris N, disarankan mulai baris K
  (dihitung dari salinan G-code, mundur 20 mm jalur) dengan alasannya, sistem koordinat, modal di baris N.
  Tombol **Muat G-code yang terhenti** hanya memuat file (asli bila isinya sama, bila tidak salinannya) — tidak
  membuka dialog dan tidak menggerakkan mesin. Tidak ada lagi langkah wajib homing / probe.
- **Mulai dari Baris umum**: untuk G-code apa pun; mulai dari baris kursor (atau baris yang diklik kanan), tampil
  isi baris dan panjang segmennya. Satu job: Z aman → di atas titik mulai → spindle + tunggu putaran → turun dengan
  feed plunge → baris yang dipilih, **tanpa jeda**. Peringatan oranye tetap ada sebelum klik.
- **Feed awal 50%** (75% / 100%) untuk setiap Mulai dari Baris, naik bertahap ke 100%; kembali 100% saat job
  selesai / dihentikan.
- Catatan Pemulihan boleh diabaikan: Set Zero tidak lagi meminta konfirmasi (ada Urungkan), dialog saat app dibuka
  hanya info + Tutup.
- Ribbon: mode aktif (Router / Laser) ditandai hijau.

## Instalasi

Installer **belum ditandatangani**. Windows SmartScreen: klik **More info → Run anyway** (Info selengkapnya → Tetap
jalankan). Cocokkan SHA-256 di bawah.

---

## English

Recovery and Start from Line fixes from real use. Same firmware as 2.1.0 (UC-100 GRBL Mythos 53: 3A / 4A / 4A-AS;
UC-200 grblHAL).

### What changed

- **The Recovery tab is information only**: file source, when and why, stopped at line N, suggested start line K
  (worked out from the G-code copy, 20 mm of path back) with the reason, coordinate system, modal state at N.
  **Load the stopped G-code** only loads the file (the original if unchanged, else the copy) — it opens no dialog
  and does not move the machine. No more required homing / probe steps.
- **Start from Line is general**: any G-code; starts at the cursor line (or the right-clicked line), shows the line
  and its segment length. One job: safe Z → over the start point → spindle + spin-up wait → down at the plunge feed →
  the chosen line, **without a pause**. The orange warning stays before the click.
- **Starting feed 50 %** (75 % / 100 %) for every Start from Line, ramping up to 100 %; back to 100 % when the job
  ends or stops.
- The recovery note may be ignored: Set Zero no longer asks (Undo is there), the app-start dialog is info + Close.
- Ribbon: the active mode (Router / Laser) is marked in green.

### Installing

The installer is **not code-signed yet**. Windows SmartScreen: click **More info → Run anyway**. Check the SHA-256 below.
