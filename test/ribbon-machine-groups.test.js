// After-bench 4: Mode (Router | Laser), Mesin (Hard Limit | Homing) and
// Ganti Tool (ATC | TLS | TCZ, GRBL Mythos only) are ribbon groups right
// after Kontrol, before Wizard / Tema / E-Stop; the right column is the
// overrides and the Probe panel only (no tabs). While not connected the
// groups are dimmed - never hidden - so no button moves under the cursor (B9).
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');
const HTML = read('app/index.html');
const JOG = HTML.indexOf('id="section-jog"');
const at = (s) => {
  const i = HTML.indexOf(s, JOG); // the Machine Control ribbon (Grbl Settings has an E-Stop group too)
  assert.notEqual(i, -1, s);
  return i;
};

test('order in the ribbon: Kontrol, Mode, Mesin, Ganti Tool, then Wizard, Tema, E-Stop', () => {
  const order = ['id="controlBtnGrp"', 'data-i18n="ui:control.group"', 'id="ribbonModeGrp"', 'id="routerToggleBtn"', 'id="laserToggleBtn"', 'data-i18n="ui:machine.mode"',
    'id="ribbonMachineGrp"', 'id="hardLimitToggle"', 'id="homingToggle"', 'data-i18n="ui:machine.caption"',
    'id="toolChangeCard"', 'id="atcToggleBtn"', 'id="tlsBtn"', 'id="tczBtn"', 'data-i18n="ui:toolCard.caption"',
    'data-i18n="ui:wizards.group"', 'data-i18n="ui:theme.group"', '<span class="title">E-Stop</span>'];
  let last = -1;
  for (const s of order) {
    const i = at(s);
    assert.ok(i > last, s);
    last = i;
  }
  assert.ok(at('id="ribbonModeGrp"') < at('id="section-troubleshooting"'), 'in the Machine Control ribbon');
});

test('the buttons keep their actions and confirmations: $32/$44 mode, $21/$22 with a question, TLS dialog, $TCZ', () => {
  assert.match(HTML, /id="routerToggleBtn" onclick="machineModeSelect\('router'\)"/);
  assert.match(HTML, /id="laserToggleBtn" onclick="machineModeSelect\('laser'\)"/);
  assert.match(HTML, /id="hardLimitToggle" onclick="machineToggle\('hardlimit'\)"/);
  assert.match(HTML, /id="homingToggle" onclick="machineToggle\('homing'\)"/);
  assert.match(HTML, /id="atcToggleBtn" onclick="toggleATC\(\)"/);
  assert.match(HTML, /id="tlsBtn" onclick="tlsMeasure\(\)"/);
  assert.match(HTML, /id="tczBtn" onclick="sendGcode\('\$TCZ'\)"/);
  // Hard Limit / Homing: an icon that turns green ON / grey OFF, and a small ON/OFF label
  assert.match(HTML, /<span class="fas fa-ruler-combined machine-icon"><\/span>[\s\S]{0,120}<span class="machine-state" id="hardLimitStatusBadge">OFF<\/span>/);
  const css = read('app/css/layout.css');
  assert.match(css, /\.ribbon-button\.machine-toggle \.machine-icon \{\s*color: #9e9e9e;/);
  assert.match(css, /\.ribbon-button\.machine-toggle\.machine-on \.machine-icon \{\s*color: #22c55e;/);
  assert.match(read('app/js/grbl-settings.js'), /\$\('#hardLimitToggle'\)\.toggleClass\('machine-on', hardLimitsOn\);/);
  // the active mode lit
  assert.match(css, /#ribbonModeGrp \.ribbon-button\.toggle-btn-on \{/);
  assert.match(read('app/js/grbl-settings.js'), /\$\('#laserToggleBtn'\)\.toggleClass\('toggle-btn-on', isLaser\);/);
});

test('Ganti Tool only with GRBL Mythos; not connected -> the three groups dimmed (opacity, no clicks) but kept in place', () => {
  assert.match(HTML, /<div class="group ribbon-machine" id="toolChangeCard" style="display: none;">/);
  assert.match(read('app/js/mythos.js'), /\$\('#toolChangeCard'\)\.toggle\(mythos\);/);
  assert.match(read('app/js/ui.js'), /\$\('\.ribbon-machine'\)\.toggleClass\('uc-offline', !\(val > 0\)\);/);
  const css = read('app/css/layout.css');
  assert.match(css, /\.ribbon-machine\.uc-offline \{\s*opacity: 0\.4;\s*pointer-events: none;\s*\}/);
  assert.doesNotMatch(css, /\.ribbon-machine\.uc-offline \{[^}]*display: none/);
});

test('the right column: the overrides and the Probe panel - no tabs, no Mesin / Tool panes', () => {
  const colB = HTML.slice(at('id="c5colB"'), at('id="grblPanel"'));
  for (const gone of ['c5rtabs', 'c5rtab', 'c5rpane', 'machineToggles', 'hardLimitToggle', 'atcToggleBtn']) assert.ok(!colB.includes(gone), gone);
  assert.ok(colB.indexOf('id="c5overrides"') < colB.indexOf('id="probePanel"'));
  assert.doesNotMatch(read('app/js/layout.js'), /c5RightTab/);
  assert.doesNotMatch(read('app/js/probe-panel.js'), /c5RightTab/);
});

test('the middle column is laid out again when its own height changes (A row, ribbon wrap) - never runs off the bottom', () => {
  const lj = read('app/js/layout.js');
  assert.match(lj, /new ResizeObserver\(function\(\) \{[\s\S]*?if \(Math\.abs\(nat - c5NaturalH\) <= 2\) return;[\s\S]*?timer = setTimeout\(c5Layout, 80\);/);
  assert.match(lj, /c5WatchColumns\(\);/);
});
