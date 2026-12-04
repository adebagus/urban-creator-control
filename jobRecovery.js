'use strict';

// P9: server-side job recovery persistence.
//
// "Recover Job" used to be fed by localStorage in the renderer
// (localStorage.gcodeLineNumber, written on every queueCount event). That had
// three real problems this module exists to fix:
//   1. It lived in the browser profile, so it depended on the renderer being
//      alive to record anything and was never cleared when a job finished.
//   2. The number was a QUEUE INDEX, not a line number. runJob() drops blank
//      lines and ";" comments and addQToEnd() injects synthetic "$G" entries
//      after every modal command / tool word, so the queue index drifts away
//      from the editor line - "Start from line N" pointed at the wrong line.
//   3. It recorded lines SENT to the controller, not lines it had ACKNOWLEDGED.
//
// This module is deliberately dependency-free (no Electron, no globals from
// index.js) so it can be unit-tested with plain node:test; index.js hands it
// the few live values it needs through callbacks.

const fs = require('fs');
const path = require('path');

const RECOVERY_FILENAME = 'job-recovery.json';
// Usulan UI 2 (Dec 2026): the NOTE the Pemulihan button shows. The live file
// above follows the job being run; the note is what an unfinished job left
// behind. It is written when a job ends abnormally (finish) or found at start
// (a live file nobody finished = the app / PC died: "crash"), and it is gone
// only when the user deletes it or a job of the SAME file runs to its end -
// another job, closing a dialog, a restart never touch it.
const NOTE_FILENAME = 'job-recovery-note.json';
const SCHEMA_VERSION = 1;
const MAX_FILENAME_LEN = 200;
const MAX_PATH_LEN = 1000;
const VALID_STATES = ['running', 'completing', 'interrupted', 'stopped'];
const VALID_CAUSES = ['crash', 'disconnect', 'alarm', 'reset', 'error', 'quit', 'stopped', 'unknown'];

// File names reach this module from the client (a form field / socket
// payload) and are later shown in a dialog, so they are untrusted text.
// Normalise here; the renderer additionally escapes when it displays them.
function sanitizeFileName(name) {
  if (typeof name !== 'string') return '';
  return name.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, MAX_FILENAME_LEN);
}

function isNonNegInt(n) {
  return typeof n === 'number' && Number.isInteger(n) && n >= 0;
}

function sanitizePath(p) {
  if (typeof p !== 'string') return '';
  return p.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, MAX_PATH_LEN);
}

// 2a: the controller's modal state ($G) - only known words, else null
const MODAL_WORDS = {
  wcs: ['G54', 'G55', 'G56', 'G57', 'G58', 'G59'],
  units: ['G20', 'G21'],
  dist: ['G90', 'G91'],
  plane: ['G17', 'G18', 'G19'],
  spindle: ['M3', 'M4', 'M5'],
  coolant: ['M7', 'M8', 'M9', 'M7 M8']
};
function sanitizeModals(m) {
  if (!m || typeof m !== 'object') return null;
  const out = {};
  for (const k of Object.keys(MODAL_WORDS)) out[k] = MODAL_WORDS[k].indexOf(m[k]) !== -1 ? m[k] : null;
  for (const k of ['F', 'S', 'T']) {
    const v = typeof m[k] === 'string' ? parseFloat(m[k]) : m[k];
    out[k] = typeof v === 'number' && isFinite(v) && v >= 0 && v < 1e7 ? Math.round(v * 1000) / 1000 : null;
  }
  return out.wcs || out.units || out.spindle ? out : null;
}

// 2c: the active coordinate system's offset when the job started ($#)
function sanitizeWcsAtJob(w) {
  if (!w || typeof w !== 'object' || ['G54', 'G55', 'G56', 'G57', 'G58', 'G59'].indexOf(w.wcs) === -1) return null;
  const p = sanitizePos(w);
  return p ? { wcs: w.wcs, x: p.x, y: p.y, z: p.z } : null;
}

// { x, y, z } finite numbers (work coordinates), or null
function sanitizePos(p) {
  if (!p || typeof p !== 'object') return null;
  const out = {};
  for (const k of ['x', 'y', 'z']) {
    const v = typeof p[k] === 'string' ? parseFloat(p[k]) : p[k];
    if (typeof v !== 'number' || !isFinite(v)) return null;
    out[k] = Math.round(v * 1000) / 1000;
  }
  return out;
}

// marks: [{ q, line }] in ascending order - `q` is the queue index where a
// source line's first queue entry starts, `line` its 1-based source line.
// Returns the source line that owns queue index `q`. Synthetic "$G" entries
// sit between one mark and the next, so they map to the line that caused them.
function queueIndexToSourceLine(marks, q) {
  if (!Array.isArray(marks) || marks.length === 0) return 1;
  if (!(q > marks[0].q)) return marks[0].line;
  let lo = 0;
  let hi = marks.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (marks[mid].q <= q) lo = mid;
    else hi = mid - 1;
  }
  return marks[lo].line;
}

// opts:
//   getDir()            -> directory to keep the file in (userData)
//   getFirstUnackedQ()  -> queue index of the oldest line the controller has
//                          NOT yet acknowledged; a negative number means "the
//                          queue is gone" (dumped by an alarm reset etc.)
//   getPlannerBlocks()  -> controller planner depth, purely informational
//   getWorkPosition()   -> { x, y, z } work position now (for the note), optional
//   getModals()         -> { wcs, units, dist, plane, spindle, coolant, F, S, T } (2a), optional
//   onNoteChange(note)  -> the note was written or deleted (note or null), optional
//   log(level, msg), now(), writeIntervalMs, autoTimer (tests turn it off)
function createJobRecovery(opts) {
  opts = opts || {};
  const getDir = opts.getDir;
  const getFirstUnackedQ = opts.getFirstUnackedQ || function() { return -1; };
  const getPlannerBlocks = opts.getPlannerBlocks || function() { return 0; };
  const getWorkPosition = opts.getWorkPosition || function() { return null; };
  const getModals = opts.getModals || function() { return null; };
  const onNoteChange = opts.onNoteChange || function() {};
  const log = opts.log || function() {};
  const now = opts.now || Date.now;
  const writeIntervalMs = opts.writeIntervalMs != null ? opts.writeIntervalMs : 2000;
  const autoTimer = opts.autoTimer !== false;

  let active = null; // the job currently being tracked, or null
  let timer = null;
  let warnedWriteFailure = false;

  function filePath() {
    return path.join(getDir(), RECOVERY_FILENAME);
  }

  function notePath() {
    return path.join(getDir(), NOTE_FILENAME);
  }

  // Write to a temp file, fsync it, and rename over the real one so a crash or
  // power cut mid-write can never leave a half-written recovery file (the
  // rename only happens once the bytes are on the disk). Writes are tiny
  // (<1 KB) and rate-limited, so the sync calls are cheap - and sync is what
  // lets a final snapshot land before the process exits.
  function writeAtomic(target, body) {
    const tmp = target + '.tmp';
    const fd = fs.openSync(tmp, 'w');
    try {
      fs.writeSync(fd, body);
      fs.fsyncSync(fd);
    } finally {
      fs.closeSync(fd);
    }
    try {
      fs.renameSync(tmp, target);
    } catch (renameErr) {
      // Windows can refuse to replace a file something (AV, indexer) has
      // open for a moment - fall back to writing the target directly.
      fs.writeFileSync(target, body);
      try { fs.unlinkSync(tmp); } catch (e) {}
    }
  }

  function writeRecord(record, target) {
    try {
      writeAtomic(target ? target() : filePath(), JSON.stringify(record));
      warnedWriteFailure = false;
      return true;
    } catch (e) {
      // Recovery is a safety net, never a reason to disturb a running job.
      if (!warnedWriteFailure) {
        warnedWriteFailure = true;
        log('error', 'Job recovery: could not write recovery file: ' + e.message);
      }
      return false;
    }
  }

  function buildRecord(a) {
    let pos = null;
    try {
      pos = sanitizePos(getWorkPosition());
    } catch (e) {}
    if (pos) a.workPos = pos; // the last one known stays when the board went quiet
    let modals = null;
    try {
      modals = sanitizeModals(getModals());
    } catch (e) {}
    if (modals) a.modals = modals;
    return {
      version: SCHEMA_VERSION,
      state: a.state,
      fileName: a.fileName,
      filePath: a.filePath,
      resumeLine: a.resumeLine,
      ackedLine: a.ackedLine,
      totalLines: a.totalLines,
      plannerBlocks: a.plannerBlocks,
      workPos: a.workPos || null,
      modals: a.modals || null,
      wcsAtJob: a.wcsAtJob || null,
      cause: a.cause || '',
      startedAt: a.startedAt,
      savedAt: now()
    };
  }

  function persist() {
    if (!active) return;
    if (writeRecord(buildRecord(active))) active.dirty = false;
    active.lastWriteAt = now();
  }

  function computeResumeLine(a, q) {
    return queueIndexToSourceLine(a.marks, q) + a.lineOffset;
  }

  // The last source line the controller has acknowledged ("ok"): the line of
  // the queue entry before the first unacknowledged one; 0 = none yet.
  function computeAckedLine(a, q) {
    if (!(q > a.marks[0].q)) return 0;
    return queueIndexToSourceLine(a.marks, q - 1) + a.lineOffset;
  }

  function readJson(getPath) {
    let raw, p;
    try {
      p = getPath();
      raw = fs.readFileSync(p, 'utf8');
    } catch (e) {
      return undefined; // no file
    }
    try {
      return JSON.parse(raw);
    } catch (e) {
      log('warn', 'Job recovery: ignoring unreadable file ' + path.basename(p));
      return null;
    }
  }

  function unlink(getPath) {
    try {
      fs.unlinkSync(getPath());
      return true;
    } catch (e) {
      return false;
    }
  }

  function writeNote(record) {
    if (writeRecord(record, notePath)) {
      try { onNoteChange(peekNote()); } catch (e) {}
    }
  }

  // A live file nobody finished (we are not tracking it): the process died
  // mid-job - power cut, PC crash, the app killed. It becomes the note.
  function adoptLeftover() {
    if (active) return;
    const rec = readJson(filePath);
    if (rec === undefined) return;
    unlink(filePath);
    if (!rec || typeof rec !== 'object' || rec.version !== SCHEMA_VERSION) return;
    if (rec.state === 'running' || rec.state === 'completing') {
      rec.cause = 'crash';
      rec.state = 'interrupted';
    }
    writeNote(rec);
  }

  // Refresh the in-memory resume line from the live queue. Skipped once every
  // line has been sent: from then on index.js has already dumped the queue
  // and reset its pointer, so re-reading it would wrongly yield "line 1".
  function refresh() {
    if (!active || active.fullySent) return;
    const q = getFirstUnackedQ();
    if (typeof q !== 'number' || isNaN(q) || q < 0) return;
    const line = computeResumeLine(active, q);
    const acked = computeAckedLine(active, q);
    if (line !== active.resumeLine || acked !== active.ackedLine) {
      active.resumeLine = line;
      active.ackedLine = acked;
      active.dirty = true;
    }
  }

  function startTimer() {
    if (!autoTimer || timer) return;
    timer = setInterval(tick, 1000);
    if (timer.unref) timer.unref(); // never keep the process alive
  }

  function stopTimer() {
    if (timer) clearInterval(timer);
    timer = null;
  }

  // Called about once a second. Writes only when the line actually moved AND
  // at least writeIntervalMs passed since the last write - disk I/O is bounded
  // by time rather than by line count, so a fast short-segment job doesn't
  // multiply writes. A stale value errs on the SAFE side (resume slightly
  // earlier than the true stopping point, never later).
  function tick() {
    if (!active) return;
    if (!active.fullySent) {
      const q = getFirstUnackedQ();
      if (typeof q === 'number' && q < 0) {
        // The queue disappeared under us (alarm reset dumped it): the job is
        // dead. Keep the last good line we already hold; do not recompute.
        finish('interrupted');
        return;
      }
      refresh();
    }
    if (active && active.dirty && now() - active.lastWriteAt >= writeIntervalMs) persist();
  }

  // Start tracking a job. info: { fileName, filePath, lineOffset, lineCount, marks }
  function begin(info) {
    stopTimer();
    active = null;
    adoptLeftover(); // a crashed job's file must not be overwritten by this one
    if (!info || !Array.isArray(info.marks) || info.marks.length === 0) return false;
    const lineOffset = isNonNegInt(info.lineOffset) ? info.lineOffset : 0;
    const lineCount = isNonNegInt(info.lineCount) ? info.lineCount : 0;
    active = {
      fileName: sanitizeFileName(info.fileName),
      filePath: sanitizePath(info.filePath),
      wcsAtJob: sanitizeWcsAtJob(info.wcsAtJob),
      marks: info.marks,
      lineOffset: lineOffset,
      totalLines: lineOffset + lineCount,
      plannerBlocks: isNonNegInt(getPlannerBlocks()) ? getPlannerBlocks() : 0,
      startedAt: now(),
      state: 'running',
      fullySent: false,
      resumeLine: 0,
      ackedLine: 0,
      workPos: null,
      modals: null,
      cause: '',
      dirty: false,
      lastWriteAt: 0
    };
    active.resumeLine = computeResumeLine(active, info.marks[0].q);
    persist();
    startTimer();
    return true;
  }

  // The job ended abnormally or was stopped by the user: take a final
  // snapshot of where the controller had got to, keep it as the NOTE so it
  // can be offered for recovery, and stop tracking. Must be called BEFORE the
  // queue is dumped - it reads the live queue state. cause: why (VALID_CAUSES).
  function finish(state, cause) {
    if (!active) return false;
    if (VALID_STATES.indexOf(state) === -1) state = 'interrupted';
    refresh();
    active.state = state;
    active.cause = VALID_CAUSES.indexOf(cause) !== -1 ? cause : (state === 'stopped' ? 'stopped' : 'unknown');
    const rec = buildRecord(active);
    writeNote(rec);
    unlink(filePath); // the note holds it now; a live file left = a crash
    stopTimer();
    active = null;
    return true;
  }

  // Every line has been handed to the controller. It is NOT finished yet -
  // the last few lines are still queued in the controller's buffers - so keep
  // the file (state "completing") until the controller reports Idle.
  function markFullySent() {
    if (!active || active.fullySent) return;
    refresh();
    active.fullySent = true;
    active.state = 'completing';
    persist();
  }

  // Called for every "Idle" status report. `allAcked` = the controller has
  // acknowledged every line we sent. Only then is Idle proof the job really
  // ended (status reports and acks share one serial stream, so an Idle report
  // that predates the final ack cannot arrive after it).
  // The job ran to its end (the controller Idle with every line answered):
  // its live file goes, and the note too when it is about the SAME file.
  function onIdle(allAcked) {
    if (active && active.fullySent && allAcked) {
      const done = active.fileName;
      clear('completed');
      const note = peekNote();
      if (note && note.fileName === done) discardNote('job of the same file completed');
    }
  }

  // Stop tracking and forget the live file (the job completed normally).
  function clear(reason) {
    stopTimer();
    active = null;
    if (unlink(filePath) && reason) log('info', 'Job recovery data cleared (' + reason + ')');
  }

  // The user deleted the note (Pemulihan > Hapus catatan) - or a job of the
  // same file completed. A live job's own file is never touched here.
  function discardNote(reason) {
    if (!active) unlink(filePath); // a crash leftover is that note's source
    if (unlink(notePath)) {
      log('info', 'Job recovery note cleared (' + (reason || 'discarded') + ')');
      try { onNoteChange(null); } catch (e) {}
    }
  }

  function sanitizeRecord(rec) {
    if (!rec || typeof rec !== 'object' || rec.version !== SCHEMA_VERSION) return null;
    if (!Number.isInteger(rec.resumeLine) || rec.resumeLine < 1) return null;
    return {
      state: VALID_STATES.indexOf(rec.state) !== -1 ? rec.state : 'interrupted',
      fileName: sanitizeFileName(rec.fileName),
      filePath: sanitizePath(rec.filePath),
      resumeLine: rec.resumeLine,
      ackedLine: isNonNegInt(rec.ackedLine) && rec.ackedLine <= rec.resumeLine ? rec.ackedLine : 0,
      totalLines: isNonNegInt(rec.totalLines) ? rec.totalLines : 0,
      plannerBlocks: isNonNegInt(rec.plannerBlocks) ? rec.plannerBlocks : 0,
      workPos: sanitizePos(rec.workPos),
      modals: sanitizeModals(rec.modals),
      wcsAtJob: sanitizeWcsAtJob(rec.wcsAtJob),
      cause: VALID_CAUSES.indexOf(rec.cause) !== -1 ? rec.cause : (rec.state === 'stopped' ? 'stopped' : 'unknown'),
      startedAt: typeof rec.startedAt === 'number' && isFinite(rec.startedAt) ? rec.startedAt : 0,
      savedAt: typeof rec.savedAt === 'number' && isFinite(rec.savedAt) ? rec.savedAt : 0
    };
  }

  function peekNote() {
    const rec = readJson(notePath);
    return rec ? sanitizeRecord(rec) : null;
  }

  // The note (what Pemulihan / Start from Line show): a plain sanitised object
  // (only known fields, all type-checked) or null. A damaged file is ignored.
  function peek() {
    adoptLeftover();
    return peekNote();
  }

  // The ORIGINAL-FILE line that queue index q belongs to, for the editor's active-line
  // highlight: the same mapping as the resume line (marks + lineOffset). null when no
  // tracked job is active or q is not a valid index - the caller then falls back.
  function sourceLineAt(q) {
    if (!active || !Number.isInteger(q) || q < 0) return null;
    return computeResumeLine(active, q);
  }

  function isTracking() {
    return active !== null;
  }

  return {
    begin: begin,
    tick: tick,
    finish: finish,
    markFullySent: markFullySent,
    onIdle: onIdle,
    clear: clear,
    discardNote: discardNote,
    adoptLeftover: adoptLeftover,
    peek: peek,
    sourceLineAt: sourceLineAt,
    isTracking: isTracking
  };
}

module.exports = {
  createJobRecovery: createJobRecovery,
  queueIndexToSourceLine: queueIndexToSourceLine,
  sanitizeFileName: sanitizeFileName,
  sanitizeModals: sanitizeModals,
  RECOVERY_FILENAME: RECOVERY_FILENAME,
  NOTE_FILENAME: NOTE_FILENAME
};
