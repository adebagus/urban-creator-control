// D3 (2.1.0): Troubleshooting > "Ekspor Log & Info (.zip)" - one file for
// support with serial.log, app/Electron versions, the firmware from $I, the
// last $$ and OS info. No motherboard serial number, no network addresses.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const zlib = require('node:zlib');
const { SRC } = require('./helpers/index-src');
const sb = require('../supportBundle');

const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');

// An independent reader: end-of-central-directory -> central entries -> local
// data, inflated with zlib and checked against Node's own CRC-32.
function unzip(buf) {
  const eocd = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  assert.ok(eocd >= 0, 'end of central directory');
  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  const out = {};
  for (let i = 0; i < count; i++) {
    assert.equal(buf.readUInt32LE(p), 0x02014b50, 'central header');
    const method = buf.readUInt16LE(p + 10);
    const crc = buf.readUInt32LE(p + 16);
    const csize = buf.readUInt32LE(p + 20);
    const size = buf.readUInt32LE(p + 24);
    const nlen = buf.readUInt16LE(p + 28);
    const elen = buf.readUInt16LE(p + 30);
    const clen = buf.readUInt16LE(p + 32);
    const local = buf.readUInt32LE(p + 42);
    const name = buf.slice(p + 46, p + 46 + nlen).toString('utf8');
    assert.equal(buf.readUInt32LE(local), 0x04034b50, 'local header of ' + name);
    const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
    const raw = buf.slice(start, start + csize);
    const data = method === 8 ? zlib.inflateRawSync(raw) : raw;
    assert.equal(data.length, size, name + ' size');
    if (zlib.crc32) assert.equal(zlib.crc32(data), crc, name + ' crc (node)');
    assert.equal(sb.crc32(data), crc, name + ' crc');
    out[name] = data.toString('utf8');
    p += 46 + nlen + elen + clen;
  }
  return out;
}

test('crc32 matches the standard check value', () => {
  assert.equal(sb.crc32(Buffer.from('123456789')), 0xCBF43926);
});

const SYS = {
  operatingSystem: { distro: 'Microsoft Windows 11 Home', version: '10.0.26300' },
  hardware: {
    cpu: [{ model: 'Intel i3-1005G1' }, { model: 'Intel i3-1005G1' }],
    motherboard: { manufacturer: 'Infinix', model: 'EM_IC819', version: 'V2.0', serialNumber: 'SN-SECRET-123' },
    gpu: [{ model: 'Intel UHD', vram: 1024 }],
  },
  network: [{ interface: 'Wi-Fi', addresses: [{ address: '192.168.1.15', mac: 'aa:bb:cc:dd:ee:ff' }] }],
};

function bundle(extra) {
  return sb.buildSupportBundle(Object.assign({
    when: new Date(2026, 10, 27, 21, 5, 9),
    appVersion: '2.1.0', packaged: true,
    versions: { electron: '45.5.0', chrome: '156.0.8078.109', node: '24.22.3' },
    os: { type: 'Windows_NT', release: '10.0.26300', platform: 'win32', arch: 'x64', version: 'Windows 11 Home', totalmem: 8 * 1048576 * 1024, freemem: 1048576 * 1024 },
    sys: SYS,
    connection: { connectionStatus: 2, port: 'COM8', runStatus: 'Idle', alarm: '' },
    serialLog: '[2026-11-27T13:00:00.000Z] [INFO] hello\n',
    firmware: { type: 'grbl', platform: 'gnea', variant: 'mythos', version: '1.1f', date: '20261126', build: '53AS', axes: '4A-AS' },
    machineName: 'grbl mythos', versionLine: '[VER:1.1f.20261126.53AS.4A-AS:Grbl Mythos ]',
    settings: { '100': 400, '0': 10, '309': 1, '22': 0 }, stale: false,
  }, extra || {}));
}

test('the bundle: name, four files, a valid zip', () => {
  const b = bundle();
  assert.equal(b.name, 'uc-control-support-20261127-210509.zip');
  const files = unzip(b.buffer);
  assert.deepEqual(Object.keys(files), ['info.txt', 'firmware.txt', 'settings.txt', 'serial.log']);
  assert.equal(files['serial.log'], '[2026-11-27T13:00:00.000Z] [INFO] hello\n');
});

test('info.txt: app/Electron/Chromium/Node versions, OS, CPU, RAM, board, GPU, connection - no serial number, no network', () => {
  const info = unzip(bundle().buffer)['info.txt'];
  assert.match(info, /App: Urban Creator CONTROL 2\.1\.0/);
  assert.match(info, /Electron: 45\.5\.0 {2}Chromium: 156\.0\.8078\.109 {2}Node: 24\.22\.3/);
  assert.match(info, /OS: Windows_NT 10\.0\.26300 \(win32, x64\)/);
  assert.match(info, /CPU: Intel i3-1005G1 x2/);
  assert.match(info, /RAM: 8192 MB total/);
  assert.match(info, /Motherboard: Infinix EM_IC819/);
  assert.match(info, /GPU: Intel UHD \(1024 MB\)/);
  assert.match(info, /Koneksi: terhubung ke COM8, status controller: Idle/);
  const all = Object.values(unzip(bundle().buffer)).join('\n');
  assert.ok(!all.includes('SN-SECRET-123'), 'no motherboard serial number');
  assert.ok(!all.includes('192.168.1.15') && !all.includes('aa:bb:cc'), 'no network addresses');
});

test('firmware.txt and settings.txt: the $I line, Mythos variant, $$ in numeric order', () => {
  const f = unzip(bundle().buffer);
  assert.match(f['firmware.txt'], /\$I \[VER:\] line: \[VER:1\.1f\.20261126\.53AS\.4A-AS:Grbl Mythos \]/);
  assert.match(f['firmware.txt'], /Variant: mythos\nVersion: 1\.1f\nDate: 20261126\nBuild: 53AS\nAxes: 4A-AS/);
  assert.match(f['settings.txt'], /\n\$0=10\n\$22=0\n\$100=400\n\$309=1\n$/);
});

test('after the port closed: the last connection\'s firmware and $$, marked so; nothing yet: said so', () => {
  const stale = unzip(bundle({ stale: true }).buffer);
  assert.match(stale['settings.txt'], /\(dari koneksi terakhir\)/);
  assert.match(stale['firmware.txt'], /\(dari koneksi terakhir\)/);
  // sysinfo not gathered yet (just after start): the CPU from os.cpus()
  const early = unzip(bundle({ sys: null, os: { type: 'Windows_NT', release: '10', platform: 'win32', arch: 'x64', cpu: 'Intel i3 x8', totalmem: 1, freemem: 1 } }).buffer);
  assert.match(early['info.txt'], /CPU: Intel i3 x8/);
  assert.match(SRC, /cpu: os\.cpus\(\)\.length \? os\.cpus\(\)\[0\]\.model \+ ' x' \+ os\.cpus\(\)\.length : ''/);
  const none = unzip(bundle({ firmware: null, settings: {}, serialLog: null, versionLine: '' }).buffer);
  assert.match(none['settings.txt'], /belum ada \$\$/);
  assert.match(none['firmware.txt'], /belum teridentifikasi/);
  assert.match(none['serial.log'], /serial\.log belum ada/);
});

// ---------- the server handler, in a vm with a fake save dialog ----------

function runHandler(opts) {
  const marker = 'socket.on("exportSupportBundle", function(data) {';
  const s = SRC.indexOf(marker);
  assert.notEqual(s, -1, 'handler present');
  const src = SRC.slice(s + 'socket.on("exportSupportBundle", '.length, SRC.indexOf('\n  });\n', s) + 4);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'uc-sb-'));
  fs.writeFileSync(path.join(dir, 'serial.log'), 'LOG LINE\n');
  const env = { emitted: [], logs: [], dialogs: [], remembered: [] };
  const ctx = {
    fs, path, os, supportBundle: sb, process, JSON, Object, Date,
    getUserDataDir: () => dir,
    electronApp: { getVersion: () => '2.1.0', isPackaged: false },
    systemInformation: SYS,
    status: { comms: { connectionStatus: 0, interfaces: { activePort: '' }, runStatus: 'Disconnected', alarm: '' }, machine: { name: '', firmware: { type: '' } } },
    controllerSettings: {}, lastControllerSettings: { '100': 400 }, lastFirmware: { type: 'grbl', platform: 'gnea', variant: 'mythos', version: '1.1f' },
    lastMachineName: 'grbl mythos', lastVersionLine: '[VER:1.1f.20261126.53AS.4A-AS:Grbl Mythos ]',
    jogWindow: {},
    dialog: { showSaveDialog: (w, o) => { env.dialogs.push(o); return Promise.resolve(opts.answer(dir, o)); } },
    dialogStartDir: () => dir,
    serverText: require('../serverText'),
    rememberDialogDir: (k, d) => env.remembered.push([k, d]),
    serialLog: (l, m) => env.logs.push(l + ': ' + m),
    io: { sockets: { emit: (e, d) => env.emitted.push([e, d]) } },
    socket: { emit: (e, d) => env.toRequester.push([e, d]) }, // bench 2.1.0 B7
    lastSupportBundlePath: '',
  };
  env.toRequester = [];
  env.ctx = ctx;
  if (opts.failWrite) ctx.fs = Object.assign({}, fs, { writeFileSync: () => { throw new Error('disk full'); } });
  vm.createContext(ctx);
  vm.runInContext('(' + src + ')', ctx)(true);
  env.dir = dir;
  return env;
}
const settle = () => new Promise((r) => setTimeout(r, 20));

test('handler: asks where to save (zip, a dated name), writes the bundle, says where', async () => {
  const env = runHandler({ answer: (dir, o) => ({ canceled: false, filePath: path.join(dir, o.defaultPath.split(/[\\/]/).pop()) }) });
  await settle();
  assert.equal(env.dialogs.length, 1);
  assert.equal(JSON.stringify(env.dialogs[0].filters), JSON.stringify([{ name: 'ZIP', extensions: ['zip'] }]));
  const name = path.basename(env.dialogs[0].defaultPath);
  assert.match(name, /^uc-control-support-\d{8}-\d{6}\.zip$/);
  const files = unzip(fs.readFileSync(path.join(env.dir, name)));
  assert.equal(files['serial.log'], 'LOG LINE\n');
  assert.match(files['settings.txt'], /\(dari koneksi terakhir\)\n\$100=400/, 'disconnected: the last $$');
  assert.match(files['firmware.txt'], /Variant: mythos/);
  assert.deepEqual(env.remembered, [['support', env.dir]]);
  assert.equal(env.emitted[0][1].type, 'success');
  assert.match(env.emitted[0][1].response, /^Tersimpan: /);
});

test('bench 2.1.0 B7: saved -> the requesting window gets supportBundleResult {ok, path} (a visible "berhasil" + where); the path is remembered for "Buka folder"', async () => {
  const env = runHandler({ answer: (dir, o) => ({ canceled: false, filePath: path.join(dir, 'b.zip') }) });
  await settle();
  assert.equal(env.toRequester.length, 1);
  assert.equal(env.toRequester[0][0], 'supportBundleResult');
  assert.equal(env.toRequester[0][1].ok, true);
  assert.equal(env.toRequester[0][1].path, path.join(env.dir, 'b.zip'));
  assert.equal(env.ctx.lastSupportBundlePath, path.join(env.dir, 'b.zip'));
});

test('bench 2.1.0 B7: a failed write -> supportBundleResult {ok:false, msg}; cancel -> nothing', async () => {
  const bad = runHandler({ failWrite: true, answer: (dir) => ({ canceled: false, filePath: path.join(dir, 'b.zip') }) });
  await settle();
  assert.deepEqual(bad.toRequester.map((e) => [e[0], e[1].ok, e[1].msg]), [['supportBundleResult', false, 'disk full']]);
  const cancel = runHandler({ answer: () => ({ canceled: true, filePath: '' }) });
  await settle();
  assert.deepEqual(cancel.toRequester, []);
});

test('bench 2.1.0 B7: the client dialog (id/en) and "Buka folder" opening only the server\'s own last path', () => {
  const ws = read('app/js/websocket.js');
  const a = ws.indexOf("socket.on('supportBundleResult'");
  assert.notEqual(a, -1);
  const body = ws.slice(a, ws.indexOf('\n  });', a));
  assert.match(body, /t\('ui:support\.savedTitle'\)/);
  assert.match(body, /t\('ui:support\.savedAt'/);
  assert.match(body, /socket\.emit\('showSupportBundle'\)/, 'no path from the page');
  assert.match(body, /t\('ui:support\.failedTitle'\)/);
  assert.match(SRC, /socket\.on\("showSupportBundle", function\(\) \{\s*if \(lastSupportBundlePath\) \{\s*require\('electron'\)\.shell\.showItemInFolder\(lastSupportBundlePath\);/);
  for (const l of ['id', 'en']) {
    const s = JSON.parse(read('app/i18n/ui.' + l + '.json')).support;
    for (const k of ['savedTitle', 'savedAt', 'openFolder', 'failedTitle']) assert.ok(s[k], l + ' support.' + k);
  }
});

test('handler: cancelling writes nothing', async () => {
  const env = runHandler({ answer: () => ({ canceled: true, filePath: '' }) });
  await settle();
  assert.deepEqual(fs.readdirSync(env.dir), ['serial.log']);
  assert.deepEqual(env.emitted, []);
});

test('wiring: Troubleshooting button, the module in the build whitelist, snapshots kept across stopPort', () => {
  assert.match(read('app/index.html'), /<button class="ribbon-button" id="exportSupportBtn" onclick="socket\.emit\('exportSupportBundle', true\);"/);
  assert.ok(JSON.parse(read('package.json')).build.files.includes('supportBundle.js'));
  const stopPort = SRC.slice(SRC.indexOf('function stopPort('), SRC.indexOf('function stopPort(') + 3000);
  assert.ok(stopPort.indexOf('lastControllerSettings = controllerSettings') < stopPort.indexOf('controllerSettings = {}; // the next board may differ'));
  assert.match(stopPort, /lastFirmware = JSON\.parse\(JSON\.stringify\(status\.machine\.firmware\)\)/);
  assert.match(SRC, /if \(data\.indexOf\("\[VER:"\) === 0\) \{\n {12}lastVersionLine = data;/);
});
