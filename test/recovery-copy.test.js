// bench Des 2026 (1, 2): a job need not have a file on the disk - the G-code
// editor, a LightBurn / VTransfer send through the API. Bench: after the app
// died such a job could not be continued ("File: -", the editor empty ->
// "Baris 13 melebihi panjang file (1 baris)").
//  1. When a job starts, the G-code it runs (any source) is copied next to the
//     recovery record (atomically); "Buka file & Mulai dari Baris" opens the
//     copy when the original is gone (or no longer the same). The dialog shows
//     the source ("Editor G-code" / "LightBurn" / the file name). The copy goes
//     with its note. Over 50 MB: the path only, and a warning.
//  2. "Modal di baris N" is the PROGRAM's state at line N (from the G-code), not
//     the controller's $G from before the job (F0 S0 M5); the start sequence 2e
//     reads the same words the same way.
// End to end with the real runJob (serial simulator) and the real recovery
// module: run, kill the app (a new instance on the same folder), open again,
// continue - from the editor and from the API.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const { createSim, SRC } = require('./helpers/serial-sim');
const JR = require('../jobRecovery');
const { createJobRecovery } = JR;
const { makeEnv } = require('./helpers/recovery-env');

// a program whose modal state changes along the way
const PROG = ['G21 G90 G54 G17', 'M3 S12000', 'G0 Z5', 'G0 X0 Y0', 'G1 Z-1 F300'];
for (let n = 6; n <= 120; n++) {
  if (n === 30) PROG.push('G1 X30 Y2 S9000 F600');
  else if (n === 45) PROG.push('M8');
  else if (n === 46) PROG.push('T2');
  else PROG.push('G1 X' + n + ' Y' + (n % 7) + ' F800');
}
const TEXT = PROG.join('\n');

function grabFn(name) {
  const s = SRC.indexOf('function ' + name + '(');
  if (s === -1) return null;
  return SRC.slice(s, SRC.indexOf('\n}\n', s) + 2);
}

// The machine side: the simulator with a recovery module on a folder that
// survives "the app being killed" (a new instance on the same folder).
function machine(dir, opts) {
  const sim = createSim();
  const jr = createJobRecovery(Object.assign({
    getDir: () => dir, autoTimer: false, writeIntervalMs: 0,
    getFirstUnackedQ: () => (sim.ctx.gcodeQueue.length === 0 ? -1 : Math.max(0, sim.ctx.queuePointer - sim.ctx.sentBuffer.length)),
    getPlannerBlocks: () => 35,
    // the controller's $G before the job: what the bench saw in the dialog
    getModals: () => ({ wcs: 'G54', units: 'G21', dist: 'G90', plane: 'G17', spindle: 'M5', coolant: 'M9', F: 0, S: 0, T: 0 }),
  }, opts || {}));
  sim.ctx.jobRecovery = jr;
  return { sim, jr };
}

function answerLines(sim, jr, n) {
  for (let i = 0; i < n; i++) sim.grbl.answer(1);
  jr.tick();
}

// "Buka file & Mulai dari Baris": the server's real openRecoveryNoteFile
function opener(jr, extra) {
  const emitted = [];
  const read = [];
  const ctx = Object.assign({
    jobRecovery: jr, fs, uploadedgcode: '',
    recoveryCopyHashOf: JR.copyHashOf,
    io: { sockets: { emit(ev, d) { emitted.push([ev, d]); } } },
    readFile(p, done) { read.push(p); emitted.push(['gcodeupload', { gcode: fs.readFileSync(p, 'utf8'), filename: path.basename(p) }]); done(true); },
  }, extra || {});
  vm.createContext(ctx);
  vm.runInContext(grabFn('openRecoveryNoteFile'), ctx);
  return {
    open() {
      return new Promise((resolve) => ctx.openRecoveryNoteFile(resolve));
    },
    emitted, read, ctx,
  };
}

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'uc-recovery-copy-'));

test('the source of a job: our page says file / editor; a CAM program posting /runjob is the API; an /upload stays LightBurn / VTransfer', async () => {
  const ctx = { Object };
  vm.createContext(ctx);
  vm.runInContext('var apiUploads = {};\n' + ['apiSourceLabel', 'rememberApiUpload', 'runJobSourceOf'].map(grabFn).join('\n'), ctx);
  assert.deepEqual({ ...ctx.runJobSourceOf('editor', '', 'Mozilla/5.0 Electron') }, { source: 'editor', label: '' });
  assert.deepEqual({ ...ctx.runJobSourceOf('file', 'part.nc', 'Mozilla/5.0 Electron') }, { source: 'file', label: '' });
  assert.deepEqual({ ...ctx.runJobSourceOf('file', '', 'Mozilla/5.0') }, { source: 'editor', label: '' }, 'no name = the editor');
  assert.deepEqual({ ...ctx.runJobSourceOf(undefined, '', 'LightBurn/1.7.03') }, { source: 'api', label: 'LightBurn' });
  assert.deepEqual({ ...ctx.runJobSourceOf(undefined, 'x.gcode', 'curl/8') }, { source: 'api', label: 'API' });
  // an /upload from VTransfer loads into the editor under its temp name; our Run of it is VTransfer's job
  ctx.rememberApiUpload('6f1c2a9e0b.gcode', ctx.apiSourceLabel('VTransfer (Vectric)'));
  assert.deepEqual({ ...ctx.runJobSourceOf('file', '6f1c2a9e0b.gcode', 'Mozilla/5.0') }, { source: 'api', label: 'VTransfer' });
  // wiring: /runjob and /upload use it, the page sends its source
  assert.match(SRC, /var jobSource = runJobSourceOf\(req\.body && req\.body\.source, recoveryFileName, req\.headers && req\.headers\['user-agent'\]\);/);
  assert.match(SRC, /rememberApiUpload\(path\.basename\(file\.filepath\), apiSourceLabel\(uploadAgent\)\);/);
  const main = fs.readFileSync(path.join(__dirname, '..', 'app/js/main.js'), 'utf8');
  assert.equal((main.match(/formData\.append\("source", loadedFileName \? "file" : "editor"\);/g) || []).length, 2, 'both Run paths');
});

test('EDITOR job, app killed mid-job: the note keeps a copy of the G-code; opened again from the copy; continued at the right lines; done -> note and copy gone', async () => {
  const dir = tmp();
  let { sim, jr } = machine(dir);
  sim.ctx.runJob({ isJob: true, data: TEXT, fileName: '', source: 'editor' });
  sim.ctx.status.comms.connectionStatus = 3;
  assert.equal(fs.readFileSync(path.join(dir, JR.LIVE_COPY_FILENAME), 'utf8'), TEXT, 'the copy is written when the job starts');
  answerLines(sim, jr, 80);
  // the app is killed: nothing is finished; a NEW app starts on the same folder
  ({ sim, jr } = machine(dir));
  const note = jr.peek();
  assert.ok(note.ackedLine > 50, 'stopped at ' + note.ackedLine);
  assert.equal(note.cause, 'crash');
  assert.equal(note.fileName, '');
  assert.equal(note.source, 'editor');
  assert.equal(note.copy, 'saved');
  assert.equal(note.copyChars, TEXT.length);
  assert.ok(!fs.existsSync(path.join(dir, JR.LIVE_COPY_FILENAME)), 'the live copy became the note\'s');
  assert.equal(fs.readFileSync(path.join(dir, JR.NOTE_COPY_FILENAME), 'utf8'), TEXT);
  // (2) the program's modal state at N - not the $G from before the job (F0 S0 M5 M9)
  assert.deepEqual({ ...note.fileModals }, { wcs: 'G54', units: 'G21', dist: 'G90', plane: 'G17', spindle: 'M3', coolant: 'M8', F: 800, S: 9000, T: 2 });
  assert.equal(note.modals.S, 0);
  // the dialog: "Editor G-code", the modal state at N
  const page = makeEnv({ text: '', loadedName: '' });
  const facts = page.ctx.recoveryFacts(note);
  assert.deepEqual([...facts[0]], ['Sumber', 'Editor G-code']);
  assert.deepEqual([...facts.find((f) => /^Modal di baris/.test(f[0]))], ['Modal di baris ' + note.ackedLine, 'G21 G90 G17 F800 S9000 M3 M8 T2']);
  // "Buka file & Mulai dari Baris": no file on the disk -> the copy, under the note's own (empty) name
  const o = opener(jr);
  assert.deepEqual({ ...(await o.open()) }, { ok: true, path: '', from: 'copy' });
  const up = o.emitted.find((e) => e[0] === 'gcodeupload')[1];
  assert.equal(up.gcode, TEXT);
  assert.equal(up.filename, '');
  // the page has it now (the bench saw "Baris N melebihi panjang file (1 baris)")
  const page2 = makeEnv({ text: up.gcode, loadedName: up.filename });
  assert.equal(page2.ctx.recoveryEditorIsNote(note), true);
  const k = page2.ctx.recoveryKInfo(note).k;
  assert.ok(k < note.ackedLine && k > 30, 'K ' + k + ' from the path, inside the program');
  // continue at K: the cut job is a slice, the copy stays the whole program, the source stays "editor"
  const p = page2.ctx.recoveryRunPayload(up.gcode, k, 10, { inch: false }, 'G21 G90 G0 Z10');
  sim.ctx.runJob({ isJob: true, data: p.text, lineOffset: p.lineOffset, fileName: '', source: 'editor', fullText: up.gcode });
  sim.ctx.status.comms.connectionStatus = 3;
  assert.equal(fs.readFileSync(path.join(dir, JR.LIVE_COPY_FILENAME), 'utf8'), TEXT, 'the whole program, not the slice');
  answerLines(sim, jr, 40); // past the entry lines (one job since v2.1.1: they map to K or before)
  const live = JSON.parse(fs.readFileSync(path.join(dir, JR.RECOVERY_FILENAME), 'utf8'));
  assert.ok(live.resumeLine >= k && live.resumeLine <= PROG.length, 'resume line ' + live.resumeLine + ' is a line of the program');
  assert.equal(live.source, 'editor');
  // to the end: Idle with everything answered -> the note of THIS program and its copy go
  for (let i = 0; i < 400 && (sim.ctx.sentBuffer.length || sim.ctx.queuePointer < sim.ctx.gcodeQueue.length); i++) sim.grbl.answer();
  sim.rx('<Idle|MPos:0.000,0.000,0.000|FS:0,0>');
  assert.equal(jr.peek(), null, 'the note is gone');
  assert.ok(!fs.existsSync(path.join(dir, JR.NOTE_COPY_FILENAME)), 'and its copy');
  assert.ok(!fs.existsSync(path.join(dir, JR.LIVE_COPY_FILENAME)));
});

test('API (LightBurn) job, app killed: source LightBurn, opened again from the copy, a resumed job stays LightBurn\'s', async () => {
  const dir = tmp();
  let { sim, jr } = machine(dir);
  // what /runjob hands runJob for a LightBurn post (no name, no source field)
  sim.ctx.runJob({ isJob: true, data: TEXT, fileName: '', source: 'api', sourceLabel: 'LightBurn' });
  sim.ctx.status.comms.connectionStatus = 3;
  answerLines(sim, jr, 40);
  ({ sim, jr } = machine(dir));
  const note = jr.peek();
  assert.equal(note.source, 'api');
  assert.equal(note.sourceLabel, 'LightBurn');
  assert.equal(note.copy, 'saved');
  const page = makeEnv({ text: '', loadedName: '' });
  assert.deepEqual([...page.ctx.recoveryFacts(note)[0]], ['Sumber', 'LightBurn']);
  assert.equal(page.ctx.recoveryFacts({ ...note, fileName: 'kotak.gcode' })[0][1], 'LightBurn (kotak.gcode)');
  const o = opener(jr);
  assert.equal((await o.open()).from, 'copy');
  const text = o.emitted.find((e) => e[0] === 'gcodeupload')[1].gcode;
  assert.equal(text, TEXT);
  const page2 = makeEnv({ text, loadedName: '' });
  const k = page2.ctx.recoveryKInfo(note).k;
  const p = page2.ctx.recoveryRunPayload(text, k, 10, { inch: false }, 'G21 G90 G0 Z10');
  // our page sends it as "editor" (no name) - the program is the note's: it keeps LightBurn
  sim.ctx.runJob({ isJob: true, data: p.text, lineOffset: p.lineOffset, fileName: '', source: 'editor', fullText: text });
  answerLines(sim, jr, 5);
  const live = JSON.parse(fs.readFileSync(path.join(dir, JR.RECOVERY_FILENAME), 'utf8'));
  assert.equal(live.source, 'api');
  assert.equal(live.sourceLabel, 'LightBurn');
});

test('a FILE job: the original still the same -> the original opens; changed or gone -> the copy (the lines are the job\'s)', async () => {
  const dir = tmp();
  const orig = path.join(tmp(), 'part.nc');
  fs.writeFileSync(orig, TEXT);
  let { sim, jr } = machine(dir);
  sim.ctx.recentPathFor = () => orig;
  sim.ctx.runJob({ isJob: true, data: TEXT, fileName: 'part.nc', source: 'file' });
  answerLines(sim, jr, 30);
  ({ sim, jr } = machine(dir));
  let o = opener(jr);
  assert.deepEqual({ ...(await o.open()) }, { ok: true, path: orig, from: 'file' });
  assert.deepEqual(o.read, [orig]);
  fs.writeFileSync(orig, TEXT.replace('F800', 'F900')); // edited after the job
  o = opener(jr);
  assert.equal((await o.open()).from, 'copy');
  assert.equal(o.emitted[0][1].filename, 'part.nc');
  fs.unlinkSync(orig);
  o = opener(jr);
  assert.equal((await o.open()).from, 'copy');
});

test('over the size limit: no copy (copy "too-big"), the dialog warns; with no original "Buka file" says why', async () => {
  const dir = tmp();
  let { sim, jr } = machine(dir, { maxCopyBytes: 1000 });
  sim.ctx.runJob({ isJob: true, data: TEXT, fileName: 'big.nc', source: 'file' });
  assert.ok(!fs.existsSync(path.join(dir, JR.LIVE_COPY_FILENAME)));
  answerLines(sim, jr, 20);
  ({ sim, jr } = machine(dir, { maxCopyBytes: 1000 }));
  const note = jr.peek();
  assert.equal(note.copy, 'too-big');
  assert.equal(note.copyBytes, Buffer.byteLength(TEXT));
  const page = makeEnv({ text: '', loadedName: '' });
  assert.deepEqual([...page.ctx.recoveryFacts(note).pop()], ['Salinan G-code', 'tidak disimpan (lebih dari 50 MB) - file asli di disk dibutuhkan untuk melanjutkan']);
  assert.deepEqual({ ...(await opener(jr).open()) }, { ok: false, path: '', tooBig: true });
  assert.equal(JR.MAX_COPY_BYTES, 50 * 1024 * 1024, 'the limit is 50 MB');
  assert.match(fs.readFileSync(path.join(__dirname, '..', 'app/wizards/resume/resume.js'), 'utf8'), /var RECOVERY_COPY_MAX_CHARS = 50 \* 1024 \* 1024;/);
});

test('the copy goes with its note: Hapus catatan; another program completing leaves the note (two editor jobs are both nameless)', async () => {
  const dir = tmp();
  let { sim, jr } = machine(dir);
  sim.ctx.runJob({ isJob: true, data: TEXT, fileName: '', source: 'editor' });
  answerLines(sim, jr, 20);
  ({ sim, jr } = machine(dir));
  assert.equal(jr.peek().copy, 'saved');
  // another editor program runs to its end: not the note's program
  sim.ctx.runJob({ isJob: true, data: 'G21\nG0 X1\nG0 X2', fileName: '', source: 'editor' });
  sim.ctx.status.comms.connectionStatus = 3;
  for (let i = 0; i < 20; i++) sim.grbl.answer();
  sim.rx('<Idle|MPos:0.000,0.000,0.000|FS:0,0>');
  assert.ok(jr.peek(), 'the note stays');
  assert.equal(fs.readFileSync(path.join(dir, JR.NOTE_COPY_FILENAME), 'utf8'), TEXT, 'with its copy');
  jr.discardNote('discarded by user');
  assert.equal(jr.peek(), null);
  assert.ok(!fs.existsSync(path.join(dir, JR.NOTE_COPY_FILENAME)), 'Hapus catatan removes the copy');
});

test('the copy is written atomically (temp + fsync + rename) and a slice without the whole program keeps no wrong copy', async () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'jobRecovery.js'), 'utf8');
  assert.match(src, /writeAtomic\(liveCopyPath\(\), text\);/);
  const dir = tmp();
  const { sim, jr } = machine(dir);
  // a slice (Start from Line) sent without the whole text: no copy rather than a wrong one
  sim.ctx.runJob({ isJob: true, data: PROG.slice(60).join('\n'), lineOffset: 60, fileName: 'x.nc', source: 'file' });
  assert.ok(!fs.existsSync(path.join(dir, JR.LIVE_COPY_FILENAME)));
  jr.finish('interrupted', 'disconnect');
  assert.equal(jr.peek().copy, 'none');
  // the page sends the whole program with every slice (Start from Line, tool change)
  const resume = fs.readFileSync(path.join(__dirname, '..', 'app/wizards/resume/resume.js'), 'utf8');
  assert.match(resume, /formData\.append\("full", new File\(\[new Blob\(\[full\], \{ type: 'text\/plain' \}\)\], 'full\.gcode'\)\);/);
  assert.match(fs.readFileSync(path.join(__dirname, '..', 'app/js/toolchange.js'), 'utf8'), /fullText: \(typeof gcode === 'string' && gcode\) \? gcode : editor\.getValue\(\),/);
});

test('(2) the modal state at N agrees with what the start sequence (2e) restores', async () => {
  const page = makeEnv({ text: TEXT, loadedName: '' });
  for (const n of [5, 29, 30, 44, 45, 46, 70]) {
    const m = JR.modalsAtLine(TEXT, n);
    // the start sequence at K = n + 1 replays the lines before it: the same words
    const st = page.ctx.recoveryModalState(PROG, n + 1);
    assert.equal(m.units, st.units, 'units ' + n);
    assert.equal(m.wcs, st.wcs, 'wcs ' + n);
    assert.equal(m.plane, st.plane, 'plane ' + n);
    assert.equal(m.F, parseFloat(st.f), 'F ' + n);
    assert.equal(m.S, parseFloat(st.spindleS), 'S ' + n);
    assert.equal(m.spindle, 'M' + st.spindleM, 'spindle ' + n);
    assert.equal(m.coolant, st.flood ? 'M8' : null, 'coolant ' + n);
    assert.equal(m.T === null ? null : 'T' + m.T, st.tool, 'tool ' + n);
    const plan = page.ctx.recoveryEntryPlan(PROG, n + 1, 10, { inch: false });
    assert.equal(plan.summary.spindle, 'M3 S' + st.spindleS, 'the prep restarts the spindle at the file\'s S ' + n);
  }
  assert.equal(JR.modalsAtLine(TEXT, 29).S, 12000);
  assert.equal(JR.modalsAtLine(TEXT, 30).S, 9000);
  assert.equal(JR.modalsAtLine(TEXT, 44).coolant, null);
  assert.equal(JR.modalsAtLine(TEXT, 45).coolant, 'M8');
  assert.equal(JR.modalsAtLine('G91 G1 X1 F100 ; (G90 in a comment)', 1).dist, 'G91');
  assert.equal(JR.modalsAtLine('M7\nM8\nM9', 2).coolant, 'M7 M8');
  assert.equal(JR.modalsAtLine('M7\nM8\nM9', 3), null, 'nothing left on: nothing to say');
  assert.equal(JR.modalsAtLine('', 3), null);
});

test('(2) without the server\'s reading the page reads the program in the editor; with neither: "tidak diketahui", never the $G', async () => {
  const note = { fileName: '', resumeLine: 47, ackedLine: 46, totalLines: 120, copy: 'saved', copyChars: TEXT.length, modals: { units: 'G21', spindle: 'M5', F: 0, S: 0 }, fileModals: null };
  const page = makeEnv({ text: TEXT, loadedName: '' });
  assert.equal(page.ctx.recoveryFacts(note).find((f) => /^Modal/.test(f[0]))[1], 'G21 G17 F800 S9000 M3 M8 T2');
  const other = makeEnv({ text: 'G21\nG0 X1', loadedName: '' }); // another nameless program in the editor
  assert.equal(other.ctx.recoveryEditorIsNote(note), false, 'not the note\'s program (length differs)');
  assert.equal(other.ctx.recoveryFacts(note).find((f) => /^Modal/.test(f[0]))[1], 'tidak diketahui - buka file-nya');
});
