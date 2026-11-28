// Runs the 3D View's gcode worker (app/lib/3dview/workers/verylitegcodeviewer.js,
// or any other source of it, e.g. an older version from git) in a vm, with
// the real three.min.js, and returns its final message.
// One vm context per worker source, reused: the worker resets its own state
// for every file (as a real Worker gets one file per instance).
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const APP = path.join(__dirname, '..', '..', 'app');
const THREE_SRC = fs.readFileSync(path.join(APP, 'lib', 'threejs', 'three.min.js'), 'utf8');
const WORKER_SRC = fs.readFileSync(path.join(APP, 'lib', '3dview', 'workers', 'verylitegcodeviewer.js'), 'utf8');

const contexts = new Map();

function contextFor(src) {
  if (contexts.has(src)) return contexts.get(src);
  const w = { messages: [], onMessage: null };
  // the context's own builtins (RegExp especially: the 2.0.1 worker reads
  // RegExp.$1, which must be the statics of the realm that ran the regex)
  const ctx = {
    console: { log() {}, error() {} },
    addEventListener: (ev, fn) => { if (ev === 'message') w.onMessage = fn; },
    postMessage: (m) => w.messages.push(m),
    importScripts: () => {},
  };
  ctx.self = ctx;
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(THREE_SRC, ctx);
  vm.runInContext(src, ctx);
  contexts.set(src, w);
  return w;
}

function runWorker(gcode, src) {
  const w = contextFor(src || WORKER_SRC);
  w.messages = [];
  w.onMessage({ data: { data: gcode } });
  const last = w.messages[w.messages.length - 1];
  return { result: last, progress: w.messages.filter((m) => m && m.progress !== undefined).length };
}

module.exports = { runWorker, WORKER_SRC };
