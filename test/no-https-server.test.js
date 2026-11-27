// 2.1.0 (item 7 follow-up): the HTTPS server on 4001 (dev 4101) is gone.
// Nothing used it: the app window loads http://localhost:<port>/, the Jog
// Widget's link and QR code are http://<LAN ip>:<port>/jog (widget.js). It
// only served the same pages with a self-signed key - the SAME private key in
// the public repo and in every installation (dev-selfsigned-key.pem). Key and
// certificate are deleted from the repo and the installer.
// (Before: E2 made a busy 4001 a warning instead of an uncaughtException;
// with no HTTPS server there is no such port to be busy.)
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { SRC, grab } = require('./helpers/index-src');

const ROOT = path.join(__dirname, '..');

test('no HTTPS server, no TLS key or certificate loaded', () => {
  for (const gone of ['https.createServer', 'httpsserver', 'httpsOptions', 'webPortSsl', 'WEB_PORT_SSL', "require('https')", 'dev-selfsigned']) {
    assert.ok(!SRC.includes(gone), gone);
  }
  assert.match(SRC, /io\.attach\(httpserver\);/);
  assert.match(SRC, /\[httpserver\]\.forEach\(function\(server\) \{/, 'quit closes the one backend server');
});

test('the key and certificate are out of the repo and the installer', () => {
  for (const f of ['dev-selfsigned-key.pem', 'dev-selfsigned-cert.pem']) {
    assert.ok(!fs.existsSync(path.join(ROOT, f)), f);
  }
  const files = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).build.files;
  assert.ok(!files.some((f) => /\.pem$/.test(f)), files.join(' '));
});

test('ports: http only (installed 4000.., dev 4100..)', () => {
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(grab('defaultWebPorts'), ctx);
  assert.equal(JSON.stringify(ctx.defaultWebPorts(false)), JSON.stringify({ http: [4000, 4020, 4200, 4220] }));
  assert.equal(JSON.stringify(ctx.defaultWebPorts(true)), JSON.stringify({ http: [4100, 4120, 4300, 4320] }));
});

test('allowed origins: only http on this machine\'s addresses', () => {
  const ctx = {
    config: { webPort: 4000 },
    require: (m) => (m === 'os' ? { networkInterfaces: () => ({ wifi: [{ family: 'IPv4', internal: false, address: '192.168.1.15' }] }) } : null),
  };
  vm.createContext(ctx);
  vm.runInContext(grab('getAllowedOrigins'), ctx);
  assert.deepEqual([...ctx.getAllowedOrigins()], ['http://localhost:4000', 'http://127.0.0.1:4000', 'http://192.168.1.15:4000']);
});
