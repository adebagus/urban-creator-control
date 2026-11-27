// D3 (2.1.0): "Ekspor log & info sistem" - one .zip for support:
//   serial.log      the app's own log
//   info.txt        app / Electron / Chromium / Node versions, OS, CPU, RAM,
//                   board model, GPU, the connection state
//   firmware.txt    the firmware as last identified ($I [VER:] line, platform,
//                   GRBL Mythos variant/build)
//   settings.txt    the last $$ the app read ($N=value)
// Left out on purpose: the motherboard serial number and the network
// interfaces/addresses systeminformation also reports.
// A small ZIP writer (deflate via zlib) - no extra dependency.
'use strict';
const zlib = require('zlib');

const CRC_TABLE = (function() {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c;
  }
  return t;
})();

function crc32(buf) {
  let c = -1;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xFF] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}

function dosDateTime(d) {
  const time = (d.getHours() << 11) | (d.getMinutes() << 5) | Math.floor(d.getSeconds() / 2);
  const date = ((Math.max(1980, d.getFullYear()) - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  return { time, date };
}

// entries: [{ name, data: Buffer | string }] -> a .zip Buffer (deflate, UTF-8 names)
function makeZip(entries, when) {
  const dt = dosDateTime(when || new Date());
  const locals = [];
  const centrals = [];
  let offset = 0;
  for (const e of entries) {
    const name = Buffer.from(e.name, 'utf8');
    const data = Buffer.isBuffer(e.data) ? e.data : Buffer.from(String(e.data), 'utf8');
    const packed = zlib.deflateRawSync(data);
    const crc = crc32(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4); // version needed
    local.writeUInt16LE(0x0800, 6); // UTF-8 names
    local.writeUInt16LE(8, 8); // deflate
    local.writeUInt16LE(dt.time, 10);
    local.writeUInt16LE(dt.date, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(packed.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(name.length, 26);
    local.writeUInt16LE(0, 28);
    locals.push(local, name, packed);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4); // made by
    central.writeUInt16LE(20, 6); // needed
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(8, 10);
    central.writeUInt16LE(dt.time, 12);
    central.writeUInt16LE(dt.date, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(packed.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(name.length, 28);
    central.writeUInt32LE(offset, 42); // local header offset (other fields 0)
    centrals.push(central, name);
    offset += 30 + name.length + packed.length;
  }
  const centralSize = centrals.reduce((n, b) => n + b.length, 0);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(centralSize, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, ...centrals, end]);
}

const pad = (n) => String(n).padStart(2, '0');

function bundleFileName(d) {
  return 'uc-control-support-' + d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + '-' +
    pad(d.getHours()) + pad(d.getMinutes()) + pad(d.getSeconds()) + '.zip';
}

// { "100": 400, "1": 25 } -> "$1=25\n$100=400\n" (numeric order)
function settingsText(settings, note) {
  const keys = Object.keys(settings || {}).filter((k) => /^\d+$/.test(k)).sort((a, b) => a - b);
  const head = '# Grbl $$ terakhir yang dibaca UC CONTROL' + (note ? ' (' + note + ')' : '') + '\n';
  if (!keys.length) return head + '(belum ada $$ - hubungkan controller dulu)\n';
  return head + keys.map((k) => '$' + k + '=' + settings[k]).join('\n') + '\n';
}

function firmwareText(fw, machineName, versionLine, note) {
  const f = fw || {};
  const lines = ['# Firmware' + (note ? ' (' + note + ')' : '')];
  if (!f.type) {
    lines.push('(belum teridentifikasi - hubungkan controller dulu)');
  } else {
    lines.push('Type: ' + f.type, 'Platform: ' + f.platform, 'Variant: ' + (f.variant || '-'), 'Version: ' + f.version,
      'Date: ' + (f.date || '-'), 'Build: ' + (f.build || '-'), 'Axes: ' + (f.axes || '-'), 'Machine name ($I): ' + (machineName || '-'));
  }
  lines.push('$I [VER:] line: ' + (versionLine || '-'));
  return lines.join('\n') + '\n';
}

function infoText(o) {
  const v = o.versions || {};
  const s = o.sys || {};
  const os = o.os || {};
  const hw = s.hardware || {};
  const lines = [
    '# UC CONTROL - info sistem', 'Dibuat: ' + o.when.toISOString(), '',
    'App: Urban Creator CONTROL ' + o.appVersion + (o.packaged ? '' : ' (dev run)'),
    'Electron: ' + (v.electron || '-') + '  Chromium: ' + (v.chrome || '-') + '  Node: ' + (v.node || '-'), '',
    'OS: ' + os.type + ' ' + os.release + ' (' + os.platform + ', ' + os.arch + ')' + (os.version ? ' - ' + os.version : ''),
  ];
  if (s.operatingSystem) lines.push('OS distro: ' + s.operatingSystem.distro + ' ' + s.operatingSystem.version);
  const cpu = (hw.cpu && hw.cpu[0]) ? hw.cpu[0].model + ' x' + hw.cpu.length : (os.cpu || '-');
  lines.push('CPU: ' + cpu);
  lines.push('RAM: ' + Math.round((os.totalmem || 0) / 1048576) + ' MB total, ' + Math.round((os.freemem || 0) / 1048576) + ' MB free');
  if (hw.motherboard) lines.push('Motherboard: ' + hw.motherboard.manufacturer + ' ' + hw.motherboard.model); // no serial number
  if (hw.gpu && hw.gpu.length) lines.push('GPU: ' + hw.gpu.map((g) => g.model + (g.vram ? ' (' + g.vram + ' MB)' : '')).join('; '));
  const c = o.connection || {};
  lines.push('', 'Koneksi: ' + (c.connectionStatus > 0 ? 'terhubung ke ' + (c.port || '?') : 'tidak terhubung') +
    ', status controller: ' + (c.runStatus || '-') + (c.alarm ? ', alarm: ' + c.alarm : ''));
  return lines.join('\n') + '\n';
}

// o: { when, appVersion, packaged, versions, os, sys, connection, serialLog,
//      firmware, machineName, versionLine, settings, stale } (stale: the
//      firmware/settings are from the last connection, not the current one)
function buildSupportBundle(o) {
  const note = o.stale ? 'dari koneksi terakhir' : '';
  const files = [
    { name: 'info.txt', data: infoText(o) },
    { name: 'firmware.txt', data: firmwareText(o.firmware, o.machineName, o.versionLine, note) },
    { name: 'settings.txt', data: settingsText(o.settings, note) },
    { name: 'serial.log', data: o.serialLog === undefined || o.serialLog === null ? '(serial.log belum ada)\n' : o.serialLog },
  ];
  return { name: bundleFileName(o.when), buffer: makeZip(files, o.when), files: files.map((f) => f.name) };
}

module.exports = { crc32, makeZip, bundleFileName, settingsText, firmwareText, infoText, buildSupportBundle };
