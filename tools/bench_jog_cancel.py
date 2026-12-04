"""
Bench jog-cancel (0x85) dengan spindle ON / OFF, langsung ke firmware tanpa UC CONTROL.

Bug lapangan 2.1.0: jog kontinu + spindle ON, tombol jog dilepas -> ALARM:3.
Skrip ini memisahkan firmware dari app.

Per skenario: (M3 S1000 [+ M8]) -> $J=G91 G21 <sumbu><jarak> F<feed>
-> tunggu 1 s -> 0x85 -> baca status sampai Idle / Alarm. Hasil yang
diharapkan dari grbl: Idle, spindle tetap menyala (S di laporan FS:).

Skenario terakhir (B) mengulang urutan yang dikirim UC CONTROL 2.1.0 lama
saat jog dilepas sesudah perintah modal: '!' lalu 0x18. Itu soft reset
saat bergerak = ALARM:3. Tujuannya membuktikan sumbernya di app.

Pakai:  python bench_jog_cancel.py COM8 [sumbu] [jarak] [feed]
        python bench_jog_cancel.py COM8 X 1000 3000      (default)
Butuh:  pip install pyserial

PERHATIAN:
- Tutup UC CONTROL dulu supaya port bebas.
- Mesin harus Idle dan sudah di-home / di-unlock.
- Arah + jarak harus aman: 1 s pada F3000 = +-50 mm gerak, dan skenario B
  berhenti mendadak (ALARM:3, posisi hilang -> perlu home ulang).
- Spindle akan berputar (M3 S1000). Bit terpasang = jauhkan tangan.
- Log tersimpan di bench_jog_cancel_log.txt (folder yang sama).
"""
import sys
import time
import serial

PORT = sys.argv[1] if len(sys.argv) > 1 else "COM8"
AXIS = (sys.argv[2] if len(sys.argv) > 2 else "X").upper()
DIST = sys.argv[3] if len(sys.argv) > 3 else "1000"
FEED = sys.argv[4] if len(sys.argv) > 4 else "3000"
LOG = open("bench_jog_cancel_log.txt", "w", encoding="utf-8")


def log(s):
    line = f"[{time.strftime('%H:%M:%S')}.{int(time.time() * 1000) % 1000:03d}] {s}"
    print(line)
    LOG.write(line + "\n")
    LOG.flush()


ser = serial.Serial(PORT, 115200, timeout=0.05)
time.sleep(1.0)


def read_all(seconds):
    end = time.time() + seconds
    out = []
    while time.time() < end:
        raw = ser.readline()
        if raw:
            txt = raw.decode(errors="replace").strip()
            if txt:
                log(f"  <- {txt}")
                out.append(txt)
    return out


def send(cmd, wait=3.0):
    """Satu baris, tunggu ok / error (atau timeout)."""
    log(f"-> {cmd}")
    ser.write((cmd + "\n").encode())
    end = time.time() + wait
    got = []
    while time.time() < end:
        raw = ser.readline()
        if not raw:
            continue
        txt = raw.decode(errors="replace").strip()
        if not txt:
            continue
        log(f"  <- {txt}")
        got.append(txt)
        if txt == "ok" or txt.startswith("error") or txt.startswith("ALARM"):
            break
    return got


def rt(byte, name):
    log(f"-> [RT {name}]")
    ser.write(bytes([byte]))


def status():
    ser.write(b"?")
    end = time.time() + 0.5
    while time.time() < end:
        raw = ser.readline()
        txt = raw.decode(errors="replace").strip()
        if txt.startswith("<"):
            return txt
        if txt:
            log(f"  <- {txt}")
    return ""


def watch(seconds):
    """Status tiap 100 ms; berhenti di Idle / Alarm. -> status terakhir."""
    end = time.time() + seconds
    last = ""
    while time.time() < end:
        st = status()
        if st and st != last:
            log(f"  <- {st}")
            last = st
        if st.startswith("<Idle") or st.startswith("<Alarm"):
            break
        time.sleep(0.1)
    return last


def ready():
    st = status()
    log(f"status awal: {st}")
    if st.startswith("<Alarm"):
        log("ALARM - kirim $X (mesin harus di posisi aman)")
        send("$X")
    return status().startswith("<Idle")


def jog_cancel(name, pre, stop):
    log("=" * 60)
    log(f"SKENARIO {name}")
    if not ready():
        log("Tidak Idle - skenario dilewati")
        return name, "dilewati"
    for line in pre:
        send(line)
    time.sleep(1.5 if pre else 0)  # spindle spin-up
    send(f"$J=G91 G21 {AXIS}{DIST} F{FEED}")
    time.sleep(0.2)
    log(f"  (bergerak) {status()}")
    time.sleep(0.8)
    stop()
    end = watch(5)
    read_all(0.5)
    result = "ALARM" if end.startswith("<Alarm") else ("Idle" if end.startswith("<Idle") else end)
    log(f"HASIL {name}: {result}  ({end})")
    send("M5")
    send("M9")
    return name, result


def stop_jog_cancel():
    rt(0x85, "0x85 jog cancel")


def stop_app_old():
    rt(ord("!"), "! feed hold")
    time.sleep(0.2)
    rt(0x18, "0x18 soft reset")


log(f"Port {PORT}, jog {AXIS}{DIST} F{FEED}")
read_all(1.0)
results = [
    jog_cancel("A1 spindle OFF -> 0x85", [], stop_jog_cancel),
    jog_cancel("A2 M3 S1000 -> 0x85", ["M3 S1000", "$G"], stop_jog_cancel),
    jog_cancel("A3 M3 S1000 + M8 -> 0x85", ["M3 S1000", "$G", "M8", "$G"], stop_jog_cancel),
    jog_cancel("A4 M4 S1000 -> 0x85", ["M4 S1000", "$G"], stop_jog_cancel),
]
log("=" * 60)
ans = input("Jalankan skenario B (urutan app lama: ! + 0x18 saat bergerak -> ALARM:3, posisi hilang)? [y/N] ")
if ans.strip().lower() == "y":
    results.append(jog_cancel("B  M3 S1000 -> ! + 0x18 (app 2.1.0 lama)", ["M3 S1000", "$G"], stop_app_old))
    read_all(2.0)
log("=" * 60)
for name, res in results:
    log(f"{name:45s} {res}")
log("Harapan: A1-A4 Idle (0x85 dihormati, spindle tetap nyala sampai M5); B ALARM (soft reset saat bergerak).")
ser.close()
