// E4 (2.1.0): every app start logged
//   TypeError: Cannot read properties of null (reading 'electron')
// from app/js/websocket.js's socket.on('sysinfo') handler. index.js sent
// "sysinfo" on every new socket connection (and every minute) with
// systemInformation still unset - it is gathered asynchronously at start
// (getSystemInfo). Now the server sends it only once it exists (getSystemInfo
// sends it itself when it is ready), and the client ignores an empty one.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { read, SRC, grab } = require('./helpers/index-src');

function loadEmit(systemInformation) {
  const sent = [];
  const ctx = { systemInformation, io: { sockets: { emit: (ev, d) => sent.push([ev, d]) } } };
  vm.createContext(ctx);
  vm.runInContext(grab('emitSysinfo'), ctx);
  return { ctx, sent };
}

test('server: nothing is sent while the system information is not gathered yet', () => {
  for (const v of [undefined, null]) {
    const { ctx, sent } = loadEmit(v);
    ctx.emitSysinfo();
    assert.deepEqual(sent, []);
  }
});

test('server: once gathered it is sent as before', () => {
  const info = { electron: { version: '45.5.0' }, hardware: {} };
  const { ctx, sent } = loadEmit(info);
  ctx.emitSysinfo();
  assert.equal(sent.length, 1);
  assert.equal(sent[0][0], 'sysinfo');
  assert.equal(sent[0][1], info);
});

test('server: the connection handler and the 60 s refresh go through emitSysinfo(), never a raw emit of the variable', () => {
  const raw = SRC.match(/io\.sockets\.emit\("sysinfo", systemInformation\)/g) || [];
  assert.equal(raw.length, 1, 'only inside emitSysinfo()');
  assert.match(grab('emitSysinfo'), /io\.sockets\.emit\("sysinfo", systemInformation\)/);
  const conn = SRC.slice(SRC.indexOf('io.on("connection", function(socket) {'), SRC.indexOf('// P9: an unfinished job left over'));
  assert.equal((conn.match(/emitSysinfo\(\)/g) || []).length, 2, conn.slice(0, 400));
});

test('client: an empty "sysinfo" is ignored without an exception', () => {
  const ws = read('app/js/websocket.js');
  const start = ws.indexOf("socket.on('sysinfo', function(sysinfo) {");
  assert.ok(start > 0);
  const body = ws.slice(start, ws.indexOf('\n  });', start) + 5);
  const handler = body.replace("socket.on('sysinfo', ", '(').replace(/\}\);\s*$/, '})');
  const ctx = { console: { log() {} }, $: () => new Proxy({}, { get: () => () => ({}) }), lastsysinfo: 'old' };
  vm.createContext(ctx);
  const fn = vm.runInContext(handler, ctx);
  assert.doesNotThrow(() => fn(null));
  assert.doesNotThrow(() => fn(undefined));
  assert.equal(ctx.lastsysinfo, 'old', 'the last real system information is kept');
});
