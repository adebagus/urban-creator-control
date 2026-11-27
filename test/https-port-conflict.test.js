// E2 (2.1.0): a second instance (dev next to an installed app) could not bind
// the HTTPS port 4001, and with no 'error' listener on that server the
// EADDRINUSE went to process 'uncaughtException' (serial.log: "[ERROR]
// uncaughtException: Error: listen EADDRINUSE ... :::4001"). The renderer
// only ever uses plain http, so this is not an error: a warning line now.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { SRC, grab } = require('./helpers/index-src');

function load() {
  const logged = [];
  const ctx = { config: { webPortSsl: 4001 }, serialLog: (level, msg) => logged.push([level, msg]) };
  vm.createContext(ctx);
  vm.runInContext(grab('httpsServerError'), ctx);
  return { ctx, logged };
}

test('port in use: one WARN line naming the port, no exception', () => {
  const { ctx, logged } = load();
  const err = Object.assign(new Error('listen EADDRINUSE: address already in use :::4001'), { code: 'EADDRINUSE' });
  assert.doesNotThrow(() => ctx.httpsServerError(err));
  assert.equal(logged.length, 1);
  assert.equal(logged[0][0], 'warn');
  assert.match(logged[0][1], /HTTPS server not started: port 4001 is already in use/);
  assert.match(logged[0][1], /the app itself uses plain http/);
});

test('any other HTTPS server error is logged as an error, still without an exception', () => {
  const { ctx, logged } = load();
  assert.doesNotThrow(() => ctx.httpsServerError(Object.assign(new Error('EACCES'), { code: 'EACCES' })));
  assert.equal(logged[0][0], 'error');
  assert.match(logged[0][1], /HTTPS server error on port 4001: EACCES/);
});

test('the HTTPS server has the handler attached', () => {
  assert.match(SRC, /const httpsserver = https\.createServer\(httpsOptions, app\)\.listen\(config\.webPortSsl, function\(\) \{[\s\S]*?\}\)\.on\('error', httpsServerError\);/);
});
