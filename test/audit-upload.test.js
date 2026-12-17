// audit 2.1.2 (13): POST /upload (LightBurn's "send to CONTROL") answered
// twice - the page at once with sendFile, then res.end() again when the upload
// ended - and the job files that /runjob stores in userData/upload were never
// removed. Now /upload answers ONCE, after the file is in (or with an error),
// and at app start the job files there older than 7 days are removed (only
// the "file-..." / "full-..." files /runjob writes, nothing else).
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');

const SRC = fs.readFileSync(path.join(__dirname, '..', 'index.js'), 'utf8');
function grab(name) {
  const start = SRC.indexOf('function ' + name + '(');
  assert.notEqual(start, -1, name);
  return SRC.slice(start, SRC.indexOf('\n}\n', start) + 2);
}

// ---- the /upload reply
function uploadRoute() {
  const at = SRC.indexOf("app.post('/upload', function(req, res) {");
  assert.notEqual(at, -1);
  const src = SRC.slice(at, SRC.indexOf('\n});\n', at) + 4);
  let handler = null;
  let form = null;
  const ctx = {
    app: { post(url, fn) { handler = fn; } },
    formidable: { IncomingForm: function () { form = this; this.handlers = {}; this.on = (ev, fn) => { this.handlers[ev] = fn; }; this.parse = () => {}; } },
    debug_log() {}, rememberApiUpload() {}, apiSourceLabel() { return 'LightBurn'; }, showJogWindow() {}, readFile() {},
    path, __dirname: '/app', uploadprogress: 0, lastsentuploadprogress: 0, JSON, parseInt,
  };
  vm.createContext(ctx);
  vm.runInContext(src, ctx);
  const replies = [];
  const res = {
    headersSent: false,
    sendFile(p) { replies.push('sendFile ' + p); this.headersSent = true; },
    end() { replies.push('end'); this.headersSent = true; },
    status(c) { replies.push('status ' + c); return this; },
    send(t) { replies.push('send ' + t); this.headersSent = true; },
  };
  handler({ headers: { 'user-agent': 'LightBurn' } }, res);
  return { form: () => form, replies, res };
}

test('/upload: nothing is answered while the file is still coming in', () => {
  const r = uploadRoute();
  assert.deepEqual(r.replies, []);
});

test('/upload: ONE answer - the page - once the upload has ended', () => {
  const r = uploadRoute();
  r.form().handlers.file('file', { filepath: '/tmp/abc' });
  r.form().handlers.end();
  assert.deepEqual(r.replies, ['sendFile /app/app/upload.html']);
});

test('/upload: an upload error is answered once, with an error status, and never twice', () => {
  const r = uploadRoute();
  r.form().handlers.error(new Error('maxFileSize exceeded'));
  r.form().handlers.end && r.form().handlers.end();
  const answers = r.replies.filter((x) => !x.startsWith('status'));
  assert.equal(answers.length, 1, JSON.stringify(r.replies));
  assert.ok(r.replies.includes('status 400'));
});

// ---- old /runjob files
function cleaner() {
  const ctx = { fs, path, Date, debug_log() {} };
  vm.createContext(ctx);
  vm.runInContext(SRC.match(/var UPLOAD_KEEP_MS = [^\n]*\n/)[0] + grab('cleanOldUploads'), ctx);
  return ctx;
}

test('cleanOldUploads: removes /runjob files older than 7 days, keeps newer ones and anything else', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'uc-upload-'));
  const now = Date.now();
  const day = 24 * 3600 * 1000;
  const mk = (name, ageDays) => {
    const p = path.join(dir, name);
    fs.writeFileSync(p, 'G0 X0');
    const t = new Date(now - ageDays * day);
    fs.utimesSync(p, t, t);
    return p;
  };
  const oldJob = mk('file-2026-11-01T10.00.00.000Z.gcode', 30);
  const oldFull = mk('full-2026-11-01T10.00.00.000Z.gcode', 8);
  const newJob = mk('file-2026-12-16T10.00.00.000Z.gcode', 1);
  const other = mk('my-notes.txt', 60);
  fs.mkdirSync(path.join(dir, 'file-folder'));
  const removed = cleaner().cleanOldUploads(dir, now);
  assert.equal(removed, 2);
  assert.ok(!fs.existsSync(oldJob) && !fs.existsSync(oldFull));
  assert.ok(fs.existsSync(newJob), 'a recent job file stays');
  assert.ok(fs.existsSync(other), 'a file /runjob did not write stays');
  assert.ok(fs.existsSync(path.join(dir, 'file-folder')), 'folders are never touched');
  fs.rmSync(dir, { recursive: true, force: true });
});

test('cleanOldUploads: a missing folder or an unreadable entry never throws', () => {
  assert.equal(cleaner().cleanOldUploads(path.join(os.tmpdir(), 'uc-no-such-dir-' + process.pid), Date.now()), 0);
});

test('cleanOldUploads runs only on the app\'s own upload folder (Electron userData), not on the fallback folders', () => {
  assert.match(SRC, /if \(isElectron\(\)\) \{\s*var uploadsDir = electronApp\.getPath\('userData'\) \+ '\/upload\/';/);
  const call = SRC.indexOf('cleanOldUploads(uploadsDir');
  assert.notEqual(call, -1);
  const before = SRC.slice(Math.max(0, call - 200), call);
  assert.match(before, /isElectron\(\)/, 'guarded by isElectron()');
});
