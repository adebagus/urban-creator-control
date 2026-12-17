var socket, laststatus;;
var server = ''; //192.168.14.100';
var programBoard = {};
var grblParams = {}
var smoothieParams = {}
var nostatusyet = true;
var safeToUpdateSliders = false;
var laststatus, lastsysinfo
var simstopped = false;
var bellstate = false;
var toast = Metro.toast.create;
var unit = "mm"
var waitingForStatus = false;
var openDialogs = [];


$(document).ready(function() {
  initSocket();

  $("#command").inputHistory({
    enter: function() {
      $("#sendCommand").click();
    }
  });

  $("form").submit(function() {
    return false;
  });
});

var limitSettingsRefreshTimer = null;

function showGrbl(bool, firmware) {
  //console.log(firmware)
  // grblHAL settings enumeration ($ES, see grbl-settings-enum.js): remember which platform this connection
  // is ('' on disconnect) - $ES is only ever sent to grblHAL that reports ENUMS.
  grblEnumSetPlatform(bool && firmware ? firmware.platform : '');
  if (bool && typeof socket !== 'undefined' && socket) socket.emit('refreshWcs'); // Pemulihan 2c: the zero ($#) once idle
  if (bool) {
    if (firmware.platform == "grblHAL" || firmware.platform == "gnea") { // Doesn't use $$ settings, uses config.yaml
      setTimeout(function() {
        sendGcode('$$')
      }, 500);
    } else if (firmware.platform == "FluidNC") {
      // Show FluidNC specific tabs and buttons
      setTimeout(function() {
        sendGcode('$CD')
      }, 500);
    }

    setTimeout(function() {
      sendGcode('$I')
    }, 700);

    setTimeout(function() {
      sendGcode('$G')
    }, 900);

    $("#grblButtons").show()
    $("#firmwarename").html(firmware.platform)

    // P9: a controller just (re)connected - offer to recover an interrupted job
    // (non-blocking banner, once per record; see resume.js).
    if (typeof offerRecoveryOnReconnect === 'function') {
      offerRecoveryOnReconnect()
    }

  } else { // Hide
    $("#grblButtons").hide()
    $("#firmwarename").html('')
  }
  if (localStorage.getItem('jogOverride')) {
    jogOverride(localStorage.getItem('jogOverride'))
  }

}

function printLogModern(icon, source, string, printLogCls) {
  if (!disableSerialLog) {
    if (document.getElementById("console") !== null) {
      if (string.isString) {
        string = string.replace(/\r\n|\n|\r/, "<br />");
      }
      if ($('#console p').length > 300) {
        // remove oldest if already at 300 lines
        $('#console p').first().remove();
      }
      var template = '<p class="pf">';
      if (icon) {
        template += icon
      }
      var time = new Date();
      template += '<span class="fg-dark">[' + (time.getHours() < 10 ? '0' : '') + time.getHours() + ":" + (time.getMinutes() < 10 ? '0' : '') + time.getMinutes() + ":" + (time.getSeconds() < 10 ? '0' : '') + time.getSeconds() + ']</span> ';

      if (source) {
        template += "<span class='fg-darkRed'>[ " + source + " ] </span>"
      } else {
        template += "<span class='fg-darkRed'>[  ] </span>"
      }
      if (string) {
        template += "<span class='" + printLogCls + "'>" + string + "</span>"
      }
      $('#console').append(template);
      $('#console').scrollTop(($("#console")[0].scrollHeight - $("#console").height()) + 20);
    }
  }
};

function printLog(string) {
  if (!disableSerialLog) {
    if (document.getElementById("console") !== null) {
      if (string.isString) {
        // split(/\r\n|\n|\r/);
        string = string.replace(/\r\n|\n|\r/, "<br />");
      }
      if ($('#console p').length > 100) {
        // remove oldest if already at 300 lines
        $('#console p').first().remove();
      }
      var template = '<p class="pf">';
      var time = new Date();

      template += '<span class="fg-dark">[' + (time.getHours() < 10 ? '0' : '') + time.getHours() + ":" + (time.getMinutes() < 10 ? '0' : '') + time.getMinutes() + ":" + (time.getSeconds() < 10 ? '0' : '') + time.getSeconds() + ']</span> ';
      template += string;
      $('#console').append(template);
      $('#console').scrollTop(($("#console")[0].scrollHeight - $("#console").height()) + 20);
    }
  }
};

// Audit 2.1.2 (3): the LAN PIN. The Jog Widget's QR code opens /jog?pin=NNNNNN;
// the page keeps it, so later visits (and reconnects) send it by themselves.
var lanPinShown = ''; // on this PC: the PIN to show in the Jog Widget
var lanPinAsking = false;

function lanPinForPage() {
  try {
    var m = /[?&]pin=(\d{4,8})(?:&|$)/.exec(window.location.search || '');
    if (m) localStorage.setItem('ucLanPin', m[1]);
    return localStorage.getItem('ucLanPin') || '';
  } catch (e) {
    return '';
  }
}

function askLanPin() {
  if (lanPinAsking) return;
  lanPinAsking = true;
  var hadPin = !!lanPinForPage();
  var pin = window.prompt(t(hadPin ? 'ui:comms.pinWrong' : 'ui:comms.pinPrompt'));
  lanPinAsking = false;
  pin = String(pin || '').replace(/\D/g, '');
  if (pin) {
    try {
      localStorage.setItem('ucLanPin', pin);
    } catch (e) {}
    setTimeout(function() {
      socket.connect();
    }, 500);
  } else {
    $("#websocketstatus").html(t('ui:comms.pinNeeded'));
  }
}

function initSocket() {
  // P9: drop the legacy client-side recovery value. Nothing reads it any more,
  // and a leftover would only be stale data - the server owns this now.
  try {
    localStorage.removeItem('gcodeLineNumber');
  } catch (e) {}

  socket = io.connect(server, {
    'timeout': 60000,
    'connect timeout': 60000,
    // Audit 2.1.2 (3): a phone/tablet on the network needs the LAN PIN (from
    // the Jog Widget's QR code, or typed once); asked again on every reconnect
    auth: function(cb) {
      cb({ pin: lanPinForPage() });
    }
  }); // socket.io init
  socket.on('connect_error', function(err) {
    if (err && err.message === 'pin') askLanPin();
  });
  // this PC's own window is told the PIN, for the Jog Widget
  socket.on('lanPin', function(pin) {
    lanPinShown = String(pin || '');
  });
  var icon = ''
  var source = "websocket"
  var string = t('ui:log.wsStarted')
  var printLogCls = "fg-darkGreen"
  printLogModern(icon, source, string, printLogCls)
  setTimeout(function() {
    populatePortsMenu();
  }, 2000);

  socket.on('disconnect', function() {
    console.log("WEBSOCKET DISCONNECTED")
    var icon = ''
    var source = "websocket"
    var string = t('ui:log.wsLost')
    var printLogCls = "fg-darkRed"
    printLogModern(icon, source, string, printLogCls)
    $("#websocketstatus").html(t('ui:comms.disconnected'))
  });

  socket.on('connect', function() {
    $("#websocketstatus").html(t('ui:comms.connected'))
  });

  socket.on('gcodeupload', function(data) {
    var icon = ''
    var source = "api"
    var string = t('ui:log.apiGcode')
    var printLogCls = "fg-darkGreen"
    printLogModern(icon, source, string, printLogCls)

    if (data.gcode.length > 10000000) {
      gcode = data.gcode
      editor.session.setValue("GCODE " + data.filename + " is too large (" + (data.gcode.length / 1024).toFixed(0) + "kB) to load into the GCODE Editor. \nIf you need to edit it inside CONTROL, please use a standalone text editing application and reload it ");
    } else {
      editor.session.setValue(data.gcode);
      gcode = false;
    }

    loadedFileName = data.filename;

    setWindowTitle()
    parseGcodeInWebWorker(data.gcode)
    $('#controlTab').click()
    if (webgl) {
      $('#gcodeviewertab').click();
    } else {
      $('#gcodeeditortab').click()
    }
    jobNeedsHoming();
  });

  socket.on('gcodeupload', function(data) {
    var icon = ''
    var source = "api"
    var string = t('ui:log.apiFocus')
    var printLogCls = "fg-darkGreen"
    printLogModern(icon, source, string, printLogCls)
  });

  socket.on('integrationpopup', function(data) {
    var icon = ''
    var source = "api"
    var string = t('ui:log.integration', { from: data })
    var printLogCls = "fg-darkGreen"
    printLogModern(icon, source, string, printLogCls)
    $('#controlTab').click()
    $('#consoletab').click()
  });

  socket.on('updatedata', function(data) {
    // console.log(data.length, data)
    var icon = ''
    var source = data.command
    var string = data.response
    var printLogCls = "fg-darkGreen"
    printLogModern(icon, source, string, printLogCls)
  });

  socket.on('updateready', function(data) {
    // 0 = not connected
    // 1 = Connected, but not Playing yet
    // 2 = Connected, but not Playing yet
    // 3 = Busy Streaming GCODE
    // 4 = Paused
    // 5 = Alarm State
    // 6 = Firmware Upgrade State
    if (laststatus.comms.connectionStatus < 3 && !continuousJogRunning) {
      $('#availVersion').html(data)
      getReleaseStats()
      getChangelog();
      Metro.dialog.open('#downloadUpdate')
    }

  });

  socket.on('updateprogress', function(data) {
    $('#downloadprogress').html(data + "%");
  });

  socket.on('fluidncConfig', function(data) {
    console.log(data);
    var fluidnceditor = ace.edit("fluidnceditor");
    fluidnceditor.setTheme('ace/theme/sqlserver')
    fluidnceditor.session.setMode("ace/mode/yaml");
    fluidnceditor.session.setValue(data); // from samplefile.js
    $('#fluidncSettings').show()
    var fluidncJSON = YAML.parse(data);
    console.log(fluidncJSON)
    //yamlString = YAML.stringify(nativeObject[, inline /* @integer depth to start using inline notation at */[, spaces /* @integer number of spaces to use for indentation */] ]);


  });



  socket.on('data', function(data) {
    // console.log(data)
    // the answer to our own $ES request (raw [SETTING:...] protocol lines) is kept, not printed
    if (grblEnumHandleData(data)) return;
    // C9: a server message carries its key - shown in the app language (the response is its Indonesian text)
    var toPrint = escapeHTML(data.i18n && data.i18n.key ? t(data.i18n.key, data.i18n.vars) : data.response);

    var lineColor = "fg-dark"
    if (data.type == "error") {
      lineColor = "fg-darkRed"
    } else if (data.type == "success") {
      lineColor = "fg-darkGreen"
    } else if (data.type == "info") {
      lineColor = "fg-dark"
    }

    // look for grbl settings change and update grblparams variable
    // matches $number(s)=
    if (/^\$\d*=/.test(data.command) && data.response == 'ok') {
      grblSettings(data.command)
      // $21/$22 typed in the console: confirm the firmware's real value with a
      // $$ (as toggleATC() does for $341) - the badges follow it.
      if (/^\$2[12]=/.test(data.command)) {
        clearTimeout(limitSettingsRefreshTimer); // $21 and $22 together: one $$
        limitSettingsRefreshTimer = setTimeout(function() {
          sendGcode('$$');
        }, 300);
      }
    }

    // Parse Grbl Settings Feedback
    if (data.response.indexOf('$') === 0) {

      var key = data.response.split('=')[0].substr(1);
      var descr = grblSettingName(key, true)
      toPrint = data.response + "  ;" + descr
      var icon = ''
      var source = data.command
      var string = toPrint
      var printLogCls = lineColor
      printLogModern(icon, source, string, printLogCls)

      if (data.response.match(/\$(\d+)(=)/)) {
        if (typeof grblSettings !== 'undefined') {
          grblSettings(data.response)
        }
      }

    } else {
      var icon = ''
      var source = data.command
      var string = toPrint
      var printLogCls = lineColor
      printLogModern(icon, source, string, printLogCls)
    };

  });

  socket.on("grbl", function(data) {
    console.log(data)
    showGrbl(true, data)
  });

  socket.on("jobComplete", function(data) {
    if (typeof recoveryFeedStop === 'function' && data && data.jobStartTime) recoveryFeedStop(true); // Pemulihan 2f: the cut ended
    if (typeof recoveryPreviewClear === 'function' && data && data.jobStartTime) recoveryPreviewClear(); // Pemulihan 2g

    // The server emits jobComplete from send1Q's "queue is empty" branch, which
    // also runs for a stopped/interrupted job or a lone console command
    // (failed:true). Only a job that genuinely ran to the end (completed and
    // not failed) may print "JOB COMPLETE" or be written to the job history -
    // one flag, used by every branch below, so they cannot drift apart.
    var isRealCompletion = !!(data.completed && !data.failed);

    // Jobstats.js
    if (isRealCompletion && data.jobStartTime && data.jobEndTime) {
      console.log("jobComplete", data)
      var runTime = data.jobEndTime - data.jobStartTime; // in Milliseconds
      $('#timeRemaining').html(t('ui:log.done', { time: msToTime(runTime) }));
      if (object && object.userData != undefined) {
        var estimateTime = object.userData.totalTime; // in Minutes
      } else {
        var estimateTime = 0;
      }
      var startDate = new Date(data.jobStartTime);
      var startDateString = startDate.toString();
      var endDate = new Date(data.jobEndTime);
      var endDateString = endDate.toString();
      var completionStatus = "complete"
      if (data.failed) {
        completionStatus = "incomplete"
      }
      console.log("Completed: " + completionStatus + " / Filename: " + loadedFileName + " / Estimated Runtime: " + timeConvert(estimateTime) + " / Streaming Runtime: " + msToTime(runTime) + " / Start Date: " + startDateString + " / End Date: " + endDateString)
      var completedJob = {
        "completed": !data.failed, // Did job complete?
        "filename": loadedFileName, // File Name
        "estruntime": estimateTime, // in Minutes
        "streamruntime": runTime,
        "startdate": data.jobStartTime,
        "enddate": data.jobEndTime
      }
      storeJob(completedJob);

    }

    // With jobCompletedMsg Message
    if (data.jobCompletedMsg && data.jobCompletedMsg.length > 0) {
      if (data.jobStartTime && data.jobEndTime) {
        var runTime = data.jobEndTime - data.jobStartTime;
        $("#completeMsgDiv").html(t('ui:log.jobDone', { time: msToTime(runTime) }) + "<hr>" + data.jobCompletedMsg);
        $('#timeRemaining').html(t('ui:log.done', { time: msToTime(runTime) }));
      } else {
        $("#completeMsgDiv").html(data.jobCompletedMsg);
        $('#timeRemaining').html(t('ui:log.done', { time: msToTime(runTime) }));
      }
      Metro.dialog.open("#completeMsgModal");
      if (isRealCompletion) {
        var icon = ''
        var source = "JOB COMPLETE"
        var string = t('ui:log.jobDone', { time: msToTime(runTime) }) + " / " + data.jobCompletedMsg
        var printLogCls = "fg-darkGreen"
        printLogModern(icon, source, string, printLogCls)
      }
      $('#timeRemaining').html(t('ui:log.done', { time: msToTime(runTime) }));
    } else if (isRealCompletion && data.jobStartTime && data.jobEndTime) {
      // Without jobCompletedMsg Message (Normal Job)
      var runTime = data.jobEndTime - data.jobStartTime;
      var icon = ''
      var source = "JOB COMPLETE"
      var string = t('ui:log.jobDone', { time: msToTime(runTime) })
      var printLogCls = "fg-darkGreen"
      printLogModern(icon, source, string, printLogCls)
      $('#timeRemaining').html(t('ui:log.done', { time: msToTime(runTime) }));
    }

    // Focus Button
    setTimeout(function() {
      $('#jobCompleteBtnOk').focus();
    }, 200)

    // Cleanup
    lastJobStartTime = false;
    // if (typeof object !== 'undefined' && object.userData != undefined) {
    //   var timeremain = object.userData.totalTime;
    //   if (!isNaN(timeremain)) {
    //     $('#timeRemaining').html(timeConvert(timeremain) + " / " + timeConvert(timeremain));
    //   }
    // }


  });

  // A job that had started streaming and was then stopped, interrupted or
  // wiped (Stop button, USB pulled, alarm reset). The server sends this
  // explicitly - and only for a real, in-progress job - so it is recorded in
  // the job history as an INCOMPLETE run with its real start and stop times.
  //
  // It is deliberately a different event from "jobComplete". A jobComplete with
  // failed:true and a start time is exactly the shape of the stale-reconnect
  // bug, so that handler above never writes history for anything failed; this
  // one is the only path that records an incomplete job, and the server cannot
  // produce it except at the moment a job actually dies.
  socket.on("jobStopped", function(data) {
    if (typeof recoveryFeedStop === 'function') recoveryFeedStop(true); // Pemulihan 2f
    if (typeof recoveryPreviewClear === 'function') recoveryPreviewClear(); // Pemulihan 2g
    // Must describe a real, timed run - anything else is noise, not history.
    if (!data || !(data.jobStartTime > 0) || !(data.jobEndTime >= data.jobStartTime)) return;
    // Only the desktop page loads the job-history code (jobstats.js).
    if (typeof storeJob !== 'function') return;

    var estimateTime = 0; // in Minutes
    if (typeof object !== 'undefined' && object && object.userData != undefined) {
      estimateTime = object.userData.totalTime;
    }
    console.log("jobStopped", data)
    storeJob({
      "completed": false, // always: a stopped job never completed, whatever the payload says
      "filename": loadedFileName,
      "estruntime": estimateTime,
      "streamruntime": data.jobEndTime - data.jobStartTime,
      "startdate": data.jobStartTime,
      "enddate": data.jobEndTime
    });
  });

  socket.on("machinename", function(data) {
    // P8: "data" here is the firmware's free-text $I= marker, not $32 - it
    // can drift out of sync with the real Laser mode setting (that's the
    // exact bug this was fixed for), so it's no longer used to drive the
    // Router/Laser checkmark. Just re-sync from the actual $32 instead.
    if (typeof syncMachineProfileCheckbox !== 'undefined') {
      syncMachineProfileCheckbox()
    }
    // P9: this fires on every fresh $$ dump regardless of which tab is
    // currently open - same reason syncMachineProfileCheckbox() is called
    // from here rather than only from grblPopulate() (which only runs when
    // the user happens to visit the Grbl Settings tab). Keeps the read-only
    // Hard Limit/Homing badges on the Machine Control screen live.
    if (typeof syncHardLimitAndHomingFromFirmware !== 'undefined') {
      syncHardLimitAndHomingFromFirmware()
    }
  });

  socket.on("queueCount", function(data) {
    if (typeof recoveryFeedOnLine === 'function' && data && data.length > 2) recoveryFeedOnLine(data[2]); // Pemulihan 2f
    // calc percentage
    var left = data[0]
    var total = data[1]
    var done = total - left;
    // [0, 0] = the server just emptied its queue (reset/stop/abort): no job.
    var donepercent = total > 0 ? done / total * 100 : 0
    var progressbar = $("#progressbar").data("progress");
    if (progressbar) {
      progressbar.val(donepercent);
    }

    // P9: the recovery line number used to be written to localStorage right
    // here. It is now persisted by the server (jobRecovery.js): this value was
    // a queue index that drifted from the real source line, and it lived in
    // the browser profile.

    if (laststatus) {
      if (laststatus.comms.connectionStatus == 3 && total > 0) {
        // data[2] = the original-file line the server just sent (tracked jobs). Without it
        // (probing, console commands) the queue index is the best available guess.
        var activeLine = (Number.isInteger(data[2]) && data[2] >= 1) ? data[2] : data[1] - data[0];
        editor.gotoLine(activeLine);
      }
      if (typeof object !== 'undefined' && done > 0) {
        if (object.userData !== 'undefined' && object.userData && object.userData.linePoints.length > 2) {
          var timeremain = object.userData.totalTime;
          if (!isNaN(timeremain)) {
            if (lastJobStartTime) {
              $('#timeRemaining').html(timeConvert((new Date().getTime() - lastJobStartTime) / 1000 / 60) + " / " + timeConvert(timeremain));
            }
          }
        }

      } else {
        $('#timeRemaining').empty();
      }
    }
    $('#gcodesent').html(t('ui:status.queue', { n: data[0] }));
  })

  // P9: the server found an unfinished job from an earlier run (or an earlier
  // connection this session) and is offering to recover it. The LAN
  // Jog-from-Phone page shares this file but has no recovery UI - and must
  // not pop a dialog on a phone - so it ignores this.
  // Pemulihan 2c: the zero changed - Urungkan for ~10 s
  socket.on('wcsChanged', function(e) {
    if (typeof wcsChangedNotice === 'function') wcsChangedNotice(e);
  });

  // usulan UI 2: the Pemulihan button follows the note (sent on connect and whenever it changes)
  socket.on('recoveryNote', function(note) {
    if (typeof recoveryNoteSet === 'function') recoveryNoteSet(note);
  });

  socket.on('recoveryOffer', function(info) {
    if (isJogWidget) return;
    if (typeof showRecoveryOffer === 'function') {
      showRecoveryOffer(info);
    }
  });

  // Bench 2.1.0 B7: Troubleshooting > Ekspor Log & Info - say it worked, and where
  socket.on('supportBundleResult', function(r) {
    if (isJogWidget || !r) return;
    var esc = function(s) {
      return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    };
    if (r.ok) {
      Metro.dialog.create({
        title: '<i class="fas fa-check-circle fg-green"></i> ' + t('ui:support.savedTitle'),
        content: '<p>' + t('ui:support.savedAt', { path: '<code style="word-break: break-all;">' + esc(r.path) + '</code>' }) + '</p>',
        removeOnClose: true,
        actions: [{
          caption: t('ui:support.openFolder'),
          cls: 'js-dialog-close success',
          onclick: function() {
            socket.emit('showSupportBundle');
          }
        }, {
          caption: 'OK',
          cls: 'js-dialog-close'
        }]
      });
    } else {
      Metro.dialog.create({
        title: '<i class="fas fa-exclamation-triangle fg-red"></i> ' + t('ui:support.failedTitle'),
        content: '<p>' + esc(r.msg || '') + '</p>',
        removeOnClose: true,
        actions: [{
          caption: 'OK',
          cls: 'js-dialog-close'
        }]
      });
    }
  });

  var alarmDialog = null; // the Alarm dialog on screen (bench 2.1.0 #4)

  socket.on('toastErrorAlarm', function(data) {
    console.log(data)
    var icon = ''
    var source = "ALARM"
    var string = data
    var printLogCls = "fg-darkRed"
    printLogModern(icon, source, string, printLogCls)

    // Bench 2.1.0 #4: one alarm dialog at a time - a new alarm replaces the
    // open one (with the E-stop held they came back one on top of another)
    if (alarmDialog) {
      try {
        Metro.dialog.close(alarmDialog);
      } catch (e) {}
      alarmDialog = null;
    }
    var dialog = Metro.dialog.create({
      clsDialog: 'dark',
      title: "<i class='fas fa-exclamation-triangle'></i> " + t('ui:alarmDlg.title'),
      content: "<i class='fas fa-exclamation-triangle fg-darkRed'></i>  " + data +
        '<div class="alarm-estop-hint" style="display: none;"><i class="fas fa-hand-paper"></i> ' + t('ui:alarmDlg.estopHint') + '</div>',
      removeOnClose: true,
      onClose: function() {
        if (alarmDialog === dialog) alarmDialog = null;
      },
      actions: [{
          caption: t('ui:alarmDlg.clear'),
          cls: "js-dialog-close alert closeAlarmBtn",
          onclick: function() {
            socket.emit('clearAlarm', 2)
          }
        },
        {
          caption: t('ui:alarmDlg.cancel'),
          cls: "js-dialog-close",
          onclick: function() {
            //
          }
        }
      ]
    });
    alarmDialog = dialog;
    if (typeof applyAlarmEstopHint === 'function') applyAlarmEstopHint(laststatus); // pin-indicators.js (not on the phone page)

    if (data.indexOf("ALARM: 6") == -1 && data.indexOf("ALARM: 7") == -1 && data.indexOf("ALARM: 8") == -1 && data.indexOf("ALARM: 9") == -1 && data.indexOf("ALARM: 10") == -1) {
      openDialogs.push(dialog);
    }

    setTimeout(function() {
      $(".closeAlarmBtn").focus();
    }, 200, )
    //
  });

  socket.on('toastError', function(data) {
    console.log(data)

    var icon = ''
    var source = "ERROR"
    var string = data
    var printLogCls = "fg-darkRed"
    printLogModern(icon, source, string, printLogCls)

    var dialog = Metro.dialog.create({
      title: "<i class='fas fa-exclamation-triangle'></i> Grbl Error:",
      content: "<i class='fas fa-exclamation-triangle fg-darkRed'></i>  " + data,
      clsDialog: 'dark',
      actions: [{
        caption: "OK",
        cls: "js-dialog-close alert closeErrorBtn",
        onclick: function() {
          socket.emit('clearAlarm', 2)
        }
      }]
    });
    openDialogs.push(dialog);
    setTimeout(function() {
      $(".closeErrorBtn").focus();
    }, 200, )
    //
  });

  socket.on("errorsCleared", function(data) {
    if (data) {
      for (i = 0; i < openDialogs.length; i++) {
        Metro.dialog.close(openDialogs[i]);
      }
      openDialogs.length = 0;
    }
  })

  socket.on('sysinfo', function(sysinfo) {
    if (!sysinfo) return; // not gathered yet - keep the last one (E4)
    console.log(sysinfo)
    lastsysinfo = sysinfo;

    // Guarded: only present when this is really an Electron build (see getSystemInfo() in index.js) -
    // an error here must not stop the rest of this handler from updating mobo/cpu/gpu/memory/os/ip.
    if (sysinfo.electron) {
      $("#electronversionspecs").html("v" + sysinfo.electron.version + " (Chromium " + sysinfo.electron.chrome + ", Node " + sysinfo.electron.node + ")")
    }

    var mobo = sysinfo.hardware.motherboard.manufacturer + " " + sysinfo.hardware.motherboard.model
    $("#mobospecs").html(mobo)


    var cpu = sysinfo.hardware.cpu[0].model
    $("#cpuspecs").html(cpu)

    var gpu = sysinfo.hardware.gpu[0].model + " (" + sysinfo.hardware.gpu[0].vram + "mb)"
    $("#gpuspecs").html(gpu)

    var memory = "Free: " + sysinfo.hardware.memory.free + " / Total: " + sysinfo.hardware.memory.total;
    $("#memoryspecs").html(memory)

    var operatingsys = sysinfo.operatingSystem.distro + " / " + sysinfo.operatingSystem.arch + " (" + sysinfo.operatingSystem.version + ")";
    $("#osspecs").html(operatingsys)



    // Bench 2.1.0 B5: masked - this page often ends up in a screenshot / video
    $("#ipspecs").html(maskedIpList(sysinfo.network))



  });

  socket.on('status', function(status) {

    if (nostatusyet) {
      // $('#windowtitle').html("OpenBuilds CONTROL v" + status.driver.version)
      setWindowTitle(status)
      if (status.driver.operatingsystem == "rpi") {
        $('#windowtitlebar').hide();
      }
    }
    nostatusyet = false;

    // if (!_.isEqual(status, laststatus)) {
    if (laststatus !== undefined) {

      if (!isJogWidget) {
        if (!_.isEqual(status.machine.position.offset, laststatus.machine.position.offset) || machineCoordinateSpace == false) {
          drawMachineCoordinates(status);
        }
      }

      if (!_.isEqual(status.comms.interfaces.ports, laststatus.comms.interfaces.ports)) {
        var string = "Detected a change in available ports: ";
        for (i = 0; i < status.comms.interfaces.ports.length; i++) {
          string += "[" + status.comms.interfaces.ports[i].path + "]"
        }

        if (!status.comms.interfaces.ports.length) {
          string += "[ No devices connected ]"
        }
        var icon = ''
        var source = "usb ports"
        //var string = string
        var printLogCls = "fg-dark"
        printLogModern(icon, source, string, printLogCls)
        laststatus.comms.interfaces.ports = status.comms.interfaces.ports;
        populatePortsMenu();
      }

      if (!_.isEqual(status.comms.interfaces.networkDevices, laststatus.comms.interfaces.networkDevices)) {
        var string = "Detected a change in IP devices: ";
        for (i = 0; i < status.comms.interfaces.networkDevices.length; i++) {
          string += "[" + status.comms.interfaces.networkDevices[i].ip + "]"
        }

        if (!status.comms.interfaces.networkDevices.length) {
          string += "[ No IP devices ]"
        }
        var icon = ''
        var source = "network ports"
        //var string = string
        var printLogCls = "fg-dark"
        printLogModern(icon, source, string, printLogCls)
        laststatus.comms.interfaces.networkDevices = status.comms.interfaces.networkDevices;
        populatePortsMenu();
      }

    }

    if (status.comms.runStatus.indexOf("Door") == 0) {
      var doorType = status.comms.runStatus.split(":")[1]
      var doorMsg = "";
      if (doorType == 0) {
        doorMsg += "Closed: Ready to Resume"
      }
      if (doorType == 1) {
        doorMsg += "Open: Paused"
      }
      if (doorType == 2) {
        doorMsg += "De-energising"
      }
      if (doorType == 3) {
        doorMsg += "Re-energising"
      }
      $('#runStatus').html(t('ui:status.door', { msg: doorMsg }));
      var icon = ''
      var source = "door"
      var printLogCls = "fg-dark"
    } else {
      $('#runStatus').html(t('ui:status.controller', { state: status.comms.runStatus }));
    }



    if (!disableDROupdates) {
      if (unit == "mm") {
        var xpos = status.machine.position.work.x.toFixed(3) + unit;
        var ypos = status.machine.position.work.y.toFixed(3) + unit;
        var zpos = status.machine.position.work.z.toFixed(3) + unit;
        var apos = status.machine.position.work.a.toFixed(3) + "deg";

        $(" #xPos ").attr('title', 'X Machine: ' + (status.machine.position.work.x + status.machine.position.offset.x).toFixed(3) + unit + "/ X Work: " + xpos);
        $(" #yPos ").attr('title', 'Y Machine: ' + (status.machine.position.work.y + status.machine.position.offset.y).toFixed(3) + unit + "/ Y Work: " + ypos);
        $(" #zPos ").attr('title', 'Z Machine: ' + (status.machine.position.work.z + status.machine.position.offset.z).toFixed(3) + unit + "/ Z Work: " + zpos);
        $(" #aPos ").attr('title', 'A Machine: ' + (status.machine.position.work.a + status.machine.position.offset.a).toFixed(3) + "deg" + "/ A Work: " + apos);

      } else if (unit == "in") {
        var xpos = (status.machine.position.work.x / 25.4).toFixed(3) + unit;
        var ypos = (status.machine.position.work.y / 25.4).toFixed(3) + unit;
        var zpos = (status.machine.position.work.z / 25.4).toFixed(3) + unit;
        var apos = status.machine.position.work.a.toFixed(3) + "deg";

        $(" #xPos ").attr('title', 'X Machine: ' + ((status.machine.position.work.x / 25.4) + (status.machine.position.offset.x / 25.4)).toFixed(3) + unit + "/ X Work: " + xpos);
        $(" #yPos ").attr('title', 'Y Machine: ' + ((status.machine.position.work.y / 25.4) + (status.machine.position.offset.y / 25.4)).toFixed(3) + unit + "/ Y Work: " + ypos);
        $(" #zPos ").attr('title', 'Z Machine: ' + ((status.machine.position.work.z / 25.4) + (status.machine.position.offset.z / 25.4)).toFixed(3) + unit + "/ Z Work: " + zpos);
        $(" #aPos ").attr('title', 'A Machine: ' + ((status.machine.position.work.a) + (status.machine.position.offset.a)).toFixed(3) + "deg" + "/ A Work: " + apos);


      }

      if ($('#xPos').html() != xpos) {
        $('#xPos').html(xpos);
      }
      if ($('#yPos').html() != ypos) {
        $('#yPos').html(ypos);
      }
      if ($('#zPos').html() != zpos) {
        $('#zPos').html(zpos);
      }
      if ($('#aPos').html() != apos) {
        $('#aPos').html(apos);
      }



    } else {
      $('#xPos').html('disabled');
      $('#yPos').html('disabled');
      $('#zPos').html('disabled');
    }

    if (webgl) {
      if (!disable3Drealtimepos) {
        if (!isJogWidget) {
          if (!simRunning) {
            cone.position.x = status.machine.position.work.x
            cone.position.y = status.machine.position.work.y
            cone.position.z = status.machine.position.work.z
          }
        }
      }
    }

    if (safeToUpdateSliders) {
      if ($('#fro').data('slider') && $('#tro').data('slider')) {
        $('#fro').data('slider').val(status.machine.overrides.feedOverride)
        $('#tro').data('slider').val(status.machine.overrides.spindleOverride)
      }
    }

    if (unit == "mm") {
      $("#realFeed").html(status.machine.overrides.realFeed + "mm/min");
      //$("#realSpeed").html("S=" + status.machine.overrides.realSpindle);
    } else if (unit == "in") {
      $("#realFeed").html((status.machine.overrides.realFeed / 25.4).toFixed(0) + "in/min");
      //$("#realSpeed").html(("S=" + status.machine.overrides.realSpindle / 25.4).toFixed(0) + "in/min");
    }

    //console.log(JSON.stringify(status.machine.overrides, null, 4));


    // Windows Power Management
    if (status.driver.operatingsystem == "windows") {
      $("#powerSettingsCard").show();
      if (status.driver.powersettings.usbselectiveAC == false) {
        $('#selectivesuspendAC').removeClass('alert').addClass('success').html(t('ui:power.disabled'))
      } else if (status.driver.powersettings.usbselectiveAC == null) {
        $('#selectivesuspendAC').removeClass('success').addClass('alert').html(t('ui:power.unknown'))
      } else if (status.driver.powersettings.usbselectiveAC == true) {
        $('#selectivesuspendAC').removeClass('success').addClass('alert').html(t('ui:power.enabled'))
      }

      if (status.driver.powersettings.usbselectiveDC == false) {
        $('#selectivesuspendDC').removeClass('alert').addClass('success').html(t('ui:power.disabled'))
      } else if (status.driver.powersettings.usbselectiveDC == null) {
        $('#selectivesuspendDC').removeClass('success').addClass('alert').html(t('ui:power.unknown'))
      } else if (status.driver.powersettings.usbselectiveDC == true) {
        $('#selectivesuspendDC').removeClass('success').addClass('alert').html(t('ui:power.enabled'))
      }
    } else {
      $("#powerSettingsCard").hide();
    }


    // C6: names GRBL Mythos and its variant (mythos.js); text - it comes from the controller
    $("#firmwareversionstatus").text(firmwareStatusLabel(status.machine.firmware));

    // Grbl Pins Input Status
    $('.pinstatus').removeClass('alert').addClass('success').html(t('ui:pin.off'))
    $('#holdpin').html('HOLD/DOOR:OFF')
    $('#resetpin').html('RST:OFF')
    $('#startpin').html('START:OFF')
    if (status.machine.inputs.length > 0) {
      for (i = 0; i < status.machine.inputs.length; i++) {
        switch (status.machine.inputs[i]) {
          case 'X':
            // console.log('PIN: X-LIMIT');
            $('.xpin').removeClass('success').addClass('alert').html(t('ui:pin.triggered'))
            break;
          case 'Y':
            // console.log('PIN: Y-LIMIT');
            $('.ypin').removeClass('success').addClass('alert').html(t('ui:pin.triggered'))
            break;
          case 'Z':
            // console.log('PIN: Z-LIMIT');
            $('.zpin').removeClass('success').addClass('alert').html(t('ui:pin.triggered'))
            break;
          case 'A':
            $('.y2pin').removeClass('success').addClass('alert').html(t('ui:pin.triggered'))
            break; // Mythos $309=1: the Y2 switch (C7)
          case 'P':
            // console.log('PIN: PROBE');
            $('.prbpin').removeClass('success').addClass('alert').html(t('ui:pin.triggered'))
            break;
          case 'D':
            // console.log('PIN: DOOR');
            $('.doorpin').removeClass('success').addClass('alert').html(t('ui:pin.doorOpen'))

            break;
          case 'H':
            // console.log('PIN: HOLD');
            $('.holdpin').removeClass('success').addClass('alert').html('HOLD/DOOR:ON')
            break;
          case 'R':
            // console.log('PIN: SOFTRESET');
            $('.resetpin').removeClass('success').addClass('alert').html('RST:ON')
            if (isMythosFirmware(status.machine.firmware)) {
              $('.estoppin').removeClass('success').addClass('alert').html(t('ui:pin.triggered')) // Mythos: E-stop (C7)
            }
            break;
          case 'E':
            $('.estoppin').removeClass('success').addClass('alert').html(t('ui:pin.triggered')) // grblHAL: E-stop (C14)
            break;
          case 'S':
            // console.log('PIN: CYCLESTART');
            $('.startpin').removeClass('success').addClass('alert').html('START:ON')
            break;
        }
      }
    }

    $('#driverver, #aboutVersion').html("v" + status.driver.version);
    if (!status.machine.firmware.type) {
      $('#firmwarever').html("NOCOMM");
    } else {
      $('#firmwarever').html(status.machine.firmware.type + " v" + status.machine.firmware.version);
    }
    $('#commblocked').html(status.comms.blocked ? t('ui:comms.blocked') : t('ui:comms.ready'));
    var string = '';
    switch (status.comms.connectionStatus) {
      case 0:
        string += t('ui:comms.notConnected')
        break;
      case 2:
        string += t('ui:comms.connected')
        break;
      case 3:
        string += t('ui:comms.streaming')
        break;
      case 4:
        string += t('ui:comms.paused')
        break;
      case 5:
        string += t('ui:comms.alarmed')
        break;

    }
    $('#commstatus').html(string);
    $('#drvqueue').html(status.comms.queue);

    if (status.comms.interfaces.activePort) {
      $('#activeportstatus').html(status.comms.interfaces.activePort)
    } else {
      $('#activeportstatus').html(t('ui:comms.none'))
    }

    // Set the Connection Toolbar option
    setConnectBar(status.comms.connectionStatus, status);
    setControlBar(status.comms.connectionStatus, status)
    setJogPanel(status.comms.connectionStatus, status)
    setConsole(status.comms.connectionStatus, status)
    if (status.comms.connectionStatus != 5) {
      bellstate = false
    };
    if (status.comms.connectionStatus == 0) {
      showGrbl(false, false)
    }

    var updateWCS = false
    if (laststatus == undefined) {
      var updateWCS = true
    } else {
      if (status.machine.modals.coordinatesys != laststatus.machine.modals.coordinatesys) {
        var updateWCS = true
      }
    }


    if (updateWCS) {
      $('#wcsBtn').html(`<span class="fas fa-fw fa-layer-group icon fg-darkGray"></span>` + status.machine.modals.coordinatesys)
      $('.wcsItem').removeClass('checked')
      switch (status.machine.modals.coordinatesys) {
        case "G54":
          $('.wcsItemG54').addClass('checked')
          break;
        case "G55":
          $('.wcsItemG55').addClass('checked')
          break;
        case "G56":
          $('.wcsItemG56').addClass('checked')
          break;
        case "G57":
          $('.wcsItemG57').addClass('checked')
          break;
        case "G58":
          $('.wcsItemG58').addClass('checked')
          break;
        case "G59":
          $('.wcsItemG59').addClass('checked')
          break;
      }

    }


    // Enable or disable 4th axis UI elements
    if (status.machine.has4thAxis) {
      $(".4thaxis-active").show();
    } else {
      $(".4thaxis-active").hide();
    }

    // C6/C7: GRBL Mythos mode - Inputs panel rows, A = Y2 (mythos.js)
    if (typeof applyMythosMode === 'function') {
      applyMythosMode(status);
    }
    // C11: X Y Z A/Y2 PROBE E-STOP under ATC/TLS/TCZ (pin-indicators.js)
    if (typeof applyPinIndicators === 'function') {
      applyPinIndicators(status);
    }
    // Bench 2.1.0 #4: "Lepas E-stop dulu" in an open Alarm dialog (pin-indicators.js)
    if (typeof applyAlarmEstopHint === 'function') {
      applyAlarmEstopHint(status);
    }
    // C14: grblHAL M6 - the "Ganti tool" card (tool-change-card.js)
    if (typeof toolChangeCardUpdate === 'function') {
      toolChangeCardUpdate(status);
    }
    // C5: Probe Z Zero - the touch check and a failed run (probe-z-zero.js)
    if (typeof probePanelUpdate === 'function') { // bench 2.1.0: the Probe panel (probe-panel.js)
      probePanelUpdate(status);
    }


    laststatus = status;
    waitingForStatus = false;

    // P8: current-tool overlay on the 3D View (only shown while ATC is
    // ON) - see updateToolNumberOverlay() in grbl-settings.js.
    if (typeof updateToolNumberOverlay === 'function') {
      updateToolNumberOverlay();
    }
  });

  socket.on('features', function(data) {
    // console.log('FEATURES', data)
    for (i = 0; i < data.length; i++) {
      switch (data[i]) {
        case 'Q':
          // console.log('SPINDLE_IS_SERVO Enabled')
          // Also enabled for grblHAL from grbl-settings if $33=50
          $('#enServo').removeClass('alert').addClass('success').html('ON')
          $(".servo-active").show()
          break;
        case 'V': //	Variable spindle enabled
          // console.log('Variable spindle enabled')
          $('#enVariableSpindle').removeClass('alert').addClass('success').html('ON')
          break;
        case 'N': //	Line numbers enabled
          // console.log('Line numbers enabled')
          $('#enLineNumbers').removeClass('alert').addClass('success').html('ON')
          break;
        case 'M': //	Mist coolant enabled
          // console.log('Mist coolant enabled')
          $('#menuMisting').show();
          $('#enMisting').removeClass('alert').addClass('success').html('ON')
          break;
        case 'C': //	CoreXY enabled
          // console.log('CoreXY enabled')
          $('#enCoreXY').removeClass('alert').addClass('success').html('ON')
          break;
        case 'P': //	Parking motion enabled
          // console.log('Parking motion enabled')
          $('#enParking').removeClass('alert').addClass('success').html('ON')
          break;
        case 'Z': //	Homing force origin enabled
          // console.log('Homing force origin enabled')
          $('#enHomingOrigin').removeClass('alert').addClass('success').html('ON')
          break;
        case 'H': //	Homing single axis enabled
          // console.log('Homing single axis enabled')
          $('#enSingleAxisHome').removeClass('alert').addClass('success').html('ON')
          break;
        case 'T': //	Two limit switches on axis enabled
          // console.log('Two limit switches on axis enabled')
          $('#enTwoLimits').removeClass('alert').addClass('success').html('ON')
          break;
        case 'A': //	Allow feed rate overrides in probe cycles
          // console.log('Allow feed rate overrides in probe cycles')
          $('#enFeedOVProbe').removeClass('alert').addClass('success').html('ON')
          break;
        case '$': //	Restore EEPROM $ settings disabled
          // console.log('Restore EEPROM $ settings disabled')
          $('#enEepromSettingsDisable').removeClass('alert').addClass('success').html('ON')
          break;
        case '#': //	Restore EEPROM parameter data disabled
          // console.log('Restore EEPROM parameter data disabled')
          $('#enEepromParamsDisable').removeClass('alert').addClass('success').html('ON')
          break;
        case 'I': //	Build info write user string disabled
          // console.log('Build info write user string disabled')
          $('#enBuildInfoDisabled').removeClass('alert').addClass('success').html('ON')
          break;
        case 'E': //	Force sync upon EEPROM write disabled
          // console.log('Force sync upon EEPROM write disabled')
          $('#enForceSyncEeprom').removeClass('alert').addClass('success').html('ON')
          break;
        case 'W': //	Force sync upon work coordinate offset change disabled
          // console.log('Force sync upon work coordinate offset change disabled')
          $('#enForceSyncWco').removeClass('alert').addClass('success').html('ON')
          break;
        case 'L': //	Homing init lock sets Grbl into an alarm state upon power up
          // console.log('Homing init lock sets Grbl into an alarm state upon power up')
          $('#enHomingInitLock').removeClass('alert').addClass('success').html('ON')
          break;
      }
    }
  })

  $('#sendCommand').on('click', function() {
    var commandValue = $('#command').val();
    sendGcode(commandValue);
    // $('#command').val('');
  });

  $('#command').on('keypress', function(e) {
    if (e.which === 13) {
      $(this).attr("disabled", "disabled");
      var commandValue = $('#command').val();
      sendGcode(commandValue);
      $('#command').val('');
      $(this).removeAttr("disabled");
    }
  });

  var bellflash = setInterval(function() {
    if (!nostatusyet) {
      if (laststatus) {
        if (laststatus.comms.connectionStatus == 5) {
          if (bellstate == false) {
            $('#navbell').hide();
            $('#navbellBtn1').hide();
            $('#navbellBtn2').hide();
            $('#navbellBtn3').hide();
            bellstate = true
          } else {
            $('#navbell').show();
            $('#navbellBtn1').show();
            $('#navbellBtn2').show();
            $('#navbellBtn3').show();
            bellstate = false
          }
        } else {
          $('#navbell').hide();
          $('#navbellBtn1').hide();
          $('#navbellBtn2').hide();
          $('#navbellBtn3').hide();
        }
      }
    }
  }, 200);

};



function scanNetwork() {

  var currentIp = laststatus.driver.ipaddress.split(".")
  var scanTemplate = `
  <div class="row mt-2">
    <div class="cell-md-12 mb-1">
      ` + t('ui:scan.intro') + `  <p>
      <small>` + t('ui:scan.warning') + `</small>
    </div>
  </div>
  <hr>
  <div class="row mt-2">
    <div class="cell-md-3 mb-1">` + t('ui:scan.range') + `</div>
    <div class="cell-md-9 mb-1">
      <form class="inline-form">
        <input id="scanIp1" type="number" data-clear-button="false" style="width: 80px;" data-append="." data-editable="true" value="` + currentIp[0] + `">.
        <input id="scanIp2" type="number" data-clear-button="false" style="width: 80px;" data-append="." data-editable="true" value="` + currentIp[1] + `">.
        <input id="scanIp3" type="number" data-clear-button="false" style="width: 80px;" data-append="." data-editable="true" value="` + currentIp[2] + `">.
        <input type="text" readonly disabled value="1-254" data-clear-button="false"  style="width: 80px;" data-editable="true">
      </form>
    </div>
  </div>
  `

  Metro.dialog.create({
    title: "<i class='fas fa-network-wired fa-fw'></i> " + t('ui:scan.title'),
    content: scanTemplate,
    toTop: true,
    width: '75%',
    clsDialog: 'dark',
    actions: [{
      caption: t('ui:scan.start'),
      cls: "js-dialog-close success",
      onclick: function() {
        var network = $("#scanIp1").val() + '.' + $("#scanIp2").val() + '.' + $("#scanIp3").val();
        var range = network + ".1-" + network + ".254"
        socket.emit('scannetwork', range)
        $('#controlTab').click();
        $('#consoletab').click();
      }
    }, {
      caption: t('ui:scan.cancel'),
      cls: "js-dialog-close",
      onclick: function() {
        //
      }
    }]
  });

}

function selectPort(port) {
  $('#consoletab').click();
  if (port == undefined) {
    port = $("#portUSB").val()
  }
  if (/^(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/.test(port)) {
    var data = {
      ip: port,
      port: false,
      baud: false,
      type: "telnet"
    };
    localStorage.setItem("lastip", port);
  } else {
    var data = {
      port: port,
      baud: 115200,
      type: "usb"
    };
    localStorage.setItem('lastUsedPort', port);
  }
  if (port.length > 1) {
    socket.emit('connectTo', data);
  } else {
    printLog("[connect] No Ports/IP selected/entered")
  }
  // socket.emit('connectTo', 'usb,' + $("#portUSB").val() + ',' + '115200');
};

function closePort() {
  socket.emit('closePort', 1);
  populatePortsMenu();
  $('#controlTab').click();
  $('#consoletab').click();
}

// function populateDrivesMenu() { // removed in 1.0.350 due to Drivelist stability issues
//   if (laststatus) {
//     var response = `<select id="select1" data-role="select" class="mt-4"><optgroup label="USB Flashdrives">`
//
//     var usbDrives = []
//
//     for (i = 0; i < laststatus.interface.diskdrives.length; i++) {
//       if (laststatus.interface.diskdrives[i].isUSB || !laststatus.interface.diskdrives[i].isSystem) {
//         usbDrives.push(laststatus.interface.diskdrives[i])
//       }
//     };
//
//     if (!usbDrives.length > 0) {
//       response += `<option value="">Waiting for USB Flashdrive</option>`
//     } else {
//       for (i = 0; i < usbDrives.length; i++) {
//         response += `<option value="` + usbDrives[i].mountpoints[0].path + `">` + usbDrives[i].mountpoints[0].path + ` ` + usbDrives[i].description + `</option>`;
//       };
//     }
//     response += `</optgroup></select>`
//     var select = $("#UsbDriveList").data("select");
//     if (select) {
//       select.data(response);
//       if (!usbDrives.length > 0) {
//         $('#UsbDriveList').parent(".select").addClass('disabled')
//         $("#copyToUsbBtn").attr('disabled', true);
//       } else {
//         $('#UsbDriveList').parent(".select").removeClass('disabled')
//         $("#copyToUsbBtn").attr('disabled', false);
//       }
//     }
//   }
// }

function populatePortsMenu() {
  if (laststatus) {
    var response = ``
    if (!laststatus.comms.interfaces.ports.length) {
      response += `<optgroup label="USB/Serial Ports">`
      response += `<option value="">No USB/Serial Ports</option>`
    } else {
      response += `<optgroup label="USB Ports">`
      for (i = 0; i < laststatus.comms.interfaces.ports.length; i++) {
        var lastUsedPort = localStorage.getItem('lastUsedPort');
        if (laststatus.comms.interfaces.ports[i].path == lastUsedPort) {
          response += `<option value="` + laststatus.comms.interfaces.ports[i].path + `" selected>` + laststatus.comms.interfaces.ports[i].path.replace("/dev/tty.", "") + " " + laststatus.comms.interfaces.ports[i].note + `</option>`;
        } else {
          response += `<option value="` + laststatus.comms.interfaces.ports[i].path + `">` + laststatus.comms.interfaces.ports[i].path.replace("/dev/tty.", "") + " " + laststatus.comms.interfaces.ports[i].note + `</option>`;
        }


      };
    }
    response += `</optgroup>`

    // Set USB Ports menu for Firmware Flashing tool before we add the Network ports - you cannot flash over the network
    var select2 = $("#portUSB2").data("select");
    if (select2) {
      select2.data(response);
    }
    $('#portUSB2').parent(".select").removeClass('disabled')

    // Add the Network Ports to the list then populate the Machine Connection selection
    if (!laststatus.comms.interfaces.networkDevices.length) {
      response += `<optgroup label="Network Ports">`
      response += `<option value="">No Network Ports</option>`
    } else {
      response += `<optgroup label="Network Ports">`
      for (i = 0; i < laststatus.comms.interfaces.networkDevices.length; i++) {
        if (laststatus.comms.interfaces.networkDevices[i].type) {
          response += `<option value="` + laststatus.comms.interfaces.networkDevices[i].ip + `">` + laststatus.comms.interfaces.networkDevices[i].ip + " [ " + laststatus.comms.interfaces.networkDevices[i].type + ` ]</option>`;
        } else {
          response += `<option value="` + laststatus.comms.interfaces.networkDevices[i].ip + `">` + laststatus.comms.interfaces.networkDevices[i].ip + `</option>`;
        }
      };
    }
    response += `</optgroup>`
    var select = $("#portUSB").data("select");
    select.data(response);

    $('#portUSB').parent(".select").removeClass('disabled')
    $("#connectBtn").attr('disabled', false);
  }
}

function sendGcode(gcode) {
  if (gcode) {
    socket.emit('runCommand', gcode);
  }
}

function feedOverride(step) {
  if (typeof recoveryFeedUserTouched === 'function') recoveryFeedUserTouched(); // Pemulihan 2f: the user's own value ends the ramp
  if (socket) {
    socket.emit('feedOverride', step);
    $('#fro').data('slider').buff(((step - 10) * 100) / (200 - 10))
  }
}

function spindleOverride(step) {
  if (socket) {
    socket.emit('spindleOverride', step);
    $('#tro').data('slider').buff(((step - 10) * 100) / (200 - 10))
  }
}

function escapeHTML(html) {
  return document.createElement('div').appendChild(document.createTextNode(html)).parentNode.innerHTML;
}

function msToTime(duration) {
  var milliseconds = parseInt((duration % 1000) / 100),
    seconds = Math.floor((duration / 1000) % 60),
    minutes = Math.floor((duration / (1000 * 60)) % 60),
    hours = Math.floor((duration / (1000 * 60 * 60)) % 24);

  hours = (hours < 10) ? "0" + hours : hours;
  minutes = (minutes < 10) ? "0" + minutes : minutes;
  seconds = (seconds < 10) ? "0" + seconds : seconds;

  return hours + "h" + minutes + "m";
}

// Bench 2.1.0 B5: Troubleshooting > Jaringan without the full addresses (the
// page often ends up in a screenshot / video): IPv4 192.168.1.37 ->
// 192.168.1.x, IPv6 keeps its first group only (fe80:x:x:x).
function maskIpAddress(addr) {
  var a = String(addr || '');
  if (/^\d+\.\d+\.\d+\.\d+$/.test(a)) return a.replace(/\.\d+$/, '.x');
  if (a.indexOf(':') !== -1) return a.split(':')[0] + ':x:x:x';
  return a;
}

// sysinfo.network -> "fe80:x:x:x / 192.168.1.x": loopback left out, each
// masked address once.
function maskedIpList(network) {
  var out = [];
  (network || []).forEach(function(iface) {
    (iface.addresses || []).forEach(function(ad) {
      var a = String(ad.address || '');
      if (a === '::1' || /^127\./.test(a)) return;
      var m = maskIpAddress(a);
      if (out.indexOf(m) === -1) out.push(m);
    });
  });
  return out.join(' / ');
}
