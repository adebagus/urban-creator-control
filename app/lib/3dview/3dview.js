var object;
var simIdx = 0, draw, line, timefactor = 1,
  object, simRunning = false,
  simSingleLine = -1;
var simPaused = false;

// Bench Des 2026 (7): "Simulasi - alat diam saja". The worker times a G0
// without an F at 100 mm/min (its run-time estimate), so at 1x the first rapid
// of a file took ~40 s and the bit looked frozen. The simulation times a rapid
// from its length and the machine's rapid rate ($110-$112, else 3000 mm/min);
// cutting moves keep the time from their F. Display only: nothing is sent.
var SIM_SPEEDS = [1, 2, 5, 10];
var SIM_RAPID_DEFAULT = 3000; // mm/min

function simRapidRate() {
  var r = [];
  if (typeof grblParams !== 'undefined' && grblParams) {
    ['$110', '$111', '$112'].forEach(function(k) {
      var v = parseFloat(grblParams[k]);
      if (v > 0) r.push(v);
    });
  }
  return r.length ? Math.min.apply(null, r) : SIM_RAPID_DEFAULT;
}

// seconds for the move that ends at points[i] (pure: the tests run it)
function simSegmentSeconds(points, i, inch, rapid, factor) {
  var p = points[i];
  if (!p) return 0;
  var sec;
  if (p.g === 0) {
    var q = points[i - 1] || p;
    var d = Math.sqrt(Math.pow(p.x - q.x, 2) + Math.pow(p.y - q.y, 2) + Math.pow(p.z - q.z, 2)) * (inch ? 25.4 : 1);
    sec = d / (rapid > 0 ? rapid : SIM_RAPID_DEFAULT) * 60;
  } else {
    sec = (p.timeMins || 0) * 60;
  }
  return sec / (factor > 0 ? factor : 1);
}

var loader = new THREE.ObjectLoader();



// C13: the worker sends typed arrays (pos, g, fake, time, power - one entry
// per point), transferred instead of a JSON string of one object per point.
// The [{x, y, z, g, timeMins, fake}] list the simulation reads is built only
// when something asks for it (linePointsFromData).
function linePointsFromData(data) {
  var pts = new Array(data.n);
  for (var i = 0; i < data.n; i++) {
    var p = { x: data.pos[i * 3], y: data.pos[i * 3 + 1], z: data.pos[i * 3 + 2], g: data.g[i], timeMins: data.time[i] };
    if (data.fake[i]) p.fake = true;
    pts[i] = p;
  }
  return pts;
}

function convertParsedDataToObject(data) {

  if (!data || data.v !== 2) {
    console.log('3D View: unexpected data from the gcode worker', data);
    return;
  }

  var geometry = new THREE.BufferGeometry();

  var material = new THREE.LineBasicMaterial({
    vertexColors: THREE.VertexColors,
    transparent: true,
    opacity: 0.8,
  });
  var n = data.n;
  var colors = new Float32Array(n * 3);
  var L = Theme.lines;

  for (var i = 0; i < n; i++) {
    var gi = data.g[i];
    var c = gi == 0 ? L[0] : gi == 1 ? L[1] : gi == 2 ? L[2] : L[3];
    colors[i * 3] = c.R;
    colors[i * 3 + 1] = c.G;
    colors[i * 3 + 2] = c.B;
  }

  geometry.addAttribute('position', new THREE.Float32BufferAttribute(data.pos, 3));
  geometry.addAttribute('color', new THREE.Float32BufferAttribute(colors, 3));

  geometry.computeBoundingSphere();

  var line = new THREE.Line(geometry, material);
  line.geometry.computeBoundingBox();
  var box = line.geometry.boundingBox.clone();
  // line.userData.lines = parsedData.lines
  var linePoints = null;
  Object.defineProperty(line.userData, 'linePoints', {
    enumerable: true,
    configurable: true,
    get: function() {
      if (!linePoints) linePoints = linePointsFromData(data);
      return linePoints;
    },
  });
  line.userData.pointCount = n;
  line.userData.bbbox2 = box;
  line.userData.inch = data.inch;
  line.userData.totalTime = data.totalTime;
  line.userData.laser = data.laser;
  line.name = 'gcodeobject'
  return line;
}


function parseGcodeInWebWorker(gcode) {
  if (webgl) {
    if (!disable3Dgcodepreview) {
      simstop()
      scene.remove(object)
      object = false;

      // var worker = new Worker('lib/3dview/workers/gcodeparser.js');
      var worker = new Worker('lib/3dview/workers/verylitegcodeviewer.js');
      worker.addEventListener('message', function(e) {
        // console.log('webworker message', e)
        if (e.data.progress != undefined) {
          $('#3dviewlabel').html(' 3D View (rendering, please wait... ' + e.data.progress + '% )')
        } else {
          if (scene.getObjectByName('gcodeobject')) {
            scene.remove(scene.getObjectByName('gcodeobject'))
            object = false;
          }
          object = convertParsedDataToObject(e.data);
          //console.log(object)
          if (object && object.userData.pointCount > 1) {
            worker.terminate();
            scene.add(object);
            laserPreviewSetup(object, e.data); // C13: laser file -> coloured by S, the "Preview laser" button
            if (object.userData.inch) {
              // console.log(scaling)
              object.scale.x = 25.4
              object.scale.y = 25.4
              object.scale.z = 25.4
            }

            if (localStorage.getItem('unitsMode')) {
              if (localStorage.getItem('unitsMode') == "in") {
                if (object.userData.inch) {
                  redrawGrid(object.userData.bbbox2.min.x, object.userData.bbbox2.max.x, object.userData.bbbox2.min.y, object.userData.bbbox2.max.y, true);
                } else {
                  redrawGrid(object.userData.bbbox2.min.x / 25.4, object.userData.bbbox2.max.x / 25.4, object.userData.bbbox2.min.y / 25.4, object.userData.bbbox2.max.y / 25.4, true);
                }
              } else {
                if (object.userData.inch) {
                  redrawGrid(object.userData.bbbox2.min.x * 25.4, object.userData.bbbox2.max.x * 25.4, object.userData.bbbox2.min.y * 25.4, object.userData.bbbox2.max.y * 25.4, false);
                } else {
                  redrawGrid(object.userData.bbbox2.min.x, object.userData.bbbox2.max.x, object.userData.bbbox2.min.y, object.userData.bbbox2.max.y, false);
                }
              }
            }
            // animate();
            setTimeout(function() {
              if (webgl) {
                $('#gcodeviewertab').click();
              }
              clearSceneFlag = true;
              resetView();
              // animate();
              var timeremain = object.userData.totalTime;

              if (!isNaN(timeremain)) {
                //console.log(timeConvert(timeremain));
                // output formattedTime to UI here
                $('#timeRemaining').html(timeConvert(timeremain) + " / " + timeConvert(timeremain));
                printLog("<span class='fg-red'>[ GCODE Parser ]</span><span class='fg-darkGreen'> GCODE Preview Rendered Succesfully: Total lines: <b>" + object.userData.pointCount + "</b> / Estimated GCODE Run Time: <b>" + timeConvert(timeremain) + "</b>")
              }
            }, 200);
            $('#3dviewicon').removeClass('fa-pulse');
            $('#3dviewlabel').html(' 3D View')
          } else {
            // Didn't get an Object
            $('#3dviewicon').removeClass('fa-pulse');
            $('#3dviewlabel').html(' 3D View')
          }
        }

      }, false);

      worker.postMessage({
        'data': gcode
      });

      $('#3dviewicon').addClass('fa-pulse');
      $('#3dviewlabel').html(' 3D View (rendering, please wait...)')

      // populateToolChanges(gcode)

      // P8: scan for the tool-number 3D View overlay - see
      // scanGcodeForToolNumbers()/updateToolNumberOverlay() in
      // grbl-settings.js. Deliberately NOT toolchanges/setupToolChanges()
      // (app/js/toolchange.js) - those turned out to also be read by
      // app/js/ui.js's setControlBar() to decide whether to show the
      // "Run Job with Toolchanges" dropdown (#runToolsBtn), which still
      // points at a dead cam.openbuilds.com placeholder link. Populating
      // toolchanges made that dropdown appear for any multi-tool file -
      // a real regression found via testing. This scan is fully isolated:
      // its own function, its own array, touches nothing tool-change
      // related.
      toolNumberOverlayTools = scanGcodeForToolNumbers(gcode);
      updateToolNumberOverlay();
    }
  }
};

// 1x -> 2x -> 5x -> 10x -> 1x (a running simulation follows from its next move)
function simSpeed() {
  var i = SIM_SPEEDS.indexOf(timefactor);
  timefactor = SIM_SPEEDS[(i + 1) % SIM_SPEEDS.length];
  $('#simspeedval').text(timefactor);
}

// Jeda / Lanjut: the bit stops where it is and goes on from there
function simPause() {
  if (!simRunning) return;
  simPaused = !simPaused;
  if (simPaused) TweenMax.pauseAll(true, true);
  else TweenMax.resumeAll(true, true);
  $('#pauseSimBtn').toggleClass('sim-paused', simPaused);
  $('#pauseSimLabel').text(t(simPaused ? 'ui:view.resumeSim' : 'ui:view.pauseSim'));
}

function runSimFrom(startindex, singleLineOnly) {
  if (singleLineOnly) {
    simSingleLine = startindex;
  }
  $('#gcodeviewertab').click()
  if (startindex) {
    for (i = 0; i < object.userData.lines.length; i++)
      if (object.userData.lines[i].args.indx == startindex) {
        simIdx = i + 1;
        sim();
      }
  } else {
    sim();
  }
}

function sim() {
  if (typeof(object) == 'undefined' || !scene.getObjectByName('gcodeobject')) {
    // console.log('No Gcode in Preview yet')
    var message = `No Gcode in Preview yet: Please load GCODE from the Open GCODE button first before running simulation`
    Metro.toast.create(message, null, 10000, 'bg-red');
    simstop()
  } else {
    if (!disable3Drealtimepos) {
      $("#conetext").show();
      if (simIdx == 0) {
        var posx = object.userData.linePoints[0].x; //- (sizexmax/2);
        var posy = object.userData.linePoints[0].y; //- (sizeymax/2);
        var posz = object.userData.linePoints[0].z;
      } else {
        var posx = object.userData.linePoints[simIdx - 1].x; //- (sizexmax/2);
        var posy = object.userData.linePoints[simIdx - 1].y; //- (sizeymax/2);
        var posz = object.userData.linePoints[simIdx - 1].z;
      }

      cone.position.x = posx;
      cone.position.y = posy;
      cone.position.z = posz;
      cone.material = new THREE.MeshPhongMaterial({
        color: 0x28a745,
        specular: 0x08701f,
        shininess: 100,
        opacity: 0.6,
        transparent: true
      })
    }
    lastLine = {
      x: posx,
      y: posy,
      z: posz,
      e: 0,
      f: 0,
      feedrate: 10000,
      extruding: false
    };


    $('#runSimBtn').hide()
    $('#stopSimBtn').show()
    $('#pauseSimBtn').show()
    clearSceneFlag = true;
    simRunning = true;
    simPaused = false;
    // timefactor = 1;
    $('#simspeedval').text(timefactor);
    $('#simstartbtn').attr('disabled', true);
    $('#simstopbtn').attr('disabled', false);
    $('#editorContextMenu').hide() // sometimes we launch sim(linenum) from the context menu... close it once running
    runSim(); //kick it off
  }
}

function runSim() {

  if (object.userData.inch) {
    var posx = object.userData.linePoints[simIdx].x * 25.4; //- (sizexmax/2);
    var posy = object.userData.linePoints[simIdx].y * 25.4; //- (sizeymax/2);
    var posz = object.userData.linePoints[simIdx].z * 25.4;

  } else {
    var posx = object.userData.linePoints[simIdx].x; //- (sizexmax/2);
    var posy = object.userData.linePoints[simIdx].y; //- (sizeymax/2);
    var posz = object.userData.linePoints[simIdx].z;

  }


  // Disabled as of 1.0.271:  object.userData.linePoints[simIdx] doesn't line up with gcode line numbers anymore as comments, etc are not added to linePoints[]
  //$("#conetext").html(`<span class="tally success drop-shadow">Line ` + simIdx + ": " + editor.session.getLine(simIdx) + `</span>`);


  var simTimeInSec = simSegmentSeconds(object.userData.linePoints, simIdx, object.userData.inch, simRapidRate(), timefactor);
  $('#gcodesent').html("Sim Line: " + (parseInt(simIdx, 10) - 1));

  if (!disable3Drealtimepos) {
    if (!object.userData.linePoints[simIdx].fake) {
      TweenMax.to(cone.position, simTimeInSec, {
        ease: Linear.easeNone,
        x: posx,
        y: posy,
        z: posz,
        onComplete: function() {
          if (simRunning == false) {
            //return
            simstop();
          } else {
            simIdx++;
            if (simSingleLine > 0 && simIdx > simSingleLine + 1) {
              simstop();
            } else if (simIdx < object.userData.linePoints.length) {
              runSim();
            } else {
              simstop();
            }
          }
        }
      })
    } else {
      if (simRunning == false) {
        //return
        simstop();
      } else {
        simIdx++;
        if (simSingleLine > 0 && simIdx > simSingleLine + 1) {
          simstop();
        } else if (simIdx < object.userData.linePoints.length) {
          runSim();
        } else {
          simstop();
        }
      }
    }

  }

};


function simstop() {
  if (typeof TweenMax !== 'undefined' && typeof cone !== 'undefined' && cone) TweenMax.killTweensOf(cone.position); // the bit stops now, not at the end of its move
  if (simPaused && typeof TweenMax !== 'undefined') TweenMax.resumeAll(true, true);
  simPaused = false;
  simIdx = 0;
  simRunning = false;
  simSingleLine = -1;
  $('#runSimBtn').show()
  $('#stopSimBtn').hide()
  $('#pauseSimBtn').hide().removeClass('sim-paused')
  $('#pauseSimLabel').text(t('ui:view.pauseSim'))
  // bench penutup Des 2026 (3): the status bar showed "Sim Line: N" after Stop -
  // back to the job queue, as websocket.js's queueCount writes it
  var q = typeof laststatus !== 'undefined' && laststatus && laststatus.comms && laststatus.comms.queue > 0 ? laststatus.comms.queue : 0;
  $('#gcodesent').html(t('ui:status.queue', { n: q }));
  // timefactor = 1;
  $('#simspeedval').text(timefactor);
  editor.gotoLine(0)
  $("#conetext").hide();
  clearSceneFlag = true;
  cone.material = new THREE.MeshPhongMaterial({
    color: 0x0000ff,
    specular: 0x0000ff,
    shininess: 100,
    opacity: 0.6,
    transparent: true
  })
}

function simAnimate() {
  if (simRunning) {
    if (cone) {
      // 160widthx200height offset?
      if (cone.position) {
        var conepos = toScreenPosition(cone, camera)
        var offset = $("#renderArea").offset()
        var farside = $("#renderArea").offset().left + $("#renderArea").outerWidth()
        var bottomside = $("#renderArea").outerHeight()
        // console.log(conepos)
        // console.log(offset)
        if (conepos.y < 25) {
          conepos.y = 25;
        }
        if (conepos.y > bottomside - 40) {
          conepos.y = bottomside - 40;
        }
        if (conepos.x < 0) {
          conepos.x = 0;
        }

        if (conepos.x > farside - $("#conetext").outerWidth()) {
          conepos.x = farside - $("#conetext").outerWidth();
        }

        $("#conetext").css('left', conepos.x + "px").css('top', conepos.y - 20 + "px");
      }
    }
  }
}

function toScreenPosition(obj, camera) {
  var vector = new THREE.Vector3(obj.position.x, obj.position.y + 10, obj.position.z + 30);
  var widthHalf = 0.5 * renderer.getContext().canvas.width;
  var heightHalf = 0.5 * renderer.getContext().canvas.height;
  vector.project(camera);
  vector.x = (vector.x * widthHalf) + widthHalf;
  vector.y = -(vector.y * heightHalf) + heightHalf;
  return {
    x: vector.x,
    y: vector.y
  };

};