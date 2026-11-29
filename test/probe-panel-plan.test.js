// Bench 2.1.0 D: the Probe panel's G-code (app/js/probe-plan.js), run on a
// geometric machine (test/helpers/probe-machine.js) - every tab x every
// corner / side x hole / boss x tool diameters: the zero that ends up set
// (G10 L20 P0) must be the stock's real corner / edge / centre, in work
// coordinates, from the [PRB:] of the SLOW touch; a failure at any step
// leaves the zero alone. Plus the line-level rules: seek -> pull-off -> slow
// -> pull-off, relative (G91) and back to G90, direction signs, guarded
// moves, the zero set once at the end for the measured axes only.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const PP = require('../app/js/probe-plan.js');
const { makeMachine, runPlan } = require('./helpers/probe-machine');

const COMMON = { maxDist: 25, seek: 150, slow: 25, pulloff: 2, safeZ: 5 };
// the stock: 100 x 80 x 20, its top-left-front corner at machine (-400, -300, -60)
const S = { x0: -400, x1: -300, y0: -300, y1: -220, top: -60 };
const stock = (conductive) => ({ box: [S.x0, S.x1, S.y0, S.y1, S.top - 20, S.top], conductive });
const close = (a, b, msg, tol = 0.002) => assert.ok(Math.abs(a - b) <= tol, msg + ': ' + a + ' vs ' + b);

function plan(tab, o, common) {
  const v = PP.probeValidate(tab, Object.assign({}, COMMON, common), o);
  assert.ok(v.ok, JSON.stringify(v.errors));
  return PP.probePlan(tab, v.common, v.tab);
}

// ---------- line-level rules ----------

test('Z: seek, pull-off, settle (G4 P0.3) | wait for the release | slow, pull-off - all G91, back to G90; then the zero (Z only) and Z up to the safe height', () => {
  const p = plan('z', { plate: 19.85 });
  assert.equal(p.steps.length, 2);
  assert.deepEqual(p.steps[0].lines, ['G91', 'G38.2 Z-25 F150', 'G0 Z2', 'G4 P0.3', 'G90']);
  assert.deepEqual(p.steps[0].probes.map((x) => x.kind), ['seek']);
  assert.ok(!p.steps[0].waitRelease);
  assert.deepEqual(p.steps[1].lines, ['G91', 'G38.2 Z-4 F25', 'G0 Z2', 'G90']);
  assert.deepEqual(p.steps[1].probes.map((x) => x.kind), ['slow']);
  assert.equal(p.steps[1].waitRelease, true);
  const fin = PP.probeFinalLines(p, { results: { z: { x: 0, y: 0, z: -40 } }, cur: { x: 0, y: 0, z: -38 } });
  assert.deepEqual(fin, ['G10 L20 P0 Z21.85', 'G90', 'G0 Z21.85'], 'Z = plate + 2 mm above it; never down to 5 into the plate');
  const fin2 = PP.probeFinalLines(plan('z', { plate: 1 }), { results: { z: { z: -40 } }, cur: { z: -38 } });
  assert.deepEqual(fin2, ['G10 L20 P0 Z3', 'G90', 'G0 Z5']);
});

test('every touch in every tab is seek -> pull-off -> G4 P0.3, then (after the release) slow -> pull-off, the slow one within 2 x pull-off; every step ends in G90', () => {
  const all = [plan('z', { plate: 10 }), ...PP.PROBE_CORNERS.map((corner) => plan('xyz', { plateZ: 10, wallX: 5, wallY: 5, toolDia: 6, corner, moveOut: 25, dropXY: 8 })),
    plan('x', { side: '-', toolDia: 6, plate: 0, depth: 5 }), plan('y', { side: '+', toolDia: 6, plate: 3, depth: 5 }),
    plan('center', { mode: 'hole', estDia: 20, toolDia: 6, passes: 2 }), plan('center', { mode: 'boss', estDia: 20, toolDia: 6, depth: 5, passes: 1 })];
  for (const p of all) {
    p.steps.forEach((s, i) => {
      if (s.computed) return;
      assert.equal(s.lines[s.lines.length - 1], 'G90', p.tab + ' ' + s.label);
      assert.equal(s.lines[0], 'G91');
      const g38 = s.lines.filter((l) => /^G38\.2/.test(l));
      assert.ok(g38.length <= 1, 'one G38.2 per step');
      if (g38.length && !s.waitRelease) {
        // the seek: pull-off, settle - and the next step is its slow touch
        const [ax, seek] = /([XYZ])(-?[\d.]+)/.exec(g38[0]).slice(1);
        const sign = Math.sign(parseFloat(seek));
        assert.match(g38[0], / F150$/);
        assert.equal(s.lines[1], g38[0]);
        assert.match(s.lines[2], new RegExp('^G0 ' + ax + (sign > 0 ? '-2' : '2') + '$'), 'pull-off against the probe direction');
        assert.equal(s.lines[3], 'G4 P0.3', 'settle after the pull-off');
        const nx = p.steps[i + 1];
        assert.ok(nx && nx.waitRelease, p.tab + ' ' + s.label + ': the slow touch follows, after the release');
        assert.equal(nx.lines[1], 'G38.2 ' + ax + PP.probeNum(sign * 4) + ' F25');
        assert.match(nx.lines[2], new RegExp('^G0 ' + ax + (sign > 0 ? '-2' : '2') + '$'));
        assert.equal(nx.probes[0].kind, 'slow');
      }
      if (s.waitRelease) assert.equal(g38.length, 1);
      for (const l of s.lines.filter((x) => /^G38\.3/.test(x))) assert.match(l, / F150$/);
    });
  }
});

test('XYZ corner: direction signs per corner (out of the plate, then back towards the stock)', () => {
  const sign = { LF: [-1, -1], RF: [1, -1], LB: [-1, 1], RB: [1, 1] };
  for (const corner of PP.PROBE_CORNERS) {
    const p = plan('xyz', { plateZ: 10, wallX: 5, wallY: 4, toolDia: 6, corner, moveOut: 25, dropXY: 8 });
    const [sx, sy] = sign[corner];
    const flat = p.steps.filter((s) => !s.computed).map((s) => s.lines).flat();
    assert.ok(flat.includes('G38.3 X' + PP.probeNum(sx * 25) + ' F150'), corner + ' X out');
    assert.ok(flat.includes('G38.2 X' + PP.probeNum(-sx * 25) + ' F150'), corner + ' X probe towards the stock');
    assert.ok(flat.includes('G38.3 Y' + PP.probeNum(sy * 25) + ' F150'), corner + ' Y out');
    assert.ok(flat.includes('G38.2 Y' + PP.probeNum(-sy * 25) + ' F150'), corner + ' Y probe');
    assert.equal(p.final.zero.X.comp, sx * (3 + 5));
    assert.equal(p.final.zero.Y.comp, sy * (3 + 4));
    assert.equal(p.final.zero.Z.comp, 10);
  }
});

test('the confirmation directions: every probe and guarded move with its axis, sign and reach', () => {
  const p = plan('x', { side: '+', toolDia: 6, plate: 0, depth: 5 });
  assert.deepEqual(p.dirs.map((d) => d.kind + ' ' + d.axis + (d.sign > 0 ? '+' : '-') + ' ' + d.max), ['move Z- 5', 'probe X- 25']);
});

test('validation: plate / wall / tool thickness have NO default - empty = required; slow <= seek; 2 x pull-off < max', () => {
  const v = PP.probeValidate('xyz', COMMON, PP.PROBE_TAB_DEFAULTS.xyz);
  assert.equal(v.ok, false);
  for (const k of ['plateZ', 'wallX', 'wallY', 'toolDia']) assert.equal(v.errors[k], 'required', k);
  assert.equal(PP.probeValidate('z', COMMON, {}).errors.plate, 'required');
  assert.equal(PP.probeValidate('z', COMMON, { plate: '0' }).ok, true, '0 is a value (a probe touching the stock itself)');
  assert.equal(PP.probeValidate('z', Object.assign({}, COMMON, { slow: 200 }), { plate: 5 }).errors['common.slow'], 'slowFast');
  assert.equal(PP.probeValidate('z', Object.assign({}, COMMON, { pulloff: 13 }), { plate: 5 }).errors['common.pulloff'], 'pulloffMax');
  assert.equal(PP.probeValidate('xyz', COMMON, { plateZ: 1, wallX: 1, wallY: 1, toolDia: 1, corner: 'LF', moveOut: 10, dropXY: 2 }).errors.dropXY, 'dropPulloff');
  assert.equal(PP.probeValidate('center', COMMON, { mode: 'hole', estDia: 6, toolDia: 6 }).errors.toolDia, 'toolHole');
  assert.equal(PP.probeValidate('x', COMMON, { side: '-', toolDia: '6,35', plate: '0', depth: 5 }).tab.toolDia, 6.35, 'decimal comma');
  assert.equal(PP.probeValidate('center', COMMON, { mode: 'hole', estDia: 20, toolDia: 6, passes: 7 }).tab.passes, 1);
  for (const tab of PP.PROBE_TABS) assert.ok(PP.PROBE_TAB_DEFAULTS[tab]);
});

test('G-code summary: computed moves shown with placeholders, the zero for the measured axes only', () => {
  const s = PP.probeSummaryLines(plan('x', { side: '-', toolDia: 6, plate: 0, depth: 5 }));
  assert.equal(s[s.length - 1], 'G10 L20 P0 X{PRB}');
  const c = PP.probeSummaryLines(plan('center', { mode: 'hole', estDia: 20, toolDia: 6, passes: 1 }));
  assert.ok(c.includes('G53 G0 X{start}') && c.includes('G53 G0 X{(x1a+x1b)/2}'));
  assert.equal(c[c.length - 1], 'G10 L20 P0 X{PRB} Y{PRB}');
});

test('3D preview path: starts at the start, probe moves marked, returns go back', () => {
  const segs = PP.probePreviewPath(plan('xyz', { plateZ: 10, wallX: 5, wallY: 5, toolDia: 6, corner: 'LF', moveOut: 25, dropXY: 8 }));
  assert.deepEqual(segs[0], { from: { x: 0, y: 0, z: 0 }, to: { x: 0, y: 0, z: -25 }, probe: true });
  assert.ok(segs.some((s) => !s.probe && s.to.x === -25), 'out to X-');
  assert.ok(segs.filter((s) => s.probe).length === 3);
});

// ---------- the whole run on the geometric machine ----------

function xyzScene(corner, o) {
  const L = corner[0] === 'L';
  const F = corner[1] === 'F';
  const ex = L ? S.x0 : S.x1; // the corner's X / Y
  const ey = F ? S.y0 : S.y1;
  const inX = L ? 1 : -1; // towards the inside of the stock
  const inY = F ? 1 : -1;
  const span = 40;
  const rx = [ex, ex + inX * span].sort((a, b) => a - b);
  const ry = [ey, ey + inY * span].sort((a, b) => a - b);
  const plateTop = S.top + o.plateZ;
  const shapes = [
    stock(false),
    { box: [rx[0], rx[1], ry[0], ry[1], S.top, plateTop] }, // the top slab
    // the lips hugging the stock's X and Y faces, from the plate top down 15 mm
    { box: [L ? ex - o.wallX : ex, L ? ex : ex + o.wallX, ry[0], ry[1], S.top - 15, plateTop] },
    { box: [rx[0], rx[1], F ? ey - o.wallY : ey, F ? ey : ey + o.wallY, S.top - 15, plateTop] },
  ];
  const start = { x: ex + inX * 15, y: ey + inY * 15, z: plateTop + 6 };
  return { shapes, start, ex, ey };
}

for (const corner of PP.PROBE_CORNERS) {
  for (const toolDia of [0, 6.35]) {
    test('run XYZ corner ' + corner + ', tool ' + toolDia + ' mm: X0 / Y0 at the stock corner, Z0 on its top', async () => {
      const o = { plateZ: 9.8, wallX: 5.1, wallY: 4.9, toolDia, corner, moveOut: 30, dropXY: 9 };
      const sc = xyzScene(corner, o);
      const m = makeMachine({ start: sc.start, wco: { x: 12, y: 34, z: 56 }, toolDia, shapes: sc.shapes });
      const r = await runPlan(PP, plan('xyz', o), m);
      assert.ok(r.result, JSON.stringify(r.failure || r.crash));
      const w = m.work({ x: sc.ex, y: sc.ey, z: S.top });
      close(w.x, 0, 'X0');
      close(w.y, 0, 'Y0');
      close(w.z, 0, 'Z0');
      const g10 = r.sent.flat().filter((l) => /^G10/.test(l));
      assert.equal(g10.length, 1, 'the zero set once, at the end');
      assert.match(g10[0], /^G10 L20 P0 X-?[\d.]+ Y-?[\d.]+ Z-?[\d.]+$/);
      assert.ok(m.work(m.pos).z >= 5 - 0.001, 'ends at the safe height');
    });
  }
}

for (const tab of ['x', 'y']) {
  for (const side of ['-', '+']) {
    for (const plate of [0, 3.2]) {
      test('run ' + tab.toUpperCase() + ' edge, side ' + side + ', side plate ' + plate + ' mm, tool 6 mm: ' + tab.toUpperCase() + '0 on that face', async () => {
        const AX = tab;
        const face = AX === 'x' ? (side === '-' ? S.x0 : S.x1) : (side === '-' ? S.y0 : S.y1);
        const out = side === '-' ? -1 : 1;
        const shapes = [stock(plate === 0)];
        if (plate > 0) {
          const pb = [Math.min(face, face + out * plate), Math.max(face, face + out * plate)];
          shapes.push(AX === 'x' ? { box: [pb[0], pb[1], S.y0, S.y1, S.top - 20, S.top + 2] } : { box: [S.x0, S.x1, pb[0], pb[1], S.top - 20, S.top + 2] });
        }
        const start = AX === 'x' ? { x: face + out * (plate + 3 + 8), y: (S.y0 + S.y1) / 2, z: S.top + 3 } : { x: (S.x0 + S.x1) / 2, y: face + out * (plate + 3 + 8), z: S.top + 3 };
        const m = makeMachine({ start, wco: { x: 5, y: 6, z: 7 }, toolDia: 6, shapes });
        const wcoZ = m.wco.z;
        const other = AX === 'x' ? 'y' : 'x';
        const wcoOther = m.wco[other];
        const r = await runPlan(PP, plan(tab, { side, toolDia: 6, plate, depth: 6 }), m);
        assert.ok(r.result, JSON.stringify(r.failure || r.crash));
        close(m.work({ x: face, y: face, z: 0 })[AX], 0, AX + '0');
        assert.equal(m.wco.z, wcoZ, 'Z zero untouched');
        assert.equal(m.wco[other], wcoOther, 'the other axis untouched');
      });
    }
  }
}

for (const mode of ['hole', 'boss']) {
  for (const toolDia of [0, 6]) {
    test('run center ' + mode + ', tool ' + toolDia + ' mm, 2 passes from off-centre: X0 / Y0 at the centre, diameter measured', async () => {
      const cx = -350, cy = -260, R = 12.5;
      const shapes = mode === 'hole' ? [{ hole: { cx, cy, R, top: S.top } }] : [{ boss: { cx, cy, R, top: S.top } }];
      const start = mode === 'hole' ? { x: cx + 3, y: cy - 2, z: S.top - 5 } : { x: cx + 2, y: cy + 1, z: S.top + 3 };
      const m = makeMachine({ start, toolDia, shapes });
      const r = await runPlan(PP, plan('center', { mode, estDia: 25, toolDia, depth: 6, passes: 2 }), m);
      assert.ok(r.result, JSON.stringify(r.failure || r.crash));
      const w = m.work({ x: cx, y: cy, z: 0 });
      close(w.x, 0, 'X0 at the centre');
      close(w.y, 0, 'Y0 at the centre');
      close(r.result.center.x, 25, 'diameter X');
      close(r.result.center.y, 25, 'diameter Y');
      assert.equal(m.wco.z, 0, 'Z untouched');
    });
  }
}

// ---------- failures: the zero stays as it was ----------

test('failure: the probe already touches before a G38 (Pn:P) -> stop, nothing sent, zero unchanged', async () => {
  const m = makeMachine({ start: { x: 0, y: 0, z: 10 }, shapes: [{ box: [-50, 50, -50, 50, -10, 0] }] });
  const r = await runPlan(PP, plan('z', { plate: 0 }), m, { inputs: () => ['P'] });
  assert.equal(r.failure, 'active');
  assert.deepEqual(r.sent, []);
});

test('failure: the probe cable is not plugged in (grblHAL Pn:O) -> stop before anything moves', async () => {
  const m = makeMachine({ start: { x: 0, y: 0, z: 10 }, shapes: [] });
  const r = await runPlan(PP, plan('z', { plate: 0 }), m, { inputs: () => ['O'] });
  assert.equal(r.failure, 'nocable');
  assert.deepEqual(r.sent, []);
});

test('failure: no contact within the max distance (ALARM:5) -> failed, no G10 ever sent', async () => {
  const m = makeMachine({ start: { x: 0, y: 0, z: 30 }, shapes: [{ box: [-50, 50, -50, 50, -10, 0] }] });
  const r = await runPlan(PP, plan('z', { plate: 0 }), m);
  assert.equal(r.failure, 'noContact', 'the [PRB:...:0] comes before ALARM:5');
  assert.ok(!r.sent.flat().some((l) => /^G10/.test(l)));
  assert.deepEqual(m.wco, { x: 0, y: 0, z: 0 });
});

test('failure at the X stage of an XYZ corner (the X lip is not there) -> Z (already measured) is NOT set either', async () => {
  const o = { plateZ: 10, wallX: 5, wallY: 5, toolDia: 6, corner: 'LF', moveOut: 30, dropXY: 9 };
  const sc = xyzScene('LF', o);
  sc.shapes.splice(2, 1); // no X lip
  const m = makeMachine({ start: sc.start, toolDia: 6, shapes: sc.shapes });
  const r = await runPlan(PP, plan('xyz', o, { maxDist: 10 }), m);
  assert.equal(r.failure, 'noContact', JSON.stringify(r.crash));
  assert.ok(!r.sent.flat().some((l) => /^G10/.test(l)), 'no zero');
  assert.deepEqual(m.wco, { x: 0, y: 0, z: 0 });
});

test('failure: "move out" too short - the guarded drop lands on the plate (G38.3 touches) -> stopped, no zero', async () => {
  const o = { plateZ: 10, wallX: 5, wallY: 5, toolDia: 6, corner: 'LF', moveOut: 5, dropXY: 9 };
  const sc = xyzScene('LF', o);
  const m = makeMachine({ start: sc.start, toolDia: 6, shapes: sc.shapes });
  const r = await runPlan(PP, plan('xyz', o), m);
  assert.equal(r.failure, 'guard');
  assert.ok(!r.sent.flat().some((l) => /^G10/.test(l)));
});

test('failure: an alarm / error during any step (status 5) or a disconnect ends the run as failed', () => {
  for (const [st, why] of [[5, 'alarm'], [0, 'disconnected']]) {
    let failed = null;
    const runner = new PP.ProbeRunner(plan('z', { plate: 1 }), {
      send() {}, probeInputs: () => [], position: () => ({ x: 0, y: 0, z: 0 }), progress() {}, done() {}, fail(r) { failed = r; },
    });
    runner.start();
    runner.onStatus({ comms: { connectionStatus: st, alarm: '' } });
    assert.equal(failed, why);
  }
});

test('a step that ends without all its [PRB:] reports (e.g. stopped by the user) is a failure, never a zero', () => {
  let failed = null;
  const sent = [];
  const runner = new PP.ProbeRunner(plan('z', { plate: 1 }), {
    send(l) { sent.push(l); }, probeInputs: () => [], position: () => ({ x: 0, y: 0, z: 0 }), progress() {}, done() {}, fail(r) { failed = r; },
  });
  runner.start();
  runner.onJobComplete(); // the seek step ended without its [PRB:]
  assert.equal(failed, 'incomplete');
  assert.equal(sent.length, 1);
  // and the slow step the same
  failed = null; sent.length = 0;
  const r2 = new PP.ProbeRunner(plan('z', { plate: 1 }), {
    send(l) { sent.push(l); }, probeInputs: () => [], position: () => ({ x: 0, y: 0, z: 0 }), progress() {}, done() {}, fail(r) { failed = r; },
  });
  r2.start();
  r2.onPrb({ x: '0', y: '0', z: '-3', state: '1' });
  r2.onJobComplete();
  assert.equal(failed, null);
  assert.equal(sent.length, 2, 'the slow step went out');
  r2.onJobComplete();
  assert.equal(failed, 'incomplete');
});

test('the release wait (runner level): Pn:P after the pull-off -> waits, sends the slow step once it clears; still set after PROBE_RELEASE_MS -> stillTouching, nothing sent', () => {
  for (const clearAt of [400, null]) {
    let t = 0, failed = null, pins = [];
    const sent = [];
    const r = new PP.ProbeRunner(plan('z', { plate: 1 }), {
      send(l) { sent.push(l); }, probeInputs: () => pins, position: () => ({ x: 0, y: 0, z: 0 }), now: () => t, progress() {}, done() {}, fail(x) { failed = x; },
    });
    r.start();
    r.onPrb({ x: '0', y: '0', z: '-3', state: '1' });
    pins = ['P'];
    r.onJobComplete();
    assert.equal(sent.length, 1, 'the slow touch waits');
    assert.equal(failed, null);
    for (t = 100; t <= 3000 && !failed && sent.length === 1; t += 100) {
      if (clearAt !== null && t >= clearAt) pins = [];
      r.onStatus({ comms: { connectionStatus: 2 }, machine: { inputs: pins } });
    }
    if (clearAt !== null) { assert.equal(sent.length, 2); assert.equal(failed, null); }
    else { assert.equal(sent.length, 1); assert.equal(failed, 'stillTouching'); assert.ok(t <= PP.PROBE_RELEASE_MS + 200); }
  }
  // the probe active before the FIRST touch is still the old "active" failure (no waiting)
  let f = null;
  new PP.ProbeRunner(plan('z', { plate: 1 }), { send() {}, probeInputs: () => ['P'], position: () => ({}), progress() {}, done() {}, fail(x) { f = x; } }).start();
  assert.equal(f, 'active');
});
