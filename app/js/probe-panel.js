// Bench 2.1.0 C2/C3/D: the Probe panel - inline in the right column under the
// jog pad (not a dialog: the jog stays visible and usable while it is open).
// The one way to probe: the ribbon Probe button, the DRO "..." items and the
// Wizard menu all open / highlight it (probePanelOpen).
//
// Tabs: Z (default) · XYZ Pojok · X Pinggir · Y Pinggir · Tengah - a drawing
// whose arrows follow the choice (illustrations.js), only the fields that
// tab needs, the G-code summary (fold-out), and Mulai.
// The G-code, its checks and the step runner: probe-plan.js.
// Values are kept per tab (localStorage "probePanel"); plate / wall / tool
// thicknesses have no default - empty is "wajib diisi".
//
// Mulai: connected and Idle; the touch check first (touch the clip to the
// plate until PROBE lights - every run); then, for every tab but Z, the
// planned path is drawn in the 3D View and a confirmation names every move
// ("X+ sejauh maks 25 mm"). Any alarm / error / stop / missing contact:
// the run ends, the controller drops the rest (server), the zero is NOT
// changed, and a dialog says what happened and what to do.

var PROBE_PANEL_TABS = [
  { id: 'z', key: 'tabZ' },
  { id: 'xyz', key: 'tabXyz' },
  { id: 'x', key: 'tabX' },
  { id: 'y', key: 'tabY' },
  { id: 'center', key: 'tabCenter' }
];

// the fields of each tab, in order: [name, i18n key, unit, kind, hint key]
var PROBE_PANEL_FIELDS = {
  z: [['plate', 'plate', 'mm', 'num', 'plateNote']],
  xyz: [['corner', 'corner', '', 'corner'], ['plateZ', 'plateZ', 'mm', 'num', 'plateNote'], ['wallX', 'wallX', 'mm', 'num'], ['wallY', 'wallY', 'mm', 'num'],
    ['toolDia', 'toolDia', 'mm', 'num'], ['moveOut', 'moveOut', 'mm', 'num', 'moveOutHint'], ['dropXY', 'dropXY', 'mm', 'num', 'dropXYHint']],
  x: [['side', 'side', '', 'sideX'], ['toolDia', 'toolDia', 'mm', 'num'], ['plate', 'sidePlate', 'mm', 'num', 'sidePlateHint'], ['depth', 'depth', 'mm', 'num', 'depthHint']],
  y: [['side', 'side', '', 'sideY'], ['toolDia', 'toolDia', 'mm', 'num'], ['plate', 'sidePlate', 'mm', 'num', 'sidePlateHint'], ['depth', 'depth', 'mm', 'num', 'depthHint']],
  center: [['mode', 'mode', '', 'mode'], ['estDia', 'estDia', 'mm', 'num'], ['toolDia', 'stylus', 'mm', 'num', 'stylusHint'], ['depth', 'depth', 'mm', 'num', 'depthBossHint'],
    ['passes', 'passes', '', 'passes']]
};
var PROBE_PANEL_COMMON = [['maxDist', 'maxDist', 'mm'], ['seek', 'seek', 'mm/min'], ['slow', 'slow', 'mm/min'], ['pulloff', 'pulloff', 'mm'], ['safeZ', 'safeZ', 'mm', 'safeZHint']];

var probePanel = { tab: 'z', touched: false, runner: null, preview: null, bound: false, lastResult: '', open: {} };

// Bench 30 Nov: a re-render (a field losing focus) rebuilt "Umum (semua tab)"
// closed. The user's open / closed is read from the current element before
// every re-render and kept (also while the block is not shown).
function probeDetailsOpen(el, cls) {
  var d = el.querySelector ? el.querySelector('details.' + cls) : null;
  if (d) probePanel.open[cls] = !!d.open;
  return !!probePanel.open[cls];
}

function probeT(k, vars) {
  return typeof t === 'function' ? t('ui:probeP.' + k, vars) : k;
}

// ---- settings (localStorage "probePanel") ----

function probePanelLoad() {
  var s = {};
  try {
    s = JSON.parse(localStorage.getItem('probePanel') || 'null');
  } catch (e) {
    s = null;
  }
  if (!s) {
    s = {};
    // 2.1.0 bench build: the one-click Probe Z Zero kept its plate here
    try {
      var old = JSON.parse(localStorage.getItem('probeZZero') || 'null');
      if (old && parseFloat(old.plate) > 0) s.z = { plate: old.plate };
      if (old && parseFloat(old.maxDist) > 0) s.common = { maxDist: old.maxDist };
    } catch (e) {}
  }
  var out = { tab: PROBE_TABS.indexOf(s.tab) !== -1 ? s.tab : 'z', common: Object.assign({}, PROBE_COMMON_DEFAULTS, s.common || {}) };
  PROBE_TABS.forEach(function(tab) {
    out[tab] = Object.assign({}, PROBE_TAB_DEFAULTS[tab], s[tab] || {});
  });
  return out;
}

function probePanelSave(s) {
  try {
    localStorage.setItem('probePanel', JSON.stringify(s));
  } catch (e) {}
}

// ---- rendering ----

function probeEsc(v) {
  return String(v === null || v === undefined ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function probeShowNum(v) {
  if (v === null || v === undefined || v === '') return '';
  var s = String(v);
  return typeof i18nLang !== 'undefined' && i18nLang === 'id' ? s.replace('.', ',') : s;
}

function probeSeg(name, value, options) {
  return '<div class="probe-seg" data-field="' + name + '">' + options.map(function(o) {
    return '<button type="button" class="probe-seg-btn' + (String(value) === String(o[0]) ? ' active' : '') + '" data-value="' + o[0] + '">' + o[1] + '</button>';
  }).join('') + '</div>';
}

function probeFieldHtml(f, v, err, prefix) {
  var name = f[0];
  var label = probeT(f[1]);
  var control;
  if (f[3] === 'corner') {
    control = probeSeg(name, v, PROBE_CORNERS.map(function(c) { return [c, probeT('corner' + c)]; }));
  } else if (f[3] === 'sideX') {
    control = probeSeg(name, v, [['-', probeT('sideXm')], ['+', probeT('sideXp')]]);
  } else if (f[3] === 'sideY') {
    control = probeSeg(name, v, [['-', probeT('sideYm')], ['+', probeT('sideYp')]]);
  } else if (f[3] === 'mode') {
    control = probeSeg(name, v, [['hole', probeT('hole')], ['boss', probeT('boss')]]);
  } else if (f[3] === 'passes') {
    control = probeSeg(name, v, [[1, '1×'], [2, '2×']]);
  } else {
    control = '<input type="text" inputmode="decimal" class="probe-in' + (err ? ' probe-in-err' : '') + '" data-field="' + prefix + name + '" value="' + probeEsc(probeShowNum(v)) + '"' +
      (err === 'required' ? ' placeholder="' + probeEsc(probeT('required')) + '"' : '') + '><span class="probe-unit">' + f[2] + '</span>';
  }
  // after-bench 1: the hints that change a result stay in sight; the others are the label's tooltip (less scrolling)
  var shown = f[4] === 'plateNote' || f[4] === 'sidePlateHint' || f[4] === 'stylusHint';
  var hint = f[4] && shown ? '<div class="probe-hint">' + probeT(f[4]) + '</div>' : '';
  if (f[4] && !shown) label = '<span title="' + probeEsc(probeT(f[4]).replace(/<[^>]+>/g, '')) + '">' + label + ' <span class="far fa-question-circle probe-qhint"></span></span>';
  var errTxt = err && err !== 'required' ? '<div class="probe-err">' + probeT('err.' + err) + '</div>' : '';
  return '<div class="probe-row' + (f[3] && f[3] !== 'num' ? ' probe-wide' : '') + '"><label>' + label + '</label><div class="probe-ctl">' + control + '</div>' + hint + errTxt + '</div>';
}

function probePanelValidate(s) {
  return probeValidate(s.tab, s.common, s[s.tab]);
}

function probePanelRender() {
  var el = document.getElementById('probePanelBody');
  if (!el) return;
  var s = probePanelLoad();
  probePanel.tab = s.tab;
  var v = probePanelValidate(s);
  var o = s[s.tab];
  $('#probeTabs .probe-tab').each(function() {
    $(this).toggleClass('active', $(this).attr('data-tab') === s.tab);
  });
  // after-bench 1: the drawing says it - the sentence is its tooltip (more room for the fields)
  var html = '<div class="probe-figure" title="' + probeEsc(probeT('what.' + s.tab)) + '">' + (typeof probeIllustrationSvg === 'function' ? probeIllustrationSvg(s.tab, Object.assign({ labels: { top: probeT('viewTop'), side: probeT('viewSide'), start: probeT('viewStart'), plate: probeT('figPlate'), drop: probeT('figDrop') } }, o)) : '') + '</div>';
  html += '<div class="probe-fields">' + PROBE_PANEL_FIELDS[s.tab].map(function(f) {
    return probeFieldHtml(f, o[f[0]], v.errors[f[0]], '');
  }).join('') + '</div>';
  var commonErr = PROBE_PANEL_COMMON.some(function(f) { return !!v.errors['common.' + f[0]]; });
  var commonOpen = probeDetailsOpen(el, 'probe-common') || commonErr;
  var gcodeOpen = probeDetailsOpen(el, 'probe-gcode');
  html += '<details class="probe-common"' + (commonOpen ? ' open' : '') + '><summary>' + probeT('common') + '</summary>' +
    '<div class="probe-fields">' + PROBE_PANEL_COMMON.map(function(f) {
      return probeFieldHtml(f, s.common[f[0]], v.errors['common.' + f[0]], 'common.');
    }).join('') + '</div></details>';
  if (v.ok) {
    var plan = probePlan(s.tab, v.common, v.tab);
    html += '<details class="probe-gcode"' + (gcodeOpen ? ' open' : '') + '><summary>' + probeT('gcode') + '</summary><pre>' + probeEsc(probeSummaryLines(plan).join('\n')) + '</pre></details>';
  } else {
    html += '<div class="probe-fill">' + probeT('fillFirst') + '</div>';
  }
  html += '<div class="probe-more" id="probePanelMore">' + probeT('moreFields') + '</div>';
  el.innerHTML = html;
  probeScrollHint();
  // always in sight, under the scrolling fields: the touch check, Mulai, the result
  html = '<div class="probe-touch"><span class="pin-ind pin-off" id="probePanelChip">PROBE</span> <span id="probePanelChipText" class="probe-hint">' + probeT('touchFirst') + '</span>' +
    '<button type="button" class="button success probe-start" id="probePanelStart" disabled><span class="fas fa-play"></span> ' + probeT('start') + '</button>' +
    '<button type="button" class="button alert probe-stop" id="probePanelStop" style="display: none;"><span class="fas fa-stop"></span> ' + probeT('stop') + '</button></div>';
  html += '<div class="probe-status" id="probePanelStatus">' + probePanel.lastResult + '</div>';
  var foot = document.getElementById('probePanelFoot');
  if (foot) foot.innerHTML = html;
  probePanelUpdate(typeof laststatus !== 'undefined' ? laststatus : null);
}

// ---- events ----

function probePanelSet(path, value) {
  var s = probePanelLoad();
  if (path.indexOf('common.') === 0) s.common[path.substr(7)] = value;
  else s[s.tab][path] = value;
  probePanelSave(s);
}

function probePanelSelectTab(tab) {
  if (probePanel.runner && probePanel.runner.state === 'running') return;
  var s = probePanelLoad();
  s.tab = tab;
  probePanelSave(s);
  probePanel.touched = false;
  probePanel.lastResult = '';
  probePreviewClear();
  probePanelRender();
}

// The ribbon Probe button, the DRO menu, the Wizard menu: show and highlight it
function probePanelOpen(tab) {
  if (tab && PROBE_TABS.indexOf(tab) !== -1) probePanelSelectTab(tab);
  if (typeof manualcontrolPanel === 'function' && !$('#manualControlPanel').is(':visible')) $('#controlTab').click();
  var el = document.getElementById('probePanel');
  if (!el) return;
  if (el.scrollIntoView) el.scrollIntoView({ block: 'nearest' });
  $(el).removeClass('probe-flash');
  setTimeout(function() {
    $(el).addClass('probe-flash');
  }, 10);
  setTimeout(function() {
    $(el).removeClass('probe-flash');
  }, 1600);
}

function probeMachinePos(st) {
  var p = st.machine.position;
  return { x: p.work.x + p.offset.x, y: p.work.y + p.offset.y, z: p.work.z + p.offset.z };
}

function probePanelReady(st) {
  return !!(st && st.comms && st.comms.connectionStatus === 2 && /^Idle/.test(String(st.comms.runStatus || '')));
}

// every status: the touch chip, Mulai, the running step's end conditions
function probePanelUpdate(st) {
  probePanelBindSocket(); // a status came: the socket exists
  var running = !!(probePanel.runner && probePanel.runner.state === 'running');
  if (probePanel.runner) probePanel.runner.onStatus(st);
  var inputs = (st && st.machine && st.machine.inputs) || [];
  var on = inputs.indexOf('P') !== -1;
  if (on && !running) probePanel.touched = true;
  var cls = inputs.indexOf('O') !== -1 ? 'pin-nocable' : on ? 'pin-probe' : probePanel.touched ? 'pin-on-ok' : 'pin-off';
  $('#probePanelChip').attr('class', 'pin-ind ' + cls);
  if (!running) {
    $('#probePanelChipText').text(inputs.indexOf('O') !== -1 ? probeT('noCable') : probePanel.touched ? (on ? probeT('releaseNow') : probeT('touchedOk')) : probeT('touchFirst'));
  }
  var v = probePanelValidate(probePanelLoad());
  var can = v.ok && probePanel.touched && !on && !running && probePanelReady(st);
  $('#probePanelStart').prop('disabled', !can).toggle(!running);
  $('#probePanelStop').toggle(running);
  $('#probeTabs .probe-tab').prop('disabled', running);
}

// After-bench 3: fields hidden below the scrolling area -> a shadow and
// "↓ isian lain" at its bottom (sticky); off at the end of the list
function probeScrollHint() {
  var el = document.getElementById('probePanelBody');
  if (!el) return;
  $(el).toggleClass('probe-more-on', el.scrollHeight - el.scrollTop - el.clientHeight > 4);
}

function probePanelBind() {
  if (probePanel.bound) return;
  probePanel.bound = true;
  var panel = $('#probePanel');
  $('#probePanelBody').on('scroll', probeScrollHint);
  panel.on('click', '#probePanelMore', function() {
    var el = document.getElementById('probePanelBody');
    if (el) el.scrollTop += Math.round(el.clientHeight * 0.7);
  });
  panel.on('click', '.probe-tab', function() {
    probePanelSelectTab($(this).attr('data-tab'));
  });
  panel.on('click', '.probe-seg-btn', function() {
    var field = $(this).closest('.probe-seg').attr('data-field');
    var val = $(this).attr('data-value');
    probePanelSet(field, field === 'passes' ? parseInt(val, 10) : val);
    probePanelRender();
  });
  panel.on('change', '.probe-in', function() {
    probePanelSet($(this).attr('data-field'), String($(this).val()).trim());
    probePanelRender();
  });
  panel.on('input', '.probe-in', function() {
    // keep typing in place: store, refresh Mulai, redraw on change/blur
    probePanelSet($(this).attr('data-field'), String($(this).val()).trim());
    probePanelUpdate(typeof laststatus !== 'undefined' ? laststatus : null);
  });
  panel.on('click', '#probePanelStart', probePanelStart);
  panel.on('click', '#probePanelStop', function() {
    if (probePanel.runner) probePanel.runner.abort();
    socket.emit('stop', { stop: true, jog: false, abort: false, source: 'Hentikan (panel Probe)' });
  });
  probePanelBindSocket();
}

// Bench 2.1.0 (29 Nov): the panel's ready handler runs before websocket.js
// has created "socket" - the listeners were skipped and never added later,
// so the runner never heard a [PRB:] or a step's end ("tahap 1 dari 2"
// forever). Bound whenever a socket exists, once per socket object.
function probePanelBindSocket() {
  if (typeof socket === 'undefined' || !socket || probePanel.boundSocket === socket) return;
  probePanel.boundSocket = socket;
  socket.on('prbResult', function(p) {
    if (probePanel.runner) probePanel.runner.onPrb(p);
  });
  socket.on('jobComplete', function(d) {
    // a probe step is a short job without a start time (runJob isJob:false)
    if (probePanel.runner && d && d.completed && !d.failed && !d.jobStartTime) probePanel.runner.onJobComplete();
  });
}

// ---- running ----

function probeDirText(d) {
  var dir = d.axis + (d.sign > 0 ? '+' : '−');
  return probeT(d.kind === 'probe' ? 'moveProbe' : 'moveGuard', { dir: dir, mm: probeShowNum(probeNum(d.max)) });
}

function probePanelStart() {
  var s = probePanelLoad();
  var v = probePanelValidate(s);
  var st = typeof laststatus !== 'undefined' ? laststatus : null;
  if (!v.ok || !probePanelReady(st)) {
    if (typeof printLog === 'function') printLog(probeT('notIdle'));
    return;
  }
  var plan = probePlan(s.tab, v.common, v.tab);
  if (s.tab === 'z') {
    probePanelRun(plan);
    return;
  }
  probePreviewShow(plan, st);
  Metro.dialog.create({
    title: '<span class="fas fa-podcast fa-rotate-180"></span> ' + probeT('confirmTitle'),
    content: '<div class="probe-confirm"><p>' + probeT('confirmMoves') + '</p><ol>' + plan.dirs.map(function(d) {
      return '<li>' + probeDirText(d) + '</li>';
    }).join('') + '</ol><p class="probe-hint">' + probeT('confirmPreview') + '</p></div>',
    clsDialog: 'probe-confirm-dialog',
    removeOnClose: true,
    // Batal, Esc or the dialog closing any other way: the planned path goes
    // too - it stays only while the probe it shows is running
    onClose: function() {
      if (!probePanel.runner || probePanel.runner.state !== 'running') probePreviewClear();
    },
    actions: [{
      caption: probeT('confirmOk'),
      cls: 'js-dialog-close success',
      onclick: function() {
        probePanelRun(plan);
      }
    }, {
      caption: probeT('cancel'),
      cls: 'js-dialog-close',
      onclick: function() {
        probePreviewClear();
      }
    }]
  });
}

function probePanelRun(plan) {
  probePanelBind();
  probePanelBindSocket();
  probePanel.lastResult = '';
  $('#probePanelStatus').html('');
  probePanel.runner = new ProbeRunner(plan, {
    send: function(lines) {
      socket.emit('runJob', { data: lines.join('\n'), isJob: false, completedMsg: '' });
    },
    probeInputs: function() {
      return (laststatus && laststatus.machine && laststatus.machine.inputs) || [];
    },
    position: function() {
      return probeMachinePos(laststatus);
    },
    now: function() {
      return Date.now();
    },
    progress: function(i, n, step) {
      $('#probePanelStatus').html(probeT('running', { i: Math.min(i + 1, n + 1), n: n + 1 }));
      $('#probePanelChipText').text(probeT(step && step.label === 'release' ? 'waitRelease' : 'runningHint'));
    },
    done: function(r) {
      probePanel.touched = false;
      probePreviewClear();
      var axes = r.zero.replace(/^G10 L20 P0 /, '').replace(/(-?[\d.]+)/g, '').split(' ').join(' ');
      var msg = probeT('done', { axes: axes });
      if (r.center) msg += '<br>' + probeT('doneCenter', { x: probeShowNum(probeNum(r.center.x)), y: probeShowNum(probeNum(r.center.y)) });
      probePanel.lastResult = '<span class="probe-ok">' + msg + '</span>';
      $('#probePanelStatus').html(probePanel.lastResult);
      if (typeof printLog === 'function') printLog('[ PROBE ] ' + msg.replace(/<br>/g, ' - ') + ' (' + r.zero + ')');
      probePanelUpdate(laststatus);
      if (typeof recoveryProbeDone === 'function') recoveryProbeDone(plan.tab); // Pemulihan 2b: a step done
    },
    fail: function(reason, info) {
      probePanel.touched = false;
      probePreviewClear();
      // stopped on purpose (Hentikan - the panel's or the ribbon's): said as
      // such, no "Probe gagal" dialog (bench E5.3)
      var stopped = reason === 'stopped';
      probePanel.lastResult = '<span class="probe-bad">' + probeT(stopped ? 'stoppedShort' : 'failShort') + '</span>';
      $('#probePanelStatus').html(probePanel.lastResult);
      if (typeof printLog === 'function') printLog('[ PROBE ] ' + probeT(stopped ? 'stoppedShort' : 'failShort'));
      if (!stopped) probePanelFailDialog(reason, info, plan);
      probePanelUpdate(laststatus);
    }
  });
  probePanel.runner.start();
  probePanelUpdate(laststatus);
}

function probePanelFailDialog(reason, info, plan) {
  var vars = { axis: info.axis || '', alarm: info.alarm ? String(info.alarm).split(' ')[0] : '', mm: probeShowNum(probeNum(plan.common.maxDist)) };
  var alarm = reason === 'alarm' || reason === 'noContact';
  Metro.dialog.create({
    title: '<span class="fas fa-exclamation-triangle fg-red"></span> ' + probeT('failTitle'),
    content: '<div class="probe-fail"><p>' + probeT('fail.' + reason, vars) + '</p><p><b>' + probeT('zeroUnchanged') + '</b></p></div>',
    clsDialog: 'probe-fail-dialog',
    removeOnClose: true,
    actions: (alarm ? [{
      caption: probeT('unlock'),
      cls: 'js-dialog-close warning',
      onclick: function() {
        socket.emit('clearAlarm', 2);
      }
    }] : []).concat([{
      caption: probeT('close'),
      cls: 'js-dialog-close'
    }])
  });
}

// ---- the planned path in the 3D View (viewer.js: THREE, workspace) ----

function probePreviewClear() {
  if (probePanel.preview && typeof workspace !== 'undefined' && workspace && workspace.remove) workspace.remove(probePanel.preview);
  probePanel.preview = null;
}

function probePreviewShow(plan, st) {
  probePreviewClear();
  if (typeof THREE === 'undefined' || typeof workspace === 'undefined' || !workspace || !workspace.add || !st) return;
  var w = st.machine.position.work;
  var g = new THREE.Group();
  g.name = 'Probe Preview';
  var mat = {
    move: new THREE.LineBasicMaterial({ color: 0xfa6800 }),
    probe: new THREE.LineBasicMaterial({ color: 0xf5c400 })
  };
  probePreviewPath(plan).forEach(function(sg) {
    var geo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(w.x + sg.from.x, w.y + sg.from.y, w.z + sg.from.z),
      new THREE.Vector3(w.x + sg.to.x, w.y + sg.to.y, w.z + sg.to.z)
    ]);
    g.add(new THREE.Line(geo, sg.probe ? mat.probe : mat.move));
  });
  workspace.add(g);
  probePanel.preview = g;
}

// ---- layout: the right column down to the bottom of the work area ----
// Around the C5 zoom (layout.js fitControlColumns): probePanelFit() lets the
// right column take its natural height (the panel at its CSS minimum) so the
// zoom is worked out from the controls; probePanelFill(z) then makes it as
// high as the work area - the open tab (Probe / Mesin / Tool) takes the rest
// and scrolls inside.
function probePanelFit() {
  var colB = document.getElementById('c5colB');
  if (colB) colB.style.height = '200px'; // short while the zoom is measured - the form's length never shrinks the controls
}

function probePanelFill(z) {
  var colB = document.getElementById('c5colB');
  var main = document.getElementById('c5main');
  if (!colB || !main) return;
  z = z > 0 ? z : 1;
  var room = main.getBoundingClientRect().bottom - 12 - colB.getBoundingClientRect().top; // screen px (zoomed)
  colB.style.height = Math.floor(Math.max(200, room / z)) + 'px';
  var panel = document.getElementById('probePanel');
  if (panel && panel.offsetHeight > 0) {
    var h = panel.offsetHeight;
    $(panel).toggleClass('probe-compact', h < 300).toggleClass('probe-tiny', h < 240);
  }
  probeScrollHint();
}

if (typeof $ === 'function' && typeof document !== 'undefined') {
  $(function() {
    if (!document.getElementById('probePanel')) return;
    probePanelBind();
    probePanelRender();
  });
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { PROBE_PANEL_FIELDS: PROBE_PANEL_FIELDS, PROBE_PANEL_COMMON: PROBE_PANEL_COMMON };
}
