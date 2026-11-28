// C5 (2.1.0): the Machine Control layout - sizes and the small behaviours of
// the new arrangement (app/index.html #c5main):
//  - #c5main fills the window between the ribbon and the status bar; the 3D
//    View (#c5view) takes what the bottom panel leaves;
//  - the bottom panel (Log / Macro / Editor) is collapsed by default to its
//    tab bar; a tab click or the toggle opens it (38% of the height); the
//    choice is remembered (localStorage "bottomPanel");
//  - the override sliders show their value above the bar (no floating hint);
//  - a right-click on a DRO number opens its "..." menu;
//  - bench 2.1.0 (revision): three columns - the 3D View; DRO then the jog
//    pad (#c5colA); the overrides and the tabs Probe | Mesin | Tool (#c5colB,
//    c5RightTab), the right column as high as the work area, its tab scrolling
//    inside;
//  - on a wide screen (>= 1600 px) the two control columns are scaled up in
//    proportion (DRO digits, jog buttons), never wider than 48% of the window;
//    on a short one (1366 x 768) the middle column is scaled down a little if
//    it would not fit - never under C5_MIN_ZOOM, never a scrollbar.

var C5_PANEL_OPEN_SHARE = 0.38;
var C5_RIGHT_MAX_SHARE = 0.48;
var C5_RIGHT_MAX_ZOOM = 1.45;
var C5_WIDE = 1600;
var C5_MIN_ZOOM = 0.8;

function c5PanelWanted() {
  try {
    return localStorage.getItem('bottomPanel') === 'open';
  } catch (e) {
    return false;
  }
}

function c5SetPanel(open, remember) {
  var main = document.getElementById('c5main');
  var bottom = document.getElementById('c5bottom');
  if (!main || !bottom) return;
  $(bottom).toggleClass('collapsed', !open);
  bottom.style.height = open ? Math.round(main.clientHeight * C5_PANEL_OPEN_SHARE) + 'px' : '';
  $('#c5toggleIcon').toggleClass('fa-chevron-up', !open).toggleClass('fa-chevron-down', open);
  $('#c5toggleText').text(t(open ? 'ui:panel.hide' : 'ui:panel.show'));
  if (remember) {
    try {
      localStorage.setItem('bottomPanel', open ? 'open' : 'closed');
    } catch (e) {}
  }
  setTimeout(function() {
    if (typeof resizeControlPanels === 'function') resizeControlPanels();
  }, 30);
}

function c5TogglePanel() {
  c5SetPanel($('#c5bottom').hasClass('collapsed'), true);
}

// #c5main from its top to the status bar
function c5FitMain() {
  var main = document.getElementById('c5main');
  if (!main) return;
  var bar = document.querySelector('.fixed-bottom .badge') ? $('#connectStatus').closest('.fixed-bottom') : null;
  var barH = bar && bar.length ? bar.outerHeight() : 0;
  var h = window.innerHeight - main.getBoundingClientRect().top - barH;
  main.style.height = Math.max(200, Math.floor(h)) + 'px';
  if (!$('#c5bottom').hasClass('collapsed')) {
    document.getElementById('c5bottom').style.height = Math.round(main.clientHeight * C5_PANEL_OPEN_SHARE) + 'px';
  }
}

// The control columns' scale: up on a wide screen (to use the height, within
// a share of the width so the 3D View stays the main area), down a little
// when the middle column would not fit the height (1366 x 768).
function c5ControlZoom(o) {
  if (!(o.naturalH > 0) || !(o.naturalW > 0)) return 1;
  var fitH = o.availH / o.naturalH;
  if (fitH < 1) return Math.max(C5_MIN_ZOOM, Math.floor(fitH * 100) / 100);
  if (o.winW < C5_WIDE) return 1;
  var z = Math.min(fitH, (o.winW * C5_RIGHT_MAX_SHARE) / o.naturalW, C5_RIGHT_MAX_ZOOM);
  return z > 1 ? Math.floor(z * 100) / 100 : 1;
}

// the zoom goes on the columns (#jogcontrols); the right column is then made
// as high as the work area (probe-panel.js probePanelFill)
function fitControlColumns() {
  var main = document.getElementById('c5main');
  var content = document.getElementById('jogcontrols');
  if (!main || !content) return 1;
  content.style.zoom = '';
  if (typeof probePanelFit === 'function') probePanelFit(); // the right column at its natural height first
  var z = c5ControlZoom({
    winW: window.innerWidth,
    availH: main.clientHeight - 20,
    naturalH: (document.getElementById('c5colA') || content).offsetHeight + 4, // the middle column decides; the right one follows
    naturalW: content.offsetWidth + 20
  });
  content.style.zoom = z === 1 ? '' : String(z);
  if (typeof probePanelFill === 'function') probePanelFill(z); // then down to the bottom
  return z;
}

// The right column's tabs: Probe (default) | Mesin | Tool (GRBL Mythos only)
var c5RightTabNow = 'probe';

function c5RightTab(name) {
  if (name === 'tool' && !$('#c5rtabTool').is(':visible') && $('#c5rtabTool').length && $('#c5rtabTool').css('display') === 'none') name = 'probe';
  c5RightTabNow = name;
  $('#c5rtabs .c5rtab').each(function() {
    $(this).toggleClass('active', $(this).attr('data-rtab') === name);
  });
  $('#c5rpanes .c5rpane').each(function() {
    $(this).toggle($(this).attr('data-rpane') === name);
  });
  if (typeof c5Layout === 'function') c5Layout();
}

// mythos.js: the Tool tab only for GRBL Mythos
function c5RightTabAvailable(name, on) {
  $('#c5rtab' + name.charAt(0).toUpperCase() + name.slice(1)).toggle(!!on);
  if (!on && c5RightTabNow === name) c5RightTab('probe');
}

function c5Layout() {
  c5FitMain();
  fitControlColumns();
  if (typeof resizeControlPanels === 'function') resizeControlPanels();
}

// the override sliders: "Jog 100%" above the bar
function sliderValueLabel(id, value) {
  var name = { jro: 'Jog', fro: 'Feed', tro: 'Tool' }[id] || '';
  $('#' + id + 'Value').html(name + ' <b>' + Math.round(parseFloat(value)) + '%</b>');
}

if (typeof $ === 'function' && typeof document !== 'undefined') {
  $(function() {
    if (!document.getElementById('c5main')) return; // the phone jog page
    c5SetPanel(c5PanelWanted(), false);
    // a tab click opens the panel (the tab bar is all that shows when collapsed)
    $('#c5rtabs').on('click', '.c5rtab', function() {
      c5RightTab($(this).attr('data-rtab'));
    });
    $('#controlLogs').on('click', '.tabs-holder a', function() {
      if ($('#c5bottom').hasClass('collapsed')) c5SetPanel(true, true);
    });
    // right-click on a DRO number: its "..." menu
    $.each(['x', 'y', 'z', 'a'], function(i, ax) {
      $('#' + ax + 'PosDro').on('contextmenu', function(e) {
        e.preventDefault();
        var more = $('#' + ax + 'GotoMenuBtn');
        if (more.length && !more.prop('disabled')) more.trigger('click');
      });
    });
    c5Layout();
    setTimeout(c5Layout, 300); // after Metro built the sliders and tabs
    $(window).on('resize', c5Layout);
  });
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { c5ControlZoom: c5ControlZoom };
}
