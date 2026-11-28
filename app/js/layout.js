// C5 (2.1.0): the Machine Control layout - sizes and the small behaviours of
// the new arrangement (app/index.html #c5main):
//  - #c5main fills the window between the ribbon and the status bar; the 3D
//    View (#c5view) takes what the bottom panel leaves;
//  - the bottom panel (Log / Macro / Editor) is collapsed by default to its
//    tab bar; a tab click or the toggle opens it (38% of the height); the
//    choice is remembered (localStorage "bottomPanel");
//  - the override sliders show their value above the bar (no floating hint);
//  - a right-click on a DRO number opens its "..." menu;
//  - on a wide screen (>= 1600 px) the control columns are scaled up in
//    proportion (DRO digits, jog buttons), never wider than 48% of the window,
//    and the Log / Macro / Editor panel docks under them, open, filling the
//    height they leave - the 3D View keeps the whole left side. Below 1600 px
//    it goes back under the 3D View (collapsible).

var C5_PANEL_OPEN_SHARE = 0.38;
var C5_RIGHT_MAX_SHARE = 0.48;
var C5_RIGHT_MAX_ZOOM = 1.45;
var C5_WIDE = 1600;
var C5_DOCK_MIN_H = 160; // the docked panel needs at least this much room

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
  if ($('#c5main').hasClass('c5-docked')) return; // docked under the controls: always open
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
  if (!$('#c5bottom').hasClass('collapsed') && !$(main).hasClass('c5-docked')) {
    document.getElementById('c5bottom').style.height = Math.round(main.clientHeight * C5_PANEL_OPEN_SHARE) + 'px';
  }
}

// Wide screens: the control columns grow (DRO digits, jog buttons - all in
// proportion) to use the height instead of leaving it empty, within a share
// of the width so the 3D View stays the main area.
function c5ControlZoom(o) {
  if (o.winW < C5_WIDE || !(o.naturalH > 0) || !(o.naturalW > 0)) return 1;
  var z = Math.min(o.availH / o.naturalH, (o.winW * C5_RIGHT_MAX_SHARE) / o.naturalW, C5_RIGHT_MAX_ZOOM);
  return z > 1 ? Math.floor(z * 100) / 100 : 1;
}

// the zoom goes on the columns (#jogcontrols), not on #c5right: the docked
// panel under them keeps its normal size
function fitControlColumns() {
  var main = document.getElementById('c5main');
  var content = document.getElementById('jogcontrols');
  if (!main || !content) return 1;
  content.style.zoom = '';
  if (typeof probePanelFit === 'function') probePanelFit(); // bench 2.1.0 C2: the Probe panel fills column B, unzoomed
  var z = c5ControlZoom({
    winW: window.innerWidth,
    availH: (main.clientHeight - 20) * 0.75, // leave the docked panel a quarter at least
    naturalH: content.offsetHeight + 16,
    naturalW: content.offsetWidth + 20
  });
  content.style.zoom = z === 1 ? '' : String(z);
  if (typeof probePanelFill === 'function') probePanelFill(z); // bench 2.1.0 C2: then down to the bottom
  return z;
}

// wide: the bottom panel under the middle column (DRO, sliders, Mesin /
// Mode, Ganti Tool), open - bench 2.1.0 C2: the right column is the jog pad
// and the Probe panel down to the bottom; narrow: under the 3D View
function c5DockPanel() {
  var bottom = document.getElementById('c5bottom');
  var right = document.getElementById('c5colA');
  var left = document.getElementById('c5left');
  var main = document.getElementById('c5main');
  var content = document.getElementById('jogcontrols');
  if (!bottom || !right || !left || !main || !content) return;
  var wide = window.innerWidth >= C5_WIDE;
  var zoom = parseFloat(content.style.zoom) || 1;
  if (bottom.parentNode === right) bottom.style.display = 'none'; // measure column A without it
  var room = (main.getBoundingClientRect().bottom - right.getBoundingClientRect().bottom - 14) / zoom - 10;
  bottom.style.display = '';
  var dock = wide && room >= C5_DOCK_MIN_H;
  if (dock && bottom.parentNode !== right) {
    right.appendChild(bottom);
  } else if (!dock && bottom.parentNode !== left) {
    left.appendChild(bottom);
    c5SetPanel(c5PanelWanted(), false);
  }
  $(main).toggleClass('c5-docked', dock);
  if (dock) {
    $(bottom).removeClass('collapsed');
    bottom.style.height = Math.floor(room) + 'px';
  }
}

function c5Layout() {
  c5FitMain();
  fitControlColumns();
  c5DockPanel();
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
