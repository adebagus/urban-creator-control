// Generates the brand-free line drawings in app/img/illustrations/ (2.1.0).
// node build/illustrations/generate.js
// Neutral lines, Urban Creator orange (#fa6800) for the touch points, the app's
// axis colours (X red, Y green, Z blue). Labels are symbols only (X Y Z, T, Ø,
// 1 2, mm) so the drawings need no translation. To use a product photo instead,
// see app/img/illustrations/README.md - nothing here has to change.
'use strict';
const fs = require('fs');
const path = require('path');

const OUT = path.join(__dirname, '..', '..', 'app', 'img', 'illustrations');
const C = {
  line: '#333333', light: '#f4f4f4', mid: '#dedede', dark: '#bdbdbd', stock: '#efe6d6', stockSide: '#e2d5bd',
  orange: '#fa6800', x: '#c62828', y: '#2e7d32', z: '#1565c0', text: '#333333',
};

// cabinet projection: X to the right, Y receding up-right, Z up
function P(o, x, y, z) {
  const k = 0.5 * Math.SQRT1_2;
  return [o[0] + (x + y * k) * o[2], o[1] - (z + y * k) * o[2]];
}
const pts = (a) => a.map((p) => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ');
const poly = (a, fill, extra) => `<polygon points="${pts(a)}" fill="${fill}" stroke="${C.line}" stroke-width="2" stroke-linejoin="round"${extra || ''}/>`;
const line = (a, b, color, w, extra) => `<line x1="${a[0].toFixed(1)}" y1="${a[1].toFixed(1)}" x2="${b[0].toFixed(1)}" y2="${b[1].toFixed(1)}" stroke="${color}" stroke-width="${w || 2}"${extra || ''}/>`;
const text = (p, s, color, size, anchor) => `<text x="${p[0].toFixed(1)}" y="${p[1].toFixed(1)}" fill="${color || C.text}" font-family="Arial, sans-serif" font-size="${size || 22}" font-weight="bold" text-anchor="${anchor || 'middle'}">${s}</text>`;
const arrowDefs = () => '<defs>' + Object.entries({ x: C.x, y: C.y, z: C.z, o: C.orange, k: C.line }).map(([k, c]) =>
  `<marker id="ah-${k}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="${c}"/></marker>`).join('') + '</defs>';
const arrow = (a, b, k, w, both) => line(a, b, { x: C.x, y: C.y, z: C.z, o: C.orange, k: C.line }[k], w || 4,
  ` marker-end="url(#ah-${k})"` + (both ? ` marker-start="url(#ah-${k})"` : ''));

function box(o, x0, y0, z0, x1, y1, z1, colors) {
  const c = colors || [C.light, C.mid, C.dark];
  return poly([P(o, x0, y0, z1), P(o, x1, y0, z1), P(o, x1, y1, z1), P(o, x0, y1, z1)], c[0]) + // top
    poly([P(o, x0, y0, z0), P(o, x1, y0, z0), P(o, x1, y0, z1), P(o, x0, y0, z1)], c[1]) + // front
    poly([P(o, x1, y0, z0), P(o, x1, y1, z0), P(o, x1, y1, z1), P(o, x1, y0, z1)], c[2]); // right
}

function circleOnTop(o, cx, cy, z, r, n) {
  const a = [];
  for (let i = 0; i < (n || 36); i++) {
    const t = (i / (n || 36)) * Math.PI * 2;
    a.push(P(o, cx + r * Math.cos(t), cy + r * Math.sin(t), z));
  }
  return a;
}

// an end mill standing at (x, y), tip at z, with collet nut and a clip wire
function bit(o, x, y, z, r, len) {
  const s = o[2];
  const tip = P(o, x, y, z);
  const top = P(o, x, y, z + len);
  const w = r * s;
  let g = '';
  // shank + flutes
  g += `<path d="M${(tip[0] - w).toFixed(1)},${(tip[1] - w * 1.2).toFixed(1)} L${tip[0].toFixed(1)},${tip[1].toFixed(1)} L${(tip[0] + w).toFixed(1)},${(tip[1] - w * 1.2).toFixed(1)} L${(top[0] + w).toFixed(1)},${top[1].toFixed(1)} L${(top[0] - w).toFixed(1)},${top[1].toFixed(1)} Z" fill="#fafafa" stroke="${C.line}" stroke-width="2" stroke-linejoin="round"/>`;
  const flute = len * 0.55 * s;
  for (let i = 0; i < 5; i++) {
    const yy = tip[1] - w * 1.2 - i * (flute / 5);
    g += line([tip[0] - w, yy], [tip[0] + w, yy - flute / 7], C.line, 1.5);
  }
  // collet nut
  g += `<rect x="${(top[0] - w * 2.6).toFixed(1)}" y="${(top[1] - w * 2.2).toFixed(1)}" width="${(w * 5.2).toFixed(1)}" height="${(w * 2.2).toFixed(1)}" rx="4" fill="${C.mid}" stroke="${C.line}" stroke-width="2"/>`;
  g += `<rect x="${(top[0] - w * 3.4).toFixed(1)}" y="${(top[1] - w * 6).toFixed(1)}" width="${(w * 6.8).toFixed(1)}" height="${(w * 3.8).toFixed(1)}" rx="4" fill="${C.dark}" stroke="${C.line}" stroke-width="2"/>`;
  // clip + wire (the probe circuit)
  const cy = (tip[1] + top[1]) / 2 - w;
  g += `<circle cx="${(top[0] - w * 1.6).toFixed(1)}" cy="${cy.toFixed(1)}" r="${(w * 0.9).toFixed(1)}" fill="${C.orange}" stroke="${C.line}" stroke-width="2"/>`;
  g += `<path d="M${(top[0] - w * 2.5).toFixed(1)},${cy.toFixed(1)} C${(top[0] - w * 6).toFixed(1)},${(cy - 10).toFixed(1)} ${(top[0] - w * 8).toFixed(1)},${(cy - 40).toFixed(1)} 10,${(cy - 60).toFixed(1)}" fill="none" stroke="${C.line}" stroke-width="2"/>`;
  return g;
}

function axes(x0, y0) {
  return arrow([x0, y0], [x0 + 70, y0], 'x', 4) + text([x0 + 86, y0 + 8], 'X', C.x) +
    arrow([x0, y0], [x0 + 38, y0 - 38], 'y', 4) + text([x0 + 50, y0 - 46], 'Y', C.y) +
    arrow([x0, y0], [x0, y0 - 70], 'z', 4) + text([x0, y0 - 80], 'Z', C.z);
}

function svg(w, h, body, title) {
  return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">\n<title>${title}</title>\n${arrowDefs()}\n<rect width="${w}" height="${h}" fill="#ffffff"/>\n${body}\n</svg>\n`;
}

// ---------- probe (520 x 820, shown 450 px high) ----------
// stock below, the touch block on its front-left corner, a hole in the block
const PO = [112, 560, 4.0]; // origin x, y, px per mm
const B = { x1: 55, y1: 55, t: 12, hx: 20, hy: 20, hr: 7 }; // block 55 x 55 x 12, hole Ø14 at (20, 20)

function probeScene(o, extraBelow) {
  let g = box(o, -8, -8, -30, 70, 62, 0, [C.stock, C.stockSide, C.stockSide]); // stock
  g += box(o, 0, 0, 0, B.x1, B.y1, B.t); // block
  g += `<polygon points="${pts(circleOnTop(o, B.hx, B.hy, B.t, B.hr))}" fill="#ffffff" stroke="${C.orange}" stroke-width="3"/>`;
  g += extraBelow || '';
  return g;
}

function dimT(o) { // block thickness T
  const a = P(o, B.x1 + 8, 0, 0), b = P(o, B.x1 + 8, 0, B.t);
  return line(P(o, B.x1, 0, 0), [a[0] + 6, a[1]], C.line, 1) + line(P(o, B.x1, 0, B.t), [b[0] + 6, b[1]], C.line, 1) +
    arrow(a, b, 'k', 2, true) + text([a[0] + 24, (a[1] + b[1]) / 2 + 8], 'T', C.text, 22, 'start');
}

function dimHole(o) { // hole diameter
  const a = P(o, B.hx - B.hr, B.hy, B.t), b = P(o, B.hx + B.hr, B.hy, B.t);
  return arrow([a[0], a[1] + 70], [b[0], b[1] + 70], 'o', 2, true) + line(a, [a[0], a[1] + 76], C.orange, 1) +
    line(b, [b[0], b[1] + 76], C.orange, 1) + text([(a[0] + b[0]) / 2, a[1] + 100], 'Ø', C.orange, 24);
}

function probe(name, title, bitAt, arrows, extra) {
  let g = probeScene(PO);
  g += bit(PO, bitAt[0], bitAt[1], bitAt[2], 3.2, 55);
  g += arrows(PO) + (extra ? extra(PO) : '') + dimT(PO) + axes(380, 150);
  return [name, svg(520, 820, g, title)];
}

const inHole = (o) => P(o, B.hx, B.hy, B.t);
const probes = [
  probe('probe/xyz.svg', 'XYZ probe: Z on the block, then X and Y inside the hole', [B.hx, B.hy, B.t + 14], (o) => {
    const c = inHole(o);
    return arrow([c[0] + 46, c[1] - 120], [c[0] + 46, c[1] - 66], 'z', 4) + text([c[0] + 62, c[1] - 92], 'Z', C.z, 22, 'start') +
      arrow([c[0] - 20, c[1] + 6], [c[0] + 20, c[1] + 6], 'x', 3, true) + arrow([c[0] - 9, c[1] + 15], [c[0] + 9, c[1] - 3], 'y', 3, true);
  }, dimHole),
  probe('probe/auto.svg', 'Auto: like XYZ, the bit diameter is found by probing', [B.hx, B.hy, B.t + 14], (o) => {
    const c = inHole(o);
    return arrow([c[0] - 20, c[1] + 6], [c[0] + 20, c[1] + 6], 'x', 3, true) + arrow([c[0] - 9, c[1] + 15], [c[0] + 9, c[1] - 3], 'y', 3, true) +
      text([c[0] + 54, c[1] - 70], '?', C.orange, 54);
  }, dimHole),
  probe('probe/x.svg', 'X zero: the bit touches the left face of the block', [-6, 6, 4], (o) => {
    const touch = P(o, 0, 6, 6);
    return arrow(P(o, -26, 6, 18), P(o, -11, 6, 18), 'x', 4) + text(P(o, -19, 6, 25), 'X', C.x, 24) +
      `<circle cx="${touch[0].toFixed(1)}" cy="${touch[1].toFixed(1)}" r="7" fill="${C.orange}"/>`;
  }),
  probe('probe/y.svg', 'Y zero: the bit touches the front face of the block', [B.x1 / 2, -6, 4], (o) => {
    const touch = P(o, B.x1 / 2, 0, 6);
    return arrow(P(o, B.x1 / 2 - 16, -48, 4), P(o, B.x1 / 2 - 16, -14, 4), 'y', 4) + text(P(o, B.x1 / 2 - 22, -52, 4), 'Y', C.y, 24, 'end') +
      `<circle cx="${touch[0].toFixed(1)}" cy="${touch[1].toFixed(1)}" r="7" fill="${C.orange}"/>`;
  }),
  probe('probe/z.svg', 'Z zero: the bit comes down onto the top of the block', [B.x1 * 0.62, B.y1 * 0.55, B.t + 16], (o) => {
    const c = P(o, B.x1 * 0.62, B.y1 * 0.55, B.t);
    return arrow([c[0] + 50, c[1] - 130], [c[0] + 50, c[1] - 50], 'z', 4) + text([c[0] + 66, c[1] - 88], 'Z', C.z, 22, 'start') +
      `<ellipse cx="${c[0].toFixed(1)}" cy="${c[1].toFixed(1)}" rx="12" ry="5" fill="${C.orange}"/>`;
  }),
  probe('probe/endmill.svg', 'Bit diameter: measured by touching both sides of the hole', [B.hx, B.hy, B.t - 4], (o) => {
    const c = inHole(o);
    return arrow([c[0] - 24, c[1] + 6], [c[0] + 24, c[1] + 6], 'x', 3, true) + text([c[0] + 70, c[1] - 60], 'Ø ?', C.orange, 34);
  }, dimHole),
];

// the 32 x 32 menu icon (XYZ probe)
const ICON_O = [3, 27, 0.33];
const icon = ['probe/xyztouch.svg', `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32">\n<title>XYZ probe</title>\n` +
  box(ICON_O, 0, 0, 0, 55, 55, 14).replace(/stroke-width="2"/g, 'stroke-width="1"') +
  `<polygon points="${pts(circleOnTop(ICON_O, 20, 20, 14, 8))}" fill="#ffffff" stroke="${C.orange}" stroke-width="1.5"/>\n</svg>\n`];

// ---------- calibration (400 x 500) ----------
// an axis: rail, a carriage on it, its marks; horizontal for X and Y, vertical for Z
function calib(axis, step) {
  const col = { x: C.x, y: C.y, z: C.z }[axis];
  const k = axis;
  const vertical = axis === 'z';
  let g = '';
  // rail
  if (!vertical) {
    g += `<rect x="20" y="290" width="360" height="40" rx="6" fill="${C.mid}" stroke="${C.line}" stroke-width="2"/>` + line([20, 310], [380, 310], C.dark, 2);
  } else {
    g += `<rect x="180" y="40" width="40" height="420" rx="6" fill="${C.mid}" stroke="${C.line}" stroke-width="2"/>` + line([200, 40], [200, 460], C.dark, 2);
  }
  // carriage position: step 1 at the start, steps 2 and 3 after the move
  const start = 90, end = 290;
  const at = step === 1 ? start : end;
  const carriage = vertical ?
    `<rect x="140" y="${470 - at - 50}" width="120" height="100" rx="8" fill="${C.light}" stroke="${C.line}" stroke-width="2"/><circle cx="160" cy="${470 - at}" r="6" fill="${C.dark}"/><circle cx="240" cy="${470 - at}" r="6" fill="${C.dark}"/>` :
    `<rect x="${at - 50}" y="220" width="100" height="120" rx="8" fill="${C.light}" stroke="${C.line}" stroke-width="2"/><circle cx="${at - 30}" cy="240" r="6" fill="${C.dark}"/><circle cx="${at + 30}" cy="240" r="6" fill="${C.dark}"/>`;
  g += carriage;
  // marks: at the carriage's left edge (bottom edge for Z)
  const markAt = (pos, label) => vertical ?
    line([110, 470 - pos + 50], [290, 470 - pos + 50], C.orange, 4) + text([96, 470 - pos + 58], label, C.orange, 26, 'end') :
    line([pos - 50, 200], [pos - 50, 360], C.orange, 4) + text([pos - 50, 190], label, C.orange, 26);
  g += markAt(start, '1');
  if (step >= 2) g += markAt(end, '2');
  // the move (step 2: the requested 100 mm) / the measurement (step 3)
  if (step === 2) {
    // the wizard's default move: X/Y 100 mm, Z 50 mm (calibrate-axis.js CAL_AXES)
    g += vertical ? arrow([320, 470 - start + 50], [320, 470 - end + 50], k, 4) + text([330, 470 - end + 30], '50 mm', col, 22) :
      arrow([start - 50, 410], [end - 50, 410], k, 4) + text([(start + end) / 2 - 50, 450], '100 mm', col);
  }
  if (step === 3) {
    // a ruler between the marks and "? mm"
    if (!vertical) {
      g += `<rect x="${start - 70}" y="380" width="${end - start + 40}" height="34" fill="#fff8e1" stroke="${C.line}" stroke-width="2"/>`;
      for (let t = start - 60; t <= end - 40; t += 10) g += line([t, 380], [t, t % 50 === 0 ? 398 : 390], C.line, 1);
      g += arrow([start - 50, 440], [end - 50, 440], 'o', 3, true) + text([(start + end) / 2 - 50, 480], '? mm', C.orange, 26);
    } else {
      g += `<rect x="300" y="${470 - end + 30}" width="34" height="${end - start + 40}" fill="#fff8e1" stroke="${C.line}" stroke-width="2"/>`;
      for (let t = 470 - end + 40; t <= 470 - start + 60; t += 10) g += line([300, t], [t % 50 === 0 ? 318 : 310, t], C.line, 1);
      g += arrow([352, 470 - start + 50], [352, 470 - end + 50], 'o', 3, true) + text([336, 470 - end + 18], '? mm', C.orange, 24);
    }
  }
  g += text([28, 40], axis.toUpperCase(), col, 34, 'start');
  const what = { 1: 'first mark at the carriage', 2: 'second mark after the requested move', 3: 'measure the real distance between the marks' }[step];
  return ['calibrate/' + axis + step + '.svg', svg(400, 500, g, axis.toUpperCase() + ' steps/mm calibration, step ' + step + ': ' + what)];
}

const calibs = [];
for (const a of ['x', 'y', 'z']) for (const s of [1, 2, 3]) calibs.push(calib(a, s));

// bench 2.1.0: the probe wizard is gone (the Probe panel draws inline SVG,
// app/js/illustrations.js probeIllustrationSvg) - only the calibration set
void probes;
void icon;
for (const [name, content] of [...calibs]) {
  const f = path.join(OUT, name);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, content);
  console.log('wrote', path.relative(process.cwd(), f));
}
