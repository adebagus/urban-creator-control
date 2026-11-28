// Bench 2.1.0 (UC-100) B8: the "Pindai Jaringan" dialog (IP range) was
// English only. Every text is t('ui:scan.*') now, in id and en.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');

test('scanNetwork(): no English literal left, every text from ui:scan.*', () => {
  const ws = read('app/js/websocket.js');
  const a = ws.indexOf('function scanNetwork() {');
  const body = ws.slice(a, ws.indexOf('\n}\n', a));
  for (const s of ['Enter the IP address range', 'Warning: This may disconnect', '>IP Range<', '"Network Scan"', '"Start Scan"', 'caption: "Cancel"']) {
    assert.ok(!body.includes(s), 'still English: ' + s);
  }
  for (const k of ['title', 'intro', 'warning', 'range', 'start', 'cancel']) {
    assert.ok(body.includes("t('ui:scan." + k + "')"), k);
    for (const l of ['id', 'en']) assert.ok(JSON.parse(read('app/i18n/ui.' + l + '.json')).scan[k], l + ' scan.' + k);
  }
  assert.equal(JSON.parse(read('app/i18n/ui.id.json')).scan.title, 'Pindai Jaringan');
});
