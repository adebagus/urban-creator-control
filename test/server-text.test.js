// C9 phase 2 (2.1.0): the server's log messages in the app language.
// The server writes the Indonesian text (server.id.json) and sends its key;
// the window shows the chosen language (server.<lang>.json), Indonesian when
// a text is missing there. Texts built in one place and put into another
// message (the reason a line is rejected) are translated as nested messages.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { SRC } = require('./helpers/index-src');
const st = require('../serverText');

const ROOT = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\r\n/g, '\n');
const ID = JSON.parse(read('app/i18n/server.id.json'));
const EN = JSON.parse(read('app/i18n/server.en.json'));

function leaves(o, prefix, out) {
  out = out || {};
  for (const [k, v] of Object.entries(o)) {
    if (k === '_meta') continue;
    if (typeof v === 'string') out[prefix + k] = v;
    else leaves(v, prefix + k + '.', out);
  }
  return out;
}
const placeholders = (s) => (s.match(/\{\w+\}/g) || []).sort().join(',');

test('server.en.json: every Indonesian text has an English one with the same {placeholders}', () => {
  const id = leaves(ID, '');
  const en = leaves(EN, '');
  assert.ok(Object.keys(id).length >= 40);
  for (const k of Object.keys(id)) {
    assert.equal(typeof en[k], 'string', 'en: ' + k);
    assert.equal(placeholders(en[k]), placeholders(id[k]), 'placeholders of ' + k);
  }
  assert.deepEqual(Object.keys(en).filter((k) => !(k in id)), [], 'no English text without an Indonesian one');
});

test('text / msg: the Indonesian text, and the key + vars for the window', () => {
  assert.equal(st.text('port.closed'), 'INFO PORT: port ditutup');
  assert.deepEqual(st.msg('port.open', { port: 'COM8' }), {
    response: 'INFO PORT: port terbuka: COM8 - mendeteksi controller...',
    i18n: { key: 'server:port.open', vars: { port: 'COM8' } },
  });
  assert.throws(() => st.text('port.nope'), /no text for port\.nope/);
});

test('ref: a text built from a template becomes a nested message; anything else stays as it is', () => {
  assert.deepEqual(st.ref(st.text('reject.paused')), { key: 'server:reject.paused', vars: {} });
  assert.deepEqual(st.ref(st.text('reject.alarmAnswers', { s: 3 })), { key: 'server:reject.alarmAnswers', vars: { s: '3' } });
  assert.deepEqual(st.ref('reset controller'), { key: 'server:why.firmwareReset', vars: {} });
  assert.equal(st.ref('something the firmware said'), 'something the firmware said');
  // nested: the Indonesian text of the outer message carries the inner one
  const m = st.msg('reject.line', { reason: st.ref(st.text('reject.notConnected')) });
  assert.equal(m.response, 'Ditolak, tidak dikirim: port terputus / tidak terhubung - Hubungkan dulu');
});

// ---------- the window: js/i18n.js with the real dictionaries + the data handler's line ----------

function windowIn(lang) {
  const ctx = {
    localStorage: { getItem: () => lang, setItem() {} },
    console: { log() {} },
    XMLHttpRequest: function() {
      let url;
      this.open = (m, u) => { url = u; };
      this.send = () => {
        const f = path.join(ROOT, 'app', url);
        this.status = fs.existsSync(f) ? 200 : 404;
        this.responseText = this.status === 200 ? fs.readFileSync(f, 'utf8') : '';
      };
    },
  };
  vm.createContext(ctx);
  vm.runInContext(read('app/js/i18n.js'), ctx);
  // the line of the 'data' handler that picks the text
  const ws = read('app/js/websocket.js');
  const line = ws.match(/var toPrint = escapeHTML\((.*)\);\n/);
  assert.ok(line, 'data handler line');
  return (data) => vm.runInContext('(function(data){ return ' + line[1] + '; })', ctx)(data);
}

test('window in English: a server message by its key, the nested reason translated too', () => {
  const show = windowIn('en');
  const m = st.msg('reject.line', { reason: st.ref(st.text('reject.paused')) });
  const out = show(JSON.parse(JSON.stringify(m))); // as it travels over socket.io
  assert.equal(out, EN.reject.line.replace('{reason}', EN.reject.paused));
  assert.ok(!/Ditolak|jeda/.test(out), out);
  assert.equal(show(st.msg('port.open', { port: 'COM8' })), EN.port.open.replace('{port}', 'COM8'));
  // a line from the firmware (no key): as it came
  assert.equal(show({ command: '$G', response: 'ok' }), 'ok');
});

test('window in Indonesian: the same text the server wrote', () => {
  const show = windowIn('id');
  for (const m of [st.msg('queue.dropped', { n: 3, why: st.ref(st.text('why.alarmReset')), shown: 'G1 X1, ...' }), st.msg('detect.noResponse', { port: 'COM8' })]) {
    assert.equal(show(JSON.parse(JSON.stringify(m))), m.response);
  }
});

test('server: the English log literals are gone; serverText ships in the installer', () => {
  for (const gone of ['"response": "PORT INFO', "'response': \"PORT INFO", 'Probe Completed.', 'Attempting to detect Controller', 'No Response from Controller',
    'Operator clicked Clear Alarm', 'File Upload Failed', 'Network Scan completed', "'Ditolak, tidak dikirim: ' + reason"]) {
    assert.ok(!SRC.includes(gone), gone);
  }
  assert.match(SRC, /const serverText = require\('\.\/serverText'\);/);
  const files = JSON.parse(read('package.json')).build.files;
  assert.ok(files.includes('serverText.js'));
  assert.ok(files.some((f) => f === 'app/**/*' || /^app\//.test(f)), 'app/i18n/server.*.json is under app/');
});

test('window: the console messages of the window itself come from ui.<lang>.json (no English literals left)', () => {
  const files = ['websocket.js', 'jog.js', 'keyboard.js', 'macros.js', 'main.js', 'updates.js', 'viewer.js', 'grbl-settings-enum.js', 'check-size.js'];
  const all = files.map((f) => read('app/js/' + f)).join('\n');
  for (const gone of ['Bidirectional Websocket Interface', 'probably quit or crashed', 'Received new GCODE from API', 'will hit soft-limit',
    'Please wait for machine to be Idle', 'Macro not found for', 'executed on startup!', 'sent to backend', 'GCODE File Loaded',
    'Checking for Updates', 'is available now', 'You are already running', 'No problem, we will ask', "'fg-green'>WebGL Support found",
    "'fg-darkRed'>No WebGL Support found", 'setting definitions from the controller', '"Job completed in "', '"DONE: "', 'tinggi aman G53']) {
    assert.ok(!all.includes(gone), gone);
  }
  const en = JSON.parse(read('app/i18n/ui.en.json')).log;
  assert.equal(en.jogSoftLimit.replace('{axis}', 'X'), 'Unable to jog toward X: it would pass the soft limit');
});
