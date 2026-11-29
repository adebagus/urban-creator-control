// Bench 2.1.0 D: the Probe panel's G-code - pure (no DOM), shared by the
// panel (probe-panel.js) and the tests.
//
// Tabs: z (default) | xyz (corner) | x (X edge) | y (Y edge) | center.
// Every touch is the same sequence, relative (G91), back to G90 after it:
//   G38.2 <ax><max> F<seek>    fast, up to the max distance
//   G0 <ax><-pull-off>         back off
//   G38.2 <ax><2 x pull-off> F<slow>   measure - ITS [PRB:] is the result
//   G0 <ax><-pull-off>         back off again
// Moves into the unknown (out over the plate, down beside it) are G38.3: they
// stop - and the run is aborted - if the bit touches something conductive
// where nothing should be. Moves away from surfaces (up) are plain G0.
//
// The zero is set ONCE, at the end (G10 L20 P0, only the measured axes), from
// the [PRB:] machine positions: work coordinate at the current position =
// compensation + (current machine position - touch position). An alarm or
// error anywhere before that leaves every zero as it was.
//
// Center: X0 / Y0 = the middle of two touches (moved there with G53), the
// measured diameter reported; 1-2 passes, the second from the first's centre.

var PROBE_TABS = ['z', 'xyz', 'x', 'y', 'center'];
var PROBE_COMMON_DEFAULTS = { maxDist: 25, seek: 150, slow: 25, pulloff: 2, safeZ: 5 };
// null = no default: must be filled (plate / wall thicknesses, tool diameter)
var PROBE_TAB_DEFAULTS = {
  z: { plate: null },
  xyz: { plateZ: null, wallX: null, wallY: null, toolDia: null, corner: 'LF', moveOut: 10, dropXY: 6 },
  x: { side: '-', toolDia: null, plate: null, depth: 5 },
  y: { side: '-', toolDia: null, plate: null, depth: 5 },
  center: { mode: 'hole', estDia: null, toolDia: null, depth: 5, passes: 1 }
};
var PROBE_CORNERS = ['LF', 'RF', 'LB', 'RB']; // kiri-depan, kanan-depan, kiri-belakang, kanan-belakang

// 1.5 -> "1.5", -25 -> "-25", 0.10000001 -> "0.1"
function probeNum(v) {
  var s = (Math.round(parseFloat(v) * 1000) / 1000).toFixed(3).replace(/\.?0+$/, '');
  return s === '-0' ? '0' : s;
}

// num.js (a decimal comma or point; never a guessed 1.234,5) - in the page a
// global, in the tests required
var ucNumCheck = typeof ucNumCheck === 'function' ? ucNumCheck : require('./num.js').ucNumCheck;

function probeParseNum(v) {
  return ucNumCheck(v).value;
}

// The fields of a tab with their rule: 'pos' (> 0), 'nonneg' (>= 0).
var PROBE_FIELD_RULES = {
  common: { maxDist: 'pos', seek: 'pos', slow: 'pos', pulloff: 'pos', safeZ: 'nonneg' },
  z: { plate: 'nonneg' },
  xyz: { plateZ: 'nonneg', wallX: 'nonneg', wallY: 'nonneg', toolDia: 'nonneg', moveOut: 'pos', dropXY: 'pos' },
  x: { toolDia: 'nonneg', plate: 'nonneg', depth: 'pos' },
  y: { toolDia: 'nonneg', plate: 'nonneg', depth: 'pos' },
  center: { estDia: 'pos', toolDia: 'nonneg', depth: 'pos' }
};

// -> { ok, errors: { field: 'required'|'positive'|'slowFast'|'pulloffMax'|'dropPulloff'|'toolHole'|'bossReach' }, common, tab }
function probeValidate(tab, common, o) {
  var errors = {};
  var c = {};
  var t = {};
  var check = function(src, dst, rules, prefix) {
    Object.keys(rules).forEach(function(k) {
      var chk = ucNumCheck(src[k]);
      var v = chk.value;
      if (chk.error === 'format') {
        errors[prefix + k] = 'format';
      } else if (!isFinite(v)) {
        errors[prefix + k] = 'required';
      } else if (rules[k] === 'pos' ? !(v > 0) : !(v >= 0)) {
        errors[prefix + k] = 'positive';
      } else {
        dst[k] = v;
      }
    });
  };
  check(common || {}, c, PROBE_FIELD_RULES.common, 'common.');
  o = o || {};
  var rules = Object.assign({}, PROBE_FIELD_RULES[tab] || {});
  if (tab === 'center' && o.mode !== 'boss') delete rules.depth; // a hole: the bit is already in it
  check(o, t, rules, '');
  if (tab === 'xyz') t.corner = PROBE_CORNERS.indexOf(o.corner) !== -1 ? o.corner : 'LF';
  if (tab === 'x' || tab === 'y') t.side = o.side === '+' ? '+' : '-';
  if (tab === 'center') {
    t.mode = o.mode === 'boss' ? 'boss' : 'hole';
    var p = parseInt(o.passes, 10);
    t.passes = p === 2 ? 2 : 1;
  }
  if (c.slow > 0 && c.seek > 0 && c.slow > c.seek) errors['common.slow'] = 'slowFast';
  if (c.pulloff > 0 && c.maxDist > 0 && c.pulloff * 2 >= c.maxDist) errors['common.pulloff'] = 'pulloffMax';
  if (tab === 'xyz' && t.dropXY > 0 && c.pulloff > 0 && !(t.dropXY > c.pulloff)) errors.dropXY = 'dropPulloff';
  if (tab === 'center' && t.estDia > 0 && t.toolDia >= 0 && t.mode === 'hole' && !(t.toolDia < t.estDia)) errors.toolDia = 'toolHole';
  if (tab === 'center' && t.mode === 'boss' && t.estDia > 0 && c.maxDist > 0 && !(c.maxDist > probeBossClear(c) + 1)) errors['common.maxDist'] = 'bossReach';
  return { ok: Object.keys(errors).length === 0, errors: errors, common: c, tab: t };
}

// Boss: how far outside the estimated diameter the bit goes down
function probeBossClear(c) {
  return c.pulloff + 3;
}

// ---- the plan ----

// One touch along ax ('X'|'Y'|'Z'), dir +1 / -1, at most `travel` mm - two
// steps (bench 30 Nov: after the pull-off the clip / switch sometimes stays
// closed a moment; a G38.2 started then is grbl's ALARM:4):
//   1. fast probe, pull-off, G4 P0.3 (let it settle)
//   2. only once the probe input is open again (Pn:P gone - the runner
//      waits up to PROBE_RELEASE_MS, else stops with a clear message): the
//      slow probe, pull-off.
var PROBE_SETTLE_S = 0.3;
var PROBE_RELEASE_MS = 2000;

function probeTouch(ax, dir, travel, c, id, label) {
  return [{
    label: label,
    lines: ['G91', 'G38.2 ' + ax + probeNum(dir * travel) + ' F' + probeNum(c.seek), 'G0 ' + ax + probeNum(-dir * c.pulloff), 'G4 P' + PROBE_SETTLE_S, 'G90'],
    probes: [{ kind: 'seek', axis: ax }],
    moves: [{ probe: true, axis: ax, d: dir * travel }],
    dir: { axis: ax, sign: dir, max: travel, kind: 'probe' }
  }, {
    label: label,
    waitRelease: true,
    lines: ['G91', 'G38.2 ' + ax + probeNum(dir * c.pulloff * 2) + ' F' + probeNum(c.slow), 'G0 ' + ax + probeNum(-dir * c.pulloff), 'G90'],
    probes: [{ kind: 'slow', axis: ax, id: id }],
    moves: []
  }];
}

// Guarded relative moves (G38.3: stops and aborts on a touch)
function probeGuard(moves, c, label) {
  var lines = ['G91'];
  var probes = [];
  moves.forEach(function(m) {
    lines.push('G38.3 ' + m.axis + probeNum(m.d) + ' F' + probeNum(c.seek));
    probes.push({ kind: 'guard', axis: m.axis });
  });
  lines.push('G90');
  return { label: label, lines: lines, probes: probes, moves: moves.map(function(m) { return { axis: m.axis, d: m.d }; }),
    dirs: moves.map(function(m) { return { axis: m.axis, sign: m.d > 0 ? 1 : -1, max: Math.abs(m.d), kind: 'move' }; }) };
}

// Plain relative moves away from every surface (up)
function probeLift(moves, label) {
  var lines = ['G91'];
  moves.forEach(function(m) {
    lines.push('G0 ' + m.axis + probeNum(m.d));
  });
  lines.push('G90');
  return { label: label, lines: lines, probes: [], moves: moves.map(function(m) { return { axis: m.axis, d: m.d }; }) };
}

// Computed steps (need the run's positions): resolved by probeStepLines
function probeReturn(axes, label) {
  return { label: label, computed: { type: 'return', axes: axes }, probes: [], moves: [{ toStart: axes }] };
}

function probeCenterMove(axis, a, b, label) {
  return { label: label, computed: { type: 'center', axis: axis, a: a, b: b }, probes: [], moves: [{ toStart: [axis] }] };
}

// tab, common, o: validated values (probeValidate(...).common / .tab)
// -> { tab, steps, final: { zero: {X: comp | {center}}, lift }, dirs, info }
function probePlan(tab, c, o) {
  var steps = [];
  var zero = {};
  var r = (o.toolDia || 0) / 2;
  var finalZ = null; // 'safeAbs' (Z zeroed: up to work Z safeZ) | 'safeRel' (up by safeZ)
  if (tab === 'z') {
    steps.push.apply(steps, probeTouch('Z', -1, c.maxDist, c, 'z', 'z'));
    zero.Z = { id: 'z', comp: o.plate };
    finalZ = 'safeAbs';
  } else if (tab === 'xyz') {
    var sx = o.corner.charAt(0) === 'L' ? -1 : 1; // out of the plate, towards the outside of the stock
    var sy = o.corner.charAt(1) === 'F' ? -1 : 1;
    steps.push.apply(steps, probeTouch('Z', -1, c.maxDist, c, 'z', 'z'));
    steps.push(probeGuard([{ axis: 'X', d: sx * o.moveOut }, { axis: 'Z', d: -o.dropXY }], c, 'xOut'));
    steps.push.apply(steps, probeTouch('X', -sx, c.maxDist, c, 'x', 'x'));
    steps.push(probeLift([{ axis: 'Z', d: o.dropXY }], 'up'));
    steps.push(probeReturn(['X'], 'back'));
    steps.push(probeGuard([{ axis: 'Y', d: sy * o.moveOut }, { axis: 'Z', d: -o.dropXY }], c, 'yOut'));
    steps.push.apply(steps, probeTouch('Y', -sy, c.maxDist, c, 'y', 'y'));
    steps.push(probeLift([{ axis: 'Z', d: o.dropXY }], 'up'));
    steps.push(probeReturn(['Y'], 'back'));
    zero.X = { id: 'x', comp: sx * (r + o.wallX) };
    zero.Y = { id: 'y', comp: sy * (r + o.wallY) };
    zero.Z = { id: 'z', comp: o.plateZ };
    finalZ = 'safeAbs';
  } else if (tab === 'x' || tab === 'y') {
    var AX = tab.toUpperCase();
    var d = o.side === '-' ? 1 : -1; // towards the stock: its X- face is at +X from the bit
    steps.push(probeGuard([{ axis: 'Z', d: -o.depth }], c, 'down'));
    steps.push.apply(steps, probeTouch(AX, d, c.maxDist, c, tab, tab));
    steps.push(probeLift([{ axis: 'Z', d: o.depth }], 'up'));
    zero[AX] = { id: tab, comp: -d * (r + o.plate) };
    finalZ = 'safeRel';
  } else if (tab === 'center') {
    var hole = o.mode === 'hole';
    var travel = hole ? Math.min(c.maxDist, o.estDia) : c.maxDist;
    var off = o.estDia / 2 + r + probeBossClear(c);
    for (var p = 1; p <= o.passes; p++) {
      ['X', 'Y'].forEach(function(ax) {
        var a = ax.toLowerCase() + p + 'a';
        var b = ax.toLowerCase() + p + 'b';
        if (hole) {
          steps.push.apply(steps, probeTouch(ax, -1, travel, c, a, ax.toLowerCase() + 'Minus'));
          steps.push(probeReturn([ax], 'back'));
          steps.push.apply(steps, probeTouch(ax, 1, travel, c, b, ax.toLowerCase() + 'Plus'));
        } else {
          steps.push(probeGuard([{ axis: ax, d: -off }, { axis: 'Z', d: -o.depth }], c, 'down'));
          steps.push.apply(steps, probeTouch(ax, 1, travel, c, a, ax.toLowerCase() + 'Minus'));
          steps.push(probeLift([{ axis: 'Z', d: o.depth }], 'up'));
          steps.push(probeReturn([ax], 'back'));
          steps.push(probeGuard([{ axis: ax, d: off }, { axis: 'Z', d: -o.depth }], c, 'down'));
          steps.push.apply(steps, probeTouch(ax, -1, travel, c, b, ax.toLowerCase() + 'Plus'));
          steps.push(probeLift([{ axis: 'Z', d: o.depth }], 'up'));
        }
        steps.push(probeCenterMove(ax, a, b, 'center'));
      });
    }
    zero.X = { center: true };
    zero.Y = { center: true };
    finalZ = 'safeRel';
  }
  var dirs = [];
  steps.forEach(function(s) {
    if (s.dir) dirs.push(s.dir);
    if (s.dirs) dirs = dirs.concat(s.dirs);
  });
  return { tab: tab, steps: steps, final: { zero: zero, z: finalZ, safeZ: c.safeZ, pulloff: c.pulloff }, dirs: dirs, common: c, opts: o };
}

// The lines of a step. ctx: { start: {x,y,z} machine at the beginning of
// the run (or of the pass: center moves update it), results: { id: {x,y,z} } }
function probeStepLines(step, ctx) {
  if (!step.computed) return step.lines.slice();
  var k = step.computed;
  if (k.type === 'return') {
    return ['G90', 'G53 G0 ' + k.axes.map(function(ax) { return ax + probeNum(ctx.start[ax.toLowerCase()]); }).join(' '), 'G90'];
  }
  if (k.type === 'center') {
    var l = k.axis.toLowerCase();
    var mid = (parseFloat(ctx.results[k.a][l]) + parseFloat(ctx.results[k.b][l])) / 2;
    ctx.start[l] = mid; // the next pass (and the zero) starts from the centre
    ctx.center = ctx.center || {};
    ctx.center[l] = mid;
    return ['G90', 'G53 G0 ' + k.axis + probeNum(mid), 'G90'];
  }
  return [];
}

// The closing lines: the zero (measured axes only), then Z up.
// ctx: { results, center, cur: {x,y,z} machine position now (idle) }
function probeFinalLines(plan, ctx) {
  var parts = [];
  var workAt = {};
  ['X', 'Y', 'Z'].forEach(function(ax) {
    var z = plan.final.zero[ax];
    if (!z) return;
    var l = ax.toLowerCase();
    var cur = parseFloat(ctx.cur[l]);
    var v = z.center ? cur - ctx.center[l] : z.comp + (cur - parseFloat(ctx.results[z.id][l]));
    workAt[l] = v;
    parts.push(ax + probeNum(v));
  });
  var lines = ['G10 L20 P0 ' + parts.join(' ')];
  if (plan.final.z === 'safeAbs') {
    var zNow = workAt.z;
    lines.push('G90', 'G0 Z' + probeNum(Math.max(plan.final.safeZ, zNow)));
  } else if (plan.final.safeZ > 0) {
    lines.push('G91', 'G0 Z' + probeNum(plan.final.safeZ), 'G90');
  } else {
    lines.push('G90');
  }
  return lines;
}

// Center: the measured diameters (hole: + tool, boss: - tool), last pass
function probeCenterResult(plan, results) {
  if (plan.tab !== 'center') return null;
  var p = plan.opts.passes;
  var dia = function(l) {
    var a = parseFloat(results[l + p + 'a'][l]);
    var b = parseFloat(results[l + p + 'b'][l]);
    return plan.opts.mode === 'hole' ? (b - a) + plan.opts.toolDia : (b - a) - plan.opts.toolDia;
  };
  return { x: dia('x'), y: dia('y') };
}

// For the G-code summary: every line, computed ones written with a placeholder
function probeSummaryLines(plan) {
  var out = [];
  plan.steps.forEach(function(s) {
    if (s.computed && s.computed.type === 'return') out.push('G53 G0 ' + s.computed.axes.map(function(ax) { return ax + '{start}'; }).join(' '));
    else if (s.computed && s.computed.type === 'center') out.push('G53 G0 ' + s.computed.axis + '{(' + s.computed.a + '+' + s.computed.b + ')/2}');
    else out = out.concat(s.lines);
  });
  var axes = ['X', 'Y', 'Z'].filter(function(ax) { return !!plan.final.zero[ax]; });
  out.push('G10 L20 P0 ' + axes.map(function(ax) { return ax + '{PRB}'; }).join(' '));
  return out;
}

// The path for the 3D View, from the start (0,0,0), work-relative: probe
// moves drawn at their full reach; a return / center goes back to the start.
function probePreviewPath(plan) {
  var p = { x: 0, y: 0, z: 0 };
  var segs = [];
  plan.steps.forEach(function(s) {
    (s.moves || []).forEach(function(m) {
      var from = { x: p.x, y: p.y, z: p.z };
      if (m.toStart) {
        m.toStart.forEach(function(ax) { p[ax.toLowerCase()] = 0; });
        segs.push({ from: from, to: { x: p.x, y: p.y, z: p.z }, probe: false });
        return;
      }
      var l = m.axis.toLowerCase();
      var to = { x: p.x, y: p.y, z: p.z };
      to[l] += m.d;
      segs.push({ from: from, to: to, probe: !!m.probe });
      if (!m.probe) p = to; // after a touch the bit is back near where it started the probe
    });
  });
  return segs;
}

// ---- the runner: one step at a time ----
// io: { send(lines) - one short job (runJob, isJob:false); probeInputs() ->
//   the Pn: letters now; position() -> {x,y,z} machine now; progress(i, n, step);
//   done(result); fail(reason, info) }
// Feed it: onPrb(p) for every prbResult, onJobComplete() when a step's job
// ended (every line answered, controller Idle), onStatus(st) every status.
function ProbeRunner(plan, io) {
  this.plan = plan;
  this.io = io;
  this.i = -1;
  this.ctx = { start: null, results: {}, center: null };
  this.got = [];
  this.state = 'idle';
  this.stepSeen3 = false;
}

ProbeRunner.prototype.start = function() {
  var pos = this.io.position();
  this.ctx.start = { x: parseFloat(pos.x), y: parseFloat(pos.y), z: parseFloat(pos.z) };
  this.state = 'running';
  this.next();
};

ProbeRunner.prototype.next = function() {
  if (this.state !== 'running') return;
  this.i++;
  this.got = [];
  this.stepSeen3 = false;
  if (this.i >= this.plan.steps.length) {
    if (this.i === this.plan.steps.length) {
      // the closing step: zero + Z up
      this.finalStep = true;
      this.io.progress(this.i, this.plan.steps.length, { label: 'zero' });
      var cur = this.io.position();
      this.ctx.cur = { x: parseFloat(cur.x), y: parseFloat(cur.y), z: parseFloat(cur.z) };
      this.finalLines = probeFinalLines(this.plan, this.ctx);
      this.io.send(this.finalLines);
      return;
    }
    this.state = 'done';
    this.io.done({ zero: this.finalLines[0], center: probeCenterResult(this.plan, this.ctx.results), results: this.ctx.results });
    return;
  }
  var step = this.plan.steps[this.i];
  if (step.probes.length) {
    var pins = this.io.probeInputs() || [];
    if (pins.indexOf('O') !== -1) return this.fail('nocable');
    if (pins.indexOf('P') !== -1) {
      if (!step.waitRelease) return this.fail('active');
      // after a pull-off: wait for the probe to open (onStatus), at most PROBE_RELEASE_MS
      this.waitingRelease = { until: this.now() + PROBE_RELEASE_MS };
      this.io.progress(this.i, this.plan.steps.length, { label: 'release' });
      return;
    }
  }
  this.sendStep();
};

ProbeRunner.prototype.sendStep = function() {
  var step = this.plan.steps[this.i];
  this.waitingRelease = null;
  this.io.progress(this.i, this.plan.steps.length, step);
  this.io.send(probeStepLines(step, this.ctx));
};

ProbeRunner.prototype.now = function() {
  return this.io.now ? this.io.now() : Date.now();
};

ProbeRunner.prototype.onPrb = function(p) {
  if (this.state !== 'running' || this.finalStep) return;
  var step = this.plan.steps[this.i];
  var want = step && step.probes[this.got.length];
  if (!want) return;
  this.got.push(p);
  var touched = parseFloat(p.state) > 0;
  if (want.kind === 'guard' && touched) return this.fail('guard', { axis: want.axis });
  if (want.kind !== 'guard' && !touched) return this.fail('noContact', { axis: want.axis });
  if (want.kind === 'slow') this.ctx.results[want.id] = { x: parseFloat(p.x), y: parseFloat(p.y), z: parseFloat(p.z) };
};

ProbeRunner.prototype.onJobComplete = function() {
  if (this.state !== 'running') return;
  var step = this.plan.steps[this.i];
  if (step && this.got.length !== step.probes.length) return this.fail('incomplete');
  this.next();
};

ProbeRunner.prototype.onStatus = function(st) {
  if (this.state !== 'running' || !st || !st.comms) return;
  var cs = st.comms.connectionStatus;
  if (cs === 5) return this.fail('alarm', { alarm: String(st.comms.alarm || '') });
  if (cs === 0) return this.fail('disconnected');
  if (this.waitingRelease) {
    var pins = (st.machine && st.machine.inputs) || [];
    if (pins.indexOf('P') === -1) return this.sendStep();
    if (this.now() > this.waitingRelease.until) return this.fail('stillTouching');
    return;
  }
  // a step runs as a short job (3); back to "connected" (2) without its
  // jobComplete (which always comes first) = stopped (the ribbon's Hentikan,
  // Esc) - never waiting forever
  if (cs === 3 || cs === 4) this.stepSeen3 = true;
  else if (cs === 2 && this.stepSeen3) return this.fail('stopped');
};

ProbeRunner.prototype.abort = function() {
  if (this.state === 'running') this.fail('stopped');
};

ProbeRunner.prototype.fail = function(reason, info) {
  if (this.state !== 'running') return;
  this.state = 'failed';
  this.io.fail(reason, info || {}, this.plan.steps[this.i]);
};

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    PROBE_TABS: PROBE_TABS, PROBE_COMMON_DEFAULTS: PROBE_COMMON_DEFAULTS, PROBE_TAB_DEFAULTS: PROBE_TAB_DEFAULTS, PROBE_CORNERS: PROBE_CORNERS,
    PROBE_SETTLE_S: PROBE_SETTLE_S, PROBE_RELEASE_MS: PROBE_RELEASE_MS,
    probeNum: probeNum, probeValidate: probeValidate, probePlan: probePlan, probeStepLines: probeStepLines, probeFinalLines: probeFinalLines,
    probeCenterResult: probeCenterResult, probeSummaryLines: probeSummaryLines, probePreviewPath: probePreviewPath, ProbeRunner: ProbeRunner
  };
}
