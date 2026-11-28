// Bench 2.1.0 (UC-100) B6: the connection log said "Firmware terdeteksi:
// gnea versi 1.1f ..." for GRBL Mythos - "gnea" is the upstream GitHub
// account the platform field is named after, meaningless to an operator.
// Now the firmware's own name: "GRBL Mythos 4A-AS", "grblHAL", "Grbl".
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { SRC } = require('./helpers/serial-sim');

function load() {
  const a = SRC.indexOf('function firmwareDisplayName(');
  assert.notEqual(a, -1, 'firmwareDisplayName exists');
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(SRC.slice(a, SRC.indexOf('\n}\n', a) + 2), ctx);
  return ctx.firmwareDisplayName;
}

test('names: GRBL Mythos (with its axes), grblHAL, plain Grbl; never "gnea"', () => {
  const name = load();
  assert.equal(name({ type: 'grbl', platform: 'gnea', variant: 'mythos', axes: '4A-AS' }), 'GRBL Mythos 4A-AS');
  assert.equal(name({ type: 'grbl', platform: 'gnea', variant: 'mythos', axes: '' }), 'GRBL Mythos');
  assert.equal(name({ type: 'grbl', platform: 'grblHAL', variant: '' }), 'grblHAL');
  assert.equal(name({ type: 'grbl', platform: 'gnea', variant: '' }), 'Grbl');
  assert.equal(name({ type: 'grbl', platform: '', variant: '' }), 'Grbl');
});

test('both "Firmware terdeteksi" lines (USB, telnet) use it', () => {
  const uses = SRC.match(/serverText\.msg\('detect\.firmware', \{ platform: firmwareDisplayName\(status\.machine\.firmware\),/g) || [];
  assert.equal(uses.length, 2);
  assert.doesNotMatch(SRC, /detect\.firmware', \{ platform: status\.machine\.firmware\.platform/);
});
