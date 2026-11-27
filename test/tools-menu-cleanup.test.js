// C8 (2.1.0): Wizards & Tools cleaned up, the OpenBuilds Interface feature gone.
//  - "Prepare USB Flashdrive for Interface" removed (OpenBuilds Interface
//    pendant: its USB profile files, its firmware, its detection);
//  - "Firmware Flashing Tool" (OpenBuilds BlackBox / BLOX / Interface boards)
//    replaced by a link to the UC-100 web flasher, flash.urbancreator.id;
//  - every start downloaded OpenBuilds' Interface firmware.bin from GitHub into
//    userData/upload - on a fresh profile that raised an uncaughtException
//    ENOENT (found 27 Nov while testing E1);
//  - app/Openbuildslogo_5.jpg was used nowhere.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { SRC } = require('./helpers/index-src');

const ROOT = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\r\n/g, '\n');
const HTML = read('app/index.html');

function wizardsMenu() {
  const start = HTML.indexOf('data-i18n-html="ui:wizards.caption"'); // C9: "Wizard & Alat" / "Wizards & Tools"
  assert.notEqual(start, -1);
  return HTML.slice(start, HTML.indexOf('</ul>', start));
}

test('menu: no USB flashdrive prep, no OpenBuilds flashing tool; a flash.urbancreator.id entry instead', () => {
  const menu = wizardsMenu();
  assert.ok(!/Prepare USB Flashdrive/i.test(menu));
  assert.ok(!/openFlashingTool|populateFlashDrivePrepForm/.test(HTML));
  assert.match(menu, /<li onclick="socket\.emit\('openFlasher', true\);"[^>]*><a href="#"><i class="fas fa-microchip fa-fw"><\/i> <span data-i18n="ui:wizards\.flash">Flash Firmware UC-100 \(flash\.urbancreator\.id\)/);
  // the rest of the menu is untouched (C9: its texts by key)
  for (const key of ['surfacing', 'mobileJog', 'calX', 'keyboard', 'jobLog', 'fromLine']) {
    assert.ok(menu.includes('data-i18n="ui:wizards.' + key + '"'), key);
  }
});

test('openFlasher opens the fixed URL - nothing from the client reaches shell.openExternal', () => {
  const marker = 'socket.on("openFlasher", function(data) {';
  const s = SRC.indexOf(marker);
  assert.notEqual(s, -1);
  const src = SRC.slice(s + 'socket.on("openFlasher", '.length, SRC.indexOf('\n  });\n', s) + 4);
  const opened = [];
  const ctx = { require: (m) => (m === 'electron' ? { shell: { openExternal: (u) => opened.push(u) } } : null) };
  vm.createContext(ctx);
  const handler = vm.runInContext('(' + src + ')', ctx);
  handler('https://evil.example');
  handler({ url: 'file:///C:/Windows' });
  assert.deepEqual(opened, ['https://flash.urbancreator.id', 'https://flash.urbancreator.id']);
});

test('no Interface firmware download at start, no Interface code left in the server', () => {
  assert.ok(!SRC.includes('raw.githubusercontent.com/OpenBuilds/firmware'), 'no download from OpenBuilds');
  assert.ok(!/createWriteStream\(path\.join\(uploadsDir, "firmware\.bin"\)\)/.test(SRC));
  for (const gone of ['socket.on("writeInterfaceUsbDrive"', 'socket.on("openInterfaceDir"', 'socket.on("flashInterface"', 'function flashInterface(', '[INTF:', 'status.interface']) {
    assert.ok(!SRC.includes(gone), gone);
  }
  // the generic "no response" message on a silent port stays
  assert.ok(SRC.includes("serverText.msg('detect.noResponse', { port: port.path })")); // C9: the text is in app/i18n/server.<lang>.json
});

// Item 7 (agreed 27 Nov): the rest of the OpenBuilds flashing stack goes too -
// UC-100 / ESP32 firmware is flashed from flash.urbancreator.id, not bundled.
// All 20 root *.bin / *.hex / esptool files were OpenBuilds' (last changed
// 2019-2024, before the fork); there is no Urban Creator firmware among them.
const OPENBUILDS_FLASH_FILES = [
  'blox-bootloader.bin', 'blox-grblhal-cartesian.bin', 'blox-grblhal-corexy.bin', 'blox-partition-table.bin',
  'boot_app0.bin', 'bootloader_qio_80m.bin', 'firmware.bin', 'firmware.partitions.bin',
  'grbl-2axes-nodoor.hex', 'grbl-3axes-nodoor.hex', 'grbl-servo-nodoor.hex', 'grbl.bin',
  'grblhal-bootloader.bin', 'grblhal-grbl3axis-door.bin', 'grblhal-grbl3axis.bin', 'grblhal-grbl4axis.bin', 'grblhal-partition-table.bin',
  'esptool.exe', 'esptool-mac', 'esptool-linux',
];

test('OpenBuilds flashing gone: files, build entries, server handlers, upload route, client listener', () => {
  for (const f of OPENBUILDS_FLASH_FILES) assert.ok(!fs.existsSync(path.join(ROOT, f)), f + ' deleted');
  const pkg = JSON.parse(read('package.json'));
  for (const f of ['*.bin', '*.hex', 'esptool.exe', 'esptool-mac', 'esptool-linux']) {
    assert.ok(!pkg.build.files.includes(f), 'build.files: ' + f);
  }
  assert.equal(pkg.build.asarUnpack, undefined, 'nothing to unpack any more (it only held esptool and *.bin)');
  for (const gone of ['socket.on("flashGrbl"', 'socket.on("flashGrblHal"', 'socket.on("flashBLOX"', 'function flashBLOX(',
    'function flashGrblHal(', "app.post('/uploadCustomFirmware'", 'esptool', 'trackChildProcess', 'firmwareImagePath']) {
    assert.ok(!SRC.includes(gone), gone);
  }
  assert.match(SRC, /app\.post\('\/runjob', \(req, res\) => \{\n  \/\/[^\n]*\n  let upload = multer\(\{\n    storage: storage/, 'multer stays for /runjob');
  assert.ok(!/progStatus/.test(read('app/js/websocket.js')));
});

test('client: the Interface listeners and wizard scripts are gone; files deleted', () => {
  const ws = read('app/js/websocket.js');
  assert.ok(!/socket\.on\('interfaceDrive'|socket\.on\("interfaceOutdated"/.test(ws));
  assert.ok(!/wizards\/(interface|flashingtool2?)\//.test(HTML));
  for (const p of ['app/Openbuildslogo_5.jpg', 'app/wizards/interface', 'app/wizards/flashingtool', 'app/wizards/flashingtool2']) {
    assert.ok(!fs.existsSync(path.join(ROOT, p)), p + ' deleted');
  }
});
