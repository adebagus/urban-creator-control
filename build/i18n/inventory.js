// C9 (2.1.0) inventory: the user-visible strings, by language (heuristic:
// common Indonesian / English words; "neutral" = codes, numbers, units).
//   node build/i18n/inventory.js . docs/i18n-inventory.md   (report)
//   node build/i18n/inventory.js . inventory.json           (raw)
// Texts that already come from app/i18n/*.json (data-i18n / t()) are not in
// the HTML or code any more, so they drop out of the counts as they move.
const fs = require('fs');
const path = require('path');
const [repo, out] = process.argv.slice(2);
const read = (f) => fs.readFileSync(path.join(repo, f), 'utf8').replace(/\r\n/g, '\n');

const ID = /\b(dan|yang|tidak|untuk|dengan|sudah|belum|kirim|dulu|mesin|simpan|tutup|buka|terhubung|nilai|saat|bila|atau|ini|itu|ke|dari|pada|akan|bisa|harus|sedang|lagi|pilih|jalankan|berubah|terapkan|ukuran|tinggi|aman|langkah|putaran|gigi|rentang|wajar|tentang|berbasis|ekspor|ditolak|terputus|menunggu|selesai|gagal|tersimpan|kembali|keluar|kerja|batas|sumbu|catatan|aktif|terkunci|lepas|kode sumber|lisensi|perangkat|bantuan|kalkulator|hasil|saran|satuan|penjelasan|jika|terlalu|besar|kecil|diubah|dibagikan|dipelajari|dipakai|wajib|beserta|kontributornya|perlu|homing\)?)\b/i;
const EN = /\b(the|and|to|of|is|your|you|click|please|this|that|with|for|from|not|are|was|be|will|can|use|select|enter|set|open|close|save|load|file|settings|machine|connect|connected|disconnect|run|stop|pause|resume|job|tool|probe|wizard|calibrate|jog|home|unlock|alarm|abort|reset|cancel|continue|apply|back|next|done|error|warning|update|version|enable|disable|show|hide|current|new|value|distance|position|move|send|command|log|console|editor|view|mode|speed|feed|override|status|ready|waiting|loading|failed|success|complete|completed|check|size|zero|goto|surfacing|flattening|keyboard|shortcuts|macros|documentation|forum|support|diagnostics|inputs|endstops|communications|power|changelog|installed|queue|controller|firmware|port|network|scan)\b/i;
// tokens that are the same in both languages (and must stay English: G-code, $ settings, units, axis names)
const NEUTRAL = /^[\s\d.,:;\-+*/%()[\]{}<>=#$&|!?'"`~^_@]*$|^(X|Y|Z|A|XYZ|Y2|mm|in|deg|rpm|G\d+|M\d+|\$\w+|ok|ATC|TLS|TCZ|PROBE|E-STOP|RESET|GCODE|G-CODE|USB|COM\d+|NOCOMM|v[\d.]+)$/i;

// texts that already come from app/i18n/*.id.json (the HTML carries their Indonesian default)
const norm = (x) => x.replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const I18N_TEXTS = new Set();
(function collect(o) {
  for (const v of Object.values(o)) {
    if (typeof v === 'string') {
      I18N_TEXTS.add(norm(v));
      for (const part of v.split(/<br>/)) I18N_TEXTS.add(norm(part));
    } else if (v && typeof v === 'object') collect(v);
  }
})(fs.readdirSync(path.join(repo, 'app/i18n')).filter((x) => x.endsWith('.id.json'))
  .map((x) => JSON.parse(fs.readFileSync(path.join(repo, 'app/i18n', x), 'utf8'))));

function classify(s) {
  const t = s.replace(/\$\{[^}]*\}/g, ' ').replace(/&[a-z]+;/g, ' ').trim();
  if (!t || NEUTRAL.test(t) || t.length < 2) return 'neutral';
  if (I18N_TEXTS.has(norm(s)) || /^(ui|wizards):[\w.]+$/.test(t)) return 'i18n';
  const id = ID.test(t), en = EN.test(t);
  if (id && !en) return 'id';
  if (en && !id) return 'en';
  if (id && en) return 'mixed';
  return /[a-z]{3,}/i.test(t) ? 'unknown' : 'neutral';
}

const items = [];
function add(file, line, kind, s) {
  s = s.replace(/\s+/g, ' ').trim();
  if (!s) return;
  items.push({ file, line, kind, text: s.slice(0, 160), lang: classify(s) });
}

// index.html and jog page: text nodes + title/placeholder/alt attributes (scripts/styles/comments removed)
for (const f of ['app/index.html', 'app/jog/index.html', 'app/upload.html']) {
  if (!fs.existsSync(path.join(repo, f))) continue;
  const src = read(f);
  const lines = src.split('\n');
  const lineOf = (idx) => src.slice(0, idx).split('\n').length;
  const clean = src.replace(/<!--[\s\S]*?-->/g, (m) => m.replace(/[^\n]/g, ' ')).replace(/<(script|style)[\s\S]*?<\/\1>/g, (m) => m.replace(/[^\n]/g, ' '));
  for (const m of clean.matchAll(/>([^<>]+)</g)) add(f, lineOf(m.index), 'text', m[1]);
  for (const m of clean.matchAll(/\b(title|placeholder|data-hint-text|data-prepend|data-append)="([^"]*)"/g)) add(f, lineOf(m.index), m[1], m[2]);
  void lines;
}

// client JS (app/js, wizards): strings passed to UI calls and HTML template text
const jsFiles = [...fs.readdirSync(path.join(repo, 'app/js')).filter((f) => f.endsWith('.js')).map((f) => 'app/js/' + f),
  ...fs.readdirSync(path.join(repo, 'app/wizards')).flatMap((d) => {
    const p = path.join(repo, 'app/wizards', d);
    return fs.statSync(p).isDirectory() ? fs.readdirSync(p).filter((f) => f.endsWith('.js')).map((f) => 'app/wizards/' + d + '/' + f) : [];
  })];
for (const f of jsFiles) {
  const src = read(f);
  const lineOf = (idx) => src.slice(0, idx).split('\n').length;
  // strings in printLog/toast/title/caption/content/html/text/notify calls and object keys used as UI text
  for (const m of src.matchAll(/(printLog|printLogModern|Metro\.toast\.create|toast|\.html|\.text|\.attr\('title'|title:|caption:|content:|message:|response:|description:|name:|label:)\s*\(?\s*(['"`])((?:\\.|(?!\2)[^\\])*)\2/g)) {
    add(f, lineOf(m.index), 'js:' + m[1], m[3].replace(/<[^>]*>/g, ' '));
  }
  // text inside HTML template literals
  for (const m of src.matchAll(/`([^`]*<[a-z][^`]*)`/g)) {
    const base = m.index;
    for (const t of m[1].matchAll(/>([^<>$`]+)</g)) add(f, lineOf(base + t.index), 'tpl', t[1]);
  }
}

// server messages shown in the log/console
{
  const f = 'index.js';
  const src = read(f);
  const lineOf = (idx) => src.slice(0, idx).split('\n').length;
  for (const m of src.matchAll(/'response':\s*(['"`])((?:\\.|(?!\1)[^\\])*)\1/g)) add(f, lineOf(m.index), 'server:response', m[2]);
  for (const m of src.matchAll(/(rejectCommand|commandRejection)[\s\S]{0,40}?return\s+(['"])((?:\\.|(?!\2)[^\\])*)\2/g)) add(f, lineOf(m.index), 'server:reject', m[3]);
  for (const m of src.matchAll(/return '([^']{12,})';/g)) add(f, lineOf(m.index), 'server:return', m[1]);
}

const summary = {};
for (const it of items) {
  const s = summary[it.file] = summary[it.file] || { id: 0, en: 0, mixed: 0, unknown: 0, neutral: 0, i18n: 0 };
  s[it.lang]++;
}
if (out.endsWith('.md')) {
  const BT = String.fromCharCode(96);
  const rows = Object.entries(summary).filter(([, v]) => v.en + v.id + v.mixed + v.unknown).sort((a, b) => (b[1].en + b[1].mixed) - (a[1].en + a[1].mixed));
  const md = [];
  md.push('# Inventaris bahasa UI (C9)', '');
  md.push('Dibuat oleh ' + BT + 'node build/i18n/inventory.js . docs/i18n-inventory.md' + BT + '. Heuristik kata umum: **en** Inggris, **id** Indonesia, ' +
    '**mixed** campuran, **?** belum jelas (sering nama/istilah). Teks yang sudah diambil dari ' + BT + 'app/i18n/*.json' + BT + ' tidak terhitung lagi.', '');
  md.push('| File | en | id | mixed | ? |', '|---|---|---|---|---|');
  for (const [f, v] of rows) md.push('| ' + f + ' | ' + v.en + ' | ' + v.id + ' | ' + v.mixed + ' | ' + v.unknown + ' |');
  for (const [f] of rows) {
    md.push('', '## ' + f, '');
    for (const it of items.filter((i) => i.file === f && i.lang !== 'neutral')) {
      md.push('- ' + BT + it.lang + BT + ' L' + it.line + ' (' + it.kind + '): ' + it.text.split('|').join('\|'));
    }
  }
  fs.writeFileSync(out, md.join('\n') + '\n');
} else {
  fs.writeFileSync(out, JSON.stringify({ summary, items }, null, 1));
}
const tot = { id: 0, en: 0, mixed: 0, unknown: 0, neutral: 0, i18n: 0 };
for (const s of Object.values(summary)) for (const k in tot) tot[k] += s[k];
console.log('TOTAL', JSON.stringify(tot));
for (const [f, s] of Object.entries(summary).sort((a, b) => (b[1].en + b[1].id + b[1].mixed) - (a[1].en + a[1].id + a[1].mixed))) {
  if (s.en + s.id + s.mixed + s.unknown) console.log(f.padEnd(44), 'en', String(s.en).padStart(4), ' id', String(s.id).padStart(4), ' mixed', String(s.mixed).padStart(3), ' ?', String(s.unknown).padStart(4));
}
