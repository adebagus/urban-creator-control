// Toolbar with USB port/connect/disconnect
// Is the CONTROLLER itself still moving a program, whatever the server thinks? The server's
// connectionStatus is an assumption (it becomes 2 "Connected" the moment its own queue is
// dumped), runStatus is what the controller reports in its status reports: "Run", "Hold:0" /
// "Hold:1". While that is so the jog buttons stay disabled and Stop stays enabled; they
// follow the controller's own "Idle", not the server's guess.
//
// "Jog" is deliberately NOT in this list: a continuous jog is ended by the mouse-up
// on the very button that is held. Disabling that button while the controller reports
// "Jog" would swallow the mouse-up (Chromium delivers no mouse events to a disabled
// button), and the jog would run on instead of stopping.
var CONTROLLER_BUSY_RE = /^(Run|Hold)(:|$)/;

function controllerIsBusy(status) {
  return !!(status && status.comms && typeof status.comms.runStatus === 'string' && CONTROLLER_BUSY_RE.test(status.comms.runStatus));
}

function setConnectBar(val, status) {
  // Bench 2.1.0 B9: a new state re-lays the ribbon out - ignore clicks there for a moment (ribbon-guard.js)
  if (typeof ribbonLayoutChanged === 'function') ribbonLayoutChanged(val);
  // after-bench 4: Mode / Mesin / Ganti Tool dimmed while not connected - not hidden, so nothing moves (B9)
  $('.ribbon-machine').toggleClass('uc-offline', !(val > 0));
  if (val == 0) { // Not Connected Yet
    // bench 30 Nov: MODE shows Router (the firmware default, $32=0) until a $$ says otherwise
    if (typeof machineModeShowDefault === 'function') machineModeShowDefault();
    // Status Badge
    $('#connectStatus').html(t('ui:status.portNot'));
    // Connect/Disconnect Button
    $("#disconnectBtn").hide();
    $("#flashBtn").hide();
    $('#portUSB').parent().show();
    $("#connectBtn").show();
    $("#scanBtn").show();
    $("#driverBtn").show();
    if ($('#portUSB').val() != "") {
      $("#connectBtn").attr('disabled', false);
    } else {
      $("#connectBtn").attr('disabled', true);
    }
    $('#portUSB').parent(".select").addClass('success')
    $('#portUSB').parent(".select").removeClass('alert')
    $('.macrobtn').removeClass('disabled')
    $('.grblCalibrationMenu').addClass("disabled")
    // Set Port Dropdown to Current Value
    // Not applicable to Status 0 as its set by populatePortsMenu();

  } else if (val == 1 || val == 2) { // Connected, but not Playing yet
    // Status Badge
    $('#connectStatus').html(t('ui:status.portConnected'));
    // Connect/Disconnect Button
    $("#connectBtn").hide();
    $("#scanBtn").hide();
    $("#driverBtn").hide();
    $('#portUSB').parent().hide();
    $("#connectBtn").attr('disabled', false);
    $("#disconnectBtn").show();
    $("#flashBtn").hide();

    // Port Dropdown
    //$('#portUSB').parent(".select").addClass('disabled')
    $('#portUSB').parent(".select").removeClass('success')
    $('#portUSB').parent(".select").addClass('alert')
    // Set Port Dropdown to Current Value
    $("#portUSB").val(status.comms.interfaces.activePort);
    $('.macrobtn').removeClass('disabled')
    $('.grblCalibrationMenu').removeClass("disabled")

  } else if (val == 3) { // Busy Streaming GCODE
    // Status Badge
    $('#connectStatus').html(t('ui:status.portConnected'));
    // Connect/Disconnect Button
    $("#connectBtn").hide();
    $("#scanBtn").hide();
    $("#driverBtn").hide();
    $('#portUSB').parent().hide();
    $("#connectBtn").attr('disabled', false);
    $("#disconnectBtn").show();
    $("#flashBtn").hide();
    // Port Dropdown
    //$('#portUSB').parent(".select").addClass('disabled')
    $('#portUSB').parent(".select").removeClass('success')
    $('#portUSB').parent(".select").addClass('alert')
    // Set Port Dropdown to Current Value
    $("#portUSB").val(status.comms.interfaces.activePort);
    $('.macrobtn').addClass('disabled')
    $('.grblCalibrationMenu').addClass("disabled")

  } else if (val == 4) { // Paused
    // Status Badge
    $('#connectStatus').html(t('ui:status.portConnected'));
    // Connect/Disconnect Button
    $("#connectBtn").hide();
    $("#scanBtn").hide();
    $("#driverBtn").hide();
    $('#portUSB').parent().hide();
    $("#connectBtn").attr('disabled', false);
    $("#disconnectBtn").show();
    $("#flashBtn").hide();
    // Port Dropdown
    //$('#portUSB').parent(".select").addClass('disabled')
    $('#portUSB').parent(".select").removeClass('success')
    $('#portUSB').parent(".select").addClass('alert')
    // Set Port Dropdown to Current Value
    $("#portUSB").val(status.comms.interfaces.activePort);
    $('.macrobtn').removeClass('disabled')
    $('.grblCalibrationMenu').addClass("disabled")

  } else if (val == 5) { // Alarm State
    // Status Badge
    $('#connectStatus').html(t('ui:status.portConnected'));
    // Connect/Disconnect Button
    $("#connectBtn").hide();
    $("#scanBtn").hide();
    $("#driverBtn").hide();
    $('#portUSB').parent().hide();
    $("#connectBtn").attr('disabled', false);
    $("#disconnectBtn").show();
    $("#flashBtn").hide();
    // Port Dropdown
    //$('#portUSB').parent(".select").addClass('disabled')
    $('#portUSB').parent(".select").removeClass('success')
    $('#portUSB').parent(".select").addClass('alert')
    // Set Port Dropdown to Current Value
    $("#portUSB").val(status.comms.interfaces.activePort);
    $('.macrobtn').removeClass('disabled')
    $('.grblCalibrationMenu').addClass("disabled")
  } else if (val == 6) { // Firmware Upgrade State
    // Status Badge
    $('#connectStatus').html(t('ui:status.portFlashing'));
    // Connect/Disconnect Button
    $("#connectBtn").hide();
    $("#scanBtn").hide();
    $("#driverBtn").hide();
    $('#portUSB').parent().hide();
    $("#connectBtn").attr('disabled', false);
    $("#disconnectBtn").hide();
    $("#flashBtn").show();
    // Port Dropdown
    //$('#portUSB').parent(".select").addClass('disabled')
    $('#portUSB').parent(".select").removeClass('success')
    $('#portUSB').parent(".select").addClass('alert')
    // Set Port Dropdown to Current Value
    $("#portUSB").val(status.comms.interfaces.activePort);
    $('.macrobtn').removeClass('disabled')
    $('.grblCalibrationMenu').addClass("disabled")
  }
}

// Toolbar with play/pause/stop
function setControlBar(val, status) {
  if (val == 0) { // Not Connected Yet
    if (toolchanges && toolchanges.length) {
      $('#runToolsBtn').hide().attr('disabled', true);
      $('#runBtn').hide().attr('disabled', true);
    } else {
      $('#runToolsBtn').hide().attr('disabled', true);
      $('#runBtn').hide().attr('disabled', true);
    }
    $('#grblProbeMenu').hide().attr('disabled', true);
    $('#chkSizeGroup').hide(); $('#chkSize').attr('disabled', true);
    $('#resumeBtn').hide().attr('disabled', true);
    $('#pauseBtn').hide().attr('disabled', true);
    $('#stopBtn').hide().attr('disabled', true);
    $('#toolBtn').hide().attr('disabled', true);
    $('#toolBtn2').hide().attr('disabled', true);

    if (grblParams['$22'] == 1) {
      $('#homeBtn').hide().attr('disabled', true);
    } else {
      $('#homeBtn').hide().attr('disabled', true);
    }

    $('.estop').hide()
    $('#controlBtnGrp').hide();
    $("#grblSettings").hide(); // Hide Grbl Settings if it was Open
    $('#grblconfig').empty();
  } else if (val == 1 || val == 2) { // Connected, but not Playing yet
    $('#grblProbeMenu').show().attr('disabled', false);
    if (typeof ace !== 'undefined') {
      if (toolchanges.length) {
        if (status.machine.inputs.includes('D')) {
          $('#runToolsBtn').show().attr('disabled', true);
          $('#runBtn').hide().attr('disabled', true);
        } else {
          $('#runToolsBtn').show().attr('disabled', editor.session.getLength() < 2);
          $('#runBtn').hide().attr('disabled', editor.session.getLength() < 2);
        }
        if (webgl) {
          $('#chkSizeGroup').show(); $('#chkSize').attr('disabled', editor.session.getLength() < 2);
        } else {
          $('#chkSizeGroup').show(); $('#chkSize').attr('disabled', true);
        }

      } else {
        $('#runToolsBtn').hide().attr('disabled', editor.session.getLength() < 2);
        if (status.machine.inputs.includes('D')) {
          $('#runBtn').show().attr('disabled', true);
        } else {
          $('#runBtn').show().attr('disabled', editor.session.getLength() < 2);
        }

        if (webgl) {
          $('#chkSizeGroup').show(); $('#chkSize').attr('disabled', editor.session.getLength() < 2);
        } else {
          $('#chkSizeGroup').show(); $('#chkSize').attr('disabled', true);
        }
      }
    } else {
      if (status.machine.inputs.includes('D')) {
        $('#runBtn').show().attr('disabled', true);
      } else {
        $('#runBtn').show().attr('disabled', false);
      }
      $('#runToolsBtn').hide().attr('disabled', false);
    }
    $('#resumeBtn').hide().attr('disabled', true);
    $('#pauseBtn').hide().attr('disabled', true);
    // Stop stays usable while the controller still reports Run/Hold, even though the server
    // already says "Connected" (e.g. its queue was dumped but the machine is still moving)
    $('#stopBtn').show().attr('disabled', !controllerIsBusy(status));
    $('#toolBtn').show().attr('disabled', false);
    $('#toolBtn2').show().attr('disabled', false);
    if (grblParams['$22'] == 1) {
      $('#homeBtn').show().attr('disabled', false);
    } else {
      $('#homeBtn').show().attr('disabled', true);
    }
    $('.estop').show()
    $('#controlBtnGrp').show();
  } else if (val == 3) { // Busy Streaming GCODE
    $('#grblProbeMenu').show().attr('disabled', true);

    if (toolchanges.length) {
      $('#runToolsBtn').hide().attr('disabled', true);
      $('#runBtn').hide().attr('disabled', true);
    } else {
      $('#runToolsBtn').hide().attr('disabled', true);
      $('#runBtn').hide().attr('disabled', true);
    }
    $('#chkSizeGroup').show(); $('#chkSize').attr('disabled', true);
    if (status && status.comms && status.comms.runStatus === 'Tool') {
      // C14: grblHAL waits at an M6 for a cycle start - Lanjutkan Job sends it
      $('#resumeBtn').show().attr('disabled', false);
      $('#pauseBtn').hide().attr('disabled', true);
    } else {
      $('#resumeBtn').hide().attr('disabled', true);
      $('#pauseBtn').show().attr('disabled', false);
    }
    $('#stopBtn').show().attr('disabled', false);
    $('#toolBtn').show().attr('disabled', false);
    $('#toolBtn2').show().attr('disabled', false);
    if (grblParams['$22'] == 1) {
      $('#homeBtn').show().attr('disabled', true);
    } else {
      $('#homeBtn').show().attr('disabled', true);
    }
    $('.estop').show()
    $('#controlBtnGrp').show();
  } else if (val == 4) { // Paused
    $('#grblProbeMenu').show().attr('disabled', true);

    if (toolchanges.length) {
      $('#runToolsBtn').hide().attr('disabled', true);
      $('#runBtn').hide().attr('disabled', true);
    } else {
      $('#runToolsBtn').hide().attr('disabled', true);
      $('#runBtn').hide().attr('disabled', true);
    }
    $('#chkSizeGroup').show(); $('#chkSize').attr('disabled', true);
    if (status.machine.inputs.includes('D')) {
      $('#resumeBtn').hide().attr('disabled', true);
      $('#pauseBtn').show().attr('disabled', true);
    } else {
      $('#resumeBtn').show().attr('disabled', false);
      $('#pauseBtn').hide().attr('disabled', true);
    }

    $('#stopBtn').show().attr('disabled', false);
    $('#toolBtn').show().attr('disabled', false);
    $('#toolBtn2').show().attr('disabled', false);
    if (grblParams['$22'] == 1) {
      $('#homeBtn').show().attr('disabled', true);
    } else {
      $('#homeBtn').show().attr('disabled', true);
    }
    $('.estop').show()
    $('#controlBtnGrp').show();
  } else if (val == 5) { // Alarm State
    $('#grblProbeMenu').show().attr('disabled', true);

    if (toolchanges.length) {
      $('#runToolsBtn').show().attr('disabled', true);
      $('#runBtn').hide().attr('disabled', true);
    } else {
      $('#runToolsBtn').hide().attr('disabled', true);
      $('#runBtn').show().attr('disabled', true);
    }
    // $('#runBtn').show().attr('disabled', true);
    $('#chkSizeGroup').show(); $('#chkSize').attr('disabled', true);
    $('#resumeBtn').hide().attr('disabled', true);
    $('#pauseBtn').hide().attr('disabled', true);
    $('#stopBtn').show().attr('disabled', true);
    $('#toolBtn').show().attr('disabled', true);
    $('#toolBtn2').show().attr('disabled', true);
    if (grblParams['$22'] == 1) {
      $('#homeBtn').show().attr('disabled', false);
    } else {
      $('#homeBtn').show().attr('disabled', true);
    }
    $('.estop').show()
    $('#controlBtnGrp').show();
  } else if (val == 6) { // Firmware Upgrade State
    $('#grblProbeMenu').show().attr('disabled', true);

    if (toolchanges.length) {
      $('#runToolsBtn').hide().attr('disabled', true);
      $('#runBtn').hide().attr('disabled', true);
    } else {
      $('#runToolsBtn').hide().attr('disabled', true);
      $('#runBtn').hide().attr('disabled', true);
    }
    $('#chkSizeGroup').show(); $('#chkSize').attr('disabled', true);
    $('#resumeBtn').hide().attr('disabled', true);
    $('#pauseBtn').hide().attr('disabled', true);
    $('#stopBtn').hide().attr('disabled', true);
    $('#toolBtn').hide().attr('disabled', true);
    $('#toolBtn2').hide().attr('disabled', true);
    if (grblParams['$22'] == 1) {
      $('#homeBtn').hide().attr('disabled', true);
    } else {
      $('#homeBtn').show().attr('disabled', true);
    }
    $('.estop').hide()
    $('#controlBtnGrp').hide();
  }
}

function setJogPanel(val, status) {
  if (val == 0) { // Not Connected Yet
    // Show panel and resize editor
    // $("#jogcontrols").slideUp(20);
    // $('#console').scrollTop($("#console")[0].scrollHeight - $("#console").height());
    if (editor) {
      editor.resize()
    }
    $('.jogbtn').attr('disabled', true);
    $('#xPos').html('0.00');
    $('#yPos').html('0.00');
    $('#zPos').html('0.00');

  } else if (val == 1 || val == 2) { // Connected, but not Playing yet
    // Show panel and resize editor
    // $('#console').scrollTop($("#console")[0].scrollHeight - $("#console").height());
    if (editor) {
      editor.resize()
    }
    // active only once the controller itself reports it is not running/holding a program
    $('.jogbtn').attr('disabled', controllerIsBusy(status));

  } else if (val == 3) { // Busy Streaming GCODE
    // Show panel and resize editor
    if (editor) {
      editor.resize()
    }
    // $("#jogcontrols").slideDown(20);
    // C14: grblHAL stopped at an M6 ("Tool") lets the operator jog to change the tool
    $('.jogbtn').attr('disabled', !(status && status.comms && status.comms.runStatus === 'Tool'));

  } else if (val == 4) { // Paused
    // Show panel and resize editor
    if (editor) {
      editor.resize()
    }
    $('.jogbtn').attr('disabled', true);

  } else if (val == 5) { // Alarm State
    // Show panel and resize editor
    // $('#console').scrollTop($("#console")[0].scrollHeight - $("#console").height());
    if (editor) {
      editor.resize()
    }
    $('.jogbtn').attr('disabled', true);

  } else if (val == 6) { // Firmware Upgrade State
    // Show panel and resize editor
    // $("#jogcontrols").slideUp(20);
    // $('#console').scrollTop($("#console")[0].scrollHeight - $("#console").height());
    if (editor) {
      editor.resize()
    }
    $('.jogbtn').attr('disabled', true);
    $('#xPos').html('0.00');
    $('#yPos').html('0.00');
    $('#zPos').html('0.00');

  }
  // C7: Mythos with $309=1 - A drives Y2, its buttons stay disabled (mythos.js)
  if (typeof applyMythosALock === 'function') {
    applyMythosALock(status);
  }
}

function setConsole(val, status) {
  if (val == 0) { // Not Connected Yet
    if (!$('#command').attr('disabled')) {
      $('#command').attr('disabled', true);
    }
    $("#sendCommand").prop('disabled', true);
  } else if (val == 0 || val == 2) { // Connected, but not Playing yet
    $("#command").attr('disabled', false);
    $("#sendCommand").prop('disabled', false);
  } else if (val == 3) { // Busy Streaming GCODE
    if (!$('#command').attr('disabled')) {
      $('#command').attr('disabled', true);
    }
    $("#sendCommand").prop('disabled', true);
  } else if (val == 4) { // Paused
    if (!$('#command').attr('disabled')) {
      $('#command').attr('disabled', true);
    }
    // the backend refuses console commands while paused - Send must not look usable
    $("#sendCommand").prop('disabled', true);
  } else if (val == 5) { // Alarm State
    $("#command").attr('disabled', false);
    $("#sendCommand").prop('disabled', false);
  } else if (val == 6) { // Firmware Upgrade State
    if (!$('#command').attr('disabled')) {
      $('#command').attr('disabled', true);
    }
    $("#sendCommand").prop('disabled', true);
  }
  setConsoleJobLock(val);
}

// During a job the console input is disabled (above) - make that plain: greyed
// out, and the placeholder says why and what to do. Restored afterwards.
// C9: texts in app/i18n/ui.<lang>.json
var CONSOLE_JOB_LOCK_TEXT = {
  3: 'ui:console.lockRunning',
  4: 'ui:console.lockPaused',
};
function setConsoleJobLock(val) {
  var input = $('#command');
  if (!input.length) return;
  if (input.data('placeholderIdle') === undefined) {
    input.data('placeholderIdle', input.attr('placeholder') || '');
  }
  var text = CONSOLE_JOB_LOCK_TEXT[val] ? t(CONSOLE_JOB_LOCK_TEXT[val]) : '';
  var placeholder = text || input.data('placeholderIdle');
  if (input.attr('placeholder') !== placeholder) {
    input.attr('placeholder', placeholder);
  }
  input.toggleClass('console-job-locked', !!text);
  input.closest('.input').toggleClass('console-job-locked', !!text);
}