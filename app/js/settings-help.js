// C12 (2.1.0): help for the Grbl settings (Grbl Settings > Advanced).
//
// The text lives in app/settings-help.<lang>.json (now only "id"; an
// "en" file can be added later - nothing here is tied to Indonesian except the
// few labels in SETTINGS_HELP_UI). Per settings row:
//  - an (i) icon next to the key: hover shows "ringkas", click opens a panel
//    with penjelasan / satuan / saran / gejala and, if the entry names one, a
//    calculator whose "Terapkan" only fills the value field (saving to the
//    firmware stays with "Save to Firmware");
//  - a value outside "rentang_wajar" gets a yellow highlight and a note - a
//    warning, never a block;
//  - entries with "khusus_mythos" are only used when the firmware is GRBL
//    Mythos (the same number may mean something else elsewhere).
// Setting names and values stay as the firmware has them (English).

var SETTINGS_HELP_DEFAULT_LANG = 'id';

var SETTINGS_HELP_UI = {
  id: {
    help: 'Bantuan',
    unit: 'Satuan',
    tips: 'Saran',
    tooHigh: 'Jika terlalu besar',
    tooLow: 'Jika terlalu kecil',
    range: 'Rentang wajar',
    rangeNote: 'peringatan kuning bila di luar rentang - nilai tetap bisa disimpan',
    outOfRange: 'Di luar rentang wajar',
    calculator: 'Kalkulator',
    apply: 'Terapkan',
    applyNote: 'Terapkan hanya mengisi kolom nilai. Simpan ke controller dengan "Save to Firmware".',
    close: 'Tutup',
    drive: 'Penggerak',
    teeth: 'Jumlah gigi pulley',
    teethHint: 'contoh 15 / 20 / 30',
    lead: 'Lead (mm per putaran)',
    leadNote: 'T8 lead 8 punya ulir 2 mm tapi 4 start — yang dipakai adalah lead 8.',
    motorSteps: 'Langkah motor per putaran',
    microstep: 'Microstep',
    distPerRev: 'Jarak per putaran',
    gearRatio: 'Rasio gear (putaran motor per putaran sumbu)',
    result: 'Hasil',
    belt: 'Belt (pitch belt × gigi pulley)',
    leadScrew: 'Lead screw (lead, mm per putaran)',
    ballScrew: 'Ballscrew (lead, mm per putaran)',
    custom: 'Custom — isi lead (mm per putaran)',
    mythosLimit: 'Batas pulsa Mythos',
    mythosLimitNote: '45.000 langkah/detik per sumbu ÷ langkah per satuan × 60',
    currentSteps: 'Langkah per satuan saat ini',
    overMythosLimit: 'Melebihi batas pulsa Mythos',
    applyLimit: 'Terapkan batas',
    axes: 'Sumbu',
    maskValue: 'Nilai mask',
    noSteps: 'isi dulu langkah per satuan sumbu ini'
  }
};

// Drives for the steps/mm calculator: distance per motor turn in mm.
var STEPS_PER_MM_DRIVES = [
  { group: 'belt', id: 'gt2', label: 'GT2 (pitch 2 mm)', pitch: 2 },
  { group: 'belt', id: 'htd3m', label: 'HTD3M (pitch 3 mm)', pitch: 3 },
  { group: 'belt', id: 'htd5m', label: 'HTD5M (pitch 5 mm)', pitch: 5 },
  { group: 'leadScrew', id: 't8l8', label: 'T8 lead 8 (4 start) — 8 mm', lead: 8 },
  { group: 'leadScrew', id: 't8l2', label: 'T8 lead 2 (1 start) — 2 mm', lead: 2 },
  { group: 'ballScrew', id: 'sfu1605', label: 'SFU1605 — 5 mm', lead: 5 },
  { group: 'ballScrew', id: 'sfu1610', label: 'SFU1610 — 10 mm', lead: 10 },
  { group: 'ballScrew', id: 'sfu1204', label: 'SFU1204 — 4 mm', lead: 4 },
  { group: 'custom', id: 'custom', label: '', lead: null }
];

var MYTHOS_MAX_STEP_RATE = 45000; // steps/s per axis (firmware, release 53)

var settingsHelp = null; // the loaded JSON
var settingsHelpLang = SETTINGS_HELP_DEFAULT_LANG;

function settingsHelpUi(k) {
  var t = SETTINGS_HELP_UI[settingsHelpLang] || SETTINGS_HELP_UI[SETTINGS_HELP_DEFAULT_LANG];
  return t[k] !== undefined ? t[k] : SETTINGS_HELP_UI[SETTINGS_HELP_DEFAULT_LANG][k];
}

function settingsHelpEsc(s) {
  return String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, function(ch) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' } [ch];
  });
}

// ---------- pure: calculators ----------

function stepsPerMmDrive(id) {
  for (var i = 0; i < STEPS_PER_MM_DRIVES.length; i++) {
    if (STEPS_PER_MM_DRIVES[i].id === id) return STEPS_PER_MM_DRIVES[i];
  }
  return null;
}

// mm the axis moves per motor turn: belt pitch × pulley teeth, or the lead.
function distancePerRev(driveId, teeth, customLead) {
  var d = stepsPerMmDrive(driveId);
  if (!d) return NaN;
  if (d.group === 'belt') return d.pitch * ucParseNum(teeth);
  if (d.group === 'custom') return ucParseNum(customLead);
  return d.lead;
}

function calcStepsPerMm(motorSteps, microstep, distPerRev) {
  var v = ucParseNum(motorSteps) * ucParseNum(microstep) / ucParseNum(distPerRev);
  return isFinite(v) && v > 0 ? v : NaN;
}

function calcStepsPerDegree(motorSteps, microstep, gearRatio) {
  var v = ucParseNum(motorSteps) * ucParseNum(microstep) * ucParseNum(gearRatio) / 360;
  return isFinite(v) && v > 0 ? v : NaN;
}

// mm/min (or deg/min) the Mythos pulse limit allows at this steps/unit.
function mythosMaxRate(stepsPerUnit) {
  var v = MYTHOS_MAX_STEP_RATE / ucParseNum(stepsPerUnit) * 60;
  return isFinite(v) && v > 0 ? v : NaN;
}

function maskFromAxes(axes) {
  return (axes.x ? 1 : 0) + (axes.y ? 2 : 0) + (axes.z ? 4 : 0) + (axes.a ? 8 : 0);
}

function axesFromMask(mask) {
  var m = parseInt(mask, 10) || 0;
  return { x: !!(m & 1), y: !!(m & 2), z: !!(m & 4), a: !!(m & 8) };
}

// A value for a settings field: up to 3 decimals, no trailing zeros, point.
function settingsHelpValue(v) {
  return String(parseFloat(parseFloat(v).toFixed(3)));
}

// A number shown inside a calculator: the same, with a decimal comma (like the
// number inputs). No thousands separator - "1.280" would read as 1,28.
function settingsHelpShow(v) {
  return settingsHelpValue(v).replace('.', ',');
}

// ---------- pure: which help, which warnings ----------

// The help entry for "$100" (or "100"), or null - also null for a Mythos-only
// entry when the firmware is not Mythos.
function settingsHelpFor(key, data, isMythos) {
  data = data || settingsHelp;
  if (!data || !data.settings) return null;
  var k = String(key).charAt(0) === '$' ? String(key) : '$' + key;
  var h = data.settings[k];
  if (!h) return null;
  if (h.khusus_mythos && !isMythos) return null;
  return h;
}

function settingsHelpRangeText(r) {
  return r[0] === r[1] ? String(r[0]) : r[0] + ' – ' + r[1];
}

// Warnings for a value (strings, empty = fine). ctx: { isMythos,
// stepsPerUnit } - stepsPerUnit for $110-$113: the matching $100-$103.
function settingsHelpWarnings(key, value, data, ctx) {
  ctx = ctx || {};
  var h = settingsHelpFor(key, data, ctx.isMythos);
  var out = [];
  if (!h) return out;
  var v = parseFloat(value);
  if (!isFinite(v)) return out;
  var r = h.rentang_wajar;
  if (r && r.length === 2 && (v < r[0] || v > r[1])) {
    out.push(settingsHelpUi('outOfRange') + ' (' + settingsHelpRangeText(r) + (h.satuan ? ' ' + h.satuan : '') + ')');
  }
  if (h.kalkulator === 'max_rate_mythos' && ctx.isMythos) {
    var lim = mythosMaxRate(ctx.stepsPerUnit);
    if (isFinite(lim) && v > lim) {
      out.push(settingsHelpUi('overMythosLimit') + ' (' + Math.floor(lim) + ')');
    }
  }
  return out;
}

// $110 -> 100, $111 -> 101, ...: the steps setting a max rate depends on.
function settingsHelpStepsKey(key) {
  var n = parseInt(String(key).replace('$', ''), 10);
  return n >= 110 && n <= 113 ? n - 10 : null;
}

// ---------- DOM ----------

function settingsHelpIsMythos() {
  return typeof isMythosFirmware === 'function' && typeof laststatus !== 'undefined' && laststatus &&
    laststatus.machine ? isMythosFirmware(laststatus.machine.firmware) : false;
}

function settingsHelpFieldValue(n) {
  return $('#val-' + n + '-input').val();
}

function settingsHelpCtx(key) {
  var sk = settingsHelpStepsKey(key);
  return { isMythos: settingsHelpIsMythos(), stepsPerUnit: sk === null ? NaN : settingsHelpFieldValue(sk) };
}

// The yellow highlight + note of one row, from its current field value.
function settingsHelpCheckRow(n) {
  var input = $('#val-' + n + '-input');
  if (!input.length) return;
  var td = input.closest('td');
  var warn = settingsHelpWarnings(n, input.val(), null, settingsHelpCtx(n));
  td.toggleClass('settings-out-of-range', warn.length > 0);
  td.find('.settings-range-note').remove();
  if (warn.length) {
    td.append('<div class="settings-range-note"><span class="fas fa-exclamation-triangle"></span> ' + settingsHelpEsc(warn.join(' · ')) + '</div>');
  }
}

function settingsHelpCheckAll() {
  if (!settingsHelp) return;
  for (var k in settingsHelp.settings) {
    settingsHelpCheckRow(k.substr(1));
  }
}

// (i) icons + highlights; idempotent, safe to call on every table draw.
function decorateSettingsHelp() {
  if (!settingsHelp || !$('#grblSettingsTable').length) return;
  var mythos = settingsHelpIsMythos();
  for (var k in settingsHelp.settings) {
    var n = k.substr(1);
    // the table redraws its rows without their ids: reach a row through its field
    var row = $('#val-' + n + '-input').closest('tr');
    if (!row.length) continue;
    var h = settingsHelpFor(k, null, mythos);
    // Metro puts hidden service cells first: the Key cell is the one reading "$N"
    var keyCell = row.children('td').filter(function() {
      return $(this).clone().children('.settings-help-icon').remove().end().text().trim() === k;
    }).first();
    if (!keyCell.length) continue;
    keyCell.find('.settings-help-icon').remove();
    if (!h) continue;
    keyCell.append(' <a href="#" class="settings-help-icon" data-key="' + settingsHelpEsc(n) + '" title="' +
      settingsHelpEsc(h.ringkas) + '"><span class="fas fa-info-circle"></span></a>');
  }
  settingsHelpCheckAll();
}

function settingsHelpList(items) {
  if (!items || !items.length) return '';
  return '<ul class="settings-help-list">' + items.map(function(s) {
    return '<li>' + settingsHelpEsc(s) + '</li>';
  }).join('') + '</ul>';
}

function settingsHelpSelect(id, options, selected) {
  return '<select id="' + id + '" class="settings-help-select">' + options.map(function(o) {
    var v = Array.isArray(o) ? o[0] : o;
    var label = Array.isArray(o) ? o[1] : o;
    return '<option value="' + settingsHelpEsc(v) + '"' + (String(v) === String(selected) ? ' selected' : '') + '>' + settingsHelpEsc(label) + '</option>';
  }).join('') + '</select>';
}

var SETTINGS_HELP_MOTOR_STEPS = [['200', '200 (1,8°)'], ['400', '400 (0,9°)']];
var SETTINGS_HELP_MICROSTEPS = [['1', '1 (full)'], ['2', '1/2'], ['4', '1/4'], ['8', '1/8'], ['16', '1/16'], ['32', '1/32']];

function settingsHelpDriveSelect() {
  var groups = ['belt', 'leadScrew', 'ballScrew'];
  var html = '<select id="shc-drive" class="settings-help-select">';
  groups.forEach(function(g) {
    html += '<optgroup label="' + settingsHelpEsc(settingsHelpUi(g)) + '">';
    STEPS_PER_MM_DRIVES.forEach(function(d) {
      if (d.group === g) html += '<option value="' + d.id + '"' + (d.id === 't8l8' ? ' selected' : '') + '>' + settingsHelpEsc(d.label) + '</option>';
    });
    html += '</optgroup>';
  });
  return html + '<option value="custom">' + settingsHelpEsc(settingsHelpUi('custom')) + '</option></select>';
}

function settingsHelpRow(label, control, rowId) {
  return '<div class="settings-help-calc-row"' + (rowId ? ' id="' + rowId + '"' : '') + '><label>' + settingsHelpEsc(label) + '</label><div>' + control + '</div></div>';
}

function settingsHelpCalculatorHtml(h, n) {
  var k = h.kalkulator;
  var body = '';
  if (k === 'steps_per_mm') {
    body += settingsHelpRow(settingsHelpUi('drive'), settingsHelpDriveSelect());
    body += settingsHelpRow(settingsHelpUi('teeth'), '<input id="shc-teeth" type="number" min="1" value="20"> <small>' + settingsHelpEsc(settingsHelpUi('teethHint')) + '</small>', 'shc-teeth-row');
    body += settingsHelpRow(settingsHelpUi('lead'), '<input id="shc-lead" type="number" min="0" step="any" value="8">', 'shc-lead-row');
    body += '<div class="settings-help-calc-note" id="shc-lead-note">' + settingsHelpEsc(settingsHelpUi('leadNote')) + '</div>';
    body += settingsHelpRow(settingsHelpUi('motorSteps'), settingsHelpSelect('shc-steps', SETTINGS_HELP_MOTOR_STEPS, '200'));
    body += settingsHelpRow(settingsHelpUi('microstep'), settingsHelpSelect('shc-micro', SETTINGS_HELP_MICROSTEPS, '16'));
    body += settingsHelpRow(settingsHelpUi('distPerRev'), '<span id="shc-dist"></span>');
  } else if (k === 'steps_per_degree') {
    body += settingsHelpRow(settingsHelpUi('motorSteps'), settingsHelpSelect('shc-steps', SETTINGS_HELP_MOTOR_STEPS, '200'));
    body += settingsHelpRow(settingsHelpUi('microstep'), settingsHelpSelect('shc-micro', SETTINGS_HELP_MICROSTEPS, '16'));
    body += settingsHelpRow(settingsHelpUi('gearRatio'), '<input id="shc-ratio" type="number" min="0" step="any" value="1">');
  } else if (k === 'max_rate_mythos') {
    if (!settingsHelpIsMythos()) return '';
    var sk = settingsHelpStepsKey(n);
    body += settingsHelpRow(settingsHelpUi('currentSteps') + ' ($' + sk + ')', '<span id="shc-cur-steps"></span>');
    body += '<div class="settings-help-calc-note">' + settingsHelpEsc(settingsHelpUi('mythosLimitNote')) + '</div>';
  } else if (k === 'mask_axis') {
    var axes = ['x', 'y', 'z'];
    if (typeof laststatus !== 'undefined' && laststatus && laststatus.machine && laststatus.machine.has4thAxis) axes.push('a');
    body += settingsHelpRow(settingsHelpUi('axes'), axes.map(function(a) {
      return '<label class="settings-help-axis"><input type="checkbox" class="shc-axis" data-axis="' + a + '"> ' + a.toUpperCase() + '</label>';
    }).join(' '));
  } else {
    return '';
  }
  var applyLabel = k === 'max_rate_mythos' ? settingsHelpUi('applyLimit') : settingsHelpUi('apply');
  body += '<div class="settings-help-calc-result">' + settingsHelpEsc(k === 'max_rate_mythos' ? settingsHelpUi('mythosLimit') : (k === 'mask_axis' ? settingsHelpUi('maskValue') : settingsHelpUi('result'))) +
    ': <b id="shc-result">-</b> <button type="button" class="button small primary" id="shc-apply">' + settingsHelpEsc(applyLabel) + '</button></div>';
  body += '<div class="settings-help-calc-note">' + settingsHelpEsc(settingsHelpUi('applyNote')) + '</div>';
  return '<h6 class="settings-help-h">' + settingsHelpEsc(settingsHelpUi('calculator')) + '</h6><div class="settings-help-calc" data-kind="' + k + '">' + body + '</div>';
}

// The calculator's result from its inputs (NaN if incomplete).
function settingsHelpCalcResult(kind, n, root) {
  if (kind === 'steps_per_mm') {
    var drive = root.find('#shc-drive').val();
    var d = stepsPerMmDrive(drive);
    root.find('#shc-teeth-row').toggle(!!d && d.group === 'belt');
    root.find('#shc-lead-row').toggle(drive === 'custom');
    root.find('#shc-lead-note').toggle(!!d && d.group !== 'belt');
    var dist = distancePerRev(drive, root.find('#shc-teeth').val(), root.find('#shc-lead').val());
    root.find('#shc-dist').text(isFinite(dist) ? settingsHelpShow(dist) + ' mm' : '-');
    return calcStepsPerMm(root.find('#shc-steps').val(), root.find('#shc-micro').val(), dist);
  }
  if (kind === 'steps_per_degree') {
    return calcStepsPerDegree(root.find('#shc-steps').val(), root.find('#shc-micro').val(), root.find('#shc-ratio').val());
  }
  if (kind === 'max_rate_mythos') {
    var steps = settingsHelpFieldValue(settingsHelpStepsKey(n));
    root.find('#shc-cur-steps').text(steps !== undefined && steps !== '' && isFinite(parseFloat(steps)) ? settingsHelpShow(steps) : settingsHelpUi('noSteps'));
    var lim = mythosMaxRate(steps);
    return isFinite(lim) ? Math.floor(lim) : NaN;
  }
  if (kind === 'mask_axis') {
    var axes = {};
    root.find('.shc-axis').each(function() {
      axes[$(this).data('axis')] = $(this).is(':checked');
    });
    return maskFromAxes(axes);
  }
  return NaN;
}

function settingsHelpRefreshCalc(kind, n, root) {
  var v = settingsHelpCalcResult(kind, n, root);
  root.find('#shc-result').text(isFinite(v) ? settingsHelpShow(v) : '-');
  root.find('#shc-apply').prop('disabled', !isFinite(v));
  return v;
}

// "Terapkan": fill the field only - nothing is sent to the controller.
function settingsHelpApply(n, value) {
  var input = $('#val-' + n + '-input');
  input.val(settingsHelpValue(value)).trigger('change');
  if (String(n) === '3' && typeof displayDirInvert === 'function') displayDirInvert();
  if (String(n) === '23' && typeof displayProbeDirInvert === 'function') displayProbeDirInvert();
  if (typeof checkifchanged === 'function') checkifchanged();
  settingsHelpCheckRow(n);
}

var settingsHelpPanelSeq = 0;

// toCalc (bench 2.1.0 B11, the Utility column's Kalkulator button): opened
// scrolled to its calculator, the first field focused.
function openSettingsHelp(n, toCalc) {
  var h = settingsHelpFor(n, null, settingsHelpIsMythos());
  if (!h) return;
  var name = typeof grblSettingName === 'function' ? grblSettingName(n, false) : '';
  var html = '<div class="settings-help-panel">';
  html += '<p class="settings-help-ringkas"><b>' + settingsHelpEsc(h.ringkas) + '</b></p>';
  if (h.penjelasan) html += '<p>' + settingsHelpEsc(h.penjelasan) + '</p>';
  if (h.satuan) html += '<p><b>' + settingsHelpEsc(settingsHelpUi('unit')) + ':</b> ' + settingsHelpEsc(h.satuan) + '</p>';
  if (h.rentang_wajar) html += '<p><b>' + settingsHelpEsc(settingsHelpUi('range')) + ':</b> ' + settingsHelpEsc(settingsHelpRangeText(h.rentang_wajar)) + ' <small class="fg-gray">(' + settingsHelpEsc(settingsHelpUi('rangeNote')) + ')</small></p>';
  if (h.saran && h.saran.length) html += '<h6 class="settings-help-h">' + settingsHelpEsc(settingsHelpUi('tips')) + '</h6>' + settingsHelpList(h.saran);
  if (h.jika_terlalu_besar && h.jika_terlalu_besar !== '-') html += '<p><b>' + settingsHelpEsc(settingsHelpUi('tooHigh')) + ':</b> ' + settingsHelpEsc(h.jika_terlalu_besar) + '</p>';
  if (h.jika_terlalu_kecil && h.jika_terlalu_kecil !== '-') html += '<p><b>' + settingsHelpEsc(settingsHelpUi('tooLow')) + ':</b> ' + settingsHelpEsc(h.jika_terlalu_kecil) + '</p>';
  if (h.kalkulator) html += settingsHelpCalculatorHtml(h, n);
  html += '</div>';
  // its own id: a closing panel may still be in the page while this one opens,
  // so the calculator looks only inside this panel
  var panelId = 'settings-help-panel-' + (++settingsHelpPanelSeq);
  html = html.replace('<div class="settings-help-panel">', '<div class="settings-help-panel" id="' + panelId + '">');
  Metro.dialog.create({
    title: '$' + settingsHelpEsc(n) + (name && name !== 'unknown' ? ' — ' + settingsHelpEsc(name) : ''),
    content: html,
    width: 620,
    clsDialog: 'settings-help-dialog',
    removeOnClose: true, // the calculator's ids must stay unique
    actions: [{ caption: settingsHelpUi('close'), cls: 'js-dialog-close' }]
  });
  var root = $('#' + panelId);
  var kind = h.kalkulator;
  if (!kind || !root.find('#shc-result').length) return;
  if (kind === 'mask_axis') {
    var cur = axesFromMask(settingsHelpFieldValue(n));
    root.find('.shc-axis').each(function() {
      $(this).prop('checked', !!cur[$(this).data('axis')]);
    });
  }
  root.find('.settings-help-calc').on('input change', 'input, select', function() {
    settingsHelpRefreshCalc(kind, n, root);
  });
  root.find('#shc-apply').on('click', function() {
    var v = settingsHelpRefreshCalc(kind, n, root);
    if (isFinite(v)) settingsHelpApply(n, v);
  });
  settingsHelpRefreshCalc(kind, n, root);
  if (toCalc) {
    var calcEl = root.find('.settings-help-h').last();
    setTimeout(function() { // after Metro has laid the dialog out
      if (calcEl.length && calcEl[0].scrollIntoView) calcEl[0].scrollIntoView({ block: 'start', behavior: 'smooth' });
      root.find('.settings-help-calc').find('input, select').first().trigger('focus');
    }, 150);
  }
}

function loadSettingsHelp(lang) {
  lang = lang || SETTINGS_HELP_DEFAULT_LANG;
  $.getJSON('settings-help.' + lang + '.json').done(function(data) {
    settingsHelp = data;
    settingsHelpLang = lang;
    decorateSettingsHelp();
  }).fail(function() {
    if (lang !== SETTINGS_HELP_DEFAULT_LANG) loadSettingsHelp(SETTINGS_HELP_DEFAULT_LANG);
    else console.log('settings help: settings-help.' + lang + '.json not loaded');
  });
}

if (typeof $ === 'function' && typeof document !== 'undefined') {
  $(document).on('click', '.settings-help-icon', function(e) {
    e.preventDefault();
    e.stopPropagation();
    openSettingsHelp(String($(this).data('key')));
  });
  // re-check a row as its value is typed (also a max rate when its steps change)
  $(document).on('input change keyup', '#grblSettingsTable input, #grblSettingsTable select', function() {
    var m = /^val-(\d+)-input$/.exec(this.id || '');
    if (!m) return;
    settingsHelpCheckRow(m[1]);
    var n = parseInt(m[1], 10);
    if (n >= 100 && n <= 103) settingsHelpCheckRow(n + 10);
  });
  $(function() {
    var lang = SETTINGS_HELP_DEFAULT_LANG;
    try {
      lang = localStorage.getItem('uiLanguage') || lang; // C9 may set it
    } catch (e) {}
    loadSettingsHelp(lang);
  });
}
