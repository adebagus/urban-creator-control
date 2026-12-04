// End-to-end tests for the ribbon "Start from Line" button (formerly "Recover Job") and the "Lanjutkan dari Baris" dialog it opens,
// with the REAL functions from resume.js, main.js and toolchange.js in a vm sandbox
// (test/helpers/recovery-env.js).
//
// THE POINT: the dialog's final button STARTS THE MACHINE as one job - Z up, spindle, rapid to where the
// start line begins, plunge, then the file from the start line on - and that job starts at the
// SAVED position (a few lines before it), NOT at line 1. There is no second "Run" click. The
// automatic notifications (banner, app-start modal) only INFORM: they cannot open this dialog.
// These tests capture what the final click would POST to /runjob.
// (The dialog itself is tested in start-from-line.test.js, the notifications in reconnect-recovery-offer.test.js.)
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { makeEnv, PROGRAM, lineText, expectedEntry, ARC_PROGRAM, info, RESUME, MAIN, extractFunction, read } = require('./helpers/recovery-env');

const lines = (text) => text.split('\n');
const START = 112; // Pemulihan 2d: 20 mm of cutting path back from line 120 (by hand: 119 + 118..113 + 112 = 20.65 mm)

// The whole point, as an assertion: the job starts at the start line, not at line 1 - and gets there in a way
// the controller accepts: the raise, the file's opening lines, then Z up / spindle / rapid to where the start
// line begins / plunge / feed, and only then the start line itself.
// Pemulihan 2e: the prep job (raise, opening lines, modal state, up, over the start point,
// spindle, spin-up), the pause answered "Lanjutkan", then the cut job (plunge, feed, file from start)
function assertJobStartsAt(env, start, safeZ = 15) {
  assert.ok(env.prep(), 'a prep job was sent');
  const prep = lines(env.prep().data);
  assert.equal(prep[0], 'G21 G90 G0 Z' + safeZ, 'the raise is the first line');
  assert.deepEqual(prep.slice(1, 2), ['G21 G90 G54'], 'the file\'s opening lines next (units, mode, offset) - their M3 S12000 NOT here (2e)');
  assert.deepEqual(prep.slice(2), expectedEntry(start, safeZ).slice(0, 5), 'then the entry up to the pause');
  assert.ok(prep.indexOf('M3 S12000') > prep.findIndex((l) => /^G0 X/.test(l)), 'the spindle starts only over the start point');
  const job = env.job();
  assert.ok(job, 'the cut was sent');
  const out = lines(job.body);
  assert.deepEqual(out.slice(0, 2), expectedEntry(start, safeZ).slice(5), 'down at the plunge feed, the feed');
  assert.equal(out[2], lineText(start), 'then the start line ' + start + ': ' + lineText(start));
  assert.equal(out[out.length - 1], lineText(200), 'to the end of the file');
  for (const n of [6, 7, 20, 50, start - 2].filter((k) => k > 5 && k < start)) assert.ok(!out.includes(lineText(n)), 'the already-finished line ' + n + ' must NOT be sent: ' + lineText(n));
  assert.ok(out.length < PROGRAM.length, 'not the whole file');
  assert.equal(job.lineOffset, String(start - 2 - 1), 'lineOffset keeps the server\'s record in original file lines');
}

// ===================================================================================
// End to end: "Start from Line" -> dialog (pre-filled) -> "Mulai dari Baris Ini" -> Run
// ===================================================================================

test('END TO END (file already loaded): Start from Line -> dialog pre-filled 20 mm of path back -> ONE click -> the job runs from that line, NOT line 1', () => {
  const env = makeEnv();
  env.ctx.recoverJob(info());
  assert.equal(env.dialogs.length, 1);
  assert.match(env.dlg().title, /Lanjutkan dari Baris/);
  assert.equal(env.prefill().start, START, 'pre-filled with the recommendation');
  assert.equal(env.posted.length, 0, 'nothing has been sent by opening the dialog');
  assert.ok(env.clickStart());
  assert.equal(env.posted.length, 0, 'the click sends the prep job only - nothing cuts before the pause');
  env.prepDone();
  env.pauseGo();
  assert.equal(env.posted.length, 1, 'Lanjutkan - the cut');
  assert.deepEqual(env.gcodeSent, [], 'no separate Z command');
  assertJobStartsAt(env, START);
});

test('END TO END (no program loaded): the button says "open a G-code file first" - no dialog and NO file picker; after loading a file the same button opens the dialog and ONE click runs the job', () => {
  const env = makeEnv({ text: '', loadedName: '', ack: info() });
  env.ctx.recoverCrashedJob();
  assert.equal(env.dialogs.length, 1);
  assert.match(env.dlg().title, /Buka file G-code dulu/);
  assert.match(env.dlg().content, /Ada data pekerjaan tersimpan untuk file: <b>part\.nc<\/b>/, 'and it names the saved job\'s file');
  assert.equal(env.picker, 0, 'the file picker is NOT opened');
  assert.equal(env.posted.length, 0);
  env.pickFile('part.nc'); // the user opens the file themselves
  env.ctx.recoverCrashedJob();
  assert.match(env.dlg().title, /Lanjutkan dari Baris/);
  assert.equal(env.prefill().start, START);
  env.startAll();
  assertJobStartsAt(env, START);
});

test('END TO END (ribbon button): asks the server, then behaves the same', () => {
  const env = makeEnv({ ack: info() });
  env.ctx.recoverCrashedJob();
  assert.deepEqual(env.emits, ['getRecoveryInfo']);
  assert.equal(env.prefill().start, START);
  env.startAll();
  assertJobStartsAt(env, START);
});

test('END TO END (GCODE Editor right-click): the same dialog, pre-filled 20 mm of path back from the chosen line - and the 3D View is shown', () => {
  const env = makeEnv();
  env.ctx.startFromHere(90);
  assert.equal(env.prefill().start, 80); // 90 + 89..85 + 84 + 83..80 = 20.2 mm (N itself counts, 8)
  env.viewerActive = false; // the right-click menu lives in the GCODE Editor tab
  env.startAll();
  assertJobStartsAt(env, 80);
  assert.deepEqual(env.tabs, ['#gcodeviewertab'], 'the view went TO the 3D View');
});

test('END TO END: the user may edit the start line - the job follows what they typed, not the recommendation', () => {
  const env = makeEnv();
  env.ctx.recoverJob(info());
  env.type(40, 12);
  env.startAll();
  assertJobStartsAt(env, 40, 17);
});

test('END TO END (a real CAM-shaped job: arcs, no spaces, spindle after the first moves): the machine is never handed a bare arc', () => {
  const text = ARC_PROGRAM.join('\n');
  const env = makeEnv({ text });
  env.ctx.recoverJob(info({ resumeLine: 32, totalLines: 33 }));
  assert.equal(env.prefill().start, 16, 'ring 4 + ring 3 (7.74 mm each) + arcs 18, 17, 16 = 20.2 mm back from line 32');
  assert.ok(env.startAll());
  const out = lines(env.prep().data).concat(lines(env.job().body));
  // the raise, the opening lines, Z up again, spindle ON (it is written after the first moves in this file), the rapid to
  // where line 16 begins (the end of line 15, ring 2), the plunge at the slowest feed, the cutting feed - and only then the arc
  assert.deepEqual(out.slice(0, 14), ['G21 G90 G0 Z30', 'T1', 'G17', 'G21', 'G90', 'G21 G90 G17', 'T1', 'G0 Z30', 'G0 X11.263 Y10.576', 'M3 S16000', 'G4 P2', 'G1 Z-2.910 F150.0', 'F800.0', 'G3X10.263Y11.576I-1.000J0.000']);
  assert.ok(out.slice(0, 13).every((l) => !/^G0*[23](?![\d.])/.test(l)), 'no arc before the start line (G21 is not G2)');
});

// --- the automatic notifications cannot start any of this

test('the reconnect banner only informs: nothing in it opens the dialog or starts a job', () => {
  const banner = makeEnv();
  banner.ctx.showRecoveryBanner(info());
  assert.ok(banner.banner);
  assert.deepEqual(Object.keys(banner.handlers), ['#recoveryBannerClose']);
  banner.handlers['#recoveryBannerClose'].click();
  assert.equal(banner.banner, null);
  assert.equal(banner.dialogs.length, 0);
  assert.equal(banner.posted.length, 0);

  // the app-start notice is the Pemulihan panel now (test/recovery-panel.test.js)
});

test('the ribbon Start from Line button is the deliberate way in - it still works after a notification was closed', () => {
  const env = makeEnv({ ack: info() });
  env.ctx.showRecoveryBanner(info());
  env.handlers['#recoveryBannerClose'].click();
  env.ctx.recoverCrashedJob();
  assert.equal(env.prefill().start, START);
  env.startAll();
  assertJobStartsAt(env, START);
});

test('the control: the old behaviour (only scroll the editor) would make Run start from line 1', () => {
  const env = makeEnv();
  env.ctx.recoveryShowLine(START); // scroll only, nothing armed
  const post = env.run();
  assert.equal(lines(post.body)[0], 'G21 G90 G54');
  assert.equal(lines(post.body).length, PROGRAM.length, 'the whole file');
  assert.equal(post.lineOffset, undefined);
});

test('the ribbon button sends nothing until the final button is clicked - at every earlier step', () => {
  for (const loaded of [true, false]) {
    const env = makeEnv(loaded ? {} : { text: '', loadedName: '' });
    env.ctx.recoverJob(info());
    if (!loaded) { env.pickFile('part.nc'); env.ctx.recoverJob(info()); }
    assert.equal(env.posted.length, 0, 'nothing POSTed to /runjob before the click (loaded=' + loaded + ')');
    assert.deepEqual(env.gcodeSent, []);
    assert.ok(!env.emits.some((e) => /runJob|runCommand|stop|pause|resume/i.test(e)), env.emits.join());
    env.startAll();
    assert.equal(env.posted.length, 1);
  }
});

// ===================================================================================
// Loading the file
// ===================================================================================

// THE BUG this replaces: a saved record for a file whose name differs from the loaded one (another file, an older
// session, or a name that only differs by a space - the real case was "Endcap HGR  Bawah ..." with two spaces)
// made the button open the FILE PICKER instead of the dialog. Now the dialog always opens.
test('ribbon: a saved job that belongs to ANOTHER file (or a differently spelled name) opens the dialog - never the file picker', () => {
  for (const [loaded, saved] of [['other.nc', 'part.nc'], ['Endcap HGR Bawah single 3mm.gcode', 'Endcap HGR  Bawah single 3mm.gcode'], ['part.NC', 'part.nc'], ['part.nc ', 'part.nc']]) {
    const env = makeEnv({ loadedName: loaded, ack: info({ fileName: saved }) });
    env.ctx.recoverCrashedJob();
    assert.equal(env.picker, 0, 'no file picker for ' + JSON.stringify([loaded, saved]));
    assert.equal(env.dialogs.length, 1);
    assert.match(env.dlg().title, /Lanjutkan dari Baris/);
    assert.match(env.dlg().content, /Anda bebas mulai dari baris mana pun/, 'the user chooses the line');
    assert.ok(!/terhenti/.test(env.dlg().content), 'the other file\'s crash is not presented as this file\'s');
    assert.equal(env.prefill().start, 1, 'not the other file\'s saved line');
    assert.ok(!/Ada data pekerjaan tersimpan|Tidak dipakai/.test(env.dlg().content), 'and it does not explain why the record is unused');
    assert.ok(!env.dlg().content.includes(saved.replace(/&/g, '&amp;')), 'the other file name is not shown at all');
  }
});

test('ribbon: the dialog then works normally - the user types a line and ONE click runs it', () => {
  const env = makeEnv({ loadedName: 'other.nc', ack: info() });
  env.ctx.recoverCrashedJob();
  env.type(40, 12);
  assert.ok(env.startAll());
  assertJobStartsAt(env, 40, 17);
});

test('ribbon: a saved job for the LOADED file is used (20 mm of path back), with no "other file" note', () => {
  const env = makeEnv({ loadedName: 'part.nc', ack: info() });
  env.ctx.recoverCrashedJob();
  assert.equal(env.picker, 0);
  assert.equal(env.prefill().start, START);
  assert.match(env.dlg().content, /Pekerjaan Anda \(total <b>200<\/b> baris\) terhenti sekitar baris <b>120<\/b>/);
  assert.ok(!/file lain/.test(env.dlg().content));
});

test('ribbon: EVERY situation with a program loaded opens the SAME dialog and never the file picker', () => {
  const answers = [null, undefined, {}, info(), info({ state: 'stopped' }), info({ state: 'interrupted' }), info({ fileName: '' }), info({ fileName: 'other.nc' }), info({ resumeLine: 0 }), info({ resumeLine: 900 })];
  for (const ack of answers) {
    const env = makeEnv({ ack });
    env.ctx.recoverCrashedJob();
    assert.equal(env.picker, 0, 'picker for ' + JSON.stringify(ack));
    assert.equal(env.dialogs.length, 1, JSON.stringify(ack));
    assert.match(env.dlg().title, /Lanjutkan dari Baris/, JSON.stringify(ack));
    assert.equal(env.startButton().caption, 'Mulai dari Baris Ini / Start from Line');
  }
  const silent = makeEnv({ ack: 'never' });
  silent.ctx.socket.emit = () => {};
  silent.ctx.recoverCrashedJob();
  silent.timers[0].fn();
  assert.equal(silent.picker, 0);
  assert.match(silent.dlg().title, /Lanjutkan dari Baris/);
});

test('the file picker is never opened by this feature at all', () => {
  assert.ok(!/#file/.test(RESUME), "resume.js has no reference to the file input ('#file')");
  assert.ok(!/recoveryPendingOpen|recoveryFileOpened|RECOVERY_OPEN_WINDOW_MS/.test(RESUME + MAIN), 'the wait-for-a-file machinery is gone');
});

test('a record without a file name uses whatever is loaded', () => {
  const env = makeEnv({ loadedName: 'anything.nc' });
  env.ctx.recoverJob(info({ fileName: '' }));
  assert.equal(env.picker, 0);
  assert.equal(env.prefill().start, START);
});

test('a saved line beyond the loaded file shows the wrong-file warning and pre-fills inside the file', () => {
  const env = makeEnv();
  env.ctx.recoverJob(info({ resumeLine: 900 }));
  assert.equal(env.prefill().start, 200);
  assert.match(env.dlg().content, /melebihi panjang file/);
});

test('an unusable record is treated as "no saved job": the manual dialog opens (file loaded) or "open a file first" (no file)', () => {
  for (const bad of [null, undefined, {}, info({ resumeLine: 0 }), info({ resumeLine: 'x' })]) {
    const env = makeEnv();
    env.ctx.recoverJob(bad);
    assert.match(env.dlg().title, /Lanjutkan dari Baris/, JSON.stringify(bad));
    assert.match(env.dlg().content, /Anda bebas mulai dari baris mana pun/);
    const empty = makeEnv({ text: '', loadedName: '' });
    empty.ctx.recoverJob(bad);
    assert.match(empty.dlg().title, /Buka file G-code dulu/, JSON.stringify(bad));
  }
});

// ===================================================================================
// The ribbon button works with or without a saved job
// ===================================================================================

test('ribbon, NO saved job, file loaded: the SAME "Lanjutkan dari Baris" dialog opens - it is not blocked', () => {
  for (const noRecord of [null, undefined, {}, info({ resumeLine: 0 })]) {
    const env = makeEnv({ ack: noRecord });
    env.ctx.recoverCrashedJob();
    assert.deepEqual(env.emits, ['getRecoveryInfo']);
    assert.equal(env.dialogs.length, 1);
    assert.match(env.dlg().title, /Lanjutkan dari Baris/);
    assert.match(env.dlg().title, /Start from Line/);
    assert.equal(env.startButton().caption, 'Mulai dari Baris Ini / Start from Line');
    assert.ok(!/Tidak ada job tersimpan/.test(env.dlg().title + env.dlg().content));
  }
});

test('ribbon, NO saved job: the start line is the line the user is at in the editor, else 1 - not the crash "-10"; Safe Height still 10', () => {
  const plain = makeEnv({ ack: null });
  plain.ctx.recoverCrashedJob();
  assert.deepEqual(plain.prefill(), { start: 1, safe: 10 }, 'nothing scrolled or clicked: line 1');

  const clicked = makeEnv({ ack: null });
  clicked.selRow = 59; // the cursor is on line 60
  clicked.ctx.recoverCrashedJob();
  assert.equal(clicked.prefill().start, 60, 'exactly the line - no step back');

  const scrolled = makeEnv({ ack: null });
  scrolled.topRow = 119; // scrolled so line 120 is at the top, cursor untouched
  scrolled.ctx.recoverCrashedJob();
  assert.equal(scrolled.prefill().start, 120);

  const both = makeEnv({ ack: null });
  both.selRow = 9; both.topRow = 99;
  both.ctx.recoverCrashedJob();
  assert.equal(both.prefill().start, 10, 'a clicked cursor wins over the scroll position');

  const beyond = makeEnv({ ack: null });
  beyond.selRow = 999;
  beyond.ctx.recoverCrashedJob();
  assert.equal(beyond.prefill().start, 200, 'clamped to the file');
});

test('ribbon, NO saved job: the dialog says the user is free to start anywhere - and gives no crash recommendation', () => {
  const env = makeEnv({ ack: null });
  env.ctx.recoverCrashedJob();
  const html = env.dlg().content;
  assert.ok(html.includes('File ini punya <b>200</b> baris. Anda bebas mulai dari baris mana pun.'));
  assert.ok(!/terhenti|Disarankan|Anda memilih/.test(html), 'no "job stopped" text and no recommendation');
  assert.ok(html.includes('Pastikan mesin sudah di-Home dan Set Zero ulang sebelum melanjutkan.'), 'the safety note stays');
  assert.match(html, /id="recoverySafeZ"[^]*?value="10"/);
});

test('ribbon, NO saved job: the user can type ANY line and press Start - the job then starts there, not at line 1', () => {
  const env = makeEnv({ ack: null });
  env.ctx.recoverCrashedJob();
  env.type(40, 12);
  assert.ok(env.startAll());
  assert.deepEqual(env.gcodeSent, [], 'no separate Z command');
  assert.equal(env.posted.length, 1, 'the one click (and Lanjutkan at the pause) started the job');
  assertJobStartsAt(env, 40, 17);
});

test('ribbon, NO saved job: an invalid or empty line keeps the button disabled, like every other path', () => {
  const env = makeEnv({ ack: null });
  env.ctx.recoverCrashedJob();
  env.type('');
  assert.equal(env.disabled['.recovery-start-button'], true);
  env.type('999');
  assert.equal(env.disabled['.recovery-start-button'], true);
  env.type('1');
  assert.equal(env.disabled['.recovery-start-button'], false);
});

test('ribbon, NO saved job and NO program loaded: ONLY then the message "Buka file G-code dulu" (a clear fallback, not the default)', () => {
  for (const text of ['', '   ', '\n\n']) {
    const env = makeEnv({ ack: null, text, loadedName: '' });
    env.ctx.recoverCrashedJob();
    assert.equal(env.dialogs.length, 1);
    assert.match(env.dlg().title, /Buka file G-code dulu/);
    assert.match(env.dlg().title, /Open a G-code file first/);
    assert.match(env.dlg().content, /Buka file G-code dulu, lalu klik Start from Line lagi/);
    assert.ok(!/Ada data pekerjaan tersimpan/.test(env.dlg().content), 'nothing saved to mention');
    assert.equal(env.dlg().actions.length, 1);
    assert.equal(env.dlg().actions[0].caption, 'Tutup / Close');
    assert.ok(!/Lanjutkan dari Baris/.test(env.dlg().title), 'no start dialog without a program');
    assert.equal(env.picker, 0, 'and still no file picker');
  }
});

test('ribbon, saved job PRESENT and NO program loaded: the message names the saved job\'s file - no picker', () => {
  const env = makeEnv({ ack: info(), text: '', loadedName: '' });
  env.ctx.recoverCrashedJob();
  assert.equal(env.picker, 0);
  assert.equal(env.dialogs.length, 1);
  assert.match(env.dlg().title, /Buka file G-code dulu/);
  assert.ok(env.dlg().content.includes('Ada data pekerjaan tersimpan untuk file: <b>part.nc</b>.'));
  const escaped = makeEnv({ ack: info({ fileName: '<img src=x onerror=alert(1)>.nc' }), text: '', loadedName: '' });
  escaped.ctx.recoverCrashedJob();
  assert.ok(!/<img/i.test(escaped.dlg().content));
});

test('ribbon, saved job PRESENT: the scroll position of the editor does not change the recovery pre-fill', () => {
  const env = makeEnv({ ack: info() });
  env.selRow = 59; env.topRow = 30;
  env.ctx.recoverCrashedJob();
  assert.equal(env.prefill().start, START);
});

test('ribbon: a silent server (2 s) or no socket -> the manual dialog, not a dead button; a late answer is ignored', () => {
  const env = makeEnv({ ack: 'never' });
  let late;
  env.ctx.socket.emit = (ev, cb) => { late = cb; };
  env.ctx.recoverCrashedJob();
  assert.equal(env.dialogs.length, 0);
  assert.equal(env.timers[0].ms, 2000);
  env.timers[0].fn();
  assert.equal(env.dialogs.length, 1);
  assert.match(env.dlg().title, /Lanjutkan dari Baris/);
  assert.match(env.dlg().content, /Anda bebas mulai dari baris mana pun/);
  late(info());
  assert.equal(env.dialogs.length, 1, 'the late answer does not open a second dialog');

  const noSocket = makeEnv();
  noSocket.ctx.socket = undefined;
  noSocket.ctx.recoverCrashedJob();
  assert.match(noSocket.dlg().title, /Lanjutkan dari Baris/);

  const noSocketNoFile = makeEnv({ text: '', loadedName: '' });
  noSocketNoFile.ctx.socket = undefined;
  noSocketNoFile.ctx.recoverCrashedJob();
  assert.match(noSocketNoFile.dlg().title, /Buka file G-code dulu/);
});

test('both ways (ribbon and right-click) open the very same dialog - only the pre-fill differs', () => {
  const ribbon = makeEnv({ ack: null });
  ribbon.ctx.recoverCrashedJob();
  const menu = makeEnv();
  menu.ctx.startFromHere(50);
  const strip = (h) => h.replace(/value="\d+"/g, 'value="N"').replace(/<div class="remark info">[^]*?<\/div>/, '').replace(/<p>Disarankan[^]*?<\/p>/, '').replace(/<div class="recovery-rewind">[^]*?<\/div><\/div>/, '');
  assert.equal(strip(ribbon.dlg().content), strip(menu.dlg().content), 'same inputs, same note, same button');
  assert.equal(ribbon.dlg().title, menu.dlg().title);
  assert.equal(ribbon.startButton().caption, menu.startButton().caption);
  assert.equal(ribbon.prefill().start, 1);
  assert.equal(menu.prefill().start, 42); // 20 mm of path back from 50
});

// ===================================================================================
// Wiring
// ===================================================================================

test('wiring: main.js knows nothing about the recovery any more, and the ids used exist', () => {
  assert.ok(!/recoveryFileOpened|recovery/i.test(extractFunction(MAIN, 'loadFile')), 'loadFile has no hook');
  const html = read('app/index.html');
  assert.match(html, /id="gcodeeditortab"/);
});

test('ribbon label: the button says "Start from Line" (caption, icon, tooltip) and the File menu item follows', () => {
  const html = read('app/index.html');
  const btn = html.match(/<button id="recoverJobBtn"[^]*?<\/button>/)[0];
  assert.match(btn, /onclick="recoverCrashedJob\(\);"/, 'still wired to the same handler');
  // C9: Indonesian in the HTML, the English from app/i18n/ui.en.json
  const ui = { id: JSON.parse(read('app/i18n/ui.id.json')), en: JSON.parse(read('app/i18n/ui.en.json')) };
  assert.match(btn, /<span class="caption" data-i18n-html="ui:job\.fromLine">Mulai dari<br>Baris<\/span>/);
  assert.equal(ui.en.job.fromLine, 'Start from<br>Line');
  assert.match(btn, /<i class="fas fa-forward"><\/i>/);
  assert.match(btn, /title="Mulai dari Baris: mulai job dari baris mana saja - juga untuk melanjutkan setelah stop atau crash" data-i18n-title="ui:job\.fromLineTip"/);
  assert.equal(ui.en.job.fromLineTip, 'Start from Line: start the job from any line - also to continue after a stop or a crash');
  assert.ok(!/Recover<br>Job|Recover a stopped\/crashed|fa-route/.test(btn), 'the old label / tooltip / icon are gone');
  // after-bench 5: the "Wizard & Alat" menu is gone - this ribbon button is the one way in
  assert.equal((html.match(/onclick="recoverCrashedJob\(\);"/g) || []).length, 1);
  assert.ok(!/Recover stopped\/crashed job/.test(html));
});

test('ribbon label: the icon exists in the bundled Font Awesome', () => {
  const fa = fs.readFileSync(path.join(__dirname, '..', 'app/lib/fontawesome5/js/all.min.js'), 'utf8');
  assert.match(fa, /forward:\[512,512/);
});

test('ribbon label: the notifications point at the new name', () => {
  assert.match(RESUME, /tombol Start from Line di ribbon\. Menutup ini tidak menghapus data\. \/ To resume: use the ribbon Start from Line button\./);
  assert.ok(!/Recover Job di ribbon|ribbon Recover Job|klik Recover Job/.test(RESUME));
});

test('wiring: the button opens the dialog in one place - the saved line only when the record belongs to the loaded file', () => {
  const rj = extractFunction(RESUME, 'recoverJob');
  assert.match(rj, /if \(!recoveryEditorHasProgram\(\)\) \{\n    showRecoveryNoFile\(/);
  assert.match(rj, /if \(usable && recoveryRecordMatchesFile\(info\)\) \{\n    recoveryStartAt\(recoveryStoppedLine\(info\)\);/, 'N as the panel shows it (bench Des 2026, 8)');
  assert.match(rj, /showStartFromLine\(1, 'manual'\)/);
  assert.match(extractFunction(RESUME, 'recoveryStartAt'), /showStartFromLine\(stoppedLine, 'recovery'\)/);
  assert.ok(!/runJob|sendGcode|setValue|POST|#file/.test(rj + extractFunction(RESUME, 'recoveryStartAt')), 'it only opens a dialog');
  const rc = extractFunction(RESUME, 'recoverCrashedJob');
  assert.equal((rc.match(/recoverJob\(/g) || []).length, 3, 'the server answer, the 2 s fallback and "no socket" all go through recoverJob');
});

