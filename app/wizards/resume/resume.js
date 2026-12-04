// Courtesy of https://github.com/rlwoodjr/Basic-SENDER/commit/01f991b7b5171e5e60db59f6cbcba6a286794911#diff-e11dedd96127264342c2b083f0eeaa2e632fd0f9374c13aea861915577f949e8R602
// as per https://github.com/OpenBuilds/OpenBuilds-CONTROL/issues/96#issuecomment-1420150128
// Thanks @rlwoodjr

// P9: the suggested start line used to come from localStorage.gcodeLineNumber
// (a browser-side queue index that drifted from the real line and was never
// cleared). It now comes from the SERVER, which persists a true source line
// number to disk (see jobRecovery.js / job-recovery.json in userData), so it
// survives an app restart and a crash.

// Everything from the server is untrusted text (the file name in particular
// originates from a client-supplied form field) and this renderer runs with
// nodeIntegration, so nothing may be interpolated into HTML unescaped.
// NOTE: despite the name this is the app's shared HTML escaper - it is also
// used by wizards/jobstats/jobstats.js (showJobLog). Keep it defined, and
// resume.js loaded on the desktop page, or the job history dialog breaks.
function recoveryEscapeHtml(value) {
  return String(value).replace(/[&<>"']/g, function(ch) {
    return {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    } [ch];
  });
}

// ---- "Start from Line" (ribbon button; formerly "Recover Job") ----------------
// The ribbon button ALWAYS opens the "Lanjutkan dari Baris" / "Start from Line" dialog -
// the same one the GCODE Editor's right-click opens - as long as a G-code program is
// loaded in the editor. It never opens the file picker. What differs is only the
// pre-fill of the start line:
//   - a saved job (stop / crash record) for the LOADED file: saved line - 10;
//   - no saved job, or one that belongs to another file: the line the user is at in
//     the editor (else 1) - the user chooses. (A saved job of another file is not used,
//     and the dialog says so.)
// With no program loaded at all the button only says "open a G-code file first".
var RECOVERY_DEFAULT_REWIND = 10; // lines before the stopped line to suggest starting at

// How many lines to step back from where the job stopped. 10 by default; it can
// be changed without touching the code: localStorage.setItem('recoveryRewindLines', '25')
// in the developer console (whole number 0-1000; anything else falls back to 10).
function recoveryRewindLines() {
  try {
    var v = window.localStorage.getItem('recoveryRewindLines');
    if (v !== null && /^\d{1,4}$/.test(String(v).trim()) && parseInt(v, 10) <= 1000) {
      return parseInt(v, 10);
    }
  } catch (e) {}
  return RECOVERY_DEFAULT_REWIND;
}

// "ok" from the controller only means a line went into its planner, not that it
// finished moving, so the line the job "stopped at" can be ahead of the tool:
// suggest starting a few lines earlier.
function recoverySuggestedLine(stoppedLine) {
  return Math.max(1, parseInt(stoppedLine, 10) - recoveryRewindLines());
}

// The info text of both offers (banner and modal): where it stopped, which file,
// and from which line it will resume.
function recoveryOfferInfoHtml(info) {
  var resume = parseInt(info.resumeLine, 10);
  var start = recoverySuggestedLine(resume);
  var html = 'Pekerjaan terhenti di baris <b>' + resume + '</b>';
  if (info.totalLines > 0) {
    html += ' dari <b>' + parseInt(info.totalLines, 10) + '</b> total baris';
  }
  html += '.';
  if (info.fileName) {
    html += '<br>File: <b>' + recoveryEscapeHtml(info.fileName) + '</b>';
  }
  html += '<br>Disarankan mulai sekitar baris <b>' + start + '</b> setelah Home dan Set Zero ulang.';
  return html;
}

// The automatic notifications (banner, app-start modal) are INFORMATION ONLY. They
// appear on their own, at a moment the user did not choose, so they must not be
// able to start anything: the way on is the ribbon "Start from Line" button (or the
// editor's right-click), which the user presses deliberately. Closing the reconnect
// banner never deletes the saved data; closing the app-start modal does (see below).
// The app-start MODAL's hint differs from the banner's: closing the modal DISCARDS the saved data
// (it would otherwise come back at every app start), closing the reconnect banner does not.
var RECOVERY_MODAL_HINT = 'Menutup ini menghapus data pekerjaan tersimpan (tidak diingatkan lagi); Start from Line tetap bisa dipakai manual. / Closing this discards the saved job data (no more reminders); Start from Line still works manually.';
var RECOVERY_NOTICE_HINT = 'Untuk melanjutkan: tombol Start from Line di ribbon. Menutup ini tidak menghapus data. / To resume: use the ribbon Start from Line button. Closing this keeps the data.';

// Is there a program in the editor to start from?
function recoveryEditorHasProgram() {
  return typeof editor !== 'undefined' && recoveryProgramText().trim().length > 0;
}

// The line the user is at in the editor: the cursor line once they clicked into
// the text, otherwise the top visible line (they only scrolled); 1 when neither is known.
function recoveryEditorLine() {
  try {
    var row = editor.getSelectionRange().start.row; // 0-based
    if (row > 0) return row + 1;
    if (typeof editor.getFirstVisibleRow === 'function') {
      var top = editor.getFirstVisibleRow();
      if (top > 0) return top + 1;
    }
  } catch (e) {}
  return 1;
}

// Only when NO program is loaded at all. savedName: the file of a saved job, if there is one.
function showRecoveryNoFile(savedName) {
  Metro.dialog.create({
    title: "<i class='fas fa-fw fa-route'></i> Buka file G-code dulu" +
      "<div class='recovery-title-en'>Open a G-code file first</div>",
    content: '<p>Belum ada file G-code di editor. Buka file G-code dulu, lalu klik Start from Line lagi.</p>' +
      (savedName ? '<p class="text-small">Ada data pekerjaan tersimpan untuk file: <b>' + recoveryEscapeHtml(savedName) + '</b>.</p>' : ''),
    clsDialog: 'dark',
    actions: [{
      caption: "Tutup / Close",
      cls: "js-dialog-close",
      onclick: function() {}
    }]
  });
}

// Ribbon button / File menu: ask the server for a saved job; with one, recover it,
// without one (or when the server does not answer) start from any line.
function recoverCrashedJob() {
  if (typeof socket === 'undefined' || !socket) {
    recoverJob(null);
    return;
  }
  var answered = false;
  // If the server can't answer (disconnected) don't leave the user with a dead button.
  var fallback = setTimeout(function() {
    if (!answered) {
      answered = true;
      recoverJob(null);
    }
  }, 2000);
  socket.emit('getRecoveryInfo', function(info) {
    if (answered) return;
    answered = true;
    clearTimeout(fallback);
    recoverJob(info);
  });
}

// Scroll the editor to a line. It NEVER changes the visible tab or takes keyboard focus:
// the user may be watching the 3D View (see recoveryShow3DView).
function recoveryShowLine(line) {
  editor.gotoLine(Math.min(line, editor.session.getLength()));
}

// Does the saved job belong to the file that is loaded? (a record without a name always does)
function recoveryRecordMatchesFile(info) {
  return !info.fileName || (typeof loadedFileName !== 'undefined' && loadedFileName === info.fileName);
}

// Open the "Lanjutkan dari Baris" dialog for a job that stopped at line X.
function recoveryStartAt(stoppedLine) {
  showStartFromLine(stoppedLine, 'recovery');
}

// The ribbon button. info: the saved job, or nothing. The dialog ALWAYS opens when a
// program is loaded; the record only decides the pre-fill.
function recoverJob(info) {
  var usable = !!info && Number.isInteger(info.resumeLine) && info.resumeLine >= 1;
  if (!recoveryEditorHasProgram()) {
    showRecoveryNoFile(usable ? info.fileName : '');
    return;
  }
  if (usable && recoveryRecordMatchesFile(info)) {
    recoveryStartAt(recoveryStoppedLine(info)); // pre-filled from the saved job (N as the panel shows it)
    return;
  }
  // no saved job, or one that belongs to another file: the user chooses the line
  showStartFromLine(1, 'manual');
}

// Offered by the server when a client connects and an unfinished job is on
// record. One dialog at a time - a machine reconnect or a reload can deliver
// the same offer again while it is still on screen.
var recoveryOfferOpen = false;

function showRecoveryOffer(info) {
  if (recoveryOfferOpen) return;
  if (!info || !Number.isInteger(info.resumeLine) || info.resumeLine < 1) return;
  // Bench 2.1.0 B10: a job stopped on purpose (Hentikan Job) is not "unfinished
  // work found" - like the banner, only RECOVERY_AUTO_OFFER_STATES; the record
  // stays for Start from Line
  if (RECOVERY_AUTO_OFFER_STATES.indexOf(info.state) === -1) return;

  // The splash screen (z-index 2000) covers the page for the first ~2s; don't
  // create a modal underneath it. Poll until it is gone.
  var tries = 0;
  (function whenReady() {
    if ($('#splash').is(':visible') && tries++ < 40) {
      setTimeout(whenReady, 300);
      return;
    }
    if (recoveryOfferOpen) return;
    recoveryMarkOffered(info); // the auto-offer on reconnect must not repeat this one
    // Usulan UI 2: once per note (also across app starts); closing it KEEPS the
    // note - the Pemulihan button stays lit as the reminder.
    if (recoveryShownBefore(info)) return;
    recoveryRememberShown(info);
    showRecoveryPanel(info);
  })();
}

// ---- Usulan UI 2: the Pemulihan button and its panel ------------------------
// The note lives on the server (jobRecovery.js, job-recovery-note.json): it is
// gone only after "Hapus catatan" or when a job of the same file completes.
var recoveryNote = null;

function recoveryNoteUsable(n) {
  return !!n && Number.isInteger(n.resumeLine) && n.resumeLine >= 1;
}

// The tab bar button: dim without a note; orange with a dot for an unfinished
// job (interrupted / crash...). A job stopped on purpose is listed, not lit.
function recoveryNoteSet(note) {
  recoveryNote = recoveryNoteUsable(note) ? note : null;
  var lit = !!recoveryNote && RECOVERY_AUTO_OFFER_STATES.indexOf(recoveryNote.state) !== -1;
  $('#recoveryTabBtn').toggleClass('recovery-on', lit).toggleClass('recovery-has', !!recoveryNote);
}

function recoveryShownBefore(info) {
  try {
    return window.localStorage.getItem('recoveryShown') === recoveryOfferKey(info);
  } catch (e) {
    return false;
  }
}

function recoveryRememberShown(info) {
  try {
    window.localStorage.setItem('recoveryShown', recoveryOfferKey(info));
  } catch (e) {}
}

function recoveryCauseText(cause) {
  return t('ui:recovery.cause.' + (['crash', 'disconnect', 'alarm', 'reset', 'error', 'quit', 'stopped'].indexOf(cause) !== -1 ? cause : 'unknown'));
}

function recoveryWhen(ms) {
  if (!(ms > 0)) return '-';
  try {
    return new Date(ms).toLocaleString(typeof i18nLang !== 'undefined' && i18nLang === 'en' ? 'en-GB' : 'id-ID');
  } catch (e) {
    return String(new Date(ms));
  }
}

function recoveryPosText(p) {
  if (!p) return t('ui:recovery.posUnknown');
  return 'X ' + Number(p.x).toFixed(3) + '   Y ' + Number(p.y).toFixed(3) + '   Z ' + Number(p.z).toFixed(3);
}

// Pemulihan 2d: K for the panel - by path length when the note's file is in the
// editor (the same as the Start from Line dialog), else the line-count estimate
function recoveryKFor(n) {
  return recoveryKInfo(n).k;
}

// bench Des 2026 (8): K and why, from the SAME N the panel shows ("terhenti di
// baris N" = the last line the controller answered)
function recoveryKInfo(n) {
  var stopped = recoveryStoppedLine(n);
  if (recoveryEditorIsNote(n) && typeof recoveryRewindByDistance === 'function') {
    var lines = recoveryProgramText().split('\n');
    var mm = recoveryDefaultRewindMm();
    if (stopped <= lines.length) {
      var r = recoveryRewindByDistance(lines, stopped, mm);
      if (r.mm > 0 || mm === 0) return { k: r.line, why: recoveryRewindReason(r, stopped) };
    }
  }
  var k = recoverySuggestedLine(stopped);
  return { k: k, why: t('ui:recovery.rewindEstimate', { n: stopped, b: stopped - k }) };
}

// "terhenti di baris N dari M": N = the last line the controller acknowledged
function recoveryStoppedLine(n) {
  return n.ackedLine > 0 ? n.ackedLine : n.resumeLine;
}

// the facts of a note, [label, value] (the panel and "Salin info" use the same)
function recoveryFacts(n) {
  var of = n.totalLines > 0 ? t('ui:recovery.lineOf', { n: recoveryStoppedLine(n), m: n.totalLines }) : String(recoveryStoppedLine(n));
  var fm = recoveryFileModals(n);
  var rows = [
    [t('ui:recovery.source'), recoverySourceText(n)],
    [t('ui:recovery.when'), recoveryWhen(n.savedAt)],
    [t('ui:recovery.cause.label'), recoveryCauseText(n.cause)],
    [t('ui:recovery.stoppedAt'), of],
    [t('ui:recovery.startAt'), String(recoveryKFor(n))],
    [t('ui:recovery.startWhy'), recoveryKInfo(n).why],
    [t('ui:recovery.pos'), recoveryPosText(n.workPos)],
    [t('ui:recovery.wcs'), fm && fm.wcs ? fm.wcs : (n.modals && n.modals.wcs ? n.modals.wcs : '-')],
    // bench Des 2026 (2): the program's modal state AT line N (read from the
    // G-code) - not the controller's $G, which was taken before the job
    [t('ui:recovery.modalsAt', { n: recoveryStoppedLine(n) }), fm ? recoveryModalsText(fm) : t('ui:recovery.modalsUnknown')]
  ];
  if (n.copy === 'too-big') rows.push([t('ui:recovery.copyLabel'), t('ui:recovery.copyTooBig')]);
  return rows;
}

// bench Des 2026 (1): where the job came from - "Editor G-code", "LightBurn",
// or the file name
function recoverySourceText(n) {
  if (n.source === 'editor') return t('ui:recovery.sourceEditor');
  if (n.source === 'api') {
    var label = n.sourceLabel || 'API';
    return n.fileName ? label + ' (' + n.fileName + ')' : label;
  }
  return n.fileName || '-';
}

// Is the program in the editor the note's own? Its name, and - when the note
// has a copy - its length too (an editor job has no name to tell it apart)
function recoveryEditorIsNote(n) {
  if (!recoveryEditorHasProgram() || typeof loadedFileName === 'undefined' || loadedFileName !== n.fileName) return false;
  return !(n.copy === 'saved' && n.copyChars > 0) || recoveryProgramText().length === n.copyChars;
}

// bench Des 2026 (2): the modal state at line N - from the server (it read the
// job's copy), else from the program in the editor (the same reading as the
// start sequence 2e, recoveryModalState), else null
function recoveryFileModals(n) {
  if (n.fileModals) return n.fileModals;
  if (!recoveryEditorIsNote(n)) return null;
  var st = recoveryModalState(recoveryProgramText().split('\n'), recoveryStoppedLine(n) + 1);
  var cool = (st.mist ? 'M7' : '') + (st.mist && st.flood ? ' ' : '') + (st.flood ? 'M8' : '');
  var m = {
    wcs: st.wcs, units: st.units, dist: null, plane: st.plane,
    spindle: st.spindleM !== null ? 'M' + st.spindleM : null, coolant: cool || null,
    F: st.f !== null ? parseFloat(st.f) : null, S: st.spindleS !== null ? parseFloat(st.spindleS) : null,
    T: st.tool ? parseInt(st.tool.slice(1), 10) : null
  };
  for (var k in m) {
    if (m[k] !== null) return m;
  }
  return null;
}

// 2a: "G21 G90 G17 F800 S12000 M3 M8 T1" - the controller's last $G
function recoveryModalsText(m) {
  if (!m) return t('ui:recovery.posUnknown');
  var w = [m.units, m.dist, m.plane, m.F !== null && m.F !== undefined ? 'F' + m.F : '', m.S !== null && m.S !== undefined ? 'S' + m.S : '', m.spindle, m.coolant, m.T !== null && m.T !== undefined ? 'T' + m.T : ''];
  return w.filter(function(x) { return !!x; }).join(' ') || '-';
}

function recoveryInfoText(n) {
  var lines = [t('ui:recovery.title')].concat(recoveryFacts(n).map(function(f) {
    return f[0] + ': ' + f[1];
  }));
  if (n.filePath) lines.push(n.filePath);
  lines.push(t('ui:recovery.homeFirst'));
  return lines.join('\n');
}

var recoveryPanelOpen = false;

// ---- Pemulihan 2b: the way back depends on the machine ($22) ----
// Homing on:  1 Homing -> 2 (optional) Probe Z -> 3 Lanjut
// Homing off: 1 Probe XYZ again at the same corner -> 2 Lanjut (without
//             homing the zero is lost after a power cut)
// Each step has its own button and a tick once done; Lanjut opens once the
// required step is done - or after "Saya sudah set nol sendiri" (asked).
var recoveryFlow = { key: '', probedZ: false, probedXYZ: false, wait: '' };

function recoveryHomingOn() {
  var v = typeof grblParams !== 'undefined' && grblParams ? parseInt(grblParams.$22, 10) : NaN;
  return isFinite(v) && (v & 1) === 1;
}

function recoveryHomedNow() {
  return typeof laststatus !== 'undefined' && !!laststatus && !!laststatus.machine && !!laststatus.machine.modals && laststatus.machine.modals.homedOk === true;
}

function recoveryFlowFor(n) {
  var key = recoveryOfferKey(n);
  if (recoveryFlow.key !== key) {
    recoveryFlow = { key: key, probedZ: false, probedXYZ: false, probedCenter: false, zeroX: false, zeroY: false, zeroZ: false, selfZero: false, wait: '' };
  }
  return recoveryFlow;
}

// [{ id, label, button, required, done }]
function recoverySteps(n) {
  var f = recoveryFlowFor(n);
  if (recoveryHomingOn()) {
    return [
      { id: 'home', label: t('ui:recovery.stepHome'), button: t('ui:recovery.doHome'), required: true, done: recoveryHomedNow() },
      { id: 'probeZ', label: t('ui:recovery.stepProbeZ'), button: t('ui:recovery.doProbeZ'), required: false, done: f.probedZ }
    ];
  }
  // bench penutup Des 2026 (5): without homing X, Y AND Z lost their reference -
  // set all three again at the job's zero, the way that fits where it was:
  // XYZ Pojok / Probe Tengah + Probe Z / Set Zero X/Y by hand (jog to the old
  // point) + Probe Z - or "Saya sudah set nol sendiri" (asked first, 9)
  var z = f.probedZ || f.zeroZ;
  var ways = recoveryZeroWays(f);
  var done = ways.some(function(w) { return w.done; }) || f.selfZero;
  var by = f.selfZero && !ways.some(function(w) { return w.done; }) ? ' <small>(' + t('ui:recovery.selfZeroDone') + ')</small>' : '';
  return [{ id: 'zero', label: t('ui:recovery.stepZeroAll') + by, required: true, done: done, selfZero: true, ways: ways, zDone: z }];
}

// the three ways back to the job's zero (no homing) and how far each one is
function recoveryZeroWays(f) {
  var z = f.probedZ || f.zeroZ;
  return [
    { id: 'corner', label: t('ui:recovery.wayCorner'), done: f.probedXYZ, parts: [{ step: 'probeXYZ', label: t('ui:recovery.doWayCorner'), done: f.probedXYZ }] },
    { id: 'center', label: t('ui:recovery.wayCenter'), done: f.probedCenter && z, parts: [{ step: 'probeCenter', label: t('ui:recovery.doProbeCenter'), done: f.probedCenter }, { step: 'probeZ', label: t('ui:recovery.doProbeZShort'), done: z }] },
    { id: 'manual', label: t('ui:recovery.wayManual'), done: f.zeroX && f.zeroY && z, parts: [{ step: 'manualXY', label: t('ui:recovery.doManualXY'), done: f.zeroX && f.zeroY }, { step: 'probeZ', label: t('ui:recovery.doProbeZShort'), done: z }] }
  ];
}

// the zero changed (websocket.js wcsChanged): Set Zero / G10 / G92 by hand
// count for the manual way; the panel comes back once X and Y are both set
function recoveryZeroChanged(e) {
  if (!e || !recoveryNote || recoveryFlow.key !== recoveryOfferKey(recoveryNote)) return;
  if (['setzero', 'g10', 'g92'].indexOf(e.source) === -1) return;
  var axes = e.axes && e.axes.length ? e.axes : ['X', 'Y', 'Z'];
  if (axes.indexOf('X') !== -1) recoveryFlow.zeroX = true;
  if (axes.indexOf('Y') !== -1) recoveryFlow.zeroY = true;
  if (axes.indexOf('Z') !== -1) recoveryFlow.zeroZ = true;
  if (recoveryFlow.wait === 'manualXY' && recoveryFlow.zeroX && recoveryFlow.zeroY) {
    recoveryFlow.wait = '';
    setTimeout(function() { showRecoveryPanel(); }, 600);
  }
}

function recoveryReady(n) {
  return recoverySteps(n).every(function(st) {
    return st.done || !st.required;
  });
}

function recoveryStepsHtml(n) {
  var steps = recoverySteps(n);
  var html = '<div class="recovery-steps"><div class="recovery-steps-h">' + t(recoveryHomingOn() ? 'ui:recovery.flowHoming' : 'ui:recovery.flowNoHoming') + '</div>';
  if (!recoveryHomingOn()) html += '<p class="recovery-why">' + t('ui:recovery.noHomingWhy') + '</p>';
  steps.forEach(function(st, i) {
    if (st.ways) {
      // bench penutup Des 2026 (5): one step, a choice of ways
      html += '<div class="recovery-step' + (st.done ? ' done' : '') + '"><span class="recovery-step-n">' + (st.done ? '✓' : i + 1) + '</span> ' +
        '<span class="recovery-step-l">' + st.label + '</span></div><div class="recovery-ways">';
      st.ways.forEach(function(w) {
        html += '<div class="recovery-way' + (w.done ? ' done' : '') + '" data-way="' + w.id + '"><span class="recovery-way-l">' + (w.done ? '✓ ' : '') + w.label + '</span>' +
          w.parts.map(function(p) {
            return '<button type="button" class="button small recovery-step-btn' + (p.done ? ' recovery-part-done' : '') + '" data-step="' + p.step + '">' + (p.done ? '✓ ' : '') + p.label + '</button>';
          }).join('') + '</div>';
      });
      if (!st.done) html += '<div class="recovery-way recovery-way-self"><button type="button" class="button small recovery-self-zero">' + t('ui:recovery.skipYes') + '</button></div>';
      html += '</div>';
      return;
    }
    html += '<div class="recovery-step' + (st.done ? ' done' : '') + '"><span class="recovery-step-n">' + (st.done ? '✓' : i + 1) + '</span> ' +
      '<span class="recovery-step-l">' + st.label + (st.required ? '' : ' <small>(' + t('ui:recovery.optional') + ')</small>') + '</span>' +
      '<button type="button" class="button small recovery-step-btn" data-step="' + st.id + '">' + st.button + '</button>' +
      (st.selfZero && !st.done ? '<button type="button" class="button small recovery-self-zero">' + t('ui:recovery.skipYes') + '</button>' : '') + '</div>';
  });
  html += '<div class="recovery-step recovery-step-go"><span class="recovery-step-n">' + (steps.length + 1) + '</span> <span class="recovery-step-l">' + t('ui:recovery.stepGo', { k: recoveryKFor(n) }) + '</span></div>';
  return html + '</div>';
}

// a step's button: the dialog closes, the user does it, the panel comes back
function recoveryDoStep(id, n) {
  var f = recoveryFlowFor(n);
  if (id === 'home') {
    f.wait = 'home';
    if (typeof home === 'function') home();
    return;
  }
  f.wait = id;
  if (id === 'manualXY') {
    // jog to the old zero and Set Zero X / Y; the panel comes back by itself (recoveryZeroChanged)
    if (typeof Metro !== 'undefined' && Metro.toast && Metro.toast.create) Metro.toast.create(t('ui:recovery.manualXYHint'), null, 8000);
    return;
  }
  if (typeof probePanelOpen === 'function') probePanelOpen(id === 'probeZ' ? 'z' : id === 'probeCenter' ? 'center' : 'xyz');
}

// Pemulihan 2c: the zero now vs the zero the job ran with (wcs-zero.js)
function recoveryZeroHtml(n) {
  if (typeof wcsCompareNote !== 'function') return '';
  if (typeof socket !== 'undefined' && socket) socket.emit('refreshWcs'); // fresh values for the next look
  return wcsCompareNote(n, typeof laststatus !== 'undefined' ? laststatus : null, recoveryHomingOn(), recoveryHomedNow()).html;
}

// the Probe panel finished a probe (probe-panel.js)
function recoveryProbeDone(tab) {
  if (!recoveryNote || recoveryFlow.key !== recoveryOfferKey(recoveryNote)) return;
  if (tab === 'z') recoveryFlow.probedZ = true;
  if (tab === 'xyz') recoveryFlow.probedXYZ = true;
  if (tab === 'center') recoveryFlow.probedCenter = true;
  if (recoveryFlow.wait === 'probeZ' || recoveryFlow.wait === 'probeXYZ' || recoveryFlow.wait === 'probeCenter') {
    recoveryFlow.wait = '';
    setTimeout(function() { showRecoveryPanel(); }, 600);
  }
}

// every status (websocket.js): homing came back done -> the panel again
function recoveryWatchStatus(st) {
  if (recoveryFlow.wait !== 'home' || !st || !st.machine || !st.machine.modals) return;
  if (st.machine.modals.homedOk === true && st.comms && (st.comms.connectionStatus === 1 || st.comms.connectionStatus === 2)) {
    recoveryFlow.wait = '';
    setTimeout(function() { showRecoveryPanel(); }, 300);
  }
}

// bench Des 2026 (9): without homing the zero may also have been set by hand -
// asked first; then the XYZ step counts as done and Lanjut is ready
function recoveryAskSelfZero(n) {
  Metro.dialog.create({
    title: "<i class='fas fa-fw fa-route'></i> " + t('ui:recovery.selfZeroTitle'),
    content: '<p>' + t('ui:recovery.selfZeroAsk') + '</p>',
    clsDialog: 'dark recovery-dialog',
    removeOnClose: true,
    actions: [{
      caption: t('ui:recovery.skipYes'),
      cls: 'js-dialog-close warning',
      onclick: function() {
        recoveryFlowFor(n).selfZero = true;
        setTimeout(function() { showRecoveryPanel(n); }, 300);
      }
    }, { caption: t('ui:recovery.cancel'), cls: 'js-dialog-close' }]
  });
}

// Lanjut: open the file and Start from Line - straight when the steps are
// done, otherwise only after "Saya sudah set nol sendiri"
function recoveryGo(n) {
  if (recoveryReady(n)) {
    recoveryOpenAndStart(n);
    return;
  }
  Metro.dialog.create({
    title: "<i class='fas fa-fw fa-route'></i> " + t('ui:recovery.skipTitle'),
    content: '<p>' + t('ui:recovery.skipAsk') + '</p>',
    clsDialog: 'dark recovery-dialog',
    removeOnClose: true,
    actions: [{
      caption: t('ui:recovery.skipYes'),
      cls: 'js-dialog-close warning',
      onclick: function() {
        recoveryOpenAndStart(n);
      }
    }, { caption: t('ui:recovery.cancel'), cls: 'js-dialog-close' }]
  });
}

// The tab bar button (and the app-start notice). Nothing here moves the
// machine: "Buka file & Mulai dari Baris K" opens the Start from Line dialog,
// which has its own checks and its own start button. Closing keeps the note.
function showRecoveryPanel(info) {
  var n = recoveryNoteUsable(info) ? info : recoveryNote;
  if (recoveryPanelOpen) return;
  if (!n) {
    Metro.dialog.create({
      title: "<i class='fas fa-fw fa-route'></i> " + t('ui:recovery.title'),
      content: '<p>' + t('ui:recovery.none') + '</p>',
      clsDialog: 'dark recovery-dialog',
      removeOnClose: true,
      actions: [{ caption: t('ui:recovery.close'), cls: 'js-dialog-close' }]
    });
    return;
  }
  recoveryPanelOpen = true;
  var k = recoveryKFor(n);
  var rows = recoveryFacts(n).map(function(f, i) {
    return '<tr><th>' + recoveryEscapeHtml(f[0]) + '</th><td' + (i === 4 ? ' class="recovery-k"' : '') + '>' + recoveryEscapeHtml(f[1]) + '</td></tr>';
  }).join('');
  var dlg = Metro.dialog.create({
    title: "<i class='fas fa-fw fa-route'></i> " + t('ui:recovery.title'),
    content: '<table class="recovery-facts">' + rows + '</table>' +
      (n.filePath ? '<div class="recovery-path" title="' + recoveryEscapeHtml(n.filePath) + '">' + recoveryEscapeHtml(n.filePath) + '</div>' : '') +
      recoveryZeroHtml(n) +
      recoveryStepsHtml(n) +
      '<div class="recovery-copied text-small" id="recoveryCopied"></div>',
    clsDialog: 'dark recovery-dialog',
    closeButton: true,
    removeOnClose: true,
    onClose: function() {
      recoveryPanelOpen = false; // the note stays
    },
    actions: [{
      caption: '<span class="fas fa-play"></span> ' + t('ui:recovery.goStart', { k: k }),
      cls: 'js-dialog-close ' + (recoveryReady(n) ? 'warning' : 'recovery-go-later'),
      onclick: function() {
        recoveryGo(n);
      }
    }, {
      caption: '<span class="fas fa-copy"></span> ' + t('ui:recovery.copy'),
      cls: '',
      onclick: function() {
        recoveryCopyInfo(n);
      }
    }, {
      caption: '<span class="fas fa-trash"></span> ' + t('ui:recovery.delete'),
      cls: 'js-dialog-close alert',
      onclick: function() {
        recoveryAskDelete();
      }
    }, {
      caption: t('ui:recovery.close'),
      cls: 'js-dialog-close'
    }]
  });
  $(dlg).on('click', '.recovery-zero-restore', function() {
    if (dlg && typeof Metro !== 'undefined' && Metro.dialog.close) Metro.dialog.close(dlg);
    recoveryPanelOpen = false;
    if (typeof socket !== 'undefined' && socket) socket.emit('wcsRestore', { fromNote: true });
  });
  $(dlg).on('click', '.recovery-self-zero', function() {
    if (dlg && typeof Metro !== 'undefined' && Metro.dialog.close) Metro.dialog.close(dlg);
    recoveryPanelOpen = false;
    recoveryAskSelfZero(n);
  });
  $(dlg).on('click', '.recovery-step-btn', function() {
    var id = $(this).attr('data-step');
    if (dlg && typeof Metro !== 'undefined' && Metro.dialog.close) Metro.dialog.close(dlg);
    recoveryPanelOpen = false;
    recoveryDoStep(id, n);
  });
}

// The file in the editor is the note's: straight to Start from Line (K filled
// in). Otherwise the server opens the note's file from disk (if it is still
// there), then the same dialog.
function recoveryOpenAndStart(n) {
  if (recoveryEditorIsNote(n)) {
    recoveryStartAt(recoveryStoppedLine(n));
    return;
  }
  if (typeof socket === 'undefined' || !socket) return;
  socket.emit('openRecoveryFile', function(r) {
    if (r && r.ok) {
      setTimeout(function() {
        recoveryStartAt(recoveryStoppedLine(n));
      }, 300); // the editor has the file (gcodeupload came first); let the view settle
      return;
    }
    Metro.dialog.create({
      title: "<i class='fas fa-fw fa-route'></i> " + t('ui:recovery.title'),
      content: '<p>' + t(r && r.tooBig ? 'ui:recovery.fileMissingBig' : 'ui:recovery.fileMissing', { k: recoveryKFor(n) }) + '</p>' +
        (r && r.path ? '<div class="recovery-path">' + recoveryEscapeHtml(r.path) + '</div>' : ''),
      clsDialog: 'dark recovery-dialog',
      removeOnClose: true,
      actions: [{ caption: t('ui:recovery.close'), cls: 'js-dialog-close' }]
    });
  });
}

function recoveryCopyInfo(n) {
  var text = recoveryInfoText(n);
  var done = function() {
    $('#recoveryCopied').text(t('ui:recovery.copied'));
  };
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function() {
        recoveryCopyFallback(text);
        done();
      });
      return;
    }
  } catch (e) {}
  recoveryCopyFallback(text);
  done();
}

function recoveryCopyFallback(text) {
  try {
    var ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
  } catch (e) {}
}

function recoveryAskDelete() {
  Metro.dialog.create({
    title: "<i class='fas fa-fw fa-trash'></i> " + t('ui:recovery.deleteTitle'),
    content: '<p>' + t('ui:recovery.deleteAsk') + '</p>',
    clsDialog: 'dark recovery-dialog',
    removeOnClose: true,
    actions: [{
      caption: t('ui:recovery.deleteYes'),
      cls: 'js-dialog-close alert',
      onclick: function() {
        if (typeof socket !== 'undefined' && socket) socket.emit('discardRecovery');
      }
    }, {
      caption: t('ui:recovery.cancel'),
      cls: 'js-dialog-close'
    }]
  });
}

// ---- Offer on controller (re)connect --------------------------------------
// The modal above is for "the app was just opened" (no machine attached yet).
// After a USB drop the app stays open and the controller often keeps draining
// its planner, so the user may still need Stop/jog: here the offer is a
// NON-blocking banner, never a modal. Rules:
//   - only for interrupted / running / completing records. A "stopped" record is
//     kept for tool changes and is recovered manually from the ribbon button;
//   - each record (keyed by savedAt) is offered at most once per app session,
//     counting the modal above, so Connect clicks never repeat it.
var RECOVERY_AUTO_OFFER_STATES = ['interrupted', 'running', 'completing'];
var recoveryOfferedKeys = {};

function recoveryOfferKey(info) {
  return info.savedAt > 0 ? String(info.savedAt) : info.state + ':' + info.resumeLine;
}

function recoveryMarkOffered(info) {
  if (info) recoveryOfferedKeys[recoveryOfferKey(info)] = true;
}

function shouldAutoOfferRecovery(info) {
  if (!info || !Number.isInteger(info.resumeLine) || info.resumeLine < 1) return false;
  if (RECOVERY_AUTO_OFFER_STATES.indexOf(info.state) === -1) return false;
  return !recoveryOfferedKeys[recoveryOfferKey(info)];
}

// Called from showGrbl(true) when a controller has just identified itself.
function offerRecoveryOnReconnect() {
  if (typeof isJogWidget !== 'undefined' && isJogWidget) return;
  if (typeof socket === 'undefined' || !socket) return;
  socket.emit('getRecoveryInfo', function(info) {
    if (!shouldAutoOfferRecovery(info)) return;
    // stay out from under the splash screen (z-index 2000)
    var tries = 0;
    (function whenReady() {
      if ($('#splash').is(':visible') && tries++ < 40) {
        setTimeout(whenReady, 300);
        return;
      }
      if (!shouldAutoOfferRecovery(info)) return; // the modal got there first
      recoveryMarkOffered(info);
      showRecoveryBanner(info);
    })();
  });
}

function dismissRecoveryBanner() {
  $('#recoveryBanner').remove();
}

function showRecoveryBanner(info) {
  dismissRecoveryBanner();
  // Look (solid dark card, orange accent, shadow) lives in css/main.css
  // (.recovery-banner); only the positioning is inline. INFORMATION ONLY: the
  // corner (x) just closes it - the saved data is kept.
  var banner = $('<div id="recoveryBanner" class="recovery-banner" role="alert" ' +
    'style="position: fixed; left: 12px; bottom: 12px; z-index: 1500; max-width: 460px;">' +
    '<button type="button" id="recoveryBannerClose" class="recovery-banner-close" ' +
    'title="Tutup / Close" aria-label="Tutup / Close">&times;</button>' +
    '<div><b><i class="fas fa-fw fa-route"></i> Pekerjaan belum selesai ditemukan</b></div>' +
    '<div class="recovery-banner-en">Unfinished job found</div>' +
    '<div class="text-small mt-2">' + recoveryOfferInfoHtml(info) + '</div>' +
    '<div class="recovery-banner-en mt-2">' + RECOVERY_NOTICE_HINT + '</div>' +
    '</div>');
  banner.appendTo('body');
  $('#recoveryBannerClose').on('click', dismissRecoveryBanner);
}

// ===========================================================================
// "Lanjutkan dari Baris" / "Start from Line"
// ===========================================================================
// The final button of this dialog STARTS THE MACHINE, as one job: Z up, spindle,
// rapid to where the start line begins, plunge, then the file from the start line
// on. There is no second click (no separate Run): everything is validated first -
// the button is disabled until it all passes and it is re-checked at the click -
// the dialog shows exactly what will run, and the 3D View is brought up so the
// motion can be watched and stopped.
// Opened by the ribbon "Start from Line" button and by the editor's
// right-click "Recover job from Line". It deliberately does NOT rebuild the
// G-code in the editor - the program is never rewritten. It
//   1. suggests a start line a few lines before where the job stopped, editable;
//   2. raises Z with one rapid, to (highest Z in the file + a "Safe Height"), and
//   3. on the one final click, sends the file from the chosen line as ONE job. A
//      slice of a program cannot start on its own - the controller rejects a first
//      line that is an arc, or a cut without a feed rate (error:22 / error:33), and
//      a spindle command that sits after the first move is missed - so the payload
//      is: the Z raise, the file's own opening lines, then the state the file had
//      reached at the start line (spindle, feed, motion mode), a rapid to where
//      the start line begins (at the safe Z) and down to the last Z, and then the
//      lines from the start line on. Everything is read from what the file itself
//      says before that line; nothing is guessed, and what will be sent is shown
//      in the dialog first.
// The Run button otherwise always sends the whole editor, so scrolling alone would
// still start at line 1; this dialog is the only way to start from another line.
var RECOVERY_DEFAULT_SAFE_Z = 10; // mm above the highest point of the file
var RECOVERY_MAX_SAFE_Z = 500;
var RECOVERY_COPY_MAX_CHARS = 50 * 1024 * 1024; // bench Des 2026 (1): jobRecovery.js MAX_COPY_BYTES
var recoveryStartLocked = false;

// The text Run would send: the global gcode (very large files) or the editor.
function recoveryProgramText() {
  return (typeof gcode === 'string' && gcode) ? gcode : editor.getValue();
}

// The code part of a G-code line: (...) comments can sit anywhere, ; ends the line.
function recoveryCodeOf(line) {
  return line.replace(/\([^)]*\)/g, ' ').split(';')[0].toUpperCase();
}

// What in the file matters for this dialog: its highest Z (the raise clears it),
// whether it is in inches, whether it is incremental (G91, cannot be resumed
// mid-way - every move is relative to a position we do not have).
function recoveryFileFacts(lines) {
  var maxZ = null;
  var hasG20 = false;
  var hasG21 = false;
  var relative = false;
  for (var i = 0; i < lines.length; i++) {
    var code = recoveryCodeOf(lines[i]);
    if (!code.trim()) continue;
    var re = /Z\s*(-?\d*\.?\d+)/g;
    var m;
    while ((m = re.exec(code)) !== null) {
      var z = parseFloat(m[1]);
      if (isFinite(z) && (maxZ === null || z > maxZ)) maxZ = z;
    }
    if (/G0*20(?!\d)/.test(code)) hasG20 = true;
    if (/G0*21(?!\d)/.test(code)) hasG21 = true;
    if (/G0*91(?![\d.])/.test(code)) relative = true;
  }
  return {
    maxZ: maxZ,
    inch: hasG20 && !hasG21,
    relative: relative
  };
}

// ---- Pemulihan 2d: the start line by DISTANCE, not by a count of lines ----
// K = the line where the cutting path (G1 / G2 / G3, arcs by I J or R) from
// K up to the stopped line N adds up to the chosen distance - always the start
// of a line, never the middle of a segment. 20 mm by default (0 / 10 / 20 /
// 50 to choose); a laser file 0 (the raster line that was running).
var RECOVERY_REWIND_MM = [0, 10, 20, 50];
var RECOVERY_REWIND_DEFAULT_MM = 20;

function recoveryIsLaser() {
  if (typeof laserPreview !== 'undefined' && laserPreview && laserPreview.detect && laserPreview.detect.laser) return true;
  return typeof grblParams !== 'undefined' && !!grblParams && parseFloat(grblParams.$32) === 1;
}

function recoveryDefaultRewindMm() {
  return recoveryIsLaser() ? 0 : RECOVERY_REWIND_DEFAULT_MM;
}

// the cutting length (mm) of each line before line `upto` (1-based): 0 for rapids and non-moves
function recoveryPathLengths(lines, upto) {
  var out = [];
  var pos = { x: 0, y: 0, z: 0 };
  var known = { x: false, y: false, z: false };
  var mode = 0, inch = false, rel = false, plane = 17;
  var end = Math.min(upto - 1, lines.length);
  for (var i = 0; i < end; i++) {
    var code = recoveryCodeOf(lines[i]);
    var len = 0;
    if (code.trim() && !/G(?:53|28|30|92|10)(?!\d)/.test(code)) {
      var m;
      var gre = /G0*(\d+(?:\.\d+)?)/g;
      while ((m = gre.exec(code)) !== null) {
        var g = parseFloat(m[1]);
        if (g >= 0 && g <= 3 && g === Math.floor(g)) mode = g;
        if (g === 20) inch = true;
        if (g === 21) inch = false;
        if (g === 90) rel = false;
        if (g === 91) rel = true;
        if (g === 17 || g === 18 || g === 19) plane = g;
      }
      var k = inch ? 25.4 : 1;
      var word = function(letter) {
        var r = new RegExp(letter + '\\s*(-?\\d*\\.?\\d+)').exec(code);
        return r ? parseFloat(r[1]) * k : null;
      };
      var to = { x: pos.x, y: pos.y, z: pos.z };
      var moved = false;
      ['x', 'y', 'z'].forEach(function(a) {
        var v = word(a.toUpperCase());
        if (v === null) return;
        to[a] = rel ? pos[a] + v : v;
        moved = true;
      });
      if (moved) {
        var all = known.x && known.y && known.z;
        if (all && mode === 1) {
          len = Math.sqrt(Math.pow(to.x - pos.x, 2) + Math.pow(to.y - pos.y, 2) + Math.pow(to.z - pos.z, 2));
        } else if (all && (mode === 2 || mode === 3) && plane === 17) {
          var I = word('I'), J = word('J'), R = word('R');
          var chord = Math.sqrt(Math.pow(to.x - pos.x, 2) + Math.pow(to.y - pos.y, 2));
          var arc = chord;
          if (I !== null || J !== null) {
            var cx = pos.x + (I || 0), cy = pos.y + (J || 0);
            var r0 = Math.sqrt(Math.pow(pos.x - cx, 2) + Math.pow(pos.y - cy, 2));
            var a0 = Math.atan2(pos.y - cy, pos.x - cx), a1 = Math.atan2(to.y - cy, to.x - cx);
            var sweep = mode === 2 ? a0 - a1 : a1 - a0;
            while (sweep <= 1e-9) sweep += 2 * Math.PI;
            arc = r0 * sweep;
          } else if (R !== null && chord > 0 && Math.abs(R) * 2 >= chord) {
            var half = Math.asin(Math.min(1, chord / (2 * Math.abs(R))));
            arc = Math.abs(R) * 2 * (R < 0 ? Math.PI - half : half);
          }
          len = Math.sqrt(arc * arc + Math.pow(to.z - pos.z, 2));
        }
        ['x', 'y', 'z'].forEach(function(a) {
          if (word(a.toUpperCase()) !== null) known[a] = true;
        });
        pos = to;
      }
    }
    out.push(len);
  }
  return out;
}

// -> { line: K, mm: the path covered from the start of K to the end of N,
//      short: the file ran out before mm, long: line N alone is mm or more }
// The bit was somewhere IN the stopped line N (its "ok" came, the move may not
// have ended), so N's own length counts first: a long N - "baris 29 panjang
// 85 mm" - starts at the beginning of N; short lines go back several lines.
function recoveryRewindByDistance(lines, stoppedLine, mm) {
  var n = Math.max(1, Math.min(parseInt(stoppedLine, 10) || 1, lines.length));
  if (!(mm > 0)) return { line: n, mm: 0, short: false, long: false };
  var lens = recoveryPathLengths(lines, n + 1);
  var sum = 0;
  for (var i = n - 1; i >= 0; i--) {
    sum += lens[i];
    if (sum >= mm - 1e-9) return { line: i + 1, mm: sum, short: false, long: i === n - 1 };
  }
  return { line: 1, mm: sum, short: true, long: false };
}

function recoveryRewindReason(r, stoppedLine) {
  if (!(r.mm > 0) && !r.short) return t('ui:recovery.rewindZero', { n: stoppedLine });
  var mm = String(Math.round(r.mm * 10) / 10);
  if (typeof i18nLang === 'undefined' || i18nLang !== 'en') mm = mm.replace('.', ',');
  var key = r.short ? 'rewindShort' : r.long ? 'rewindLong' : 'rewindWhy';
  return t('ui:recovery.' + key, { k: r.line, mm: mm, n: stoppedLine });
}

// The file's opening lines: everything before the first line that moves an axis
// (or does anything that must not be replayed: a motion mode, homing, probing,
// changing offsets, a tool change, a stop or end of program, a $ command).
// Blank and comment-only lines belong to it. Position is never computed.
var RECOVERY_UNSAFE_HEADER_RE = /G0*[0-3](?!\d)|G(?:10|28|30|38|53|92)(?!\d)|M0*(?:0|1|2|6|30)(?!\d)|^\$/;

function recoveryHeaderLength(lines) {
  for (var i = 0; i < lines.length; i++) {
    var code = recoveryCodeOf(lines[i]).trim();
    if (!code) continue;
    if (/[XYZA]\s*-?[\d.]/.test(code) || RECOVERY_UNSAFE_HEADER_RE.test(code)) return i;
  }
  return lines.length;
}

// What the program had set up by the time it reaches startLine: the last position,
// feed rates, motion mode and spindle command in the lines BEFORE it (absolute
// mode - incremental G91 files are refused). Lines that use machine coordinates
// or change offsets (G53, G28, G30, G92, G10) say nothing about the work position
// and are skipped for it.
function recoveryModalState(lines, startLine) {
  var st = { x: null, y: null, a: null, z: null, f: null, minF: null, mode: null, spindleM: null, spindleS: null, dwell: null,
    units: null, wcs: null, plane: null, tool: null, mist: false, flood: false }; // Pemulihan 2e: the modal state too
  var end = Math.min(startLine - 1, lines.length);
  var spindleAt = -1;
  var m;
  for (var i = 0; i < end; i++) {
    var code = recoveryCodeOf(lines[i]);
    if (!code.trim()) continue;
    if (!/G(?:53|28|30|92|10)(?!\d)/.test(code)) {
      var re;
      re = /X\s*(-?\d*\.?\d+)/g;
      while ((m = re.exec(code)) !== null) st.x = m[1];
      re = /Y\s*(-?\d*\.?\d+)/g;
      while ((m = re.exec(code)) !== null) st.y = m[1];
      re = /A\s*(-?\d*\.?\d+)/g;
      while ((m = re.exec(code)) !== null) st.a = m[1];
      re = /Z\s*(-?\d*\.?\d+)/g;
      while ((m = re.exec(code)) !== null) st.z = m[1];
    }
    var fre = /F\s*(\d*\.?\d+)/g;
    while ((m = fre.exec(code)) !== null) {
      st.f = m[1];
      var fv = parseFloat(m[1]);
      if (fv > 0 && (st.minF === null || fv < parseFloat(st.minF))) st.minF = m[1];
    }
    var gre = /G0*([0-3])(?!\d)/g;
    while ((m = gre.exec(code)) !== null) st.mode = parseInt(m[1], 10);
    var sre = /S\s*(\d*\.?\d+)/g;
    while ((m = sre.exec(code)) !== null) st.spindleS = m[1];
    var mre = /M0*([345])(?!\d)/g;
    while ((m = mre.exec(code)) !== null) {
      st.spindleM = parseInt(m[1], 10);
      spindleAt = i;
    }
    // Pemulihan 2e: units, coordinate system, plane, tool, coolant
    var ure = /G0*2([01])(?![\d.])/g;
    while ((m = ure.exec(code)) !== null) st.units = 'G2' + m[1];
    var wre = /G5([4-9])(?![\d.])/g;
    while ((m = wre.exec(code)) !== null) st.wcs = 'G5' + m[1];
    var pre = /G1([789])(?![\d.])/g;
    while ((m = pre.exec(code)) !== null) st.plane = 'G1' + m[1];
    var tre = /T\s*(\d+)/g;
    while ((m = tre.exec(code)) !== null) st.tool = 'T' + parseInt(m[1], 10);
    var cre = /M0*([789])(?!\d)/g;
    while ((m = cre.exec(code)) !== null) {
      if (m[1] === '7') st.mist = true;
      if (m[1] === '8') st.flood = true;
      if (m[1] === '9') st.mist = st.flood = false;
    }
  }
  // a dwell right after the last spindle start is the spin-up wait: keep it
  if (spindleAt >= 0 && spindleAt + 1 < end && (st.spindleM === 3 || st.spindleM === 4)) {
    var next = recoveryCodeOf(lines[spindleAt + 1]).trim();
    if (/^G0*4(?!\d)/.test(next)) st.dwell = next;
  }
  return st;
}

// The lines that bring the controller to the state the program had at startLine,
// sent between the opening lines and the start line. safeMm is the safe height
// in millimetres (the same one the dialog raises Z to); facts says whether the file is in inches.
// Returns { lines, prefix, error, summary }: prefix = { index, word } asks for the motion
// word of an arc mode to be put in front of the first move line of the slice (a lone
// "G2"/"G3" is not a valid line); error explains why the start line cannot be resumed.
// Pemulihan 2e - the safe order, in two parts with a pause between them:
//   prep: the modal state (units, G90, coordinate system, plane, tool) ->
//         Z up -> XY to where K begins -> spindle S + M3/M4 -> the spin-up
//         wait ($394 > 0: the controller waits itself; else the file's own
//         dwell or G4 P2 for a router; a laser does not wait) -> coolant
//   PAUSE "Mata pisau di atas titik mulai. Periksa posisi. Lanjutkan?"
//   go:   down at the file's plunge feed (never a rapid) -> F -> line K
// prep runs as a short job of its own (not tracked: the note is left as it
// is); go is the tracked job, started only by "Lanjutkan".
function recoverySpinupLines(st) {
  if (recoveryIsLaser()) return [];
  if (st.dwell) return [st.dwell];
  var d = typeof grblParams !== 'undefined' && grblParams ? parseFloat(grblParams.$394) : NaN;
  return d > 0 ? [] : ['G4 P2'];
}

function recoveryEntryPlan(lines, startLine, safeMm, facts) {
  var st = recoveryModalState(lines, startLine);
  var prep = [];
  var out = prep; // the lines before the plunge (prep), then the go part
  var summary = { modal: '', spindle: '', spinup: '', coolant: '', safeZ: '', xy: '', plunge: '', feed: '', mode: '' };
  var error = '';

  // the modal state the file had at K (only what the file says)
  var modal = [st.units, 'G90', st.wcs, st.plane].filter(function(w) { return !!w; }).join(' ');
  summary.modal = modal + (st.tool ? ' ' + st.tool : '');
  prep.push(modal);
  if (st.tool) prep.push(st.tool);

  // Z up FIRST - even if the user moved Z after the dialog raised it
  var safe = facts && facts.inch ? Math.round(safeMm / 25.4 * 10000) / 10000 : safeMm;
  summary.safeZ = 'G0 Z' + safe;
  prep.push(summary.safeZ);

  // then over the start point, still up high
  var xy = [];
  if (st.x !== null) xy.push('X' + st.x);
  if (st.y !== null) xy.push('Y' + st.y);
  if (st.a !== null) xy.push('A' + st.a);
  if (xy.length) {
    summary.xy = 'G0 ' + xy.join(' ');
    prep.push(summary.xy);
  }

  // only there the spindle starts (never low in the material), then waits for its speed
  if (st.spindleM === 3 || st.spindleM === 4) {
    summary.spindle = 'M' + st.spindleM + (st.spindleS !== null ? ' S' + st.spindleS : '');
    prep.push(summary.spindle);
    var wait = recoverySpinupLines(st);
    summary.spinup = wait.join(' ');
    prep.push.apply(prep, wait);
  } else if (st.spindleM === 5) {
    summary.spindle = 'M5';
    prep.push('M5');
  }
  var cool = [];
  if (st.mist) cool.push('M7');
  if (st.flood) cool.push('M8');
  summary.coolant = cool.join(' ');
  prep.push.apply(prep, cool);

  // after the pause
  var go = [];
  out = go;

  if (st.z !== null) {
    if (st.minF === null) {
      error = 'Tidak ada kata F (feed rate) di file sebelum baris ini, jadi Z tidak bisa diturunkan dengan aman. Pilih baris yang lebih akhir.';
    } else {
      // the slowest feed the file uses before this line: the plunge feed, not the cutting feed
      summary.plunge = 'G1 Z' + st.z + ' F' + st.minF;
      out.push(summary.plunge);
    }
  }
  if (st.f !== null) {
    summary.feed = 'F' + st.f;
    out.push(summary.feed);
  }

  // the first move of the slice: does it say which motion it is?
  var prefix = null;
  for (var i = startLine - 1; i < lines.length; i++) {
    var code = recoveryCodeOf(lines[i]).trim();
    if (!code || !/[XYZA]\s*-?[\d.]/.test(code)) continue;
    var hasMotion = /G0*[0-3](?!\d)/.test(code);
    var hasFeed = /F\s*\d*\.?\d+/.test(code);
    var effective = hasMotion ? parseInt(code.match(/G0*([0-3])(?!\d)/)[1], 10) : st.mode;
    if (!hasMotion && st.mode !== null) {
      if (st.mode <= 1) {
        summary.mode = 'G' + st.mode;
        out.push(summary.mode); // a lone G0 / G1 sets the mode without moving
      } else {
        summary.mode = 'G' + st.mode;
        prefix = { index: i, word: 'G' + st.mode };
      }
    }
    if (effective !== null && effective >= 1 && !hasFeed && st.f === null && !error) {
      error = 'Tidak ada kata F (feed rate) di file sebelum baris ini, sedangkan baris ini memotong. Pilih baris yang lebih akhir.';
    }
    break;
  }
  return { lines: prep.concat(go), prep: prep, go: go, prefix: prefix, error: error, summary: summary };
}

// The text the job sends, and the lineOffset that keeps the server's
// recovery record in ORIGINAL file line numbers: a payload line p past the
// inserted lines is file line p + lineOffset (clamped at 0; the few lines the
// clamp could misplace are the inserted ones, which come before the start line).
function recoveryRunPayload(sourceText, startLine, safeMm, facts, preMove) {
  var lines = sourceText.split('\n');
  // the Z raise (mm, absolute) is the very first line of the job, so the whole
  // sequence is ONE job with ONE recovery record
  var pre = preMove ? [preMove] : [];
  var headerLen = recoveryHeaderLength(lines);
  if (startLine <= headerLen + 1) {
    // everything before the start line is opening lines: sending the file from its
    // first line is exactly "start here", and keeps the units / mode / offset lines.
    // (The raise in front shifts the recorded lines by one - a line LATE, harmless
    // here because nothing has been cut yet and the dialog rewinds 10 anyway.)
    return { text: pre.concat(lines).join('\n'), lineOffset: 0, headerLines: 0, entryLines: 0, preLines: pre.length, entry: null };
  }
  facts = facts || recoveryFileFacts(lines);
  var entry = recoveryEntryPlan(lines, startLine, safeMm, facts);
  var slice = lines.slice(startLine - 1);
  if (entry.prefix) {
    var at = entry.prefix.index - (startLine - 1);
    slice[at] = entry.prefix.word + ' ' + slice[at];
  }
  // Pemulihan 2e: the opening lines are replayed WITHOUT their spindle / coolant
  // words - those come back later, at the right moment (over the start point)
  var header = recoveryHeaderWithoutSpindle(lines.slice(0, headerLen));
  return {
    text: pre.concat(header, entry.lines, slice).join('\n'),
    // Pemulihan 2e: two jobs - prep (up to the pause, not tracked) and go (tracked)
    prepText: pre.concat(header, entry.prep).join('\n'),
    goText: entry.go.concat(slice).join('\n'),
    lineOffset: Math.max(0, startLine - entry.go.length - 1),
    headerLines: headerLen,
    entryLines: entry.lines.length,
    preLines: pre.length,
    entry: entry
  };
}

// Pemulihan 2e: an opening line without M3/M4/M5/M7/M8/M9 and S (a line left with
// nothing but a comment is dropped); the units / mode / offset words stay as written
function recoveryHeaderWithoutSpindle(header) {
  var out = [];
  header.forEach(function(line) {
    var code = recoveryCodeOf(line);
    if (!/M0*[345789](?!\d)|S\s*\d*\.?\d/.test(code)) {
      out.push(line);
      return;
    }
    var kept = code.replace(/M0*[345789](?!\d)/g, ' ').replace(/S\s*\d*\.?\d+/g, ' ').replace(/\s+/g, ' ').trim();
    if (kept) out.push(kept);
  });
  return out;
}

var RECOVERY_PREMOVE_RE = /^G21 G90 G0 Z-?\d+(\.\d+)?$/;

// Validate the dialog and work out the Z raise. connectionStatus: 1-2 = connected and idle.
function recoveryPlanStart(facts, totalLines, startRaw, safeRaw, connectionStatus, lines) {
  var errors = [];
  var startText = String(startRaw === undefined || startRaw === null ? '' : startRaw).trim();
  var safeText = String(safeRaw === undefined || safeRaw === null ? '' : safeRaw).trim();
  var start = /^\d{1,9}$/.test(startText) ? parseInt(startText, 10) : NaN;
  var safe = /^\d{1,4}(\.\d{1,3})?$/.test(safeText) ? parseFloat(safeText) : NaN;
  if (!(start >= 1 && start <= totalLines)) {
    errors.push('Nomor baris harus bilangan bulat antara 1 dan ' + totalLines + '.');
  }
  if (!(safe >= 0 && safe <= RECOVERY_MAX_SAFE_Z)) {
    errors.push('Safe Height harus angka antara 0 dan ' + RECOVERY_MAX_SAFE_Z + ' mm.');
  }
  if (connectionStatus !== 1 && connectionStatus !== 2) {
    errors.push('Mesin belum terhubung atau belum siap (harus diam/idle). Hubungkan mesin dulu.');
  }
  if (facts.relative) {
    errors.push('File ini memakai mode inkremental (G91): tidak bisa dilanjutkan dari tengah.');
  }
  var preMove = '';
  var targetZ = NaN;
  if (safe >= 0 && safe <= RECOVERY_MAX_SAFE_Z) {
    var top = facts.maxZ === null ? 0 : facts.maxZ;
    var topMm = facts.inch ? top * 25.4 : top; // the raise is always sent in millimetres (G21)
    targetZ = Math.round((topMm + safe) * 1000) / 1000;
    preMove = 'G21 G90 G0 Z' + targetZ;
    if (!RECOVERY_PREMOVE_RE.test(preMove)) {
      errors.push('Tinggi aman tidak bisa dihitung dari file ini.');
      preMove = '';
    }
  }
  // what the Run will send before the start line - and whether the start line can be resumed at all
  var entry = null;
  if (lines && start >= 1 && start <= totalLines && preMove) {
    entry = recoveryEntryPlan(lines, start, targetZ, facts);
    if (entry.error) errors.push(entry.error);
  }
  return {
    ok: errors.length === 0,
    errors: errors,
    start: start,
    safe: safe,
    targetZ: targetZ,
    preMove: preMove,
    entry: entry
  };
}

function recoveryConnectionStatus() {
  return (typeof laststatus !== 'undefined' && laststatus && laststatus.comms) ? laststatus.comms.connectionStatus : undefined;
}

// ---- the dialog ------------------------------------------------------------
function recoveryStartDialogHtml(stoppedLine, source, total, facts, suggested, rewind) {
  var html = '<p>Melanjutkan pekerjaan setelah listrik mati, koneksi putus, atau gangguan lain.</p>';
  if (source === 'recovery') {
    html += '<div class="remark info">Pekerjaan Anda (total <b>' + total + '</b> baris) terhenti sekitar baris <b>' + stoppedLine + '</b>.</div>';
  } else if (source === 'manual') {
    html += '<div class="remark info">File ini punya <b>' + total + '</b> baris. Anda bebas mulai dari baris mana pun.</div>';
  } else {
    html += '<div class="remark info">Anda memilih baris <b>' + stoppedLine + '</b> (total <b>' + total + '</b> baris).</div>';
  }
  if (source !== 'manual' && stoppedLine > total) {
    html += '<div class="recovery-start-error">Baris ' + stoppedLine + ' melebihi panjang file yang dimuat (' + total + ' baris) - kemungkinan ini file yang salah.</div>';
  }
  if (source !== 'manual') {
    html += '<p>Disarankan mulai sekitar baris <b id="recoverySuggested">' + suggested + '</b> untuk hasil lebih aman.</p>';
    if (rewind) {
      // Pemulihan 2d: how far back along the path, and why this line
      html += '<div class="recovery-rewind">' + t('ui:recovery.rewindLabel') + ' ' + RECOVERY_REWIND_MM.map(function(mm) {
        return '<button type="button" class="button small recovery-rewind-mm' + (mm === rewind.mm ? ' active' : '') + '" data-mm="' + mm + '">' + mm + ' mm</button>';
      }).join('') + '<div class="text-small" id="recoveryRewindWhy">' + recoveryRewindReason(rewind.result, stoppedLine) + '</div></div>';
    }
  }
  // Pemulihan 2f: the feed for the first cuts, then up to 100 % after the stopped line
  html += '<div class="recovery-feed">' + t('ui:recovery.feedLabel') + ' ' + RECOVERY_FEED_CHOICES.map(function(p) {
    return '<button type="button" class="button small recovery-feed-pct' + (p === RECOVERY_FEED_DEFAULT ? ' active' : '') + '" data-pct="' + p + '">' + p + '%</button>';
  }).join('') + '<div class="text-small">' + t('ui:recovery.feedWhy') + '</div></div>';
  html += '<div id="recoveryStartForm">' +
    '<input id="recoveryStartLine" data-prepend="Mulai dari baris:" type="number" min="1" max="' + total + '" step="1" data-role="input" data-clear-button="false" value="' + suggested + '" data-editable="true"></input>' +
    '<input id="recoverySafeZ" data-prepend="Safe Height (Z), mm:" type="number" min="0" max="' + RECOVERY_MAX_SAFE_Z + '" step="1" data-role="input" data-clear-button="false" value="' + RECOVERY_DEFAULT_SAFE_Z + '" data-editable="true"></input>' +
    '</div>' +
    '<div class="text-small">Safe Height = tinggi (mm) di atas titik tertinggi file' +
    (facts.maxZ === null ? '' : ' (Z' + facts.maxZ + (facts.inch ? ' inci' : '') + ')') +
    ', untuk satu gerakan naik sebelum mulai.</div>' +
    '<div id="recoveryStartMessages"></div>' +
    '<div class="recovery-start-warn" role="alert"><b>Mesin akan LANGSUNG bergerak begitu tombol di bawah diklik:</b> Z naik, ' +
    'gerak cepat ke atas titik awal, spindle menyala, lalu BERHENTI dan bertanya sebelum turun dan memotong dari baris yang dipilih. Pantau di 3D View dan siap menekan Stop.</div>' +
    '<div class="recovery-start-note"><b>Pastikan mesin sudah di-Home dan Set Zero ulang sebelum melanjutkan.</b></div>';
  return html;
}

function recoveryStartMessagesHtml(plan) {
  var html = '';
  plan.errors.forEach(function(e) {
    html += '<div class="recovery-start-error">' + recoveryEscapeHtml(e) + '</div>';
  });
  if (plan.ok) {
    if (plan.entry) {
      // one dense line, always visible: the whole entry sequence, then the start line
      var e = plan.entry.summary;
      var steps = [recoveryEscapeHtml(e.modal), recoveryEscapeHtml(e.safeZ.replace('G0 ', ''))];
      if (e.xy) steps.push(recoveryEscapeHtml(e.xy.replace('G0 ', '')));
      if (e.spindle) steps.push(recoveryEscapeHtml(e.spindle));
      if (e.spinup) steps.push(recoveryEscapeHtml(e.spinup));
      if (e.coolant) steps.push(recoveryEscapeHtml(e.coolant));
      steps.push(recoveryEscapeHtml(t('ui:recovery.pauseStep')));
      if (e.plunge) steps.push(recoveryEscapeHtml(e.plunge.replace('G1 ', '').replace(' F', ' (F')) + ')');
      if (e.feed) steps.push(recoveryEscapeHtml(e.feed));
      html += '<div class="text-small">Urutan (mm): <b>' + steps.join('</b> &rarr; <b>') + '</b> &rarr; baris <b>' + plan.start + '</b></div>';
    } else {
      html += '<div class="text-small">Z akan naik ke <b>Z' + plan.targetZ + '</b> (mm, koordinat kerja), lalu pekerjaan berjalan dari baris <b>' + plan.start + '</b>.</div>';
    }
  }
  return html;
}

function showStartFromLine(stoppedLine, source) {
  stoppedLine = parseInt(stoppedLine, 10);
  if (!(stoppedLine >= 1)) stoppedLine = 1;
  var programText = recoveryProgramText();
  var lines = programText.split('\n');
  var total = lines.length;
  var facts = recoveryFileFacts(lines);
  // what the dialog scanned: the button re-checks that this is still what would be sent
  var session = {
    facts: facts,
    total: total,
    lines: lines,
    text: programText,
    fileName: typeof loadedFileName !== 'undefined' ? loadedFileName : ''
  };
  // pre-fill: from a saved job or a chosen line it is the recommendation (line - 10); with
  // no saved job it is simply the line the user is at in the editor (no step back)
  var suggested = source === 'manual' ? Math.min(recoveryEditorLine(), total) : Math.min(recoverySuggestedLine(stoppedLine), total);
  // Pemulihan 2d: with the file in the editor the start line comes from the path length
  var rewind = null;
  if (source !== 'manual' && stoppedLine <= total) {
    var mm0 = recoveryDefaultRewindMm();
    var r0 = recoveryRewindByDistance(lines, stoppedLine, mm0);
    if (r0.mm > 0 || mm0 === 0) {
      rewind = { mm: mm0, result: r0 };
      suggested = r0.line;
    }
  }
  session.stoppedLine = stoppedLine;
  session.source = source;

  recoveryShowLine(suggested);
  Metro.dialog.create({
    title: "<i class='fas fa-fw fa-route'></i> Lanjutkan dari Baris" +
      "<div class='recovery-title-en'>Start from Line</div>",
    content: recoveryStartDialogHtml(stoppedLine, source, total, facts, suggested, rewind),
    clsContent: 'recovery-start-content',
    clsDialog: 'dark',
    closeButton: true,
    actions: [{
      caption: "Mulai dari Baris Ini / Start from Line",
      cls: "js-dialog-close alert recovery-start-button",
      onclick: function() {
        recoveryStartRun(session);
      }
    }]
  });
  recoveryInitStartForm(session);
}

// Live validation: the button stays disabled until the numbers are valid AND the
// machine is connected and idle; the messages follow the machine status.
function recoveryInitStartForm(session) {
  var facts = session.facts;
  var total = session.total;
  var lines = session.lines;
  var cache = { key: null, plan: null };
  var refresh = function() {
    // the scan of the lines before the start line is only redone when the numbers change
    var start = $('#recoveryStartLine').val();
    var safe = $('#recoverySafeZ').val();
    var key = start + '|' + safe + '|' + recoveryConnectionStatus();
    var plan = cache.key === key ? cache.plan : recoveryPlanStart(facts, total, start, safe, recoveryConnectionStatus(), lines);
    cache = { key: key, plan: plan };
    $('#recoveryStartMessages').html(recoveryStartMessagesHtml(plan));
    $('.recovery-start-button').prop('disabled', !plan.ok);
    // Pemulihan 2g: the 3D View - before K grey, K..N yellow, the start point
    if (typeof recoveryPreviewShow === 'function' && session.source !== 'manual' && plan.start >= 1) recoveryPreviewShow(plan.start, session.stoppedLine);
  };
  $('#recoveryStartLine').on('input', refresh);
  $('#recoverySafeZ').on('input', refresh);
  // Pemulihan 2f: the starting feed
  session.feedPct = RECOVERY_FEED_DEFAULT;
  $('.recovery-feed-pct').on('click', function() {
    session.feedPct = parseInt($(this).attr('data-pct'), 10);
    $('.recovery-feed-pct').removeClass('active');
    $(this).addClass('active');
  });
  // Pemulihan 2d: another distance -> another K (the user can still type a line)
  $('.recovery-rewind-mm').on('click', function() {
    var mm = parseInt($(this).attr('data-mm'), 10);
    var r = recoveryRewindByDistance(lines, session.stoppedLine, mm);
    $('.recovery-rewind-mm').removeClass('active');
    $(this).addClass('active');
    $('#recoveryStartLine').val(r.line);
    $('#recoverySuggested').text(r.line);
    $('#recoveryRewindWhy').text(recoveryRewindReason(r, session.stoppedLine));
    refresh();
  });
  refresh();
  var timer = setInterval(function() {
    if (!$('#recoveryStartForm').length) {
      clearInterval(timer); // dialog closed
      if (!session.started && typeof recoveryPreviewClear === 'function') recoveryPreviewClear(); // closed without a start
      return;
    }
    refresh();
  }, 500);
}

// The 3D View, so the first moves can be watched and Stop pressed at once. If it is
// already showing nothing changes; if the user is on another tab (the right-click
// starts from the GCODE Editor) the view goes TO the 3D View - never away from it.
// Without WebGL there is no 3D View and the tab is left alone.
function recoveryShow3DView() {
  if (typeof webgl !== 'undefined' && !webgl) return;
  if (!$('#gcodeviewertab').is(':visible')) {
    $('#controlTab').click(); // the 3D View lives inside Machine Control
  }
  if (!$('#gcodeviewertab').closest('li').hasClass('active')) {
    $('#gcodeviewertab').click();
  }
}

// Send the job the way the Run button does (same endpoint, the real file name and,
// new, the line offset as separate form fields appended before the file).
function recoverySendJob(payload, startLine, fileName) {
  var formData = new FormData();
  var blob = new Blob([payload.text], {
    type: 'text/plain'
  });
  var fileOfBlob = new File([blob], 'upload.gcode');
  formData.append("fileName", fileName || "");
  formData.append("lineOffset", String(payload.lineOffset));
  formData.append("source", fileName ? "file" : "editor"); // bench Des 2026 (1)
  formData.append("file", fileOfBlob);
  // bench Des 2026 (1): the whole program too - the server keeps it as the
  // recovery copy (this job is a slice of it); larger than the copy limit: not sent
  var full = typeof payload.fullText === 'string' ? payload.fullText : recoveryProgramText();
  if (full && full.length <= RECOVERY_COPY_MAX_CHARS) {
    formData.append("full", new File([new Blob([full], { type: 'text/plain' })], 'full.gcode'));
  }
  var xhr = new XMLHttpRequest();
  xhr.open('POST', '/runjob', true);
  xhr.send(formData);
  if (typeof printLog === 'function') {
    printLog('<span class="fg-red">[ GCODE Parser ]</span><span class="fg-darkGray"> GCODE from line ' + startLine + ' sent to backend </span>');
  }
  lastJobStartTime = new Date().getTime();
}

// "Mulai dari Baris Ini": the final action. Everything is checked again NOW - the
// numbers, the machine state, that the start line can be resumed - and that the
// program is still the one the dialog scanned; only then is the whole sequence
// sent, as one job. Nothing is sent when anything fails.
function recoveryStartRun(session) {
  var plan = recoveryPlanStart(session.facts, session.total, $('#recoveryStartLine').val(), $('#recoverySafeZ').val(), recoveryConnectionStatus(), session.lines);
  if (!plan.ok) {
    if (typeof printLog === 'function') {
      printLog('<span class="fg-red">[ Recover ]</span><span class="fg-darkGray"> Not started: ' + recoveryEscapeHtml(plan.errors.join(' ')) + ' </span>');
    }
    return;
  }
  var sameProgram = recoveryProgramText() === session.text && (typeof loadedFileName === 'undefined' || loadedFileName === session.fileName);
  if (!sameProgram) {
    if (typeof printLog === 'function') {
      printLog('<span class="fg-red">[ Recover ]</span><span class="fg-darkGray"> Not started: the program changed since this dialog was opened. Nothing was sent. </span>');
    }
    return;
  }
  if (recoveryStartLocked) {
    return; // a double click must not send the job twice
  }
  recoveryStartLocked = true;
  setTimeout(function() {
    recoveryStartLocked = false;
  }, 3000);
  var payload = recoveryRunPayload(session.text, plan.start, plan.targetZ, session.facts, plan.preMove);
  session.started = true; // the preview stays while the restart runs (Pemulihan 2g)
  recoveryShowLine(plan.start);
  recoveryShow3DView();
  if (!payload.entry) {
    // nothing cut before the start line: the whole file from line 1, as one job
    recoverySendJob(payload, plan.start, session.fileName);
    return;
  }
  // Pemulihan 2e: the prep job (up, over the start point, spindle up to speed), then the pause
  recoveryPrep = { payload: payload, start: plan.start, fileName: session.fileName, sent: Date.now(), feedPct: session.feedPct || 100, stoppedLine: session.stoppedLine || plan.start };
  socket.emit('runJob', { data: payload.prepText, isJob: false });
  if (typeof printLog === 'function') printLog('<span class="fg-red">[ Recover ]</span><span class="fg-darkGray"> ' + recoveryEscapeHtml(t('ui:recovery.prepSent', { k: plan.start })) + ' </span>');
}

// ---- Pemulihan 2e: the pause between the prep job and the cut ----
var recoveryPrep = null;

// websocket.js jobComplete: the prep job is done (a short job: no start time)
function recoveryPrepDone(d) {
  if (!recoveryPrep || !d || !d.completed || d.failed || d.jobStartTime) return;
  var p = recoveryPrep;
  recoveryPrep = null;
  Metro.dialog.create({
    title: "<i class='fas fa-fw fa-pause-circle'></i> " + t('ui:recovery.pauseTitle'),
    content: '<p>' + t('ui:recovery.pauseAsk') + '</p><p class="text-small">' + t('ui:recovery.pauseHint', { k: p.start }) + '</p>',
    clsDialog: 'dark recovery-dialog',
    closeButton: false,
    removeOnClose: true,
    actions: [{
      caption: '<span class="fas fa-play"></span> ' + t('ui:recovery.pauseGo'),
      cls: 'js-dialog-close warning',
      onclick: function() {
        recoveryGoCut(p);
      }
    }, {
      caption: t('ui:recovery.pauseCancel'),
      cls: 'js-dialog-close',
      onclick: function() {
        recoveryCancelSafe();
      }
    }]
  });
}

// the prep job did not finish (stopped, alarm, port lost): nothing more happens
function recoveryPrepStopped() {
  recoveryPrep = null;
}

// "Lanjutkan": down at the plunge feed, then line K on - the tracked job
function recoveryGoCut(p) {
  recoveryFeedStart(p.feedPct, Math.max(p.stoppedLine, p.start)); // Pemulihan 2f
  recoverySendJob({ text: p.payload.goText, lineOffset: p.payload.lineOffset }, p.start, p.fileName);
}

// ---- Pemulihan 2f: the feed override - 50 % (75 / 100) at the start, then
// +10 % a second up to 100 % once the cut is past the stopped line N. "Past":
// the line SENT, N + RECOVERY_FEED_AFTER_LINES, because the controller's
// planner and RX buffer hold the lines ahead of the bit. The user moving the
// Feed slider ends the automation (their value stays).
var RECOVERY_FEED_CHOICES = [50, 75, 100];
var RECOVERY_FEED_DEFAULT = 50;
var RECOVERY_FEED_AFTER_LINES = 40;
var RECOVERY_FEED_STEP = 10;
var recoveryFeed = null; // { pct, n, ramp: timer | null }
var recoveryFeedOwn = false;

function recoveryFeedSet(pct) {
  recoveryFeedOwn = true;
  try {
    if (typeof feedOverride === 'function') feedOverride(pct);
  } finally {
    recoveryFeedOwn = false;
  }
}

function recoveryFeedStart(pct, n) {
  recoveryFeedStop(false);
  pct = parseInt(pct, 10);
  if (!(pct > 0 && pct < 100)) return;
  recoveryFeed = { pct: pct, n: n, ramp: null };
  recoveryFeedSet(pct);
}

// websocket.js queueCount: [left, total, the file line just sent]
function recoveryFeedOnLine(line) {
  if (!recoveryFeed || recoveryFeed.ramp || !(line >= recoveryFeed.n + RECOVERY_FEED_AFTER_LINES)) return;
  recoveryFeed.ramp = setInterval(function() {
    if (!recoveryFeed) return;
    recoveryFeed.pct = Math.min(100, recoveryFeed.pct + RECOVERY_FEED_STEP);
    recoveryFeedSet(recoveryFeed.pct);
    if (recoveryFeed.pct >= 100) recoveryFeedStop(false);
  }, 1000);
}

// the user moved the Feed slider (websocket.js feedOverride): their value wins
function recoveryFeedUserTouched() {
  if (!recoveryFeedOwn) recoveryFeedStop(false);
}

// the job ended or stopped: back to 100 % unless the user took over
function recoveryFeedStop(reset) {
  if (!recoveryFeed) return;
  if (recoveryFeed.ramp) clearInterval(recoveryFeed.ramp);
  var wasLow = recoveryFeed.pct < 100;
  recoveryFeed = null;
  if (reset && wasLow) recoveryFeedSet(100);
}

// "Batal": a safe stop - spindle and coolant off, Z stays up, the note stays
function recoveryCancelSafe() {
  sendGcode('M5');
  sendGcode('M9');
  if (typeof printLog === 'function') printLog('<span class="fg-red">[ Recover ]</span><span class="fg-darkGray"> ' + recoveryEscapeHtml(t('ui:recovery.pauseCancelled')) + ' </span>');
}

// Right-click "Recover job from Line" in the GCODE Editor.
function startFromHere(lineNumber) {
  showStartFromLine(lineNumber, 'menu');
}
