// audit 2.1.2 (5): Start from Line in a file with a tool change, and the first
// Z raise. Before: the M6 before the start line was never sent again (only a
// lone "T2"), the tool length offset (G43.1) was dropped, and the first raise
// was a G0 Z in whatever work coordinate system happened to be active.
// Now: the last M6 T<n> and the last G43.1 / G49 before the start line are
// sent again with Z up, before the move over the start point; and once the
// machine is homed (Z homing upward) the first raise is in machine coordinates.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { makeEnv } = require('./helpers/recovery-env');

const lines = (t) => t.split('\n');

// two tools: T1 cuts lines 5-8, T2 (with its own length offset) cuts from line 13
const TWO_TOOLS = [
  'G21 G90 G54',        // 1
  'T1 M6',              // 2
  'G43.1 Z0.5',         // 3
  'M3 S12000',          // 4
  'G0 Z5',              // 5
  'G0 X0 Y0',           // 6
  'G1 Z-1 F300',        // 7
  'G1 X10 Y0 F800',     // 8
  'G0 Z5',              // 9
  'M5',                 // 10
  'T2 M6',              // 11
  'G43.1 Z-2.25',       // 12
  'M3 S18000',          // 13
  'G0 X20 Y5',          // 14
  'G1 Z-1 F200',        // 15
  'G1 X30 Y5 F600',     // 16
  'G1 X40 Y5',          // 17
  'G1 X50 Y5',          // 18
];

const entryOf = (l, start) => makeEnv().ctx.recoveryEntryPlan(l, start, 15, { inch: false });

test('two tools: starting in the second tool sends M6 T2 again, with Z up, before the move over the start point', () => {
  const e = entryOf(TWO_TOOLS, 17);
  const prep = Array.from(e.prep);
  const m6 = prep.indexOf('M6 T2');
  assert.ok(m6 > 0, 'M6 T2 is sent again: ' + JSON.stringify(prep));
  assert.ok(prep.indexOf('G0 Z15') < m6, 'Z is up first');
  assert.ok(m6 < prep.indexOf('G0 X30 Y5'), 'the tool change comes before the move over the start point');
  assert.ok(m6 < prep.indexOf('M3 S18000'), 'and before the spindle starts');
  assert.equal(prep.filter((x) => /M0*6(?!\d)/.test(x)).length, 1, 'only the LAST tool change, once');
  assert.ok(!prep.includes('T2'), 'no lone T word next to the M6');
});

test('two tools: the last tool length offset before the start line comes back after the tool change', () => {
  const prep = Array.from(entryOf(TWO_TOOLS, 17).prep);
  assert.ok(prep.includes('G43.1 Z-2.25'), JSON.stringify(prep));
  assert.ok(!prep.includes('G43.1 Z0.5'), 'not the first tool\'s offset');
  assert.ok(prep.indexOf('M6 T2') < prep.indexOf('G43.1 Z-2.25'), 'in the file\'s order: M6 first, then its offset');
  assert.ok(prep.indexOf('G43.1 Z-2.25') < prep.indexOf('G0 X30 Y5'));
});

test('two tools: starting in the first tool sends M6 T1 and the first offset - later lines never count', () => {
  const prep = Array.from(entryOf(TWO_TOOLS, 8).prep);
  assert.ok(prep.includes('M6 T1'), JSON.stringify(prep));
  assert.ok(prep.includes('G43.1 Z0.5'));
  assert.ok(!prep.some((x) => /T2|Z-2\.25/.test(x)));
});

test('a G49 (offset cancelled) after the last G43.1 is what comes back', () => {
  const l = ['G21 G90', 'T1 M6', 'G43.1 Z1', 'G49', 'G0 X1 Y1', 'G1 Z-1 F100', 'G1 X2', 'G1 X3'];
  const prep = Array.from(entryOf(l, 8).prep);
  assert.ok(prep.includes('G49'));
  assert.ok(!prep.includes('G43.1 Z1'));
});

test('no M6 before the start line: the tool word stays as before (no tool change is added)', () => {
  const l = ['T1', 'G21 G90', 'G0 X1 Y1', 'G1 Z-1 F100', 'G1 X2', 'G1 X3'];
  const prep = Array.from(entryOf(l, 6).prep);
  assert.ok(prep.includes('T1'));
  assert.ok(!prep.some((x) => /M0*6(?!\d)/.test(x)));
});

test('the whole job for a two-tool file: the raise, the opening lines, the entry with M6 T2, then the start line', () => {
  const p = makeEnv().ctx.recoveryRunPayload(TWO_TOOLS.join('\n'), 17, 15, { inch: false }, 'G21 G90 G0 Z15');
  const out = lines(p.text);
  assert.equal(out[0], 'G21 G90 G0 Z15');
  assert.ok(out.includes('M6 T2'));
  assert.ok(out.indexOf('M6 T2') < out.indexOf('G1 X40 Y5'));
  assert.equal(out[out.indexOf('G1 X40 Y5') - 1].startsWith('G1') || out[out.indexOf('G1 X40 Y5') - 1].startsWith('F'), true);
  // the server's line numbers still map back to the original file
  const k = out.indexOf('G1 X40 Y5') + 1; // 1-based job line
  assert.equal(k + p.lineOffset, 17);
});

test('the dialog lists the tool change and the offset in the order they are sent', () => {
  const env = makeEnv({ text: TWO_TOOLS.join('\n') });
  env.ctx.showStartFromLine(17);
  env.type(17);
  const m = env.htmlOf['#recoveryStartMessages'];
  for (const w of ['M6 T2', 'G43.1 Z-2.25']) assert.ok(m.includes('<b>' + w + '</b>'), w + ' in ' + m);
  assert.ok(m.indexOf('M6 T2') < m.indexOf('X30 Y5'));
});

// ---- the first raise
const homed = (env, d23 = '0') => {
  env.ctx.laststatus.machine.modals.homedOk = true;
  env.ctx.grblParams = { $23: d23 };
  return env;
};

test('raise: homed machine (Z homes upward) -> the first raise is in MACHINE coordinates, near the top', () => {
  const env = homed(makeEnv());
  const p = env.ctx.recoveryPlanStart({ maxZ: 5, inch: false, relative: false }, 200, '110', '10', 1, null);
  assert.equal(p.ok, true, p.errors.join(' '));
  assert.equal(p.preMove, 'G21 G90 G53 G0 Z-1');
  assert.equal(p.targetZ, 15, 'the safe height in the file\'s own coordinates stays for the entry');
});

test('raise: homed but Z homes DOWNWARD ($23 Z bit) -> the old work-coordinate raise', () => {
  const env = homed(makeEnv(), '4');
  const p = env.ctx.recoveryPlanStart({ maxZ: 5 }, 200, '110', '10', 1, null);
  assert.equal(p.preMove, 'G21 G90 G0 Z15');
});

test('raise: not homed, or the homing settings unknown -> the old work-coordinate raise', () => {
  const env = makeEnv();
  assert.equal(env.ctx.recoveryPlanStart({ maxZ: 5 }, 200, '110', '10', 1, null).preMove, 'G21 G90 G0 Z15');
  const unknown = makeEnv();
  unknown.ctx.laststatus.machine.modals.homedOk = true;
  assert.equal(unknown.ctx.recoveryPlanStart({ maxZ: 5 }, 200, '110', '10', 1, null).preMove, 'G21 G90 G0 Z15');
});

test('raise: the button sends the machine raise as the first line of the job when homed', () => {
  const env = homed(makeEnv());
  env.ctx.showStartFromLine(112);
  assert.ok(env.clickStart(), 'the button must be enabled');
  const out = lines(env.job().body);
  assert.equal(out[0], 'G21 G90 G53 G0 Z-1');
  assert.ok(out.includes('G0 Z15'), 'then the safe height in the file\'s coordinates');
  assert.match(env.htmlOf['#recoveryStartMessages'] || '', /koordinat mesin/);
});

test('a G43.1 Z.. line is an offset, not a position: it never becomes the plunge depth', () => {
  const l = ['G21 G90', 'T1 M6', 'G0 X1 Y1', 'G1 Z-1 F100', 'G1 X2', 'G43.1 Z-7', 'G1 X3', 'G1 X4'];
  const e = entryOf(l, 8);
  assert.ok(Array.from(e.go).includes('G1 Z-1 F100'), JSON.stringify(Array.from(e.go)));
  assert.ok(!Array.from(e.go).some((x) => /Z-7/.test(x)));
  assert.ok(Array.from(e.prep).includes('G43.1 Z-7'));
});
