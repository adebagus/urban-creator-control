# Uji di mesin untuk cabang wip/2.1.2

Cabang ini berisi perbaikan hasil audit 17 Des 2026. Semua tes otomatis lulus (1047 dari 1052; 5 yang gagal hanya karena paket build belum terpasang, sama seperti di master). Uji di bawah ini perlu mesin sungguhan, di UC-100 (GRBL Mythos) dan, kalau sempat, di board grblHAL.

Sebelum mulai: pasang bit tumpul atau jalankan di udara (Z tinggi, tanpa benda kerja) untuk uji 1 sampai 7.

## 1. Baris G-code yang terlalu panjang (temuan 1)
1. Buat file kecil berisi komentar panjang, misalnya `G0 X10 (komentar sangat panjang ... lebih dari 130 huruf ...)`, lalu Run.
   - Harus: job jalan sampai selesai. Komentar dalam kurung tidak dikirim ke mesin.
2. Buat satu baris G-code tanpa komentar yang panjangnya lebih dari 130 huruf (misalnya banyak angka desimal), lalu Run.
   - Harus: job ditolak sebelum mesin bergerak, dengan pesan yang menyebut nomor baris dan panjangnya. Status tidak macet di "Running".

## 2. Run dua kali (temuan 4)
1. Jalankan job yang agak lama. Saat jalan, klik Run lagi, atau kirim file dari LightBurn.
   - Harus: muncul pesan merah "job lain masih berjalan", job pertama tetap jalan normal, tidak ada gerakan ganda.
2. Setelah job selesai (mesin Idle), klik Run.
   - Harus: job baru jalan seperti biasa.

## 3. Jog tahan dari HP (temuan 2)
1. Buka Jog from Phone dari QR di app PC. Tahan tombol jog X+.
2. Sambil menahan, matikan Wi-Fi HP (atau kunci layar).
   - Harus: mesin berhenti sendiri dalam kurang dari 1 detik, dan app PC menampilkan pesan bahwa jog dihentikan karena sinyal tahan hilang.
3. Ulangi jog tahan biasa (angkat jari).
   - Harus: berhenti seperti biasa, tidak ada pesan aneh.
4. Di PC: jog tahan pakai mouse dan pakai keyboard, lalu tekan Alt+Tab saat menahan.
   - Harus: jog berhenti saat jendela kehilangan fokus.

## 4. PIN untuk perangkat di jaringan (temuan 3 dan 9)
1. Di app PC, buka dialog QR Jog from Phone.
   - Harus: di bawah QR ada "PIN untuk HP" dengan 6 angka.
2. Scan QR dengan HP.
   - Harus: halaman jog langsung terbuka tanpa ditanya PIN, dan jog bekerja.
3. Di HP lain (atau mode incognito), ketik alamat `http://<IP-PC>:4000/jog/` tanpa PIN.
   - Harus: diminta PIN. PIN salah ditolak, PIN benar membuka halaman. Setelah 5 kali salah, perangkat itu dikunci 1 menit.
4. App di PC sendiri tidak pernah meminta PIN.
5. Tutup dan buka lagi app PC.
   - Harus: PIN tetap sama (disimpan), HP yang sudah dipakai tetap bisa jog.

## 5. LightBurn dari PC lain (temuan 3)
1. Kirim file dari LightBurn yang ada di PC yang sama dengan UC CONTROL.
   - Harus: seperti biasa.
2. Kalau LightBurn ada di PC lain: kirim file (upload).
   - Harus: file tetap masuk dan terbuka di UC CONTROL.
   - Catatan: kirim-langsung-jalan dari PC lain (alamat /runjob) sekarang perlu PIN. Kalau ternyata LightBurn Ade memakai cara itu dan jadi ditolak, kabari saya.

## 6. Error di tengah job (temuan 6)
1. Buat file dengan M3 S10000 lalu beberapa gerakan, dan sisipkan satu baris salah di tengah (misalnya `G1 X10 Q5`). Run.
   - Harus: job berhenti di baris salah, lalu setelah gerakan yang sudah terkirim selesai, spindle (atau laser) dan coolant mati sendiri. Log menyebut M5 dan M9 dikirim.

## 7. Start from Line dengan dua tool (temuan 5)
1. Siapkan file dua tool (T1 M6 ... lalu T2 M6 ...). Kalau CAM menulis G43.1, biarkan.
2. Homing dulu. Buka Start from Line, pilih baris di bagian tool kedua.
   - Harus: urutan di dialog menampilkan "Z atas (koordinat mesin)", lalu "M6 T2" (dan G43.1 kalau ada), sebelum gerak ke titik mulai.
3. Klik mulai.
   - Harus: Z naik ke atas mesin dulu, lalu proses ganti tool berjalan seperti saat job biasa sampai di M6, baru kemudian gerak ke titik mulai, spindle nyala, turun, dan memotong.
4. Tanpa homing (mesin belum di-home): ulangi.
   - Harus: Z naik memakai tinggi aman di koordinat kerja seperti versi lama.

## 8. Hal kecil
1. Klik Resume saat mesin diam (tidak ada job).
   - Harus: status tetap Idle, tombol Run tetap aktif (temuan 12).
2. Klik tombol website di ribbon.
   - Harus: urbancreator.id terbuka (event diganti namanya, temuan 17).
3. Jalankan job pendek yang memakai M03, M05, M09 (format dengan nol).
   - Harus: jalan normal (temuan 17).

## Yang belum dikerjakan di cabang ini
- Temuan 7 (watchdog saat M6 / $TLS, file besar): perlu uji bench dulu, apakah Mythos tetap membalas "?" lebih dari 3 detik saat M6 atau $TLS.
- Temuan 8 (keamanan Electron) dan 14 (dependensi): perubahan besar dan perlu `npm install`, cocok untuk 2.2.0.
- Temuan 10 (streaming beberapa baris sekaligus): perubahan inti, untuk 2.2.0.
- Temuan 16 (batas jog tahan untuk homing force-origin): perlu tahu cara Mythos melaporkan force-origin.
- Dari temuan 17: isi pi-install.sh dan file lama di root repo dibiarkan, untuk Ade putuskan.
