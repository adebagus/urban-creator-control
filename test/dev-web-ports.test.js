// E1 (2.1.0): a dev run (`electron .`, not packaged) uses its own ports, so a
// dev app and an installed one never fight over a port - and each keeps a
// fixed origin for its localStorage. 27 Nov: dev opened next to the installed
// app fell back to 4020 and saw another localStorage (origin localhost:4020).
// The installed app keeps 4000 (its users' localStorage lives on
// http://localhost:4000); dev data that lived on 4000 is no longer visible to
// dev runs (accepted). WEB_PORT / WEB_PORT_SSL still override both.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { SRC, grab } = require('./helpers/index-src');

function ports(devRun) {
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(grab('defaultWebPorts'), ctx);
  return ctx.defaultWebPorts(devRun);
}

test('installed (packaged) build: unchanged - http 4000 first (+ 4020/4200/4220), https 4001', () => {
  const p = ports(false);
  assert.deepEqual([...p.http], [4000, 4020, 4200, 4220]);
  assert.equal(p.https, 4001);
});

test('dev run: its own range, sharing no port with the installed app (nor OpenBuilds CONTROL\'s 3000 range)', () => {
  const dev = ports(true), rel = ports(false);
  assert.deepEqual([...dev.http], [4100, 4120, 4300, 4320]);
  assert.equal(dev.https, 4101);
  const all = (p) => [...p.http, p.https];
  for (const port of all(dev)) {
    assert.ok(!all(rel).includes(port), port + ' is not a release port');
    assert.ok(port < 3000 || port > 3300, port + ' is not an OpenBuilds CONTROL port');
  }
});

test('index.js: the ports come from defaultWebPorts(isDevRun); a plain-node run counts as not dev; env overrides kept', () => {
  assert.match(SRC, /var defaultPorts = defaultWebPorts\(isDevRun\);/);
  assert.match(SRC, /config\.webPorts = defaultPorts\.http;/);
  assert.match(SRC, /config\.webPort = process\.env\.WEB_PORT \|\| config\.nextWebPort\(\);/);
  assert.match(SRC, /config\.webPortSsl = process\.env\.WEB_PORT_SSL \|\| defaultPorts\.https;/);
  const isDev = SRC.match(/var isDevRun = [\s\S]*?\}\)\(\);/);
  assert.ok(isDev, 'isDevRun defined');
  // under plain node require('electron') is a path string - no .app
  const ctx = { require: () => 'C:\\electron.exe' };
  vm.createContext(ctx);
  vm.runInContext(isDev[0], ctx);
  assert.equal(ctx.isDevRun, false);
  for (const [isPackaged, expected] of [[false, true], [true, false]]) {
    const c = { require: () => ({ app: { isPackaged } }) };
    vm.createContext(c);
    vm.runInContext(isDev[0], c);
    assert.equal(c.isDevRun, expected);
  }
});
