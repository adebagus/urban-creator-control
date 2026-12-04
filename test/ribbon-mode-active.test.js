// bench 2.1.0 (9): the active Mode (Router / Laser) was hard to see - the
// shared .toggle-btn-on gave a WHITE icon (main.css, !important) on the
// ribbon's PALE ORANGE fill (layout.css). The active mode is now green like
// Hard Limit / Homing ON: a green icon, a bold green label, a green underline
// and frame; never red (red = E-stop / Abort / alarm). Inactive stays grey.
// Readable (AA) in light and dark; dimmed (offline) the frame still shows.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const CSS = fs.readFileSync(path.join(__dirname, '..', 'app', 'css', 'layout.css'), 'utf8').replace(/\r\n/g, '\n');
const rule = (sel) => {
  const i = CSS.indexOf(sel + ' {');
  assert.notEqual(i, -1, sel);
  return CSS.slice(i, CSS.indexOf('}', i));
};
const prop = (r, p) => {
  const m = r.match(new RegExp('(?:^|[\\s;{])' + p + ':\\s*([^;]+);'));
  return m ? m[1].replace(/\s*!important/, '').trim() : null;
};
const lum = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
  .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  .reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const isGreen = (hex) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)); return g > r + 40 && g > b + 20; };

const ON = '#ribbonModeGrp .ribbon-button.toggle-btn-on';

for (const theme of ['light', 'dark']) {
  test('the active mode reads green in the ' + theme + ' theme: icon, bold label, underline + frame - AA contrast, no red, no white icon', () => {
    const pre = theme === 'dark' ? '.theme_dark ' : '';
    const box = rule(pre + ON);
    const bg = prop(box, 'background-color');
    assert.match(bg, /^#[0-9a-f]{6}$/i);
    assert.match(prop(box, 'box-shadow'), /inset 0 -3px 0 #[0-9a-f]{6}/i, 'an underline');
    assert.match(prop(box, 'border'), /^1px solid #[0-9a-f]{6}$/i, 'a frame');
    const line = /inset 0 -3px 0 (#[0-9a-f]{6})/i.exec(prop(box, 'box-shadow'))[1];
    assert.ok(isGreen(line), 'green underline ' + line);
    const icon = prop(rule(pre + ON + ' .icon'), 'color');
    assert.ok(isGreen(icon), 'green icon ' + icon);
    assert.ok(contrast(icon, bg) >= 3, 'icon (graphic) 3:1 - ' + contrast(icon, bg).toFixed(2));
    const cap = rule(pre + ON + ' .caption');
    assert.equal(prop(cap, 'font-weight'), '700');
    assert.ok(isGreen(prop(cap, 'color')), 'green label');
    assert.ok(contrast(prop(cap, 'color'), bg) >= 4.5, 'label AA - ' + contrast(prop(cap, 'color'), bg).toFixed(2));
    for (const c of [bg, icon, line, prop(cap, 'color')]) {
      const [r, g] = [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16)];
      assert.ok(!(r > 180 && g < 90), 'no red: ' + c);
    }
  });
}

test('the icon rule beats the shared white "ON" icon (main.css .toggle-btn-on .icon { color: #fff !important })', () => {
  assert.match(rule(ON + ' .icon'), /color: #[0-9a-f]{6} !important;/i);
  assert.match(rule('.theme_dark ' + ON + ' .icon'), /color: #[0-9a-f]{6} !important;/i);
  assert.match(rule(ON), /background-color: #[0-9a-f]{6} !important;/i, 'over the pale orange fill');
  // found live: main.css .toggle-btn-on { border-color: #fa6800 !important } kept the frame orange
  assert.match(rule(ON), /border: 1px solid #[0-9a-f]{6} !important;/i);
  assert.match(rule('.theme_dark ' + ON), /border: 1px solid #[0-9a-f]{6} !important;/i);
});

test('inactive stays grey; offline (dimmed) keeps the green frame visible; the ATC toggle is not touched', () => {
  assert.match(CSS, /\.ribbon-machine\.uc-offline \{\n  opacity: 0\.4;/);
  // the frame / underline are on the button itself: dimmed with it, still there
  assert.doesNotMatch(CSS, /#ribbonModeGrp \.ribbon-button \{[^}]*color/, 'no new colour for the inactive button');
  // the JS that sets it is unchanged: one class per mode
  const gs = fs.readFileSync(path.join(__dirname, '..', 'app', 'js', 'grbl-settings.js'), 'utf8');
  assert.match(gs, /\$\('#routerToggleBtn'\)\.toggleClass\('toggle-btn-on', !isLaser\);/);
});
