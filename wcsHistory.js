'use strict';

// Pemulihan 2c (Dec 2026): the work-zero history. The values of the active
// coordinate system's offset (G54..G59, read with $#) when a job starts and
// every time the app changes it (Set Zero, the Probe panel, G10 / G92 typed,
// Urungkan, Pulihkan) - the last 10, on the disk, with when and where from.
// Nothing is ever written to G55..G59 as a "backup": this file IS the backup.
//
// Dependency-free (no Electron, no index.js globals) like jobRecovery.js, so
// node:test runs it as it is. Every write: temp file -> fsync -> rename; a
// damaged file reads as an empty history.

const fs = require('fs');
const path = require('path');

const HISTORY_FILENAME = 'wcs-history.json';
const HISTORY_MAX = 10;
const WCS_NAMES = ['G54', 'G55', 'G56', 'G57', 'G58', 'G59'];
const SOURCES = ['job', 'setzero', 'probe', 'g10', 'g92', 'undo', 'restore'];

// G54 -> 1 ... G59 -> 6 (G10 L2 P<n>)
function wcsIndex(name) {
  const i = WCS_NAMES.indexOf(name);
  return i === -1 ? 0 : i + 1;
}

function cleanXyz(v) {
  if (!v || typeof v !== 'object') return null;
  const out = {};
  for (const k of ['x', 'y', 'z']) {
    const n = typeof v[k] === 'string' ? parseFloat(v[k]) : v[k];
    if (typeof n !== 'number' || !isFinite(n) || Math.abs(n) > 1e6) return null;
    out[k] = Math.round(n * 1000) / 1000;
  }
  return out;
}

function cleanEntry(e) {
  if (!e || typeof e !== 'object') return null;
  if (!Number.isInteger(e.id) || e.id < 1) return null;
  if (WCS_NAMES.indexOf(e.wcs) === -1) return null;
  const after = cleanXyz(e.after);
  if (!after) return null;
  return {
    id: e.id,
    at: typeof e.at === 'number' && isFinite(e.at) ? e.at : 0,
    wcs: e.wcs,
    source: SOURCES.indexOf(e.source) !== -1 ? e.source : 'g10',
    before: cleanXyz(e.before),
    after: after,
    axes: Array.isArray(e.axes) ? e.axes.filter((a) => ['X', 'Y', 'Z'].indexOf(a) !== -1) : []
  };
}

// The axes whose value differs by more than 0.0005 mm
function changedAxes(before, after) {
  if (!before || !after) return ['X', 'Y', 'Z'];
  return ['x', 'y', 'z'].filter((k) => Math.abs(before[k] - after[k]) > 0.0005).map((k) => k.toUpperCase());
}

// opts: getDir(), now(), log(level, msg)
function createWcsHistory(opts) {
  opts = opts || {};
  const now = opts.now || Date.now;
  const log = opts.log || function() {};

  function file() {
    return path.join(opts.getDir(), HISTORY_FILENAME);
  }

  function list() {
    try {
      const a = JSON.parse(fs.readFileSync(file(), 'utf8'));
      return Array.isArray(a) ? a.map(cleanEntry).filter(Boolean).slice(0, HISTORY_MAX) : [];
    } catch (e) {
      return [];
    }
  }

  function write(entries) {
    try {
      const target = file();
      const tmp = target + '.tmp';
      const fd = fs.openSync(tmp, 'w');
      try {
        fs.writeSync(fd, JSON.stringify(entries));
        fs.fsyncSync(fd);
      } finally {
        fs.closeSync(fd);
      }
      fs.renameSync(tmp, target);
      return true;
    } catch (e) {
      log('warn', 'Work zero history: could not write (' + e.message + ')');
      return false;
    }
  }

  // add({ wcs, source, before, after }) -> the entry (newest first), or null
  function add(e) {
    const entries = list();
    const id = entries.reduce((m, x) => Math.max(m, x.id), 0) + 1;
    const entry = cleanEntry({ id: id, at: now(), wcs: e.wcs, source: e.source, before: e.before, after: e.after, axes: changedAxes(cleanXyz(e.before), cleanXyz(e.after)) });
    if (!entry) return null;
    entries.unshift(entry);
    write(entries.slice(0, HISTORY_MAX));
    return entry;
  }

  function get(id) {
    return list().find((x) => x.id === id) || null;
  }

  return { add: add, list: list, get: get };
}

module.exports = { createWcsHistory, wcsIndex, cleanXyz, changedAxes, HISTORY_FILENAME, HISTORY_MAX, WCS_NAMES };
