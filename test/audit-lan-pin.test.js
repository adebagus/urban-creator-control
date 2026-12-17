// Audit 2.1.2 (3): the server listens on every network (0.0.0.0) so the phone
// can jog - but any device on the same WiFi could then run jobs, move the
// machine or send raw commands, without a password. Now a device that is not
// this PC needs the LAN PIN (6 digits, random, kept in userData), shown in
// the Jog Widget and carried by its QR code. This PC's own windows
// (localhost) need nothing, and LightBurn's /upload (opens a file, never runs
// it) still works from another PC.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');

const ROOT = path.join(__dirname, '..');
const SRC = fs.readFileSync(path.join(ROOT, 'index.js'), 'utf8');
const WS = fs.readFileSync(path.join(ROOT, 'app', 'js', 'websocket.js'), 'utf8');
const WIDGET = fs.readFileSync(path.join(ROOT, 'app', 'js', 'widget.js'), 'utf8');
const HTML = fs.readFileSync(path.join(ROOT, 'app', 'index.html'), 'utf8');

function grab(name) {
  const start = SRC.indexOf('function ' + name + '(');
  assert.notEqual(start, -1, name);
  return SRC.slice(start, SRC.indexOf('\n}\n', start) + 2);
}
function grabVar(re) { const m = SRC.match(re); assert.ok(m, String(re)); return m[0]; }

function server(dir) {
  const used = [];
  const ctx = {
    crypto, Buffer, fs, path, Date, String, JSON,
    electronApp: { getPath: () => dir },
    serialLog() {},
    app: { use(fn) { used.push(fn); } },
  };
  vm.createContext(ctx);
  vm.runInContext([
    grabVar(/var lanPin = null;\n/), grabVar(/var lanPinFailures = \{\};[^\n]*\n/),
    grabVar(/var LAN_PIN_MAX_TRIES = [^\n]*\n/), grabVar(/var LAN_PIN_LOCK_MS = [^\n]*\n/),
    ...['isLoopbackPeer', 'lanPinFile', 'getLanPin', 'lanPinMatches', 'lanAccessAllowed'].map(grab),
  ].join('\n'), ctx);
  const mw = SRC.slice(SRC.indexOf('app.use(function lanPinForRunJob'), SRC.indexOf('\n});\n', SRC.indexOf('app.use(function lanPinForRunJob')) + 4);
  vm.runInContext(mw, ctx);
  ctx.runJobGate = used[0];
  return ctx;
}
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'uc-pin-'));

test('this PC (127.0.0.1, ::1, ::ffff:127.0.0.1) needs no PIN', () => {
  const s = server(tmp());
  for (const a of ['127.0.0.1', '::1', '::ffff:127.0.0.1']) assert.equal(s.lanAccessAllowed(a, ''), true, a);
});

test('another device needs the right PIN', () => {
  const s = server(tmp());
  const pin = s.getLanPin();
  assert.match(pin, /^\d{6}$/);
  assert.equal(s.lanAccessAllowed('192.168.1.20', ''), false);
  assert.equal(s.lanAccessAllowed('192.168.1.20', '000000' === pin ? '111111' : '000000'), false);
  assert.equal(s.lanAccessAllowed('::ffff:192.168.1.20', pin), true);
});

test('the PIN survives a restart (kept in userData), and is random per installation', () => {
  const dir = tmp();
  const a = server(dir).getLanPin();
  assert.equal(server(dir).getLanPin(), a);
  assert.ok(fs.existsSync(path.join(dir, 'lan-pin.json')));
  const others = new Set([1, 2, 3, 4, 5].map(() => server(tmp()).getLanPin()));
  assert.ok(others.size > 1);
});

test('5 wrong PINs lock that device out for a minute, even with the right PIN', () => {
  const s = server(tmp());
  const pin = s.getLanPin();
  const wrong = pin === '123456' ? '654321' : '123456';
  for (let i = 0; i < 5; i++) s.lanAccessAllowed('192.168.1.66', wrong);
  assert.equal(s.lanAccessAllowed('192.168.1.66', pin), false);
  assert.equal(s.lanAccessAllowed('192.168.1.20', pin), true, 'another device is not affected');
});

test('POST /runjob from another device: 403 without the PIN, allowed with X-UC-PIN; from this PC as before', () => {
  const s = server(tmp());
  const pin = s.getLanPin();
  function call(addr, headers, p) {
    let status = 200; let nexted = false;
    const res = { status(c) { status = c; return this; }, send() { return this; } };
    s.runJobGate({ method: 'POST', path: p || '/runjob', socket: { remoteAddress: addr }, headers: headers || {}, query: {} }, res, () => { nexted = true; });
    return nexted ? 'next' : status;
  }
  assert.equal(call('192.168.1.20'), 403);
  assert.equal(call('192.168.1.20', { 'x-uc-pin': pin }), 'next');
  assert.equal(call('127.0.0.1'), 'next');
  assert.equal(call('192.168.1.20', {}, '/upload'), 'next', '/upload (LightBurn) is not gated');
});

test('server: every socket passes the PIN gate; only this PC is told the PIN', () => {
  assert.match(SRC, /io\.use\(function lanPinGate\(socket, next\) \{[\s\S]*?lanAccessAllowed\(peer, given\)[\s\S]*?next\(new Error\('pin'\)\);/);
  assert.match(SRC, /io\.on\("connection", function\(socket\) \{[\s\S]{0,200}if \(isLoopbackPeer\(socket\.handshake && socket\.handshake\.address\)\) \{\s*socket\.emit\('lanPin', getLanPin\(\)\);/);
  assert.doesNotMatch(SRC, /io\.sockets\.emit\('lanPin'/);
  assert.match(SRC, /http\.listen\(config\.webPort, '0\.0\.0\.0'/, 'the phone still reaches the server');
});

test('page: sends the PIN from ?pin= or what it kept, asks for it when refused', () => {
  assert.match(WS, /auth: function\(cb\) \{\s*cb\(\{ pin: lanPinForPage\(\) \}\);/);
  assert.match(WS, /socket\.on\('connect_error', function\(err\) \{\s*if \(err && err\.message === 'pin'\) askLanPin\(\);/);
  assert.match(WS, /localStorage\.setItem\('ucLanPin'/);
});

test('Jog Widget: shows the PIN and puts it in the QR code', () => {
  assert.match(HTML, /id="jogpin"/);
  assert.match(WIDGET, /"\/jog\/" \+ \(pin \? "\?pin=" \+ pin : ""\)/);
});
