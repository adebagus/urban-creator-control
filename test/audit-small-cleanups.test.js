// audit 2.1.2 (17): small leftovers.
//  - The sender adds its own "$G" (modal refresh) after a modal command. The
//    match had no word boundary: "M4" matched M41, "G17" matched G170 ... and
//    the dots were "any character". Now each command is a whole word, with
//    zero-padded forms (M03, G01-style) still matched.
//  - The express app had a dead 'certificate-error' handler (that is an
//    Electron app event; express never emits it).
//  - The ribbon's website button sent an event named "openbuilds".
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createSim } = require('./helpers/serial-sim');

const ROOT = path.join(__dirname, '..');
const SRC = fs.readFileSync(path.join(ROOT, 'index.js'), 'utf8');
const HTML = fs.readFileSync(path.join(ROOT, 'app', 'index.html'), 'utf8');

const refreshAfter = (line) => {
  const sim = createSim();
  sim.ctx.gcodeQueue.length = 0;
  sim.ctx.addQToEnd(line);
  return Array.from(sim.ctx.gcodeQueue).includes('$G');
};

test('$G after a modal command: whole words, zero-padded forms too', () => {
  for (const l of ['M3 S1000', 'M03 S1000', 'M5', 'M05', 'M30', 'G21G90', 'G90 G54', 'G91.1', 'G43.1 Z1', 'G49', 'M8', 'M09', 'G20']) {
    assert.equal(refreshAfter(l), true, l);
  }
});

test('no $G for words that only CONTAIN a modal command', () => {
  for (const l of ['M41', 'M42', 'G170', 'M10', 'G540', 'G1 X10 F300', 'G0 X1 Y2', 'G4301']) {
    assert.equal(refreshAfter(l), false, l);
  }
});

test('the dead express certificate-error handler is gone', () => {
  assert.doesNotMatch(SRC, /\napp\.on\('certificate-error'/);
});

test('the website button sends "openWebsite", and the server listens for it', () => {
  assert.match(HTML, /socket\.emit\('openWebsite', true\)/);
  assert.doesNotMatch(HTML, /socket\.emit\('openbuilds'/);
  assert.match(SRC, /socket\.on\("openWebsite", function\(data\) \{/);
  assert.doesNotMatch(SRC, /socket\.on\("openbuilds"/);
});
