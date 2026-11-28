// Steps/mm calibration wizard for X, Y and Z (C9, 2.1.0).
//
// Was three copies of the same wizard (calibrate-x/-y/-z.js) in English only
// (the Z copy even said "jog in the Y+ direction"). Now one wizard per axis,
// its texts from app/i18n/wizards.<lang>.json (js/i18n.js), its pictures from
// js/illustrations.js. Built when it opens, so it follows the app language.
// Behaviour unchanged: jog at F1000, X/Y move 100 mm and Z 50 mm by default
// (editable, remembered for the session), new value = current x (requested /
// actual) sent as "$10n=value" after a settings backup.

var CAL_AXES = {
  x: { setting: '$100', dist: 100, icons: ['fa-arrow-left', 'fa-arrow-right'] },
  y: { setting: '$101', dist: 100, icons: ['fa-arrow-down', 'fa-arrow-up'] },
  z: { setting: '$102', dist: 50, icons: ['fa-arrow-down', 'fa-arrow-up'] }
};
var calMoveDistance = { x: 100, y: 100, z: 50 };
var calAxis = 'x';

// current steps/mm x (requested / actual), 2 decimals (as before)
function calNewSteps(current, requested, actual) {
  return (ucParseNum(current) * (ucParseNum(requested) / ucParseNum(actual))).toFixed(2);
}

function calTemplate(a) {
  var c = CAL_AXES[a];
  var A = a.toUpperCase();
  var v = { axis: A, key: c.setting, dist: calMoveDistance[a] };
  var k = function(key) { return t('wizards:calibrate.' + key, v); };
  return '' +
    '<div id="calstep1"><table class="table"><tr>' +
    '<td><img src="' + illustration('calibrate-' + a + '1') + '" border="0"></td>' +
    '<td>' + k('step1.title') + '<br>' +
    '<small>' + k('step1.intro') + '</small><hr>' +
    '<small>' + k('step1.jog') + '</small><br>' +
    '<center>' +
    '<button class="button" onclick="jog(\'' + A + '\', -10, 1000);"><i class="fas ' + c.icons[0] + '"></i> ' + A + '- 10</button> ' +
    '<button class="button" onclick="jog(\'' + A + '\', 10, 1000);"><i class="fas ' + c.icons[1] + '"></i> ' + A + '+ 10</button>' +
    '</center><hr>' +
    '<small>' + k('step1.mark') + '</small><hr>' +
    '<center><button class="button success" onclick="calSlide(2);"><i class="fas fa-check"></i> ' + k('step1.next_html') + '</button></center>' +
    '</td></tr></table></div>' +

    '<div id="calstep2" style="display: none"><table class="table"><tr>' +
    '<td><img src="' + illustration('calibrate-' + a + '2') + '" border="0"></td>' +
    '<td>' + k('step2.title') + '<br>' +
    '<small>' + k('step2.text_html') + '</small><hr>' +
    '<center>' +
    '<input id="calmovedistance" type="text" inputmode="decimal" value="' + calMoveDistance[a] + '" data-role="input" data-prepend="' + k('step2.distance') + '" data-append="mm" data-clear-button="false" style="text-align: right;" data-editable="true" />' +
    '<p><button id="calmove" class="button alert" onclick="calMove();"><i class="fas ' + c.icons[1] + '"></i> ' + k('step2.move_html') + '</button></p><hr>' +
    '<button class="button" onclick="calSlide(1);"><i class="fas fa-chevron-left"></i> ' + k('back') + '</button> ' +
    '<button id="calcontinue2" class="button success" onclick="calSlide(3);" disabled><i class="fas fa-check"></i> ' + k('step2.next_html') + '</button>' +
    '</center></td></tr></table></div>' +

    '<div id="calstep3" style="display: none"><table class="table"><tr>' +
    '<td><img src="' + illustration('calibrate-' + a + '3') + '" border="0"></td>' +
    '<td>' + k('step3.title') + '<br>' +
    '<small>' + k('step3.text') + '</small><br><hr>' +
    '<input id="caltraveldist" type="text" inputmode="decimal" value="' + calMoveDistance[a] + '" data-role="input" data-append="mm" data-prepend="<i class=\'fas fa-arrows-alt-h\'></i>" data-clear-button="false">' +
    '<small>' + k('step3.enter') + '</small><hr>' +
    '<small>' + k('step3.formula') + '</small><br><hr>' +
    '<small id="showcalc"><span id="currentstepspermm">' + k('step3.current') + '</span> × (<span id="reqdistance">' + k('step3.requested') + '</span> / <span id="actualdist">' + k('step3.actual') + '</span>) = <span id="newsteps">' + k('step3.newValue') + '</span></small><hr>' +
    '<center>' +
    '<button class="button" onclick="calSlide(2);"><i class="fas fa-chevron-left"></i> ' + k('back') + '</button> ' +
    '<button class="button success js-dialog-close" onclick="applyAxisCalibration();"><i class="fas fa-check"></i> ' + k('step3.apply') + '</button>' +
    '</center></td></tr></table></div>' +
    '<div class="illustration-legend">' + k('legend_html') + '</div>';
}

function calShowNumbers(actual) {
  var c = CAL_AXES[calAxis];
  var current = parseFloat(grblParams[c.setting]);
  $('#newsteps').html(calNewSteps(current, calMoveDistance[calAxis], actual));
  $('#currentstepspermm').html(current);
  $('#reqdistance').html(calMoveDistance[calAxis]);
  $('#actualdist').html(actual);
}

function openAxisCalibration(a) {
  calAxis = a;
  var c = CAL_AXES[a];
  Metro.dialog.create({
    title: "<i class='fas fa-wrench fa-fw'></i> " + t('wizards:calibrate.title', { axis: a.toUpperCase(), key: c.setting }),
    content: calTemplate(a),
    toTop: true,
    width: 850,
    clsDialog: 'dark',
    removeOnClose: true,
    actions: [{ caption: t('wizards:calibrate.cancel'), cls: 'js-dialog-close' }]
  });
  $('#calmovedistance').val(calMoveDistance[a]);
  $('#calmovedistance').keyup(function() {
    calMoveDistance[calAxis] = $('#calmovedistance').val();
    $('.calMoveDist').html(calMoveDistance[calAxis]);
    $('#caltraveldist').val(calMoveDistance[calAxis]);
    calShowNumbers(calMoveDistance[calAxis]);
  });
  $('#caltraveldist').keyup(function() {
    $('#showcalc').show();
    calShowNumbers($('#caltraveldist').val());
  });
}

function calMove() {
  $('#calmove').attr('disabled', true);
  $('#calcontinue2').attr('disabled', false);
  jog(calAxis.toUpperCase(), calMoveDistance[calAxis], 1000);
}

function calSlide(n) {
  if (n === 2) {
    $('#calmove').attr('disabled', false);
    $('#calcontinue2').attr('disabled', true);
  }
  $('#calstep1').toggle(n === 1);
  $('#calstep2').toggle(n === 2);
  $('#calstep3').toggle(n === 3);
}

function applyAxisCalibration() {
  var c = CAL_AXES[calAxis];
  autoBackup('Calibrated ' + calAxis.toUpperCase());
  var newsteps = calNewSteps(grblParams[c.setting], calMoveDistance[calAxis], $('#caltraveldist').val());
  sendGcode(c.setting + '=' + newsteps);
  askToResetOnGrblSettingsChange();
}

// the Wizards & Tools menu entries
function xstepscalibrate() {
  openAxisCalibration('x');
}

function ystepscalibrate() {
  openAxisCalibration('y');
}

function zstepscalibrate() {
  openAxisCalibration('z');
}
