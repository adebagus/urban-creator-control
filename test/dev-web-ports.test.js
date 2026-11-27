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

// The fallback walk: each busy port moves on to the next one; only when the
// LAST one (4220 / 4320) is also busy does it give up. Before 2.1.0 the
// throw came one step early, so the last fallback port was never tried.
function walk(list) {
  const start = SRC.indexOf('config.nextWebPort = function() {');
  assert.ok(start !== -1, 'config.nextWebPort defined');
  let depth = 0, end = -1;
  for (let i = SRC.indexOf('{', start); i < SRC.length; i++) {
    if (SRC[i] === '{') depth++;
    else if (SRC[i] === '}' && --depth === 0) { end = i + 1; break; }
  }
  const ctx = { config: { webPorts: list, webPortIdx: 0 } };
  vm.createContext(ctx);
  vm.runInContext(SRC.slice(start, end), ctx);
  const tried = [];
  let error = null;
  for (let n = 0; n < list.length + 1; n++) {
    try { tried.push(ctx.config.nextWebPort()); } catch (e) { error = e; break; }
  }
  return { tried, error, config: ctx.config };
}

for (const devRun of [false, true]) {
  test('nextWebPort (' + (devRun ? 'dev' : 'installed') + '): tries every port, the last one included, then gives up', () => {
    const list = ports(devRun).http;
    const { tried, error, config } = walk(list);
    assert.deepEqual(tried, [...list], 'all ' + list.length + ' ports are tried in order');
    assert.equal(config.webPort, list[list.length - 1]);
    assert.ok(error, 'the call after the last port throws');
    assert.match(error.message, /No ports were available/);
    assert.match(error.message, new RegExp(list.join(',')));
  });
}

// A fallback port is listened on the same host as the first one (0.0.0.0).
// Without a host Node binds '::' (IPv6 dual-stack), and Windows lets that
// share a port another process already holds on 0.0.0.0 - seen live 27 Nov:
// with 4100+4120 busy the dev app "started" on 4120 next to the other owner.
test('httpServerError: the fallback port is listened on 0.0.0.0, like the first one', () => {
  assert.match(SRC, /const httpserver = http\.listen\(config\.webPort, '0\.0\.0\.0', httpServerSuccess\)/);
  const src = grab('httpServerError');
  assert.ok(src, 'httpServerError defined');
  const calls = [];
  const ctx = {
    console: { error() {} },
    config: { nextWebPort: () => 4120 },
    httpserver: { listen: (...a) => calls.push(a) }
  };
  vm.createContext(ctx);
  vm.runInContext(src, ctx);
  ctx.httpServerError(new Error('listen EADDRINUSE'));
  assert.equal(calls.length, 1);
  assert.equal(calls[0][0], 4120);
  assert.equal(calls[0][1], '0.0.0.0');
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
