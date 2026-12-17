// audit 2.1.2 (11): an uncaught error inside the app was only written to the
// log - a running job went on with the sender in an unknown state and nobody
// was told. Now a running job is paused (feed hold, the same as the Pause
// button: Resume goes on) and every window gets a red message saying why.
// With no job running nothing is paused. The handler itself never throws.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const SRC = fs.readFileSync(path.join(__dirname, '..', 'index.js'), 'utf8');
const ID = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'app', 'i18n', 'server.id.json'), 'utf8'));
const EN = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'app', 'i18n', 'server.en.json'), 'utf8'));

function handlerWith(connectionStatus, opts = {}) {
  const at = SRC.indexOf("process.on('uncaughtException', function(err) {");
  assert.notEqual(at, -1);
  const src = SRC.slice(at, SRC.indexOf('\n})\n', at) + 3);
  let handler = null;
  const seen = { paused: 0, toasts: [] };
  const ctx = {
    process: { on(ev, fn) { if (ev === 'uncaughtException') handler = fn; } },
    DEBUG: false, console: { log() {} }, debug_log() {}, serialLog() {},
    status: { comms: { connectionStatus } },
    pause() { if (opts.pauseThrows) throw new Error('boom'); seen.paused++; },
    io: { sockets: { emit(ev, d) { if (ev === 'toastError') seen.toasts.push(d); } } },
    serverText: { text: (k) => 'T:' + k },
  };
  vm.createContext(ctx);
  vm.runInContext(src, ctx);
  return { fire: (e) => handler(e), seen };
}

test('an uncaught error during a running job pauses it and says so', () => {
  const h = handlerWith(3);
  h.fire(new Error('something broke'));
  assert.equal(h.seen.paused, 1);
  assert.deepEqual(h.seen.toasts, ['T:job.internalErrorPaused']);
});

test('no job running (idle, or already paused): nothing is paused', () => {
  for (const s of [0, 1, 2, 4]) {
    const h = handlerWith(s);
    h.fire(new Error('x'));
    assert.equal(h.seen.paused, 0, 'status ' + s);
  }
});

test('the handler never throws, even if pausing fails', () => {
  const h = handlerWith(3, { pauseThrows: true });
  assert.doesNotThrow(() => h.fire(new Error('x')));
});

test('the message exists in both languages and says how to go on', () => {
  assert.match(ID.job.internalErrorPaused, /Resume|Lanjut/);
  assert.match(EN.job.internalErrorPaused, /Resume/);
});
