$(document).ready(function() {
  var backupFileOpen = document.getElementById('grblBackupFile');
  if (backupFileOpen) {
    backupFileOpen.addEventListener('change', readGrblBackupFile, false);
  }
});

function readGrblBackupFile(evt) {
  var files = evt.target.files || evt.dataTransfer.files;
  loadGrblBackupFile(files[0]);
  document.getElementById('grblBackupFile').value = '';

}

function loadGrblBackupFile(f) {
  if (f) {
    // Filereader
    var r = new FileReader();
    // if (f.name.match(/.gcode$/i)) {
    r.readAsText(f);
    r.onload = function(event) {
      //var grblsettingsfile = this.result
      //console.log(this.result)
      var data = this.result.split("\n");
      for (i = 0; i < data.length; i++) {
        if (data[i].indexOf("$I=") == 0) {
          setMachineButton(data[i].split('=')[1])
        } else {
          var key = data[i].split('=')[0];
          var param = data[i].split('=')[1]
          $("#val-" + key.substring(1) + "-input").val(parseFloat(param))
          fixGrblHALSettings(key.substring(1)); // Fix GrblHAL Defaults
        }
      };

      checkifchanged();
      syncHardLimitAndHomingCheckboxes(); // reflect the restored $21/$22, don't overwrite them
      displayDirInvert();
      $("#grblSettingsAdvTab").click();
    }
  }
}

function populateRestoreMenu() {
  // Retrieve backups from localStorage
  const backups = JSON.parse(localStorage.getItem('grblParamsBackups')) || [];

  // Get the dropdown menu element
  const backupMenu = document.getElementById('restoreBackupMenu');

  // Clear existing menu items (in case you're calling this multiple times)
  backupMenu.innerHTML = '';

  // Loop through each backup and create a list item for it
  backups.forEach((backup, index) => {
    const backupItem = document.createElement('li');

    // Format the timestamp (you can format it as needed)
    const formattedTimestamp = new Date(backup.timestamp).toLocaleString(); // Adjust formatting as needed

    // Create the list item HTML content
    backupItem.innerHTML = `
      <a href="#" onclick="restoreAutoBackup(${index})">
        <i class="fas fa-clock fa-fw"></i>
        ${t('ui:ribbonX.restoreAuto', { when: formattedTimestamp, note: backup.note || '-' })}
      </a>
    `;

    // Append the list item to the dropdown menu
    backupMenu.appendChild(backupItem);
  });
}

function restoreAutoBackup(index) {
  const backups = JSON.parse(localStorage.getItem('grblParamsBackups')) || [];
  const selectedBackup = backups[index];

  // You can now access selectedBackup.grblParams and apply it as needed
  console.log('Restoring backup:', selectedBackup);
  // Call your function to restore the backup here, e.g., update grblParams
  // Example: grblParams = selectedBackup.grblParams;

  // Retrieve grblParams from the backup
  const grblParamsBackup = selectedBackup.grblParams;

  // Iterate through the keys in the grblParams object and apply them using jQuery
  for (const key in grblParamsBackup) {
    if (grblParamsBackup.hasOwnProperty(key)) {
      const paramValue = grblParamsBackup[key];
      const parsedValue = parseFloat(paramValue);

      // Check if the parsed value is a valid number
      if (!isNaN(parsedValue)) {
        // Update the input field based on the parameter using jQuery
        const inputElement = $("#val-" + key.substring(1) + "-input");

        if (inputElement.length) {
          inputElement.val(parsedValue); // Apply the value to the input field
        }
      } else {
        console.warn(`Invalid value for ${key}: ${paramValue}`);
      }

      // Optionally, fix or apply any GrblHAL-specific settings
      fixGrblHALSettings(key.substring(1)); // Adjust as needed

      // Optionally, other functions you might call for updating the machine state
      // Example: checkifchanged(); enableLimits(); displayDirInvert();
    }
  }
  // Call any post-restoration functions you need (e.g., re-enable limits, etc.)
  checkifchanged();
  syncHardLimitAndHomingCheckboxes(); // reflect the restored $21/$22, don't overwrite them
  displayDirInvert();
  $("#grblSettingsAdvTab").click();
}


function backupGrblSettings() {
  autoBackup("Manual Backup")
  var grblBackup = ""
  for (key in grblParams) {
    var key2 = key.split('=')[0].substr(1);

    var descr = grblSettingName(key2, false)
    grblBackup += key + "=" + grblParams[key] + "  ;  " + descr + "\n"
  }
  if (laststatus.machine.name.length > 0) {
    grblBackup += "$I=" + laststatus.machine.name
  }
  var blob = new Blob([grblBackup], {
    type: "plain/text"
  });
  var date = new Date();
  if (laststatus.machine.name.length > 0) {
    invokeSaveAsDialog(blob, 'grbl-settings-backup-' + laststatus.machine.name + "-" + date.yyyymmdd() + '.txt');
  } else {
    invokeSaveAsDialog(blob, 'grbl-settings-backup-' + date.yyyymmdd() + '.txt');
  }
}

function grblSettings(data) {
  // console.log(data)
  var template = ``
  grblconfig = data.split('\n')
  for (i = 0; i < grblconfig.length; i++) {
    var key = grblconfig[i].split('=')[0];
    var param = grblconfig[i].split(/[= ;(]/)[1]
    grblParams[key] = param
  }
  // $('#grblconfig').show();
  // grblPopulate();
  // $('#grblSaveBtn').removeAttr('disabled');
  // $('#grblFirmwareBtn').removeAttr('disabled');
  $('#grblSettings').show()

  if (laststatus.machine.firmware.platform == "grblHAL") {
    $("#grbl-settings-tab-title").html('grblHAL');
  } else {
    $("#grbl-settings-tab-title").html('Grbl');
  }



  syncLimitStatusBadges();
  // C5: the Router / Laser buttons are the mode display now - every $32 line
  // ($$ dump or an accepted write) lights the right one at once
  syncMachineProfileCheckbox();

  // C7: a new $309 changes the Mythos A = Y2 mode (mythos.js)
  if (typeof applyMythosMode === 'function') {
    applyMythosMode();
  }
  // ...and the A/Y2 indicator chip (pin-indicators.js) - not only at the next status
  if (typeof applyPinIndicators === 'function' && typeof laststatus !== 'undefined') {
    applyPinIndicators(laststatus);
  }

  if (grblParams['$22'] > 0) {
    $('#gotozeroMPos').removeClass('disabled')
    $('#homeBtn').attr('disabled', false)
    $('#gotoXzeroMpos').removeClass('disabled')
    $('#gotoYzeroMpos').removeClass('disabled')
    $('#gotoZzeroMpos').removeClass('disabled')
    $('.PullOffMPos').html("-" + grblParams['$27'])
  } else {
    $('#gotozeroMPos').addClass('disabled')
    $('#homeBtn').attr('disabled', true)
    $('#gotoXzeroMpos').addClass('disabled')
    $('#gotoYzeroMpos').addClass('disabled')
    $('#gotoZzeroMpos').addClass('disabled')
  }

  if (grblParams['$32'] == 1) {
    $('#enLaser').removeClass('alert').addClass('success').html('ON')
  } else {
    $('#enLaser').removeClass('success').addClass('alert').html('OFF')
  }

  // grblHAL - enable Servo Buttons if Spindle PWM == 50hz
  if (grblParams['$33'] == 50) {
    $('#enServo').removeClass('alert').addClass('success').html('ON')
    $(".servo-active").show()
  } else {
    $('#enServo').removeClass('success').addClass('alert').html('OFF')
    $(".servo-active").hide()
  }


  updateToolOnSValues();

  if (localStorage.getItem('jogOverride')) {
    jogOverride(localStorage.getItem('jogOverride'))
  } else {
    jogOverride(100);
  }
}

// The tab highlight is set here too: $('#grblSettingsAdvTab').click() (on the
// <li>) runs these but not Metro's tab switch, which listens on the <a> - the
// Advanced table used to show under a lit "Basic Settings" tab.
function showBasicSettings() {
  $("#grbl-settings-basic").show();
  $("#grbl-settings-advanced").hide();
  $("#grblSettingsBasicTab").addClass("active");
  $("#grblSettingsAdvTab").removeClass("active");
}

function showAdvSettings() {
  $("#grbl-settings-basic").hide();
  $("#grbl-settings-advanced").show();
  $("#grblSettingsAdvTab").addClass("active");
  $("#grblSettingsBasicTab").removeClass("active");
}

function grblPopulate() {
  if (!isJogWidget) {
    $('#grblconfig').show();
    $('#grblconfig').empty();
    var template = `
    <form id="grblSettingsTable">

    <!-- C5 (2.1.0): straight to the settings table. The Basic page (Router/Laser
         profile, Hard Limits / Homing) moved to the Machine Control screen's
         right column (machine-toggles.js); the Basic/Advanced tabs are gone. -->
    <div id="grbl-settings-advanced" style="overflow-y: scroll; max-height: calc(100vh - 250px);">
        <div id="grblSettingsTableView">
          <table data-role="table"
            data-table-search-title="Search for Parameters by Name or $-Key"
            data-search-fields="Key, Parameter"
            data-on-draw="setup_settings_table"
            data-on-search="grblSettingsSearchOrder"
            data-on-table-create="setup_settings_table"
            data-cell-wrapper="false"
            class="table compact striped row-hover row-border"
            data-show-rows-steps="false" data-rows="200"
            data-show-pagination="false" data-show-table-info="true"
            data-show-search="true">
            <thead>
              <tr>
                <th style="text-align: left;">Key</th>
                <th style="text-align: left;">Parameter</th>
                <th style="width: 250px; min-width: 240px !important;">Value</th>
                <th style="width: 110px; min-width: 110px !important;">Utility</th>
              </tr>
            </thead>
            <tbody>`

    for (key in grblParams) {
      var key2 = key.split('=')[0].substr(1);
      //console.log(key2)
      if (grblSettingsTemplate2[key2] !== undefined) {
        //template += grblSettingsTemplate2[key2].template;
        // C14: on grblHAL its own name/description ($ES) over the template's (same input widget)
        var own = typeof grblOwnRowLabel === 'function' ? grblOwnRowLabel(key, key2) : null;
        template += `<tr id="grblSettingsRow` + key2 + `"
                title="` + (own ? own.tip : grblSettingsTemplate2[key2].description) + `">
                <td>` + grblSettingsTemplate2[key2].key + `</td>
                <td>` + (own ? own.title : grblSettingsTemplate2[key2].title) + `</td>
                <td>` + grblSettingsTemplate2[key2].template + `</td>
                <td>` + grblSettingsTemplate2[key2].utils + `</td>
              </tr>`
      } else {
        // not in the static templates: named from the controller's $ES answer when there is one
        template += grblEnumRowHtml(key, key2, grblParams[key])
      }
    }

    template += `</tbody>
          </table>
        </div> <!-- End of grblSettingsTableView -->
        </div>
      </div>
    </nav>
  </form>
      `
    $('#grblconfig').append(template)
    if (typeof applyI18n === 'function') applyI18n('#grblconfig'); // bench 2.1.0 B11: the Kalkulator buttons

    $('#grblSettingsTable').on('keyup paste click change', 'input, select', function() {
      checkifchanged()
    });

    // Event Handlers for Switch Checkboxes
    setTimeout(function() {
      setup_settings_table();
    }, 100)



    $('#grblSettingsBadge').hide();

    // P6: Hard Limits ($21) and Homing ($22) are independent toggles now,
    // no longer coupled together under one "limits installed" checkbox.
    // P8 fix: was syncHardLimitAndHomingCheckboxes() (reads the not-yet-
    // hydrated #val-21-input) - see syncHardLimitAndHomingFromFirmware()
    // for why this needed to be a separate function reading grblParams
    // directly instead.
    syncHardLimitAndHomingFromFirmware();
    if (grblParams['$22'] > 0) {
      $('#gotozeroMPos').removeClass('disabled')
      $('#homeBtn').attr('disabled', false)
    } else {
      $('#gotozeroMPos').addClass('disabled')
      $('#homeBtn').attr('disabled', true)
    }

    // P8: sync of the Router/Laser radio from the firmware's actual current
    // $32 - this is the single source of truth for the checkmark (see
    // syncMachineProfileCheckbox() below). It never writes anything back to
    // the firmware itself.
    syncMachineProfileCheckbox();

    // P8: same ground-truth-from-firmware pattern for the ATC toggle - see
    // syncATCButton() below.
    syncATCButton();

    populateRestoreMenu();
  }

}

// function checkifchanged() {
//   var hasChanged = false;
//   for (var key in grblParams) {
//     if (grblParams.hasOwnProperty(key)) {
//       var j = key.substring(1)
//       var newVal = $("#val-" + j + "-input").val();
//
//       if (newVal !== undefined) {
//         // Only send values that changed
//         if (newVal != grblParams[key]) {
//           hasChanged = true;
//           console.log("changed: " + key)
//           console.log("old: " + grblParams[key])
//           console.log("new: " + newVal)
//           if (!$("#val-" + j + "-input").parent().is('td')) {
//             $("#val-" + j + "-input").parent().addClass('alert')
//           } else if ($("#val-" + j + "-input").is('select')) {
//             $("#val-" + j + "-input").addClass('alert')
//           } else if (j == 3) { // axes
//             $('#xdirinvert').parent().children('.check').addClass('bd-red')
//             $('#ydirinvert').parent().children('.check').addClass('bd-red')
//             $('#zdirinvert').parent().children('.check').addClass('bd-red')
//           }
//         } else {
//           if (!$("#val-" + j + "-input").parent().is('td')) {
//             $("#val-" + j + "-input").parent().removeClass('alert')
//           } else if ($("#val-" + j + "-input").is('select')) {
//             $("#val-" + j + "-input").removeClass('alert')
//           } else if (j == 3) {
//             $('#xdirinvert').parent().children('.check').removeClass('bd-red')
//             $('#ydirinvert').parent().children('.check').removeClass('bd-red')
//             $('#zdirinvert').parent().children('.check').removeClass('bd-red')
//           }
//         }
//       }
//     }
//   }
//   if (hasChanged) {
//     $('#grblSettingsBadge').fadeIn('slow');
//     $('#saveBtn').attr('disabled', false).removeClass('disabled');
//     $('#saveBtnIcon').removeClass('fg-gray').addClass('fg-grayBlue');
//   } else {
//     $('#grblSettingsBadge').fadeOut('slow');
//     $('#saveBtn').attr('disabled', true).addClass('disabled');
//     $('#saveBtnIcon').removeClass('fg-grayBlue').addClass('fg-gray');
//   }
// }

function checkifchanged() {
  var hasChanged = false;

  for (var key in grblParams) {
    if (grblParams.hasOwnProperty(key)) {
      var j = key.substring(1);
      var newVal = $("#val-" + j + "-input").val();

      if (newVal !== undefined) {
        // Determine if the value should be compared as text or number
        var oldVal = grblParams[key];
        newVal = typeof ucSettingText === 'function' ? ucSettingText(newVal).text : newVal; // bench 2.1.0: 9,8 = 9.8
        var compareAsNumber = !isNaN(parseFloat(oldVal)) && !isNaN(parseFloat(newVal));

        // Perform appropriate comparison
        if ((compareAsNumber && parseFloat(newVal) !== parseFloat(oldVal)) ||
          (!compareAsNumber && newVal !== oldVal)) {
          hasChanged = true;

          // console.log("changed: " + key);
          // console.log("old: " + oldVal);
          // console.log("new: " + newVal);

          if (!$("#val-" + j + "-input").parent().is('td')) {
            $("#val-" + j + "-input").parent().addClass('alert');
          } else if ($("#val-" + j + "-input").is('select')) {
            $("#val-" + j + "-input").addClass('alert');
          } else if (j == 3) { // axes
            $('#xdirinvert').parent().children('.check').addClass('bd-red');
            $('#ydirinvert').parent().children('.check').addClass('bd-red');
            $('#zdirinvert').parent().children('.check').addClass('bd-red');
          }
        } else {
          if (!$("#val-" + j + "-input").parent().is('td')) {
            $("#val-" + j + "-input").parent().removeClass('alert');
          } else if ($("#val-" + j + "-input").is('select')) {
            $("#val-" + j + "-input").removeClass('alert');
          } else if (j == 3) {
            $('#xdirinvert').parent().children('.check').removeClass('bd-red');
            $('#ydirinvert').parent().children('.check').removeClass('bd-red');
            $('#zdirinvert').parent().children('.check').removeClass('bd-red');
          }
        }
      }
    }
  }

  if (hasChanged) {
    $('#grblSettingsBadge').fadeIn('slow');
    $('#saveBtn').attr('disabled', false).removeClass('disabled');
    $('#saveBtnIcon').removeClass('fg-gray').addClass('fg-grayBlue');
  } else {
    $('#grblSettingsBadge').fadeOut('slow');
    $('#saveBtn').attr('disabled', true).addClass('disabled');
    $('#saveBtnIcon').removeClass('fg-grayBlue').addClass('fg-gray');
  }
}


function autoBackup(note) {

  const timestamp = new Date().toISOString(); // Generate current timestamp
  const currentParams = {
    machinetype: laststatus.machine.name,
    note: note,
    timestamp: timestamp,
    grblParams: {
      ...grblParams // Spread Operator copy
    }
  }; // Add timestamp to the current parameters

  // Retrieve existing backups from localStorage or initialize an empty array
  let backups = JSON.parse(localStorage.getItem('grblParamsBackups')) || [];

  // Add the current backup to the beginning of the array
  backups.unshift(currentParams);

  // Trim backups to keep only the last 20
  if (backups.length > 20) {
    backups = backups.slice(0, 20);
  }

  // Save the updated backups array back to localStorage
  localStorage.setItem('grblParamsBackups', JSON.stringify(backups));

  // Optionally, add your existing save functionality here
  console.log('Settings saved and backup created.');
}

function grblSaveSettings(modeConfirmed) {
  var toSaveCommands = [];
  var badValues = [];
  var saveProgressBar = $("#grblSaveProgress").data("progress");
  for (var key in grblParams) {
    if (grblParams.hasOwnProperty(key)) {
      var j = key.substring(1)
      var newVal = $("#val-" + j + "-input").val();
      // Only send values that changed
      if (newVal !== undefined) {
        // bench 2.1.0: a decimal comma is fine (9,8 = 9.8 - sent with a point);
        // 1.234,5 is refused, never guessed
        var newText = ucSettingText(newVal);
        if (!newText.ok) {
          badValues.push(key + ' = ' + newVal);
        } else if (parseFloat(newText.text) != parseFloat(grblParams[key]) && newText.text != grblParams[key]) {
          toSaveCommands.push(key + '=' + newText.text);
        }
      }
    }
  }
  if (badValues.length) {
    ucNumWarn(badValues.join(', '));
    return; // nothing is written while one value cannot be read
  }
  // bench 30 Nov: $32 / $44 (Router / Laser) never without a confirmation -
  // also when they were changed in this table
  var modeLines = toSaveCommands.filter(function(c) {
    return /^\$(32|44)=/.test(c);
  });
  if (modeLines.length && !modeConfirmed && typeof machineConfirm === 'function') {
    machineConfirm(t('ui:machine.saveModeTitle'), '<p>' + t('ui:machine.changes') + '</p><div class="machine-change">' + modeLines.map(function(c) {
      var k = c.split('=')[0];
      return k + ' = ' + grblParams[k] + ' &rarr; ' + c.split('=')[1];
    }).join('<br>') + '</div>', t('ui:machine.saveModeOk'), function() {
      grblSaveSettings(true);
    });
    return;
  }
  autoBackup("Updated Grbl Settings")
  if (toSaveCommands.length > 0) {
    //console.log("commands", toSaveCommands)
    let counter = 0;
    // Blank the dialog
    if (saveProgressBar) {
      saveProgressBar.val(0);
    }
    $("#grblNewParam").html("")
    $("#grblNewParamVal").html("")
    // Open Dialog savingGrblSettingsProgress
    Metro.dialog.open('#savingGrblSettingsProgress')
    const i = setInterval(function() {
      //console.log(counter, toSaveCommands[counter]);
      var newParam = toSaveCommands[counter].split("=")[0];
      var newParamKey = newParam.substr(1);
      var newParamName = grblSettingName(newParamKey, true)
      var newParamVal = toSaveCommands[counter].split("=")[1];
      $("#grblNewParam").html("<code>" + newParam + " : " + newParamName + "</code>")
      $("#grblNewParamVal").html("<code>" + newParamVal + "</code>")

      if (saveProgressBar) {
        saveProgressBar.val(counter / toSaveCommands.length * 100);
      }
      //
      sendGcode(toSaveCommands[counter] + "\n");;
      counter++;
      if (counter === toSaveCommands.length) {
        // Finished running
        clearInterval(i);
        grblParams = {};
        toSaveCommands = [];
        askToResetOnGrblSettingsChange();
      }
    }, 400); // send another command every 400ms
  }

}

function askToResetOnGrblSettingsChange() {
  setTimeout(function() {
    Metro.dialog.close('#savingGrblSettingsProgress')
    Metro.dialog.create({
      title: "Configuration Updated. Reset Grbl?",
      content: "<div>Some changes in the Grbl Configuration only take effect after a restart/reset of the controller. Would you like to Reset the controller now?</div>",
      clsDialog: 'dark',
      actions: [{
          caption: "Yes",
          cls: "js-dialog-close success",
          onclick: function() {
            setTimeout(function() {
              sendGcode(String.fromCharCode(0x18));
              setTimeout(function() {
                refreshGrblSettings()
              }, 1000); // refresh grbl settings
            }, 800); // reset
          }
        },
        {
          caption: "Later",
          cls: "js-dialog-close",
          onclick: function() {
            console.log("Do nothing")
            refreshGrblSettings();
          }
        }
      ]
    });
    $('#grblSettingsBadge').hide();
  }, 1000); // Just to show settings was written
}

function refreshGrblSettings() {
  $('#saveBtn').attr('disabled', true).addClass('disabled');
  $('#saveBtnIcon').removeClass('fg-grayBlue').addClass('fg-gray');
  grblParams = {};
  $('#grblconfig').empty();
  $('#grblconfig').append("<center>Please Wait... </center><br><center>Requesting updated parameters from the controller firmware...</center>");
  setTimeout(function() {
    sendGcode('$$');
    sendGcode('$I');
    setTimeout(function() {
      grblPopulate();
    }, 500);
  }, 200);

}

// Calc Grbl 1.1 Invert Masks
// Call: calcDecFromMask(true, false, false)
// Return: 1
function calcDecFromMask(x, y, z) {
  var string = "0000000" + (z ? "1" : "0") + (y ? "1" : "0") + (x ? "1" : "0");
  // console.log(string)
  return parseInt(string, 2);
}

// Calc Grbl 1.1 Invert Masks
// Call: calcMaskFromDec("4")
// Returns: {x: false, y: false, z: true}
function calcMaskFromDec(dec) {
  var num = parseInt(dec)
  num = num.toString(2)
  num = ("000" + num).substr(-3, 3)
  // console.log(num)
  var invertmask = {
    x: (num.charAt(2) == 0 ? false : true),
    y: (num.charAt(1) == 0 ? false : true),
    z: (num.charAt(0) == 0 ? false : true)
  }
  return invertmask
}

function changeProbeDirInvert() {
  var xticked = $('#xHomeDir').is(':checked');
  var yticked = $('#yHomeDir').is(':checked');
  var zticked = $('#zHomeDir').is(':checked');
  var value = calcDecFromMask(!xticked, !yticked, !zticked)
  console.log("Homing Dir $23=" + value)
  $("#val-23-input").val(value).trigger("change");
  checkifchanged();
}

function displayProbeDirInvert() {
  var dir = calcMaskFromDec($("#val-23-input").val())
  $('#xHomeDir:checkbox').prop('checked', !dir.x);
  $('#yHomeDir:checkbox').prop('checked', !dir.y);
  $('#zHomeDir:checkbox').prop('checked', !dir.z);
  checkifchanged();
}

function changeDirInvert() {
  var xticked = $('#xdirinvert').is(':checked');
  var yticked = $('#ydirinvert').is(':checked');
  var zticked = $('#zdirinvert').is(':checked');
  var value = calcDecFromMask(xticked, yticked, zticked)
  $("#val-3-input").val(value).trigger("change");
  checkifchanged();
}

function displayDirInvert() {
  var dir = calcMaskFromDec($("#val-3-input").val())
  $('#xdirinvert:checkbox').prop('checked', dir.x);
  $('#ydirinvert:checkbox').prop('checked', dir.y);
  $('#zdirinvert:checkbox').prop('checked', dir.z);
  checkifchanged();
}

function clearSettings() {
  Metro.dialog.create({
    title: "Are you sure?",
    content: "<div>Resetting the Grbl Settings will restore all the settings to factory defaults, but will keep other EEPROM settings intact. Would you like to continue?</div>",
    clsDialog: 'dark',
    actions: [{
        caption: "Yes",
        cls: "js-dialog-close success",
        onclick: function() {
          sendGcode('$RST=$');
          refreshGrblSettings()
        }
      },
      {
        caption: "Cancel",
        cls: "js-dialog-close",
        onclick: function() {
          refreshGrblSettings();
        }
      }
    ]
  });
}

function clearWCO() {
  Metro.dialog.create({
    title: "Are you sure?",
    content: "<div>Resetting the Work Coordinate Systems will erase all the coordinate system offsets currently stored in the EEPROM on the controller. Would you like to continue?</div>",
    clsDialog: 'dark',
    actions: [{
        caption: "Yes",
        cls: "js-dialog-close success",
        onclick: function() {
          sendGcode('$RST=#');
          refreshGrblSettings()
        }
      },
      {
        caption: "Cancel",
        cls: "js-dialog-close",
        onclick: function() {
          refreshGrblSettings();
        }
      }
    ]
  });
}

function clearEEPROM() {
  Metro.dialog.create({
    title: "Are you sure?",
    content: "<div>Resetting the EEPROM will erase all the Grbl Firmware settings from your controller, effectively resetting it back to factory defaults. Would you like to continue?</div>",
    clsDialog: 'dark',
    actions: [{
        caption: "Yes",
        cls: "js-dialog-close success",
        onclick: function() {
          sendGcode('$RST=*');
          refreshGrblSettings()
        }
      },
      {
        caption: "Cancel",
        cls: "js-dialog-close",
        onclick: function() {
          refreshGrblSettings();
        }
      }
    ]
  });
}

function updateToolOnSValues() {
  $(".ToolOnS1").html((parseInt(grblParams.$30) * 0.01).toFixed(0))
  $(".ToolOnS5").html((parseInt(grblParams.$30) * 0.05).toFixed(0))
  $(".ToolOnS10").html((parseInt(grblParams.$30) * 0.1).toFixed(0))
  $(".ToolOnS25").html((parseInt(grblParams.$30) * 0.25).toFixed(0))
  $(".ToolOnS50").html((parseInt(grblParams.$30) * 0.5).toFixed(0))
  $(".ToolOnS75").html((parseInt(grblParams.$30) * 0.75).toFixed(0))
  $(".ToolOnS100").html(parseInt(grblParams.$30).toFixed(0))
}

function setup_settings_table() {

  for (key in grblParams) {
    var key2 = key.split('=')[0].substr(1);
    $("#val-" + key2 + "-input").val(grblParams[key])
  }

  setTimeout(function() {
    $("#val-32-input").val(parseInt(grblParams['$32'])).trigger("change");
    $("#val-20-input").val(parseInt(grblParams['$20'])).trigger("change");
    $("#val-21-input").val(parseInt(grblParams['$21'])).trigger("change");
    $("#val-22-input").val(parseInt(grblParams['$22'])).trigger("change");
    $("#val-23-input").val(parseInt(grblParams['$23'])).trigger("change");
    $("#val-5-input").val(parseInt(grblParams['$5'])).trigger("change");
    $("#val-6-input").val(parseInt(grblParams['$6'])).trigger("change");
    $("#val-2-input").val(parseInt(grblParams['$2'])).trigger("change");
    $("#val-3-input").val(parseInt(grblParams['$3'])).trigger("change");
    $("#val-4-input").val(parseInt(grblParams['$4'])).trigger("change");
    $("#val-13-input").val(parseInt(grblParams['$13'])).trigger("change");
  }, 100);;

  $('#hardlimitsenabled:checkbox').change(function() {
    toggleHardLimits();
  });
  $('#homingenabled:checkbox').change(function() {
    toggleHoming();
  });

  $('#xdirinvert:checkbox').change(function() {
    changeDirInvert();
  });
  $('#ydirinvert:checkbox').change(function() {
    changeDirInvert();
  });
  $('#zdirinvert:checkbox').change(function() {
    changeDirInvert();
  });

  $('#xHomeDir:checkbox').change(function() {
    changeProbeDirInvert();
  });
  $('#yHomeDir:checkbox').change(function() {
    changeProbeDirInvert();
  });
  $('#zHomeDir:checkbox').change(function() {
    changeProbeDirInvert();
  });

  // populare Direction Invert Checkboxes
  displayDirInvert()
  displayProbeDirInvert()

  // C12: (i) help icons + out-of-range highlights (settings-help.js); the table
  // redraws its rows (search), so this runs on every draw
  if (typeof decorateSettingsHelp === 'function') {
    decorateSettingsHelp();
  }

  console.log("Updated")
}

// P6: Hard Limits ($21) and Homing ($22) used to be forced together as one
// "limits installed" checkbox (enableLimits()). They're now two independent
// toggles, each touching only its own setting - nothing else.
function toggleHardLimits() {
  var enabled = $('#hardlimitsenabled').is(':checked');
  $("#val-21-input").val(enabled ? 1 : 0);
  allowGrblSettingsViewScroll = false;
  setTimeout(function() {
    allowGrblSettingsViewScroll = true;
  }, 500);
  checkifchanged();
}

function toggleHoming() {
  var enabled = $('#homingenabled').is(':checked');
  $("#val-22-input").val(enabled ? 1 : 0);
  allowGrblSettingsViewScroll = false;
  setTimeout(function() {
    allowGrblSettingsViewScroll = true;
  }, 500);
  checkifchanged();
}

// Syncs the two checkboxes above FROM the current form values - used after
// loading a settings backup (where $21/$22 came from the backup file itself
// and must not be overwritten by re-deriving them from checkbox state).
function syncHardLimitAndHomingCheckboxes() {
  $('#hardlimitsenabled:checkbox').prop('checked', parseFloat($("#val-21-input").val()) == 1);
  $('#homingenabled:checkbox').prop('checked', parseFloat($("#val-22-input").val()) > 0);
}

// P8 fix: single source of truth for these two checkboxes when reflecting
// the CONNECTED firmware's real state - always derived from grblParams
// ($21/$22 from a real $$ dump), same pattern as syncMachineProfileCheckbox()
// below. Deliberately a separate function from syncHardLimitAndHomingCheckboxes()
// above, not a rewrite of it: that one is used after loading a settings
// BACKUP FILE, where #val-21-input/#val-22-input hold the file's own values
// (not yet the connected firmware's) and must stay the source - reading
// grblParams there would show the wrong thing (live firmware state instead
// of the file being previewed for restore).
//
// This one exists because grblPopulate() rebuilds the whole settings
// template (including #val-21-input) and only hydrates it from grblParams
// via setup_settings_table() 100ms later (grbl-settings.js:337-339) - but
// syncHardLimitAndHomingCheckboxes() used to be called immediately, so it
// always read #val-21-input before that hydration ran, i.e. always got the
// checkbox wrong right after any refresh (confirmed via real hardware
// testing: Save to Firmware -> Reset Grbl -> the badge disappeared even
// though $21/$22 were still correctly saved).
function syncHardLimitAndHomingFromFirmware() {
  var hardLimitsOn = parseFloat(grblParams['$21']) == 1;
  var homingOn = parseFloat(grblParams['$22']) > 0;

  $('#hardlimitsenabled:checkbox').prop('checked', hardLimitsOn);
  $('#homingenabled:checkbox').prop('checked', homingOn);

  syncLimitStatusBadges();
}

// P9: same read, extended to the read-only status badges on the Machine
// Control screen - same "one read, two places kept in sync" pattern as
// syncMachineProfileCheckbox() doing double duty for the Router/Laser
// buttons there. These badges have no toggle of their own; they only ever
// reflect this ground truth. Also called from grblSettings() for every $$
// line and every accepted "$N=" write (bench 27 Nov: "$22=1" typed in the
// console left "Homing: OFF" until the settings tab was rebuilt). Badges
// only: the settings form's checkboxes may hold an unsaved edit.
function syncLimitStatusBadges() {
  var hardLimitsOn = parseFloat(grblParams['$21']) == 1;
  var homingOn = parseFloat(grblParams['$22']) > 0;
  // C5: the badges are now the state pill inside the right column's Hard
  // Limit / Homing buttons (machine-toggles.js); the button lights when ON
  $('#hardLimitStatusBadge').text(hardLimitsOn ? 'ON' : 'OFF').toggleClass('status-on', hardLimitsOn);
  $('#homingStatusBadge').text(homingOn ? 'ON' : 'OFF').toggleClass('status-on', homingOn);
  $('#hardLimitToggle').toggleClass('machine-on', hardLimitsOn);
  $('#homingToggle').toggleClass('machine-on', homingOn);
}

// P8: single source of truth for the Router/Laser radio checkmark - always
// derived from the firmware's actual $32 value (grblParams, populated from
// a real $$ dump), never from the $I= free-text marker or a static "what
// was last clicked" guess. Those went out of sync in a real bug: Router
// used to be a no-op, so after Laser -> Router the marker said "router"
// while $32 was still 1 - proof that the marker alone isn't reliable.
function syncMachineProfileCheckbox() {
  var isLaser = parseFloat(grblParams['$32']) == 1;
  $('#simpleprofile_laser').prop('checked', isLaser);
  $('#simpleprofile_router').prop('checked', !isLaser);
  // P8: same read, extended to also sync the Machine Control screen's own
  // Router/Laser buttons (see toggleMachineProfile() below) - one function,
  // one read of $32, so the Grbl Settings radio and the Machine Control
  // buttons can never disagree with each other.
  $('#routerToggleBtn').toggleClass('toggle-btn-on', !isLaser);
  $('#laserToggleBtn').toggleClass('toggle-btn-on', isLaser);
  // bench 30 Nov: a file open that looks like the other mode -> a suggestion (machine-toggles.js)
  if (typeof machineModeSuggest === 'function' && typeof laserFileKey === 'function' && typeof laserPreview !== 'undefined' && laserPreview.data) machineModeSuggest(laserPreview.data.laser, laserFileKey(laserPreview.data));
}

// Bench 30 Nov: not connected (or $32 not read yet) -> MODE shows Router, the
// GRBL Mythos default ($32=0, DEFAULT_LASER_MODE 0). Display only - nothing sent.
function machineModeShowDefault() {
  $('#routerToggleBtn').toggleClass('toggle-btn-on', true);
  $('#laserToggleBtn').toggleClass('toggle-btn-on', false);
}

// P8: Router/Laser profile buttons on the Machine Control screen - same
// optimistic-click + $$ -> ground-truth-sync pattern as toggleATC(), but
// deliberately NOT unified into one shared function with it: they send a
// different shape of command (two settings, not one; a fixed pair of
// values per direction, not a single on/off flip) and there's no benefit
// to forcing them through common code just because both happen to be
// "P8 toggle buttons". Sends immediately, exactly like clicking the radio
// in Grbl Settings > Basic Settings does NOT do (that one only stages the
// values into the settings table - see selectMachine() in
// grbl-settings-defaults.js for that older, separate flow, which is left
// completely untouched here).
function toggleMachineProfile(type) {
  if (type == 'laser') {
    sendGcode('$32=1');
    sendGcode('$44=0');
  } else {
    sendGcode('$32=0');
    sendGcode('$44=4');
  }
  // Optimistic immediate UI feedback - corrected by syncMachineProfileCheckbox()
  // the moment the $$ refresh below comes back.
  $('#routerToggleBtn').toggleClass('toggle-btn-on', type != 'laser');
  $('#laserToggleBtn').toggleClass('toggle-btn-on', type == 'laser');
  setTimeout(function() {
    sendGcode('$$');
  }, 300);
}

// P8: Automatic Tool Change toggle ($341 - confirmed against the real GRBL
// Mythos UC-100 firmware source: TOOL_CHANGE_MODE_DISABLED=0,
// TOOL_CHANGE_MODE_AUTO=3). Same optimistic-click + ground-truth-sync split
// as the Router/Laser fix above:
// - setATCButtonState() is the optimistic, immediate visual update fired
//   right on click (mirrors setMachineButton()) - it never reads grblParams.
// - syncATCButton() is the single source of truth, always derived from the
//   firmware's actual $341 (mirrors syncMachineProfileCheckbox()) - called
//   whenever a real $$ dump comes in, so it self-corrects if the optimistic
//   guess above was ever wrong.
function setATCButtonState(isOn) {
  // P8: solid bright-green fill (see the .atc-active rule in
  // app/css/main.css) rather than just a border - a border alone wasn't
  // distinct enough from the OFF state to read as "on" at a glance.
  // Deliberately its own class, not the shared .toggle-btn-on (Router/Laser
  // stay solid orange) - ATC's on/off state used a different, separate
  // "ATC: ON/OFF" text label until #atcStatusText was removed, so now the
  // button's own color is the only indicator and needed a more prominent
  // color of its own. #atcStatusText no longer exists in the HTML - this
  // call is a harmless no-op (jQuery silently ignores .html() on an empty
  // selection) kept only because other code may still reference the id.
  // bench 29 Nov: like Hard Limit / Homing - the icon green ON / grey OFF and
  // a small ON/OFF label (a solid green button read as "always active")
  $('#atcToggleBtn').toggleClass('machine-on', isOn).removeClass('atc-active');
  $('#atcState').text(isOn ? 'ON' : 'OFF').toggleClass('status-on', isOn);
  $('#atcStatusText').html('ATC: ' + (isOn ? 'ON' : 'OFF'));
  updateToolNumberOverlay();
}

// P8: tool numbers for the 3D View overlay - deliberately its OWN array,
// filled by its OWN scan function below, NOT the pre-existing
// toolchanges/setupToolChanges() from app/js/toolchange.js. Those turned
// out to have a hidden second reader (app/js/ui.js's setControlBar(),
// which shows the "Run Job with Toolchanges" dropdown - #runToolsBtn -
// whenever toolchanges.length > 0). That dropdown's menu still points at
// a dead cam.openbuilds.com placeholder link, so populating toolchanges
// made it appear for any multi-tool file - a real regression found via
// testing. This scan touches nothing tool-change related, so it can't
// trigger that (or any other still-undiscovered) side effect.
var toolNumberOverlayTools = [];

// Same M6-context matching approach as setupToolChanges() (look for M6/
// M06/M006 on a line, then a T<number> on that same line) but written
// fresh, standalone, with no shared state with toolchange.js.
function scanGcodeForToolNumbers(gcode) {
  var uniqueTools = [];
  var lines = gcode.split('\n');
  for (var i = 0; i < lines.length; i++) {
    var line = lines[i];
    if (!/M0?6\b/i.test(line)) continue;
    var m = line.match(/T(\d+)/i);
    if (!m) continue;
    var toolNum = parseInt(m[1], 10);
    if (!isNaN(toolNum) && uniqueTools.indexOf(toolNum) === -1) {
      uniqueTools.push(toolNum);
    }
  }
  uniqueTools.sort(function(a, b) {
    return a - b;
  });
  return uniqueTools;
}

// P8: current-tool overlay on the 3D View, only shown while ATC is ON -
// with manual tool changes there's no automated sequence to label, so the
// numbers would just be noise. Shows one badge per distinct tool found by
// scanGcodeForToolNumbers() above, highlighting whichever one matches
// machine.tool.nexttool.number (populated by index.js's machineSend()
// from a T(\d+) match on every non-realtime line sent, including M6 Tx
// lines - tracked server-side already but never surfaced in the UI
// before now). Called on every 'status' broadcast (websocket.js), right
// here from setATCButtonState() (so toggling ATC shows/hides it
// instantly), and whenever gcode is (re)loaded (3dview.js).
function updateToolNumberOverlay() {
  var $overlay = $('#toolNumberOverlay');
  var atcOn = parseFloat(grblParams['$341']) == 3;

  if (!atcOn || !toolNumberOverlayTools.length) {
    $overlay.css('display', 'none');
    return;
  }

  // Not yet matched to any known tool (e.g. job hasn't sent an M6 yet) -
  // show every badge dimmed rather than guessing one is "active".
  var activeTool = (typeof laststatus !== 'undefined' && laststatus && laststatus.machine && laststatus.machine.tool) ?
    parseFloat(laststatus.machine.tool.nexttool.number) : NaN;

  var html = '';
  for (var i = 0; i < toolNumberOverlayTools.length; i++) {
    var isActive = (activeTool == toolNumberOverlayTools[i]);
    html += '<span class="tool-badge' + (isActive ? ' tool-badge-active' : '') + '">T' + toolNumberOverlayTools[i] + '</span>';
  }
  $overlay.html(html).css('display', 'flex');
}

function toggleATC() {
  var turningOn = !(parseFloat(grblParams['$341']) == 3);
  sendGcode('$341=' + (turningOn ? 3 : 0));
  setATCButtonState(turningOn);
  // $341=... alone (unlike grblSaveSettings()) doesn't trigger a $$ refresh
  // on its own - request one so grblParams (and syncATCButton() via
  // grblSettings()) picks up the firmware's real, confirmed value shortly
  // after, rather than trusting the optimistic guess above indefinitely.
  setTimeout(function() {
    sendGcode('$$');
  }, 300);
}

function syncATCButton() {
  setATCButtonState(parseFloat(grblParams['$341']) == 3);
}

// Bench 29 Nov: searching "$32" showed $329 but not $32. Metro hands the
// filtered rows here before drawing them (the same array): an exact key match
// first, then the keys starting with the search, then the rest in table
// order; and the list back to the top, so the first hit is in sight.
function grblSettingsSearchOrder(q, items) {
  var s = String(q || '').trim().toLowerCase();
  if (s && items && items.sort) {
    var rank = function(row) {
      var key = String(row[0]).replace(/<[^>]*>/g, '').trim().toLowerCase();
      if (key === s) return 0;
      if (key.indexOf(s) === 0) return 1;
      return 2;
    };
    var order = items.map(function(row, i) { return { row: row, r: rank(row), i: i }; });
    order.sort(function(a, b) { return a.r - b.r || a.i - b.i; });
    for (var i = 0; i < order.length; i++) items[i] = order[i].row;
  }
  if (typeof $ === 'function') $('#grbl-settings-advanced').scrollTop(0);
}
