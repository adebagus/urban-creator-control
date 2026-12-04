// End-to-end tests for the ribbon "Start from Line" button and the "Mulai dari Baris" dialog,
// with the REAL functions from resume.js, main.js and toolchange.js in a vm sandbox
// (test/helpers/recovery-env.js).
//
// v2.1.1 (pemakaian nyata): Start from Line is GENERAL again - it works on whatever program is
// loaded and carries no "job pemulihan" state. ONE click sends ONE job: the raise, the file's
// opening lines (without spindle / coolant), the modal state at K, Z safe, XY over where K
// begins, spindle / coolant, the spin-up wait, the plunge at the file's plunge feed, the feed,
// then the file from K - no pause dialog, no separate prep job. The Pemulihan tab is the way
// in from a note ("Muat G-code yang terhenti" - test/recovery-panel.test.js).
// (The dialog itself is tested in start-from-line.test.js.)
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { makeEnv, PROGRAM, lineText, expectedEntry, ARC_PROGRAM, info, RESUME, MAIN, extractFunction, read } = require('./helpers/recovery-env');

const lines = (text) => text.split('\n');
const START = 112;

// The job a click sends, as an assertion: ONE job (no prep job), the raise first, the opening
// lines without their M3 S12000, the whole entry sequence, then the start line and the rest.
function assertJobStartsAt(env, start, safeZ = 15) {
  assert.deepEqual(env.prepJobs, [], 'no separate prep job (v2.1.1)');
  assert.equal(env.posted.length, 1, 'exactly one job');
  const job = env.job();
  const out = lines(job.body);
  assert.equal(out[0], 'G21 G90 G0 Z' + safeZ, 'the raise is the first line');
  assert.deepEqual(out.slice(1, 2), ['G21 G90 G54'], 'the opening lines (units, mode, offset) - their M3 S12000 NOT here');
  assert.deepEqual(out.slice(2, 9), expectedEntry(start, safeZ), 'modal -> Z safe -> over K -> spindle -> spin-up -> plunge -> feed');
  assert.ok(out.indexOf('M3 S12000') > out.findIndex((l) => /^G0 X/.test(l)), 'the spindle starts only over the start point');
  assert.equal(out[9], lineText(start), 'then the start line ' + start + ': ' + lineText(start));
  assert.equal(out[out.length - 1], lineText(200), 'to the end of the file');
  for (const n of [6, 7, 20, 50, start - 2].filter((k) => k > 5 && k < start)) assert.ok(!out.includes(lineText(n)), 'the already-finished line ' + n + ' must NOT be sent');
  // job line p is file line p + lineOffset for the slice (9 lines in front of it)
  assert.equal(job.lineOffset, String(start - 1 - 9), 'lineOffset keeps the server\'s record in original file lines');
  assert.equal(out[start - Number(job.lineOffset) - 1], lineText(start));
}

// ===================================================================================
// End to end
// ===================================================================================

test('END TO END (GCODE Editor right-click at line 112): the dialog opens at that line -> ONE click -> ONE job from that line, no pause', () => {
  const env = makeEnv();
  env.ctx.startFromHere(START);
  assert.equal(env.dialogs.length, 1);
  assert.match(env.dlg().title, /Mulai dari Baris/);
  assert.doesNotMatch(env.dlg().title + env.dlg().content, /Lanjutkan dari Baris|Pekerjaan Anda|terhenti|listrik mati|Disarankan|acuan|Mundur/, 'nothing from a note');
  assert.equal(env.prefill().start, START, 'the chosen line, as it is');
  assert.equal(env.posted.length, 0, 'nothing has been sent by opening the dialog');
  assert.ok(env.clickStart());
  assertJobStartsAt(env, START);
  assert.deepEqual(env.gcodeSent, [], 'no separate Z command');
  assert.equal(env.dialogs.length, 1, 'no pause dialog after the click');
});

test('a Pemulihan note on record changes nothing in the dialog: no suggestion, no reference line', () => {
  const env = makeEnv({ ack: info() });
  env.ctx.recoveryNote = info();
  env.selRow = 29;
  env.ctx.recoverCrashedJob();
  assert.equal(env.prefill().start, 30, 'the editor line, not a K from the note');
  assert.doesNotMatch(env.dlg().content, /Disarankan|acuan|Mundur|recovery-rewind|120/);
});

test('END TO END (ribbon button, any loaded program): the dialog opens at the line the user is at - nothing asked from the server, no recovery pre-fill', () => {
  const env = makeEnv({ ack: info() });
  env.selRow = 59; // the cursor on line 60
  env.ctx.recoverCrashedJob();
  assert.ok(!env.emits.includes('getRecoveryInfo'), 'a saved job plays no part here');
  assert.equal(env.prefill().start, 60);
  assert.match(env.dlg().content, /Anda bebas mulai dari baris mana pun/);
  assert.doesNotMatch(env.dlg().content, /Disarankan mulai/);
  env.type(80);
  assert.ok(env.startAll());
  assertJobStartsAt(env, 80);
});

test('END TO END (no program loaded): "open a G-code file first" - no dialog, no file picker, no saved-job name; after loading a file the same button works', () => {
  const env = makeEnv({ text: '', loadedName: '', ack: info() });
  env.ctx.recoverCrashedJob();
  assert.equal(env.dialogs.length, 1);
  assert.match(env.dlg().title, /Buka file G-code dulu/);
  assert.doesNotMatch(env.dlg().content, /part\.nc|tersimpan/);
  assert.equal(env.picker, 0);
  env.pickFile('lain.nc');
  env.ctx.recoverCrashedJob();
  assert.match(env.dlg().title, /Mulai dari Baris/);
  env.type(30);
  env.startAll();
  assertJobStartsAt(env, 30);
});

test('END TO END: the user may edit the start line and Safe Height - the job follows what they typed', () => {
  const env = makeEnv();
  env.ctx.startFromHere(120);
  assert.equal(env.prefill().start, 120);
  env.type(40, 12);
  env.startAll();
  assertJobStartsAt(env, 40, 17);
});

test('END TO END (a real CAM-shaped job: arcs, no spaces, spindle after the first moves): the machine is never handed a bare arc', () => {
  const text = ARC_PROGRAM.join('\n');
  const env = makeEnv({ text });
  env.ctx.startFromHere(16);
  assert.equal(env.prefill().start, 16);
  assert.ok(env.startAll());
  const out = lines(env.job().body);
  // the raise, the opening lines, Z up again, spindle ON (it is written after the first moves in this file), the rapid to
  // where line 16 begins (the end of line 15, ring 2), the spin-up, the plunge at the slowest feed, the feed - then the arc
  assert.deepEqual(out.slice(0, 14), ['G21 G90 G0 Z30', 'T1', 'G17', 'G21', 'G90', 'G21 G90 G17', 'T1', 'G0 Z30', 'G0 X11.263 Y10.576', 'M3 S16000', 'G4 P2', 'G1 Z-2.910 F150.0', 'F800.0', 'G3X10.263Y11.576I-1.000J0.000']);
  assert.ok(out.slice(0, 13).every((l) => !/^G0*[23](?![\d.])/.test(l)), 'no arc before the start line (G21 is not G2)');
});

test('a start line inside the opening lines: the raise, then the whole file - one job', () => {
  const env = makeEnv();
  env.ctx.startFromHere(1);
  env.type(2);
  env.startAll();
  const out = lines(env.job().body);
  assert.equal(out[0], 'G21 G90 G0 Z15');
  assert.deepEqual(out.slice(1), PROGRAM);
  assert.equal(env.job().lineOffset, '0');
});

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
    env.ctx.recoverCrashedJob();
    if (!loaded) { env.pickFile('part.nc'); env.ctx.recoverCrashedJob(); }
    assert.equal(env.posted.length, 0, 'nothing POSTed to /runjob before the click (loaded=' + loaded + ')');
    assert.deepEqual(env.gcodeSent, []);
    assert.ok(!env.emits.some((e) => /runJob|runCommand|stop|pause|resume/i.test(e)), env.emits.join());
    env.startAll();
    assert.equal(env.posted.length, 1);
  }
});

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

test('wiring: the ribbon and the right-click open the general dialog; the Pemulihan tab never opens it', () => {
  const rj = extractFunction(RESUME, 'recoverJob');
  assert.match(rj, /if \(!recoveryEditorHasProgram\(\)\) \{\n    showRecoveryNoFile\(\);/);
  assert.match(rj, /showStartFromLine\(\);/);
  assert.doesNotMatch(rj, /resumeLine|info/);
  assert.match(extractFunction(RESUME, 'recoverCrashedJob'), /^function recoverCrashedJob\(\) \{\n  recoverJob\(\);\n\}/);
  assert.match(extractFunction(RESUME, 'startFromHere'), /showStartFromLine\(lineNumber\);/);
  assert.ok(!RESUME.includes('recoveryStartAt'), 'the note never opens the dialog');
  assert.doesNotMatch(extractFunction(RESUME, 'recoveryLoadStopped'), /showStartFromLine/);
  assert.ok(!/runJob|sendGcode|setValue|POST|#file|getRecoveryInfo/.test(rj + extractFunction(RESUME, 'recoverCrashedJob')), 'it only opens a dialog');
  assert.doesNotMatch(RESUME, /recoveryPrep|recoveryGoCut|recoveryCancelSafe|prepText|goText|pauseTitle|recovery-rewind-mm/);
});
