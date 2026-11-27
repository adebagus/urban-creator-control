# Inventaris bahasa UI (C9)

Dibuat oleh `node build/i18n/inventory.js . docs/i18n-inventory.md`. Heuristik kata umum: **en** Inggris, **id** Indonesia, **mixed** campuran, **?** belum jelas (sering nama/istilah). Teks yang sudah diambil dari `app/i18n/*.json` tidak terhitung lagi.

| File | en | id | mixed | ? |
|---|---|---|---|---|
| app/index.html | 211 | 11 | 9 | 107 |
| app/js/grbl-settings-templates.js | 106 | 10 | 16 | 96 |
| index.js | 29 | 3 | 7 | 2 |
| app/js/keyboard.js | 31 | 0 | 0 | 2 |
| app/jog/index.html | 25 | 0 | 0 | 10 |
| app/js/websocket.js | 22 | 0 | 0 | 29 |
| app/wizards/calibration/calibrate-servo.js | 17 | 0 | 0 | 4 |
| app/js/macros.js | 15 | 0 | 0 | 27 |
| app/js/grbl-settings.js | 12 | 1 | 0 | 11 |
| app/js/main.js | 12 | 0 | 0 | 5 |
| app/wizards/calibration/calibrate.js | 11 | 1 | 0 | 22 |
| app/wizards/surfacing/surfacing.js | 10 | 0 | 0 | 18 |
| app/wizards/resume/resume.js | 3 | 2 | 5 | 0 |
| app/js/ui.js | 6 | 0 | 0 | 0 |
| app/js/updates.js | 6 | 0 | 0 | 1 |
| app/js/jog.js | 4 | 0 | 0 | 0 |
| app/js/theme.js | 4 | 0 | 0 | 0 |
| app/wizards/jobstats/jobstats.js | 4 | 0 | 0 | 3 |
| app/js/mobilejog.js | 3 | 0 | 0 | 1 |
| app/js/viewer.js | 3 | 0 | 0 | 0 |
| app/js/grbl-settings-enum.js | 2 | 0 | 0 | 1 |
| app/js/check-size.js | 0 | 0 | 1 | 0 |
| app/js/pin-indicators.js | 1 | 0 | 0 | 2 |
| app/js/toolchange.js | 1 | 0 | 0 | 0 |
| app/wizards/probe/probev2.js | 1 | 0 | 0 | 3 |
| app/upload.html | 0 | 0 | 0 | 1 |
| app/js/settings-help.js | 0 | 0 | 0 | 8 |
| app/js/widget.js | 0 | 0 | 0 | 1 |

## app/index.html

- `unknown` L5 (text): Urban Creator CONTROL
- `unknown` L37 (text): Urban Creator CONTROL
- `en` L49 (text): Machine Control
- `unknown` L50 (text): Grbl
- `en` L50 (text): Settings
- `en` L51 (text): FluidNC Settings
- `unknown` L52 (text): Troubleshooting
- `en` L67 (text): Save
- `en` L67 (text): to Firmware
- `unknown` L74 (text): Backup
- `en` L74 (text): Settings
- `unknown` L91 (text): Restore
- `unknown` L91 (text): Backup
- `en` L97 (text): Restore Backup File
- `en` L107 (text): Grbl Settings
- `unknown` L115 (text): Restart
- `en` L121 (text): Unlock
- `unknown` L127 (text): Refresh
- `unknown` L131 (text): Grbl
- `en` L139 (text): Reset&nbsp;Settings
- `en` L145 (text): Reset&nbsp;WCOs
- `en` L151 (text): Reset&nbsp;EEPROM
- `en` L154 (text): Firmware Reset Defaults
- `en` L164 (text): Unlock
- `en` L164 (text): Alarm
- `en` L173 (text): Abort
- `unknown` L217 (text): Restart
- `en` L223 (text): Unlock
- `unknown` L233 (text): Grbl
- `en` L241 (text): Reset&nbsp;Settings
- `en` L247 (text): Reset&nbsp;WCOs
- `en` L253 (text): Reset&nbsp;EEPROM
- `en` L256 (text): Firmware Reset Defaults
- `en` L266 (text): Unlock
- `en` L266 (text): Alarm
- `en` L275 (text): Abort
- `unknown` L291 (text): Urban Creator
- `unknown` L293 (text): Visit
- `en` L299 (text): Waiting for USB
- `en` L302 (text): Connect
- `en` L303 (text): Disconnect
- `en` L304 (text): Flashing: please wait...
- `en` L305 (text): Scan Network
- `unknown` L313 (text): Restart Grbl
- `en` L321 (text): Machine Connection
- `en` L331 (text): Open
- `en` L334 (text): Open GCODE
- `en` L334 (text): from File (*.gcode, *.gc, *.tap, *.nc, *.cnc)
- `unknown` L338 (text): Lightburn
- `unknown` L339 (text): Vectric
- `en` L350 (text): Open
- `en` L353 (text): Open GCODE
- `en` L353 (text): from File (*.gcode, *.gc, *.tap, *.nc, *.cnc)
- `unknown` L356 (text): Lightburn
- `unknown` L357 (text): Vectric
- `en` L362 (text): File
- `en` L375 (text): Run
- `en` L375 (text): Job
- `en` L383 (text): Run
- `en` L383 (text): Job
- `en` L393 (text): Resume
- `en` L393 (text): Job
- `en` L399 (text): Pause
- `en` L399 (text): Job
- `en` L405 (text): Stop
- `en` L405 (text): Job
- `en` L412 (text): Start from
- `unknown` L412 (text): Line
- `en` L424 (text): Tool
- `unknown` L427 (text): Router On (M3 S
- `en` L429 (text): Variable Speed Spindle On (M3 Sxxx)
- `unknown` L431 (text): Spindle On 5% RPM (M3 S
- `unknown` L432 (text): Spindle On 10% RPM (M3 S
- `unknown` L433 (text): Spindle On 25% RPM (M3 S
- `unknown` L434 (text): Spindle On 50% RPM (M3 S
- `unknown` L435 (text): Spindle On 75% RPM (M3 S
- `unknown` L436 (text): Spindle On 100% RPM (M3 S
- `unknown` L440 (text): Laser On (M3 Sxxx)
- `en` L442 (text): Laser On 1% Power (M3 S
- `en` L443 (text): Laser On 5% Power (M3 S
- `en` L444 (text): Laser On 10% Power (M3 S
- `en` L445 (text): Laser On 25% Power (M3 S
- `en` L446 (text): Laser On 50% Power (M3 S
- `en` L447 (text): Laser On 75% Power (M3 S
- `en` L448 (text): Laser On 100% Power (M3 S
- `unknown` L452 (text): Plasma On (M3 S
- `unknown` L454 (text): Misting On (M7)
- `unknown` L455 (text): Coolant On (M8)
- `en` L470 (text): Tool
- `unknown` L470 (text): Off
- `unknown` L473 (text): Router / Spindle / Laser / Plasma Off (M5)
- `unknown` L475 (text): Coolant Off (M9)
- `en` L497 (text): Check
- `en` L497 (text): Size
- `mixed` L499 (text): Jalankan Check Size
- `id` L501 (text): Tinggi aman: Z kerja 5 mm (default)
- `id` L502 (text): Tinggi aman: Z mesin maksimum (G53, perlu homing)
- `en` L510 (text): Home
- `unknown` L510 (text): All
- `unknown` L513 (text): Control
- `unknown` L525 (text): Wizards
- `unknown` L525 (text): & Tools
- `en` L528 (text): Surfacing / Flattening Wizard
- `en` L529 (text): Mobile Jog Widget
- `en` L531 (text): Calibrate X-Axes Steps/mm
- `en` L532 (text): Calibrate Y-Axes Steps/mm
- `en` L533 (text): Calibrate Z-Axes Steps/mm
- `en` L534 (text): Calibrate Servo Pen Up/Down
- `en` L536 (text): Customize Keyboard Shortcuts
- `en` L538 (text): Flash Firmware UC-100 (flash.urbancreator.id)
- `en` L540 (text): Job Log
- `en` L542 (text): Start from Line... (also after a stop or crash)
- `unknown` L546 (text): Wizards
- `unknown` L556 (text): Dark
- `en` L556 (text): Mode
- `unknown` L559 (text): Theme
- `en` L570 (text): Unlock
- `en` L570 (text): Alarm
- `en` L579 (text): Abort
- `unknown` L599 (text): Application
- `en` L599 (text): Diagnostics
- `en` L602 (text): Disable 3D Viewer System (For slower computers)
- `en` L603 (text): Show GPU Information
- `en` L605 (text): Disable 3D Viewer Interactions
- `en` L606 (text): Disable 3D Viewer Skybox/Fog
- `en` L607 (text): Disable 3D Viewer Realtime Job Position Indicator
- `en` L609 (text): Disable 3D Viewer GCODE Preview
- `en` L611 (text): Disable Serial Log
- `en` L612 (text): Disable DRO/Status Updates
- `unknown` L621 (text): Bahasa
- `unknown` L621 (text): Language
- `unknown` L624 (text): Bahasa Indonesia
- `unknown` L625 (text): English
- `en` L628 (text): Settings
- `unknown` L636 (text): Urban Creator
- `en` L636 (text): Documentation
- `unknown` L645 (text): Urban Creator
- `en` L645 (text): Forum
- `mixed` L652 (text): Ekspor Log
- `unknown` L652 (text): &amp; Info (.zip)
- `en` L654 (text): Support
- `en` L665 (text): Unlock
- `en` L665 (text): Alarm
- `en` L674 (text): Abort
- `en` L716 (text): mm-mode
- `en` L717 (text): inch-mode
- `unknown` L728 (text): setzero
- `unknown` L737 (text): WORK
- `en` L749 (text): Goto X0 (Work Coord) (G0 X0)
- `en` L750 (text): Goto X
- `en` L750 (text): (Machine Coord) (G53 G0 X0)
- `en` L752 (text): Probe X-Zero Wizard
- `en` L753 (text): Probe XYZ-Zero Wizard
- `unknown` L764 (text): setzero
- `unknown` L773 (text): WORK
- `en` L784 (text): Goto Y0 (Work Coord) (G0 Y0)
- `en` L785 (text): Goto Y
- `en` L785 (text): (Machine Coord) (G53 G0 Y0)
- `en` L787 (text): Probe Y-Zero Wizard
- `en` L788 (text): Probe XYZ-Zero Wizard
- `unknown` L799 (text): setzero
- `unknown` L808 (text): WORK
- `en` L819 (text): Goto Z0 (Work Coord) (G0 Z0)
- `en` L820 (text): Goto Z
- `en` L820 (text): (Machine Coord) (G53 G0 Z0)
- `en` L823 (text): Probe Z-Zero Wizard
- `en` L824 (text): Probe XYZ-Zero Wizard
- `unknown` L836 (text): setzero
- `unknown` L845 (text): WORK
- `unknown` L849 (text): A = Y2 (auto-square)
- `en` L857 (text): Goto A0 (Work Coord) (G0 Z0)
- `en` L858 (text): Goto A
- `en` L858 (text): (Machine Coord) (G53 G0 A0)
- `mixed` L870 (text): $309 berubah — Restart controller untuk menerapkan
- `unknown` L882 (text): setzero
- `unknown` L895 (text): gotozero
- `en` L900 (text): GOTOZERO (Work Coord) (G0 Z5, G0 X0 Y0, G0 Z0) (Retract Z to Work Coord Z5)
- `en` L904 (text): GOTOZERO (Z Machine Coord, XY Work Coord) (G53 G0 Z
- `en` L904 (text): , G0 X0 Y0, G0 Z0) (Retract Z to Machine Coord)
- `en` L909 (text): GOTOZERO (Machine Coord) (G53 G0 Z
- `en` L925 (text): Go to Pre-Defined Position (G28)
- `en` L926 (text): Go to Pre-Defined Position (G30)
- `en` L928 (text): Set Pre-Defined Position (G28.1)
- `en` L929 (text): Set Pre-Defined Position (G30.1)
- `unknown` L938 (text): Router
- `unknown` L941 (text): Laser
- `unknown` L958 (text): Hard Limit: OFF
- `id` L959 (text): Homing: OFF
- `unknown` L1019 (text): PEN
- `unknown` L1115 (text): PEN
- `unknown` L1116 (text): DOWN
- `en` L1132 (text): Set A-Axis Increment
- `en` L1183 (text): CONTINUOUS JOG
- `en` L1252 (text): 3D View
- `en` L1253 (text): Log / Serial Console
- `en` L1254 (text): Macros
- `en` L1255 (text): GCODE Editor
- `en` L1270 (text): Send
- `en` L1283 (text): Update 3D View
- `unknown` L1285 (text): Find/Replace
- `en` L1286 (text): Select All
- `unknown` L1287 (text): Undo
- `unknown` L1288 (text): Redo
- `unknown` L1291 (text): Clear
- `unknown` L1313 (text): Simulate
- `en` L1314 (text): Stop Sim
- `en` L1315 (text): Reset View
- `en` L1338 (text): Click "Download Updates" above
- `en` L1346 (text): &nbsp;Inputs / Endstops
- `unknown` L1352 (text): PIN
- `en` L1353 (text): Status
- `en` L1358 (text): Manually activate inputs you want to test
- `unknown` L1361 (text): X-Limit
- `unknown` L1365 (text): Y-Limit
- `unknown` L1369 (text): Y2-Limit (Pn:A)
- `unknown` L1373 (text): Z-Limit
- `unknown` L1385 (text): Door Sensor
- `unknown` L1389 (text): Buttons
- `en` L1403 (text): &nbsp;Power Settings
- `unknown` L1409 (text): Setting
- `en` L1410 (text): Status
- `en` L1415 (text): We recommend USB Selective Suspend be Disabled to avoid USB issues
- `en` L1418 (text): USB Selective Suspend on AC Power
- `en` L1422 (text): USB Selective Suspend on Battery Power
- `en` L1523 (text): &nbsp;Communications
- `en` L1529 (text): Value
- `en` L1530 (text): Status
- `en` L1535 (text): Installed Version
- `en` L1539 (text): Backend Queue Blocked
- `en` L1543 (text): Connection Status
- `en` L1547 (text): Connected To
- `en` L1551 (text): Serial Queue
- `en` L1555 (text): Websocket Status
- `en` L1559 (text): Firmware
- `en` L1563 (text): Electron Version
- `unknown` L1567 (text): Computer
- `unknown` L1569 (text): Motherboard:
- `unknown` L1570 (text): CPU:
- `unknown` L1571 (text): GPU:
- `unknown` L1572 (text): Memory:
- `en` L1574 (text): Network:
- `id` L1588 (text): &nbsp;Tentang
- `unknown` L1591 (text): Urban Creator CONTROL
- `id` L1591 (text): Berbasis OpenBuilds CONTROL (GPL-3.0)
- `id` L1593 (text): Perangkat lunak bebas di bawah GNU GPL versi 3: boleh dipakai, dipelajari, diubah dan dibagikan; versi turunannya wajib tetap GPL-3.0 beserta kode sumbernya. Ba
- `id` L1593 (text): Kode sumber:
- `unknown` L1594 (text): github.com/adebagus/urban-creator-control
- `id` L1595 (text): Lisensi (GPL-3.0)
- `en` L1601 (text): &nbsp;Changelog
- `en` L1629 (text): Not Connected
- `en` L1634 (text): Not Connected
- `en` L1639 (text): Job Queue: 0
- `en` L1655 (text): Recover job from Line:
- `en` L1657 (text): Simulate from line
- `en` L1671 (text): Update Ready
- `unknown` L1672 (text): Urban Creator CONTROL v
- `en` L1673 (text): has finished downloading and is ready to be installed!
- `en` L1674 (text): Note that proceeding will:
- `en` L1676 (text): Stop any running jobs
- `en` L1677 (text): Shut down this instance of Urban Creator CONTROL
- `en` L1678 (text): Launch the installer for the new version
- `en` L1681 (text): You may want to wait until your machine is idle, and it it's a convenient time for you to do this, before continuing
- `en` L1682 (text): This release has already been downloaded
- `unknown` L1683 (text): several
- `unknown` L1683 (text): times since its release on
- `en` L1686 (text): Not right now
- `en` L1687 (text): OK, Proceed with Update
- `en` L1692 (text): Jog Widget
- `en` L1702 (text): You can use your mobile device as an handheld Jog interface. To get started, open a web-browser on your Mobile device and navigate to
- `en` L1702 (text): http://0.0.0.0:3000/jog.html
- `en` L1702 (text): or scan the QR Code below
- `en` L1719 (text): Close
- `unknown` L1841 (text): inch
- `en` L1981 (text): Completed
- `en` L1994 (text): Saving Grbl Settings
- `en` L1995 (text): Writing changed parameters to controller's onboard memory:
- `unknown` L2002 (text): Parameter
- `en` L2003 (text): New Value
- `en` L2018 (text): please wait...
- `unknown` L40 (title): Minimize
- `unknown` L41 (title): Maximize
- `unknown` L42 (title): Toggle Fullscreen
- `id` L43 (title): Tutup aplikasi
- `en` L159 (title): Flashes red when machine has entered ALARM state, click Clear Alarm button
- `en` L261 (title): Flashes red when machine has entered ALARM state, click Clear Alarm button
- `unknown` L298 (data-prepend): &nbsp;<i class='fab fa-usb'></i>
- `en` L327 (title): Open a GCODE file
- `en` L346 (title): Open a GCODE file
- `en` L371 (title): Run a Job
- `en` L379 (title): Run a Job with Toolchanges
- `en` L408 (title): Start from Line: start the job from any line - also to continue after a stop or a crash
- `mixed` L492 (title): Check Size: Z naik ke tinggi aman, keliling batas job, kembali ke posisi awal
- `unknown` L538 (title): Membuka flash.urbancreator.id di browser
- `en` L565 (title): Flashes red when machine has entered ALARM state, click Clear Alarm button
- `unknown` L617 (title): Bahasa / Language
- `mixed` L648 (title): Simpan serial.log, versi app/Electron, firmware ($I), $$ terakhir dan info OS dalam satu file .zip untuk dikirim ke support
- `en` L660 (title): Flashes red when machine has entered ALARM state, click Clear Alarm button
- `en` L699 (title): Show/change current Work Coordinate System
- `en` L742 (title): Enter to Go, Shift+Enter to Set
- `en` L777 (title): Enter to Go, Shift+Enter to Set
- `en` L812 (title): Enter to Go, Shift+Enter to Set
- `en` L850 (title): Enter to Go, Shift+Enter to Set
- `mixed` L937 (title): Switch to Router profile: sends $32=0 (Laser mode OFF) and $44=4 (homing cycle 1 = Z only) immediately - no separate Save to Firmware needed.
- `mixed` L940 (title): Switch to Laser profile: sends $32=1 (Laser mode ON) and $44=0 (disable homing cycle 1) immediately - no separate Save to Firmware needed.
- `en` L958 (title): Hard Limits ($21) - read-only, change this in Grbl Settings
- `mixed` L959 (title): Homing ($22) - read-only, change this in Grbl Settings
- `en` L1042 (title): Cancel current jog move (sends GRBL/grblHAL real-time jog-cancel, 0x85) without a full E-Stop/reset
- `en` L1231 (title): Toggle Automatic Tool Change ($341): ON sends $341=3 (TOOL_CHANGE_MODE_AUTO), OFF sends $341=0 (TOOL_CHANGE_MODE_DISABLED).
- `en` L1234 (title): Set Toolsetter ($TLS): jog to your toolsetter first, then click - firmware captures the current X/Y/Z as the toolsetter reference for automatic tool change.
- `mixed` L1237 (title): Set Safe Z ($TCZ): captures the current Z as this session's safe clearance height. Only works with Homing OFF ($22=0) and after $TLS has been run - the firmware
- `en` L1267 (title): Tip: Press F6 anywhere on the CONTROL window to quickly jump to this input
- `unknown` L1267 (data-prepend): &nbsp;<i class='fas fa-terminal'></i>
- `en` L1268 (placeholder): Enter GCODE/Serial commands here to send it to your machine
- `en` L1269 (title): Execute command
- `en` L1272 (title): Clear the Log screen
- `en` L1283 (title): Update the 3D View with the edited GCODE
- `en` L1284 (title): Save GCODE to file
- `en` L1285 (title): Find and Replace
- `en` L1286 (title): Select All
- `unknown` L1287 (title): Undo
- `unknown` L1288 (title): Redo
- `en` L1289 (title): Go to End
- `en` L1290 (title): Go to Start
- `en` L1291 (title): Clear Editor
- `en` L1313 (title): Run simulation
- `en` L1314 (title): Stop Sim
- `en` L1315 (title): Resets camera angle and zoom
- `id` L1594 (title): Buka di browser
- `id` L1595 (title): Buka di browser
- `en` L1619 (title): Flashes red when machine has entered ALARM state, click Clear Alarm button
- `unknown` L1836 (data-prepend): <img class='fa-fw' src='img/endmilldia.png' width='16px' height='16px'>
- `unknown` L1855 (data-prepend): <i class='fas fa-ruler-vertical'></i>
- `unknown` L1927 (data-prepend): <i class='fas fa-arrows-alt-h'></i>
- `unknown` L1929 (data-prepend): <i class='fas fa-arrows-alt-v'></i>
- `en` L1954 (title): wizards:probe.type.configure
- `unknown` L1968 (data-prepend): X Offset
- `unknown` L1969 (data-prepend): Y Offset
- `unknown` L1970 (data-prepend): Z Offset

## app/js/grbl-settings-templates.js

- `unknown` L4 (js:title:): Step pulse time, microseconds
- `en` L5 (js:description:): Stepper drivers are rated for a certain minimum step pulse length. Check the data sheet or just try some numbers. You want the shortest pulses the stepper drive
- `unknown` L11 (js:title:): Step idle delay, milliseconds
- `en` L12 (js:description:): Every time your steppers complete a motion and come to a stop, Grbl will delay disabling the steppers by this value. OR, you can always keep your axes enabled (
- `unknown` L18 (js:title:): Step pulse invert, mask
- `en` L19 (js:description:): This setting inverts the step pulse signal. By default, a step signal starts at normal-low and goes high upon a step pulse event. After a step pulse time set by
- `unknown` L25 (js:title:): Step direction invert, mask
- `en` L26 (js:description:): This setting inverts the direction signal for each axis. By default, Grbl assumes that the axes move in a positive direction when the direction pin signal is lo
- `en` L85 (js:title:): Invert step enable pin, boolean
- `en` L86 (js:description:): If you have an xPro 2/3 or BlackBox 4X, set it to 1. for BlackBox X32 set to 0. By default, the stepper enable pin is high to disable and low to enable. If your
- `unknown` L92 (js:title:): Invert limit pins, boolean/mask
- `en` L93 (js:description:): By default, the limit pins are held normally-high with the Arduino's internal pull-up resistor. When a limit pin is low, Grbl interprets this as triggered. For 
- `en` L99 (js:title:): Invert probe pin, boolean
- `en` L100 (js:description:): By default, the probe pin is held normally-high with the Arduino's internal pull-up resistor. When the probe pin is low, Grbl interprets this as triggered. For 
- `en` L109 (js:title:): Status report options, mask
- `en` L110 (js:description:): This setting determines what Grbl real-time data it reports back to the user when a '?' status report is sent. This data includes current run state, real-time p
- `unknown` L116 (js:title:): Junction deviation, millimeters
- `en` L117 (js:description:): Junction deviation is used by the acceleration manager to determine how fast it can move through line segment junctions of a G-code program path. For example, i
- `unknown` L123 (js:title:): Arc tolerance, millimeters
- `en` L124 (js:description:): Grbl renders G2/G3 circles, arcs, and helices by subdividing them into teeny tiny lines, such that the arc tracing accuracy is never below this value. You will 
- `unknown` L130 (js:title:): Report in inches, boolean (CONTROL needs $13=0)
- `en` L131 (js:description:): CONTROL needs $13=0 as it handles inch mode seperately
- `en` L140 (js:title:): Soft limits enable, boolean
- `mixed` L141 (js:description:): Soft limits is a safety feature to help prevent your machine from traveling too far and beyond the limits of travel, crashing or breaking something expensive. I
- `en` L152 (js:title:): Hard limits enable, boolean
- `en` L153 (js:description:): Hard limit work basically the same as soft limits, but use physical switches instead. Basically you wire up some switches (mechanical, magnetic, or optical) nea
- `mixed` L162 (js:title:): Homing cycle enable, boolean (Grbl) / mask (GrblHAL)
- `mixed` L163 (js:description:): The homing cycle is used to accurately and precisely locate a known and consistent position on a machine every time you start up your Grbl between sessions. In 
- `id` L169 (js:title:): Homing direction invert, mask
- `mixed` L170 (js:description:): By default, Grbl assumes your homing limit switches are in the positive direction, first moving the z-axis positive, then the x-y axes positive before trying to
- `mixed` L229 (js:title:): Homing locate feed rate, mm/min
- `mixed` L230 (js:description:): The homing cycle first searches for the limit switches at a higher seek rate, and after it finds them, it moves at a slower feed rate to home into the precise l
- `id` L236 (js:title:): Homing search seek rate, mm/min
- `mixed` L237 (js:description:): Homing seek rate is the homing cycle search rate, or the rate at which it first tries to find the limit switches. Adjust to whatever rate gets to the limit swit
- `id` L243 (js:title:): Homing switch debounce delay, milliseconds
- `mixed` L244 (js:description:): Whenever a switch triggers, some of them can have electrical/mechanical noise that actually 'bounce' the signal high and low for a few milliseconds before settl
- `mixed` L250 (js:title:): Homing switch pull-off distance, millimeters
- `mixed` L251 (js:description:): To play nice with the hard limits feature, where homing can share the same limit switches, the homing cycle will move off all of the limit switches by this pull
- `en` L257 (js:title:): Maximum spindle speed, RPM
- `en` L258 (js:description:): This sets the spindle speed for the maximum 5V PWM pin output. For example, if you want to set 10000rpm at 5V, program $30=10000. For 255rpm at 5V, program $30=
- `en` L266 (js:title:): Minimum spindle speed, RPM
- `en` L267 (js:description:): This sets the spindle speed for the minimum 0.02V PWM pin output (0V is disabled). Lower RPM values are accepted by Grbl but the PWM output will not go below 0.
- `en` L273 (js:title:): Laser-mode enable, boolean
- `en` L274 (js:description:): When enabled, Grbl will move continuously through consecutive G1, G2, or G3 motion commands when programmed with a S spindle speed (laser power). The spindle PW
- `unknown` L283 (js:title:): X-axis steps per millimeter
- `en` L284 (js:description:): Grbl needs to know how far each step will take the tool in reality. - use the tools on the right to compute/calibrate
- `unknown` L298 (js:title:): Y-axis steps per millimeter
- `en` L299 (js:description:): Grbl needs to know how far each step will take the tool in reality. - use the tools on the right to compute/calibrate1
- `unknown` L313 (js:title:): Z-axis steps per millimeter
- `en` L314 (js:description:): Grbl needs to know how far each step will take the tool in reality. - use the tools on the right to compute/calibrate
- `unknown` L328 (js:title:): A-axis steps per degree
- `en` L329 (js:description:): Grbl needs to know how far each step will take the tool in reality.
- `unknown` L335 (js:title:): X-axis maximum rate, mm/min
- `en` L336 (js:description:): This sets the maximum rate each axis can move. Whenever Grbl plans a move, it checks whether or not the move causes any one of these individual axes to exceed t
- `unknown` L342 (js:title:): Y-axis maximum rate, mm/min
- `en` L343 (js:description:): This sets the maximum rate each axis can move. Whenever Grbl plans a move, it checks whether or not the move causes any one of these individual axes to exceed t
- `unknown` L349 (js:title:): Z-axis maximum rate, mm/min
- `en` L350 (js:description:): This sets the maximum rate each axis can move. Whenever Grbl plans a move, it checks whether or not the move causes any one of these individual axes to exceed t
- `unknown` L356 (js:title:): A-axis maximum rate, deg/min
- `en` L357 (js:description:): This sets the maximum rate each axis can move. Whenever Grbl plans a move, it checks whether or not the move causes any one of these individual axes to exceed t
- `unknown` L363 (js:title:): X-axis acceleration, mm/sec^2
- `en` L364 (js:description:): This sets the axes acceleration parameters in mm/second/second. Simplistically, a lower value makes Grbl ease slower into motion, while a higher value yields ti
- `unknown` L370 (js:title:): Y-axis acceleration, mm/sec^2
- `en` L371 (js:description:): This sets the axes acceleration parameters in mm/second/second. Simplistically, a lower value makes Grbl ease slower into motion, while a higher value yields ti
- `unknown` L377 (js:title:): Z-axis acceleration, mm/sec^2
- `en` L378 (js:description:): This sets the axes acceleration parameters in mm/second/second. Simplistically, a lower value makes Grbl ease slower into motion, while a higher value yields ti
- `unknown` L384 (js:title:): A-axis acceleration, deg/sec^2
- `en` L385 (js:description:): This sets the axes acceleration parameters in mm/second/second. Simplistically, a lower value makes Grbl ease slower into motion, while a higher value yields ti
- `unknown` L391 (js:title:): X-axis maximum travel, millimeters
- `mixed` L392 (js:description:): This sets the maximum travel from end to end for each axis in mm. This is only useful if you have soft limits (and homing) enabled, as this is only used by Grbl
- `unknown` L398 (js:title:): Y-axis maximum travel, millimeters
- `mixed` L399 (js:description:): This sets the maximum travel from end to end for each axis in mm. This is only useful if you have soft limits (and homing) enabled, as this is only used by Grbl
- `unknown` L405 (js:title:): Z-axis maximum travel, millimeters
- `mixed` L406 (js:description:): This sets the maximum travel from end to end for each axis in mm. This is only useful if you have soft limits (and homing) enabled, as this is only used by Grbl
- `unknown` L412 (js:title:): A-axis maximum travel, degrees
- `mixed` L413 (js:description:): This sets the maximum travel from end to end for each axis. This is only useful if you have soft limits (and homing) enabled, as this is only used by Grbl's sof
- `en` L419 (js:title:): Disable spindle with 0 speed, boolean
- `unknown` L426 (js:title:): Invert control input signals, mask
- `en` L427 (js:description:): = bitmask where bit 0 = reset, 1 = feed hold, 2 = cycle start, 3 = safety door, 4 = block delete, 5 = stop disable, 6 = e-stop, 7 = probe connected
- `unknown` L433 (js:title:): Coolant pins invert, mask
- `unknown` L440 (js:title:): Spindle pins invert, mask
- `en` L447 (js:title:): Control pins pullup disable, mask
- `en` L454 (js:title:): Limit pins pullup disable, mask
- `en` L461 (js:title:): Probe pin pullup disable, boolean
- `en` L468 (js:title:): G73 retract distance, in mm
- `unknown` L475 (js:title:): Step pulse delay (ms)
- `unknown` L482 (js:title:): Spindle PWM frequency
- `en` L490 (js:title:): Spindle off Value
- `en` L497 (js:title:): Spindle min value
- `en` L504 (js:title:): Spindle max value
- `unknown` L511 (js:title:): Stepper deenergize mask
- `unknown` L518 (js:title:): Spindle encoder pulses per revolution
- `en` L525 (js:title:): Enable printable realtime command characters, boolean
- `en` L532 (js:title:): Apply soft limits for jog commands, boolean
- `id` L539 (js:title:): Homing passes
- `id` L546 (js:title:): Homing cycle 1
- `id` L553 (js:title:): Homing cycle 2
- `id` L560 (js:title:): Homing cycle 3
- `id` L567 (js:title:): Homing cycle 4
- `id` L574 (js:title:): Homing cycle 5
- `id` L581 (js:title:): Homing cycle 6
- `en` L588 (js:title:): Sleep Enable
- `en` L595 (js:title:): Feed Hold Actions
- `en` L596 (js:description:): Disable Laser During Hold, Restore Spindle/Coolant on Resume (Mask)
- `en` L602 (js:title:): Force Init Alarm
- `en` L609 (js:title:): Tool Change Mode
- `en` L616 (js:title:): Tool Change probing distance
- `en` L623 (js:title:): Tool Change Locate Feed rate
- `en` L630 (js:title:): Tool Change Search Seek rate
- `en` L637 (js:title:): Tool Change Probe Pull Off rate
- `en` L644 (js:title:): Tool Change Bit-Swap Pause X Offset
- `en` L645 (js:description:): UC-100 (FIXED31): used when $341=3 (bit-swap pause). X offset from toolsetter, mm (+right/-left, 0=over toolsetter).
- `en` L651 (js:title:): Invert I/O Port Inputs (mask)
- `en` L658 (js:title:): Disable G92 Persistence
- `en` L665 (js:title:): Network Services
- `en` L672 (js:title:): Wifi Mode
- `en` L679 (js:title:): Wifi network SSID
- `en` L686 (js:title:): Wifi network PSK
- `mixed` L693 (js:title:): Require homing sequence to be executed at startup
- `mixed` L694 (js:description:): Require homing sequence to be executed at startup(?). Replaces #define HOMING_INIT_LOCK.
- `unknown` L700 (js:title:): Ganged axes direction invert as bitfield
- `unknown` L701 (js:description:): Ganged axes direction invert as bitfield
- `en` L707 (js:title:): PWM Spindle as bitfield where setting bit 0 enables the rest
- `en` L708 (js:description:): PWM Spindle as bitfield where setting bit 0 enables the rest
- `unknown` L714 (js:title:): Hostname, max: 64
- `unknown` L715 (js:description:): Hostname, max: 64
- `unknown` L721 (js:title:): IP Address
- `unknown` L722 (js:description:): IP Address
- `unknown` L728 (js:title:): Gateway
- `unknown` L729 (js:description:): Gateway as IP address, reboot required
- `unknown` L735 (js:title:): Netmask
- `unknown` L736 (js:description:): Netmask as IP address, reboot required
- `en` L742 (js:title:): Telnet port
- `en` L743 (js:description:): Telnet port, range: 1 - 65535 reboot required
- `en` L749 (js:title:): HTTP port
- `en` L750 (js:description:): HTTP port, range: 1 - 65535, reboot required
- `en` L756 (js:title:): Websocket port
- `en` L757 (js:description:): Websocket port, range: 1 - 65535, reboot require
- `en` L763 (js:title:): Restore position after M6 as boolean
- `en` L764 (js:description:): Restore position after M6 as boolean
- `unknown` L770 (js:title:): WebUI timeout in minutes
- `unknown` L771 (js:description:): WebUI timeout in minutes
- `unknown` L777 (js:title:): WebUI auto report interval in milliseconds
- `unknown` L778 (js:description:): WebUI auto report interval in milliseconds, max: 9999, reboot required
- `unknown` L784 (js:title:): Planner buffer blocks
- `unknown` L785 (js:description:): Planner buffer blocks, range: 30 - 1000, reboot required
- `unknown` L791 (js:title:): Autoreport interval in ms
- `unknown` L792 (js:description:): Autoreport interval in ms, range: 100 - 1000, reboot required
- `unknown` L798 (js:title:): Rotational axes as bitfield
- `unknown` L799 (js:description:): Autoreport interval in ms, range: 100 - 1000, reboot required
- `en` L805 (js:title:): Parking cycle as bitfield where setting bit 0 enables the rest
- `en` L806 (js:description:): Parking cycle: Enable (1), Enable parking override control (2), Deactivate upon init (4)
- `unknown` L812 (js:title:): Parking axis
- `unknown` L813 (js:description:): Parking axis: X=1, Y=2, Z=4
- `en` L819 (js:title:): Parking pull-out distance in mm
- `unknown` L826 (js:title:): Parking pull-out rate in mm/min
- `unknown` L833 (js:title:): Parking target in mm
- `unknown` L834 (js:description:): Parking target in mm
- `unknown` L840 (js:title:): Parking fast rate in mm/min
- `unknown` L841 (js:description:): Parking fast rate in mm/min
- `unknown` L847 (js:title:): Restore overrides
- `unknown` L848 (js:description:): Restore overrides
- `unknown` L854 (js:title:): Safety door options as bitfield
- `en` L855 (js:description:): Ignore when idle (1), Keep coolant state on open (2)
- `unknown` L861 (js:title:): Spindle on delay in s
- `unknown` L862 (js:description:): Spindle on delay in s
- `unknown` L868 (js:title:): Coolant on delay in s
- `unknown` L869 (js:description:): Coolant on delay in s
- `unknown` L877 (js:title:): WiFi Access Point (AP) BSSID
- `en` L878 (js:description:): Optional WiFi Access Point BSSID (MAC) to connect to, colon delimited values. NOTE: A hard reset of the controller is required after changing this setting.
- `unknown` L884 (js:title:): Spindle on delay in s, range: 0.5 - 20
- `en` L885 (js:description:): Delay to allow spindle to restart after feed hold is canceled.
- `unknown` L891 (js:title:): Coolant on delay in s, range: 0.5 - 20
- `en` L892 (js:description:): Delay to allow coolant to restart after feed hold is canceled.
- `en` L898 (js:title:): Unlock required after E-Stop as boolean
- `en` L899 (js:description:): If set unlock (by sending $X) is required after resetting a cleared E-Stop condition.
- `unknown` L905 (js:title:): Lock coordinate systems as bitfield
- `unknown` L906 (js:description:): Lock coordinate systems against accidental changes. 0 - G59.1 (1) / 1 - G59.2 (2) / 2 - G59.3 (4)
- `en` L912 (js:title:): File systems options as bitfield
- `en` L913 (js:description:): Auto mount SD card on startup. 0 - Auto mount SD card (1) / 1 - Hide LittleFS (2)
- `en` L919 (js:title:): FTP port, range: 1 - 65535, reboot required
- `en` L920 (js:description:): FTP port number listening for incoming connections. NOTE: A hard reset of the controller is required after changing this setting.
- `en` L926 (js:title:): Invert I/O Port outputs as bitfield
- `en` L927 (js:description:): Invert I/O Port outputs as bitfield
- `en` L933 (js:title:): X-axis motor current in A, range: 0 - 3.0
- `en` L934 (js:description:): X-axis motor current in A, range: 0 - 3.0
- `en` L940 (js:title:): Y-axis motor current in A, range: 0 - 3.0
- `en` L941 (js:description:): X-axis motor current in A, range: 0 - 3.0
- `en` L947 (js:title:): Z-axis motor current in A, range: 0 - 3.0
- `en` L948 (js:description:): X-axis motor current in A, range: 0 - 3.0
- `en` L954 (js:title:): X-axis motor current in A, range: 0 - 3.0
- `en` L955 (js:description:): A-axis motor current in A, range: 0 - 3.0
- `unknown` L961 (js:title:): WS2812B LED strip length, max: 255
- `unknown` L962 (js:description:): WS2812B LED strip length, max: 255
- `unknown` L33 (tpl): Normal
- `unknown` L38 (tpl): app-notification
- `unknown` L42 (tpl): Reversed
- `unknown` L50 (tpl): Normal
- `unknown` L55 (tpl): app-notification
- `unknown` L59 (tpl): Reversed
- `unknown` L67 (tpl): Normal
- `unknown` L72 (tpl): app-notification
- `unknown` L76 (tpl): Reversed
- `en` L102 (tpl): &#x2717; Disable
- `en` L103 (tpl): &#x2713; Enable
- `en` L133 (tpl): &#x2717; Disable
- `en` L134 (tpl): &#x2713; Enable
- `en` L145 (tpl): &#x2717; Disable
- `en` L146 (tpl): &#x2713; Enable
- `en` L155 (tpl): &#x2717; Disable
- `en` L156 (tpl): &#x2713; Enable
- `unknown` L177 (tpl): Min
- `unknown` L182 (tpl): app-notification
- `unknown` L186 (tpl): Max
- `unknown` L194 (tpl): Min
- `unknown` L199 (tpl): app-notification
- `unknown` L203 (tpl): Max
- `unknown` L211 (tpl): Min
- `unknown` L216 (tpl): app-notification
- `unknown` L220 (tpl): Max
- `en` L276 (tpl): &#x2717; Disable
- `en` L277 (tpl): &#x2713; Enable
- `unknown` L290 (tpl): Calc
- `unknown` L291 (tpl): Steps
- `unknown` L305 (tpl): Calc
- `unknown` L306 (tpl): Steps
- `unknown` L320 (tpl): Calc
- `unknown` L321 (tpl): Steps

## index.js

- `id` L1117 (server:response): Tersimpan:
- `id` L1120 (server:response): Gagal menyimpan:
- `en` L1299 (server:response): PORT ERROR:
- `en` L1335 (server:response): PORT INFO: Port closed
- `en` L1491 (server:response): Probe Completed.
- `en` L1498 (server:response): Probe move ERROR - probe did not make contact within specified distance
- `en` L1555 (server:response): Detected an unsupported version: Grbl
- `en` L1589 (server:response): Detected an unsupported version: Smoothieware
- `en` L1651 (server:response): ALARM:
- `en` L1680 (server:response): error:
- `en` L1768 (server:response): PORT INFO: Port is now open:
- `en` L1779 (server:response): Attempting to detect Controller (1): (Autoreset)
- `en` L1790 (server:response): Attempting to detect Controller (2): (Ctrl+X)
- `en` L1805 (server:response): Attempting to detect Controller (3): (others)
- `en` L1821 (server:response): Attempting to detect Controller (4): (DTR Enable)
- `en` L1859 (server:response): ERROR!: No Response from Controller. Check that it is powered on, the USB cable is connected, and the correct port is selected. Closing port
- `en` L1870 (server:response): Detecting Firmware: Detected Grbl Succesfully
- `en` L1889 (server:response): Firmware Detected:
- `en` L1895 (server:response): Firmware Detected:
- `en` L2379 (server:response): Operator clicked Clear Alarm: Cleared Lockout
- `en` L2406 (server:response): Operator clicked Clear Alarm: Cleared Lockout and Emptied Queue
- `en` L2460 (server:response): ERROR: File Upload Failed
- `mixed` L2537 (server:response): Koneksi ke controller terputus (
- `id` L2935 (server:response): Ditolak, tidak dikirim:
- `unknown` L3028 (server:response): Ditunda: dikirim setelah
- `en` L3552 (server:response): Urban Creator CONTROL received a FEEDHOLD notification from Grbl: This could be due to someone pressing the HOLD button (if connected)
- `en` L3568 (server:response): Urban Creator CONTROL received a RESET/ABORT notification from Grbl: This could be due to someone pressing the RESET/ABORT button (if connected)
- `en` L3579 (server:response): Urban Creator CONTROL received a CYCLESTART/RESUME notification from Grbl: This could be due to someone pressing the CYCLESTART/RESUME button (if connected)
- `en` L4311 (server:response): Shortcut "Abort / Emergency" (
- `en` L4473 (server:response): Starting network scan for:
- `en` L4483 (server:response): Network Scan error:
- `en` L4534 (server:response): Network Scan completed. Found
- `en` L4540 (server:response): Network Scan completed. Found
- `en` L2752 (server:return): controller reset
- `mixed` L2754 (server:return): port terputus/ditutup
- `mixed` L2860 (server:return): port terputus / tidak terhubung - Connect dulu
- `mixed` L2865 (server:return): belum siap: handshake (controller belum terdeteksi)
- `mixed` L2869 (server:return): belum siap: handshake/reset belum selesai - tunggu sebentar, atau kirim $I
- `mixed` L2874 (server:return): job sedang pause — Resume atau Stop dulu
- `mixed` L2881 (server:return): Mesin ALARM — kirim $X/$H dulu
- `unknown` L3011 (server:return): Ctrl-X (Restart)

## app/js/keyboard.js

- `unknown` L166 (js:toast): Macro:
- `en` L169 (js:printLog): [ ERROR ] Macro not found for
- `en` L620 (js:title:): Customize Keyboard Shortcuts
- `en` L626 (js:caption:): Save and apply
- `en` L662 (js:caption:): Cancel
- `en` L460 (tpl): Click below to assign a new Keyboard Shortcut / combination to a function. Ctrl, Alt and Shift can be added to create combinations.
- `en` L464 (tpl): Stop / Abort
- `en` L470 (tpl): Run /
- `en` L470 (tpl): Pause
- `unknown` L476 (tpl): Setzero XYZ
- `en` L482 (tpl): Goto XYZ Zero
- `en` L488 (tpl): Unlock Alarm
- `en` L494 (tpl): Home
- `en` L500 (tpl): Jog X-
- `en` L506 (tpl): Jog X+
- `en` L512 (tpl): Jog Y-
- `en` L518 (tpl): Jog Y+
- `en` L524 (tpl): Jog Z-
- `en` L530 (tpl): Jog Z+
- `en` L536 (tpl): Jog A-
- `en` L542 (tpl): Jog A+
- `en` L548 (tpl): Decrease Step Size
- `en` L548 (tpl): For Incremental Jogging
- `en` L554 (tpl): Increase Step Size
- `en` L554 (tpl): For Incremental Jogging
- `en` L561 (tpl): Decrease Jog Speed
- `en` L567 (tpl): Increase Jog Speed
- `en` L574 (tpl): Incremental Jog Mode
- `en` L580 (tpl): Continuous Jog Mode
- `en` L587 (tpl): Increase Feed Override
- `en` L594 (tpl): Decrease Feed Override
- `en` L601 (tpl): Increase Tool Override
- `en` L608 (tpl): Decrease Tool Override

## app/jog/index.html

- `unknown` L5 (text): Urban Creator CONTROL
- `unknown` L36 (text): Urban Creator CONTROL
- `en` L45 (text): Waiting for USB
- `en` L48 (text): Disconnect
- `en` L56 (text): Unlock
- `en` L76 (text): mm-mode
- `en` L77 (text): inch-mode
- `unknown` L87 (text): setzero
- `unknown` L96 (text): WORK
- `en` L108 (text): Goto X0 (Work Coord) (G0 X0)
- `en` L109 (text): Goto X0 (Machine Coord) (G53 G0 X0)
- `unknown` L123 (text): setzero
- `unknown` L132 (text): WORK
- `en` L143 (text): Goto Y0 (Work Coord) (G0 Y0)
- `en` L144 (text): Goto Y0 (Machine Coord) (G53 G0 Y0)
- `unknown` L158 (text): setzero
- `unknown` L167 (text): WORK
- `en` L178 (text): Goto Z0 (Work Coord) (G0 Z0)
- `en` L179 (text): Goto Z0 (Machine Coord) (G53 G0 Z0)
- `unknown` L195 (text): setzero
- `unknown` L208 (text): gotozero
- `en` L212 (text): GOTO X0Y0Z0 (Work Coord) (G0 Z5, G0 X0 Y0, G0 Z0) (Retract Z to Work Coord Z5)
- `en` L213 (text): GOTO X0Y0Z0 (Machine Coord) (G53 G0 Z0, G0 X0 Y0, G0 Z0) (Retract Z to Machine Coord Z0)
- `en` L214 (text): GOTOZERO (Z Machine Coord, XY Work Coord) (G53 G0 Z
- `en` L214 (text): , G0 X0 Y0, G0 Z0) (Retract Z to Machine Coord)
- `en` L228 (text): Go to Pre-Defined Position (G28)
- `en` L229 (text): Set Pre-Defined Position (G28.1)
- `en` L231 (text): Go to Pre-Defined Position (G30)
- `en` L232 (text): Set Pre-Defined Position (G30.1)
- `en` L341 (text): CONTINUOUS JOG
- `en` L376 (text): Not Connected
- `en` L381 (text): Not Connected
- `en` L386 (text): Job Queue: 0
- `en` L52 (title): Flashes red when machine has entered ALARM state, click Clear Alarm button
- `en` L367 (title): Flashes red when machine has entered ALARM state, click Clear Alarm button

## app/js/websocket.js

- `unknown` L157 (js:.html): Disconnected
- `en` L161 (js:.html): Connected
- `en` L331 (js:.html): DONE:
- `unknown` L345 (js:name:): + loadedFileName +
- `en` L362 (js:.html): Job completed in
- `en` L363 (js:.html): DONE:
- `en` L366 (js:.html): DONE:
- `en` L376 (js:.html): DONE:
- `en` L385 (js:.html): DONE:
- `en` L492 (js:.html): Job Queue:
- `en` L516 (js:title:): Grbl Alarm:
- `en` L519 (js:caption:): Clear Alarm
- `en` L526 (js:caption:): Cancel
- `en` L555 (js:title:): Grbl Error:
- `unknown` L621 (js:.html): OpenBuilds CONTROL v
- `unknown` L691 (js:.html): Door :
- `en` L696 (js:.html): Controller:
- `unknown` L743 (js:.html): disabled
- `unknown` L744 (js:.html): disabled
- `unknown` L745 (js:.html): disabled
- `unknown` L782 (js:.html): DISABLED
- `unknown` L784 (js:.html): UNKNOWN
- `unknown` L786 (js:.html): ENABLED
- `unknown` L790 (js:.html): DISABLED
- `unknown` L792 (js:.html): UNKNOWN
- `unknown` L794 (js:.html): ENABLED
- `unknown` L805 (js:.html): OFF
- `unknown` L806 (js:.html): HOLD/DOOR:OFF
- `unknown` L807 (js:.html): RST:OFF
- `unknown` L808 (js:.html): START:OFF
- `unknown` L814 (js:.html): TRIGGERED
- `unknown` L818 (js:.html): TRIGGERED
- `unknown` L822 (js:.html): TRIGGERED
- `unknown` L825 (js:.html): TRIGGERED
- `unknown` L829 (js:.html): TRIGGERED
- `en` L833 (js:.html): DOOR OPEN
- `unknown` L838 (js:.html): HOLD/DOOR:ON
- `unknown` L842 (js:.html): RST:ON
- `unknown` L843 (js:.html): TRIGGERED
- `unknown` L847 (js:.html): START:ON
- `unknown` L885 (js:.html): none
- `en` L1111 (js:title:): Network Scan
- `en` L1117 (js:caption:): Start Scan
- `en` L1127 (js:caption:): Cancel
- `en` L1161 (js:printLog): [connect] No Ports/IP selected/entered
- `en` L1091 (tpl): Enter the IP address range to scan for devices.
- `en` L1093 (tpl): Warning: This may disconnect other running instances / open connections to/from other devices
- `unknown` L1098 (tpl): IP Range
- `en` L1186 (tpl): Waiting for USB Flashdrive
- `unknown` L1212 (tpl): No USB/Serial Ports
- `en` L1238 (tpl): No Network Ports

## app/wizards/calibration/calibrate-servo.js

- `unknown` L106 (js:title:): Servo Calibration: Pen-Up/Pen-Down Positions
- `en` L110 (js:caption:): Cancel
- `en` L28 (tpl): Step 1: Find the Pen Up Value
- `en` L30 (tpl): This wizard, will allow you to find the S-values specific to your servo
- `en` L31 (tpl): To get started, use the slider below to find the position where the Pen is lifted all the way up
- `en` L38 (tpl): Note: Do not push the servo into a hard-stop condition it may damage the servo. Just move it far enough to lift the pen up without straining
- `en` L40 (tpl): Pen is now in the UP position, continue...
- `en` L52 (tpl): Step 2: Find the Pen Down Value
- `en` L54 (tpl): This wizard, will allow you to find the S-values specific to your servo
- `en` L55 (tpl): To get started, use the slider below to find the position where the Pen is dropped all the way down
- `en` L60 (tpl): Note: Do not push the servo into a hard-stop condition it may damage the servo. Just move it far enough to lift the pen up without straining
- `en` L64 (tpl): Pen is now in the DOWN position, continue...
- `en` L76 (tpl): Step 3: Note the values for future use
- `en` L78 (tpl): You have now determined the two S-values to send to your controller to Lift the Pen Up, and drop the Pen Down
- `en` L86 (tpl): NB: Please
- `unknown` L86 (tpl): write down these values
- `en` L86 (tpl): , as you will likely need to add the values to a post processor, or your CAM software.
- `en` L87 (tpl): Also take note of the manual commands you may need:
- `unknown` L88 (tpl): Pen Up:
- `unknown` L89 (tpl): Pen Down:
- `en` L91 (tpl): Save and Apply

## app/js/macros.js

- `unknown` L220 (js:title:): Edit Macro
- `en` L226 (js:caption:): Cancel
- `en` L233 (js:caption:): Apply
- `unknown` L408 (js:toast): Macro:
- `unknown` L473 (js:title:): Delete Macro
- `en` L474 (js:content:): Are you sure you want to delete the Macro:
- `en` L479 (js:caption:): Cancel
- `unknown` L486 (js:caption:): Delete
- `unknown` L61 (tpl): " + buttonsarray[i].title + "
- `unknown` L73 (tpl): Create
- `en` L74 (tpl): New Macro
- `unknown` L82 (tpl): Import
- `unknown` L83 (tpl): JSON Macro
- `en` L89 (tpl): Right click your Macro buttons to edit/sort/delete/export
- `unknown` L144 (tpl): Icon
- `en` L148 (tpl): Select Icon
- `unknown` L158 (tpl): Label
- `unknown` L164 (tpl): Tooltip
- `unknown` L173 (tpl): Javascript
- `en` L179 (tpl): Enter GCODE to execute
- `en` L182 (tpl): Enter Javascript to execute
- `en` L183 (tpl): Console)
- `unknown` L190 (tpl): Color
- `unknown` L193 (tpl): Default
- `unknown` L194 (tpl): Blue
- `unknown` L195 (tpl): Light Blue
- `unknown` L196 (tpl): Blue-Gray
- `unknown` L197 (tpl): Green
- `unknown` L198 (tpl): Red
- `unknown` L199 (tpl): Orange
- `unknown` L200 (tpl): Yellow
- `unknown` L201 (tpl): Dark
- `unknown` L202 (tpl): Light
- `en` L208 (tpl): Keyboard Shortcut
- `en` L212 (tpl): Click above to assign a new Keyboard Shortcut / combination to a function. Ctrl, Alt and Shift can be added to create combinations.
- `unknown` L408 (tpl): " + buttonsarray[i].title + "
- `en` L408 (tpl): is an autorun macro, it runs when CONTROL starts. You cannot run it using the button. You can edit or delete it using the
- `unknown` L431 (tpl): Edit Macro
- `en` L438 (tpl): Sort: Move Left
- `en` L442 (tpl): Sort: Move Right
- `unknown` L447 (tpl): Export Macro
- `unknown` L449 (tpl): Delete Macro

## app/js/grbl-settings.js

- `unknown` L158 (js:.html): grblHAL
- `unknown` L160 (js:.html): Grbl
- `unknown` L194 (js:.html): OFF
- `unknown` L202 (js:.html): OFF
- `en` L575 (js:title:): Configuration Updated. Reset Grbl?
- `en` L576 (js:content:): Some changes in the Grbl Configuration only take effect after a restart/reset of the controller. Would you like to Reset the controller now?
- `unknown` L579 (js:caption:): Yes
- `unknown` L591 (js:caption:): Later
- `en` L682 (js:title:): Are you sure?
- `en` L683 (js:content:): Resetting the Grbl Settings will restore all the settings to factory defaults, but will keep other EEPROM settings intact. Would you like to continue?
- `unknown` L686 (js:caption:): Yes
- `en` L694 (js:caption:): Cancel
- `en` L706 (js:title:): Are you sure?
- `en` L707 (js:content:): Resetting the Work Coordinate Systems will erase all the coordinate system offsets currently stored in the EEPROM on the controller. Would you like to continue?
- `unknown` L710 (js:caption:): Yes
- `en` L718 (js:caption:): Cancel
- `en` L730 (js:title:): Are you sure?
- `en` L731 (js:content:): Resetting the EEPROM will erase all the Grbl Firmware settings from your controller, effectively resetting it back to factory defaults. Would you like to contin
- `unknown` L734 (js:caption:): Yes
- `en` L742 (js:caption:): Cancel
- `unknown` L893 (js:.text): Hard Limit:
- `id` L894 (js:.text): Homing:
- `unknown` L965 (js:.html): ATC:
- `en` L217 (tpl): ) runs these but not Metro's tab switch, which listens on the

## app/js/main.js

- `unknown` L233 (js:printLog): string
- `en` L274 (js:printLog): [ GCODE Parser ] GCODE File (from memory) sent to backend
- `en` L300 (js:printLog): [ GCODE Parser ] GCODE File (from gcode editor) sent to backend
- `en` L342 (js:printLog): [ GCODE Parser ] GCODE File Loaded, please wait while we render a preview...
- `en` L344 (js:printLog): [ GCODE Parser ] GCODE File Loaded
- `en` L360 (js:title:): Job uses Machine Coordinates:
- `en` L361 (js:content:): Tip: The GCODE file you loaded contains G53 commands. Please make sure to HOME the machine to establish the Machine Coordinate (G53) System properly to prevent 
- `en` L363 (js:caption:): Close
- `en` L97 (tpl): Changelog:
- `unknown` L274 (tpl): [ GCODE Parser ]
- `en` L274 (tpl): GCODE File (from memory) sent to backend
- `unknown` L300 (tpl): [ GCODE Parser ]
- `en` L300 (tpl): GCODE File (from gcode editor) sent to backend
- `unknown` L342 (tpl): [ GCODE Parser ]
- `en` L342 (tpl): GCODE File Loaded, please wait while we render a preview...
- `unknown` L344 (tpl): [ GCODE Parser ]
- `en` L344 (tpl): GCODE File Loaded

## app/wizards/calibration/calibrate.js

- `en` L81 (js:title:): Calculate Steps per mm for X-Axis ($100)
- `en` L84 (js:caption:): Apply calculated value to Grbl Settings
- `en` L92 (js:caption:): Cancel
- `en` L111 (js:title:): Calculate Steps per mm for Y-Axis ($101)
- `en` L114 (js:caption:): Apply calculated value to Grbl Settings
- `en` L122 (js:caption:): Cancel
- `en` L140 (js:title:): Calculate Steps per mm for Z-Axis ($102)
- `en` L143 (js:caption:): Apply calculated value to Grbl Settings
- `en` L151 (js:caption:): Cancel
- `en` L1 (tpl): Use the wizard below to calculate theoretical steps-per-mm values for this axis. This will get you quite close and ready for initial testing. To fine tune final
- `unknown` L7 (tpl): Actuator Type
- `unknown` L10 (tpl): Belt Driven
- `unknown` L11 (tpl): Leadscrew Driven
- `unknown` L16 (tpl): Leadscrew Type
- `id` L19 (tpl): T8 lead 8 (4 start) - 8 mm per putaran
- `unknown` L20 (tpl): Ballscrew 1204/1604/2004 (4mm pitch)
- `unknown` L21 (tpl): Ballscrew 1605/2005 (5mm pitch)
- `unknown` L22 (tpl): Ballscrew 1610 (10mm pitch)
- `unknown` L27 (tpl): Belt Type
- `unknown` L36 (tpl): Pulley Type
- `unknown` L39 (tpl): 14 Teeth
- `unknown` L40 (tpl): 16 Teeth
- `unknown` L41 (tpl): 20 Teeth
- `unknown` L42 (tpl): 30 Teeth
- `unknown` L47 (tpl): Motor Type
- `unknown` L50 (tpl): 1.8&deg; (200 steps per rotation)
- `unknown` L51 (tpl): 0.9&deg; (400 steps per rotation)
- `unknown` L56 (tpl): Microstepping Type
- `unknown` L59 (tpl): 1/32 Step
- `unknown` L60 (tpl): 1/16 Step
- `unknown` L61 (tpl): 1/8 Step
- `unknown` L62 (tpl): 1/4 Step
- `unknown` L63 (tpl): Full Step
- `en` L68 (tpl): Calculated Value

## app/wizards/surfacing/surfacing.js

- `en` L116 (js:title:): Surfacing / Flattening Wizard
- `en` L122 (js:caption:): Cancel
- `unknown` L129 (js:caption:): Proceed
- `en` L136 (js:caption:): Cancel
- `en` L331 (js:printLog): [ Surfacing / Flattening Wizard ] GCODE Loaded
- `en` L6 (tpl): Surfacing Bit Diameter
- `unknown` L13 (tpl): Stepover
- `unknown` L20 (tpl): Feedrate
- `unknown` L28 (tpl): Spindle RPM
- `unknown` L35 (tpl): Width
- `unknown` L35 (tpl): X-Axis
- `unknown` L42 (tpl): Length
- `unknown` L42 (tpl): Y-Axis
- `unknown` L49 (tpl): Surface Direction
- `unknown` L52 (tpl): Along X-Axis
- `unknown` L53 (tpl): Along Y-Axis
- `unknown` L59 (tpl): Cut Depth per Pass
- `unknown` L66 (tpl): Final Cut Depth
- `en` L73 (tpl): Enable Coolant/Vacuum
- `unknown` L76 (tpl): Enabled
- `unknown` L77 (tpl): Disabled
- `en` L83 (tpl): Enable Framing
- `unknown` L86 (tpl): Enabled
- `unknown` L87 (tpl): Disabled
- `en` L94 (tpl): NB: make sure your spindle is 100% perpendicular (trammed) to your bed, before running a Surfacing operation. Incorrectly trammed spindles will cause uneven mac
- `en` L99 (tpl): You can use the Surfacing / Flattening Wizard to
- `en` L101 (tpl): Prepare / flatten your spoilboard
- `unknown` L102 (tpl): Level off stock

## app/wizards/resume/resume.js

- `mixed` L110 (js:title:): Buka file G-code dulu
- `mixed` L112 (js:content:): Belum ada file G-code di editor. Buka file G-code dulu, lalu klik Start from Line lagi.
- `mixed` L116 (js:caption:): Tutup / Close
- `id` L204 (js:title:): Pekerjaan belum selesai ditemukan
- `mixed` L216 (js:caption:): Tutup / Close
- `id` L659 (js:title:): Lanjutkan dari Baris
- `mixed` L666 (js:caption:): Mulai dari Baris Ini / Start from Line
- `en` L734 (js:printLog): [ GCODE Parser ] GCODE from line
- `en` L747 (js:printLog): [ Recover ] Not started:
- `en` L754 (js:printLog): [ Recover ] Not started: the program changed since this dialog was opened. Nothing was sent.

## app/js/ui.js

- `en` L21 (js:.html): Port: Not Connected
- `en` L43 (js:.html): Port: Connected
- `en` L64 (js:.html): Port: Connected
- `en` L84 (js:.html): Port: Connected
- `en` L104 (js:.html): Port: Connected
- `en` L123 (js:.html): Port: Flashing

## app/js/updates.js

- `en` L20 (js:printLog): [ update ] Checking for Updates
- `en` L35 (js:printLog): [ Update Available! ] Urban Creator CONTROL
- `en` L36 (js:printLog): [ Update Available! ] Download will start in 10 seconds ( cancel )
- `en` L37 (js:printLog): [ Update Available! ] You will be prompted when its ready to be installed
- `en` L42 (js:printLog): [ update ] You are already running Urban Creator CONTROL
- `unknown` L69 (js:.html): cancelled
- `en` L70 (js:printLog): [ Update Deferred! ] No problem, we will ask you again next time

## app/js/jog.js

- `en` L1024 (js:printLog): [ jog ] Unable to jog toward
- `en` L1026 (js:toast): Unable to jog toward
- `en` L1030 (js:printLog): [ jog ] Please wait for machine to be Idle, before jogging
- `en` L1032 (js:toast): Please wait for machine to be Idle, before jogging. Try again once it is Idle

## app/js/theme.js

- `en` L162 (js:.html): Light Mode
- `en` L167 (js:.html): Dark Mode
- `en` L207 (js:.html): Light Mode
- `en` L212 (js:.html): Dark Mode

## app/wizards/jobstats/jobstats.js

- `en` L80 (js:title:): Log: Jobs
- `en` L86 (js:caption:): Close
- `en` L93 (js:caption:): Cancel
- `en` L40 (tpl): Status
- `unknown` L41 (tpl): Date
- `unknown` L42 (tpl): Name
- `unknown` L43 (tpl): Time

## app/js/mobilejog.js

- `en` L9 (js:title:): Fullscreen View
- `en` L10 (js:content:): Would you like to view Jog in Fullscreen mode?
- `unknown` L12 (js:caption:): Yes
- `en` L19 (js:caption:): Cancel

## app/js/viewer.js

- `en` L316 (js:printLog): [ 3D Viewer ] WebGL Support found! success: this application will work optimally on this device!
- `en` L373 (js:printLog): [ ERROR ] No WebGL Support found on this computer! Disabled 3D Viewer - Sorry!
- `en` L374 (js:printLog): [ ERROR ]

## app/js/grbl-settings-enum.js

- `en` L174 (js:name:): Auto-square mode (dual Y)
- `en` L175 (js:name:): Auto-square: max squaring distance of the second Y side
- `unknown` L176 (js:name:): Auto-square: Y2 offset after squaring (positive backs Y2 off, same as grblHAL $171)

## app/js/check-size.js

- `mixed` L87 (js:printLog): Check Size: tinggi aman G53 butuh homing ($22=1) - memakai Z kerja

## app/js/pin-indicators.js

- `unknown` L23 (js:title:): Limit X (Pn:X)
- `unknown` L25 (js:title:): Limit Z (Pn:Z)
- `en` L30 (js:title:): Probe (Pn:P)

## app/js/toolchange.js

- `en` L55 (tpl): Run Complete Job

## app/wizards/probe/probev2.js

- `en` L5 (js:name:): XYZ Probe Plus
- `unknown` L14 (js:name:): Z Touch Plate
- `unknown` L22 (js:name:): Custom XYZ Touchplate
- `unknown` L722 (js:name:): Custom Z Touchplate

## app/upload.html

- `unknown` L3 (text): Upload

## app/js/settings-help.js

- `unknown` L59 (js:label:): GT2 (pitch 2 mm)
- `unknown` L60 (js:label:): HTD3M (pitch 3 mm)
- `unknown` L61 (js:label:): HTD5M (pitch 5 mm)
- `unknown` L62 (js:label:): T8 lead 8 (4 start) — 8 mm
- `unknown` L63 (js:label:): T8 lead 2 (1 start) — 2 mm
- `unknown` L64 (js:label:): SFU1605 — 5 mm
- `unknown` L65 (js:label:): SFU1610 — 10 mm
- `unknown` L66 (js:label:): SFU1204 — 4 mm

## app/js/widget.js

- `unknown` L5 (js:.html): http://
