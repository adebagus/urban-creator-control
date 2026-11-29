'use strict';
// A geometric machine for the Probe panel tests (bench 2.1.0 D): it runs the
// panel's G-code (G90/G91, G0, G53 G0, G38.2/G38.3 on one axis, G10 L20 P0)
// against conductive shapes, the way grbl does - [PRB:x,y,z:1] in MACHINE
// coordinates at the trigger, ALARM:4 when a probe starts already touching,
// ALARM:5 when G38.2 reaches its end without contact - and throws on a G0 that
// would drive the bit into anything ("crash"). The tool is a vertical
// cylinder (radius r) from its tip up.
//
// Shapes (machine mm):
//   { box: [x0, x1, y0, y1, z0, z1] }                 solid block
//   { hole: { cx, cy, R, top } }                       a bore in solid material, walls conductive
//   { boss: { cx, cy, R, top } }                       a round pin
// A shape with conductive: false is a crash obstacle only (never a touch).

const TOOL_LEN = 60;

function makeMachine(opts) {
  const m = {
    pos: Object.assign({ x: 0, y: 0, z: 0 }, opts.start),
    wco: Object.assign({ x: 0, y: 0, z: 0 }, opts.wco),
    r: (opts.toolDia || 0) / 2,
    shapes: opts.shapes || [],
    mode: 'G90',
    log: [],
    alarm: null,
  };

  function hits(p, shape) {
    const r = m.r;
    if (shape.box) {
      const [x0, x1, y0, y1, z0, z1] = shape.box;
      if (!(p.z < z1 - 1e-9 && p.z + TOOL_LEN > z0)) return false;
      const dx = Math.max(x0 - p.x, 0, p.x - x1);
      const dy = Math.max(y0 - p.y, 0, p.y - y1);
      return Math.hypot(dx, dy) < r - 1e-9 || (r === 0 && dx === 0 && dy === 0 && (p.x > x0 && p.x < x1 && p.y > y0 && p.y < y1));
    }
    if (shape.hole) {
      const h = shape.hole;
      if (!(p.z < h.top - 1e-9)) return false;
      return Math.hypot(p.x - h.cx, p.y - h.cy) + r > h.R + 1e-9;
    }
    if (shape.boss) {
      const b = shape.boss;
      if (!(p.z < b.top - 1e-9)) return false;
      return Math.hypot(p.x - b.cx, p.y - b.cy) < b.R + r - 1e-9;
    }
    return false;
  }
  // a box face touched exactly (r = 0 edge case) counts via the ~1e-6 overlap of the search
  const touching = (p) => m.shapes.some((s) => s.conductive !== false && hits(p, s));
  const blocked = (p) => m.shapes.some((s) => hits(p, s));

  function along(from, to, t) {
    return { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t, z: from.z + (to.z - from.z) * t };
  }

  // the first point of a straight move where `test` becomes true (bisection), or null
  function firstContact(from, to, test) {
    const len = Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z);
    const n = Math.max(1, Math.ceil(len / 0.01));
    let prev = 0;
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      if (test(along(from, to, t))) {
        let lo = prev, hi = t;
        for (let k = 0; k < 60; k++) {
          const mid = (lo + hi) / 2;
          if (test(along(from, to, mid))) hi = mid; else lo = mid;
        }
        return along(from, to, hi);
      }
      prev = t;
    }
    return null;
  }

  const fmt = (v) => (Math.round(v * 1000) / 1000).toFixed(3);
  const prb = (p, ok) => '[PRB:' + fmt(p.x) + ',' + fmt(p.y) + ',' + fmt(p.z) + ':' + (ok ? 1 : 0) + ']';

  function target(words, absMachine) {
    const t = Object.assign({}, m.pos);
    for (const [ax, v] of words) {
      const l = ax.toLowerCase();
      if (absMachine) t[l] = v;
      else if (m.mode === 'G91') t[l] = m.pos[l] + v;
      else t[l] = v + m.wco[l];
    }
    return t;
  }

  const wordsOf = (s) => [...s.matchAll(/([XYZF])(-?[\d.]+)/g)].map((w) => [w[1], parseFloat(w[2])]).filter((w) => w[0] !== 'F');

  // runs one line; returns the controller's report lines
  m.exec = function(line) {
    m.log.push(line);
    if (m.alarm) return ['error:9'];
    const out = [];
    if (line === 'G90' || line === 'G91') {
      m.mode = line;
    } else if (/^G53 G0 /.test(line)) {
      const to = target(wordsOf(line.slice(7)), true);
      if (firstContact(m.pos, to, blocked)) throw new Error('crash on ' + line);
      m.pos = to;
    } else if (/^G0 /.test(line)) {
      const to = target(wordsOf(line.slice(3)), false);
      if (firstContact(m.pos, to, blocked)) throw new Error('crash on ' + line + ' from ' + JSON.stringify(m.pos));
      m.pos = to;
    } else if (/^G38\.[23] /.test(line)) {
      const noError = line.startsWith('G38.3');
      const w = wordsOf(line.slice(6));
      if (w.length !== 1) throw new Error('one axis per probe: ' + line);
      if (touching(m.pos)) {
        m.alarm = 4;
        out.push('ALARM:4');
        return out;
      }
      const to = target(w, false);
      const hit = firstContact(m.pos, to, touching);
      if (hit) {
        // a non-conductive obstacle before the conductive contact is a crash
        const ob = firstContact(m.pos, to, blocked);
        if (ob && Math.hypot(ob.x - hit.x, ob.y - hit.y, ob.z - hit.z) > 1e-6) throw new Error('crash (non-conductive) on ' + line);
        m.pos = hit;
        out.push(prb(hit, true));
      } else {
        if (firstContact(m.pos, to, blocked)) throw new Error('crash (non-conductive) on ' + line);
        m.pos = to;
        out.push(prb(to, false));
        if (!noError) {
          m.alarm = 5;
          out.push('ALARM:5');
          return out;
        }
      }
    } else if (/^G4 P[\d.]+$/.test(line)) {
      // a dwell (the settle after a pull-off)
    } else if (/^G10 L20 P0 /.test(line)) {
      for (const [ax, v] of wordsOf(line.slice(11))) {
        const l = ax.toLowerCase();
        m.wco[l] = m.pos[l] - v;
      }
    } else {
      throw new Error('the machine model does not know ' + line);
    }
    out.push('ok');
    return out;
  };

  m.work = (p) => ({ x: p.x - m.wco.x, y: p.y - m.wco.y, z: p.z - m.wco.z });
  return m;
}

// Runs a whole plan through a ProbeRunner against the machine, the way the
// panel does (one job per step; prbResult per [PRB:]; jobComplete after the
// lines; status 5 on an alarm). -> { result | failure, machine, sent }
function runPlan(PP, plan, machine, opts = {}) {
  const sent = [];
  let outcome = null;
  const runner = new PP.ProbeRunner(plan, {
    send(lines) {
      sent.push(lines);
      setImmediate(() => {
        try {
          for (const l of lines) {
            for (const rep of machine.exec(l)) {
              const m = /^\[PRB:([-\d.]+),([-\d.]+),([-\d.]+):(\d)\]$/.exec(rep);
              if (m) runner.onPrb({ x: m[1], y: m[2], z: m[3], state: m[4] });
              if (/^ALARM:/.test(rep)) {
                runner.onStatus({ comms: { connectionStatus: 5, alarm: rep.split(':')[1] + ' - alarm' } });
                return;
              }
            }
            if (runner.state !== 'running') return;
          }
          runner.onJobComplete();
        } catch (e) {
          outcome = { crash: e.message };
        }
      });
    },
    probeInputs: () => (opts.inputs ? opts.inputs(machine) : []),
    position: () => ({ x: machine.pos.x.toFixed(3), y: machine.pos.y.toFixed(3), z: machine.pos.z.toFixed(3) }),
    progress() {},
    done(r) { outcome = { result: r }; },
    fail(reason, info) { outcome = { failure: reason, info }; },
  });
  return new Promise((resolve) => {
    const wait = () => {
      if (outcome) return resolve(Object.assign(outcome, { machine, sent, runner }));
      setTimeout(wait, 1);
    };
    runner.start();
    wait();
  });
}

module.exports = { makeMachine, runPlan };
