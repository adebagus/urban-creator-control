// Bench 2.1.0 (UC-100) B5: Troubleshooting showed every IPv4 / IPv6 address
// in full - and that page often ends up in a screenshot or a video. Now the
// host part is hidden: 192.168.1.37 -> 192.168.1.x, an IPv6 address keeps
// only its first group (fe80:x:x:x...). Loopback is dropped (says nothing).
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const WS = fs.readFileSync(path.join(__dirname, '..', 'app', 'js', 'websocket.js'), 'utf8').replace(/\r\n/g, '\n');

function load() {
  const grab = (name) => {
    const a = WS.indexOf('function ' + name + '(');
    assert.notEqual(a, -1, name + ' exists');
    return WS.slice(a, WS.indexOf('\n}\n', a) + 2);
  };
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(grab('maskIpAddress') + grab('maskedIpList'), ctx);
  return ctx;
}

test('IPv4: the last part hidden', () => {
  const { maskIpAddress } = load();
  assert.equal(maskIpAddress('192.168.1.37'), '192.168.1.x');
  assert.equal(maskIpAddress('10.0.0.5'), '10.0.0.x');
});

test('IPv6: only the first group kept', () => {
  const { maskIpAddress } = load();
  assert.equal(maskIpAddress('fe80::1c2d:3e4f:5a6b:7c8d'), 'fe80:x:x:x');
  assert.equal(maskIpAddress('2001:db8:85a3::8a2e:370:7334'), '2001:x:x:x');
});

test('the list: loopback dropped, duplicates once, masked, joined with " / "', () => {
  const { maskedIpList } = load();
  const net = [
    { iface: 'Loopback', addresses: [{ address: '127.0.0.1' }, { address: '::1' }] },
    { iface: 'Wi-Fi', addresses: [{ address: 'fe80::aaaa:bbbb:cccc:dddd' }, { address: '192.168.1.37' }] },
    { iface: 'Ethernet', addresses: [{ address: '192.168.1.40' }] },
  ];
  assert.equal(maskedIpList(net), 'fe80:x:x:x / 192.168.1.x');
});

test('#ipspecs gets the masked list, never the raw addresses', () => {
  assert.match(WS, /\$\("#ipspecs"\)\.html\(maskedIpList\(sysinfo\.network\)\)/);
  assert.doesNotMatch(WS, /flatMap\(iface => iface\.addresses\.map\(addr => addr\.address\)\)\.join/);
});
