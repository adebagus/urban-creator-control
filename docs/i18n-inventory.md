# Inventaris bahasa UI (C9)

Dibuat oleh `node build/i18n/inventory.js . docs/i18n-inventory.md`. Heuristik kata umum: **en** Inggris, **id** Indonesia, **mixed** campuran, **?** belum jelas (sering nama/istilah). Teks yang sudah diambil dari `app/i18n/*.json` tidak terhitung lagi.

| File | en | id | mixed | ? |
|---|---|---|---|---|
| app/js/grbl-settings-templates.js | 106 | 10 | 16 | 96 |
| app/index.html | 84 | 89 | 36 | 180 |
| index.js | 29 | 3 | 7 | 2 |
| app/js/keyboard.js | 31 | 0 | 0 | 2 |
| app/jog/index.html | 25 | 0 | 0 | 10 |
| app/js/websocket.js | 18 | 0 | 0 | 13 |
| app/wizards/calibration/calibrate-servo.js | 17 | 0 | 0 | 4 |
| app/js/macros.js | 15 | 0 | 0 | 27 |
| app/js/grbl-settings.js | 12 | 1 | 0 | 11 |
| app/js/main.js | 12 | 0 | 0 | 5 |
| app/wizards/calibration/calibrate.js | 11 | 1 | 0 | 22 |
| app/wizards/surfacing/surfacing.js | 10 | 0 | 0 | 18 |
| app/wizards/resume/resume.js | 3 | 2 | 5 | 0 |
| app/js/updates.js | 6 | 0 | 0 | 1 |
| app/js/jog.js | 4 | 0 | 0 | 0 |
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

## app/index.html

- `unknown` L5 (text): Urban Creator CONTROL
- `unknown` L37 (text): Urban Creator CONTROL
- `id` L49 (text): Kontrol Mesin
- `unknown` L50 (text): Pengaturan
- `unknown` L50 (text): Grbl
- `unknown` L51 (text): Pengaturan FluidNC
- `unknown` L52 (text): Troubleshooting
- `id` L67 (text): Simpan
- `mixed` L67 (text): ke Firmware
- `unknown` L74 (text): Backup
- `unknown` L74 (text): Pengaturan
- `unknown` L91 (text): Pulihkan
- `unknown` L91 (text): Backup
- `mixed` L98 (text): Pulihkan dari file backup
- `unknown` L107 (text): Pengaturan Grbl
- `unknown` L115 (text): Restart
- `id` L121 (text): Buka Kunci
- `unknown` L127 (text): Muat ulang
- `unknown` L131 (text): Grbl
- `en` L139 (text): Reset&nbsp;Pengaturan
- `en` L145 (text): Reset&nbsp;WCO
- `en` L151 (text): Reset&nbsp;EEPROM
- `mixed` L154 (text): Reset ke Bawaan Firmware
- `id` L164 (text): Buka
- `unknown` L164 (text): Kunci
- `en` L173 (text): Abort
- `unknown` L217 (text): Restart
- `id` L223 (text): Buka Kunci
- `unknown` L233 (text): Grbl
- `en` L241 (text): Reset&nbsp;Pengaturan
- `en` L247 (text): Reset&nbsp;WCO
- `en` L253 (text): Reset&nbsp;EEPROM
- `mixed` L256 (text): Reset ke Bawaan Firmware
- `id` L266 (text): Buka
- `unknown` L266 (text): Kunci
- `en` L275 (text): Abort
- `unknown` L291 (text): Urban Creator
- `unknown` L293 (text): Kunjungi
- `id` L299 (text): Menunggu USB
- `unknown` L302 (text): Hubungkan
- `unknown` L303 (text): Putuskan
- `unknown` L304 (text): Flashing: harap tunggu...
- `unknown` L305 (text): Pindai Jaringan
- `unknown` L313 (text): Restart Grbl
- `id` L321 (text): Koneksi Mesin
- `id` L331 (text): Buka
- `id` L334 (text): Buka GCODE
- `mixed` L334 (text): dari file (*.gcode, *.gc, *.tap, *.nc,
- `unknown` L334 (text): *.cnc)
- `unknown` L338 (text): Lightburn
- `unknown` L339 (text): Vectric
- `id` L350 (text): Buka
- `id` L353 (text): Buka GCODE
- `mixed` L353 (text): dari file (*.gcode, *.gc, *.tap, *.nc, *.cnc)
- `unknown` L356 (text): Lightburn
- `unknown` L357 (text): Vectric
- `en` L362 (text): File
- `id` L375 (text): Jalankan
- `en` L375 (text): Job
- `id` L383 (text): Jalankan
- `en` L383 (text): Job
- `unknown` L393 (text): Lanjutkan
- `en` L393 (text): Job
- `unknown` L399 (text): Jeda
- `en` L399 (text): Job
- `unknown` L405 (text): Hentikan
- `en` L405 (text): Job
- `id` L412 (text): Mulai dari
- `unknown` L412 (text): Baris
- `en` L424 (text): Tool
- `unknown` L424 (text): Nyala
- `unknown` L427 (text): Router nyala (M3 S
- `unknown` L429 (text): Spindle kecepatan variabel nyala (M3 Sxxx)
- `unknown` L431 (text): Spindle nyala 5% RPM
- `unknown` L432 (text): Spindle nyala 10% RPM
- `unknown` L433 (text): Spindle nyala 25% RPM
- `unknown` L434 (text): Spindle nyala 50% RPM
- `unknown` L435 (text): Spindle nyala 75% RPM
- `unknown` L436 (text): Spindle nyala 100% RPM
- `unknown` L440 (text): Laser nyala (M3 Sxxx)
- `unknown` L442 (text): Laser nyala daya 1%
- `unknown` L443 (text): Laser nyala daya 5%
- `unknown` L444 (text): Laser nyala daya 10%
- `unknown` L445 (text): Laser nyala daya 25%
- `unknown` L446 (text): Laser nyala daya 50%
- `unknown` L447 (text): Laser nyala daya 75%
- `unknown` L448 (text): Laser nyala daya 100%
- `unknown` L452 (text): Plasma nyala (M3 S
- `unknown` L454 (text): Kabut (mist) nyala (M7)
- `unknown` L455 (text): Coolant nyala (M8)
- `en` L470 (text): Tool
- `unknown` L470 (text): Mati
- `unknown` L473 (text): Router / Spindle / Laser / Plasma mati (M5)
- `unknown` L475 (text): Coolant mati (M9)
- `unknown` L497 (text): Cek
- `id` L497 (text): Ukuran
- `id` L499 (text): Jalankan Cek Ukuran
- `id` L501 (text): Tinggi aman: Z kerja 5 mm (default)
- `id` L502 (text): Tinggi aman: Z mesin maksimum (G53, perlu homing)
- `en` L510 (text): Home
- `unknown` L510 (text): Semua
- `unknown` L513 (text): Kontrol
- `en` L525 (text): Wizard
- `unknown` L525 (text): & Alat
- `en` L528 (text): Wizard Surfacing / Perataan
- `en` L529 (text): Widget Jog di HP
- `id` L531 (text): Kalibrasi Steps/mm Sumbu X
- `id` L532 (text): Kalibrasi Steps/mm Sumbu Y
- `id` L533 (text): Kalibrasi Steps/mm Sumbu Z
- `unknown` L534 (text): Kalibrasi Servo Pena Naik/Turun
- `en` L536 (text): Atur Shortcut Keyboard
- `en` L538 (text): Flash Firmware UC-100 (flash.urbancreator.id)
- `en` L540 (text): Log Job
- `mixed` L542 (text): Mulai dari Baris... (juga setelah stop atau crash)
- `en` L546 (text): Wizard
- `en` L556 (text): Mode
- `unknown` L556 (text): Gelap
- `unknown` L559 (text): Tema
- `id` L570 (text): Buka
- `unknown` L570 (text): Kunci
- `en` L579 (text): Abort
- `unknown` L599 (text): Diagnostik
- `unknown` L599 (text): Aplikasi
- `id` L602 (text): Matikan 3D Viewer (untuk komputer lambat)
- `unknown` L603 (text): Tampilkan info GPU
- `unknown` L605 (text): Matikan interaksi 3D Viewer
- `unknown` L606 (text): Matikan skybox/kabut 3D Viewer
- `en` L607 (text): Matikan penanda posisi job realtime di 3D Viewer
- `unknown` L608 (text): Matikan preview GCODE di 3D Viewer
- `en` L610 (text): Matikan Serial Log
- `en` L611 (text): Matikan update DRO/status
- `unknown` L620 (text): Bahasa
- `unknown` L620 (text): Language
- `unknown` L623 (text): Bahasa Indonesia
- `unknown` L624 (text): English
- `unknown` L627 (text): Pengaturan
- `unknown` L635 (text): Dokumentasi
- `unknown` L635 (text): Urban Creator
- `en` L644 (text): Forum
- `unknown` L644 (text): Urban Creator
- `mixed` L651 (text): Ekspor Log
- `unknown` L651 (text): &amp; Info (.zip)
- `unknown` L653 (text): Dukungan
- `id` L664 (text): Buka
- `unknown` L664 (text): Kunci
- `en` L673 (text): Abort
- `en` L715 (text): mode mm
- `en` L716 (text): mode inch
- `unknown` L727 (text): setzero
- `id` L736 (text): KERJA
- `id` L748 (text): Ke X0 (koordinat kerja)
- `id` L749 (text): Ke X
- `id` L749 (text): (koordinat mesin)
- `en` L751 (text): Wizard Probe Nol X
- `en` L752 (text): Wizard Probe Nol XYZ
- `unknown` L763 (text): setzero
- `id` L772 (text): KERJA
- `id` L783 (text): Ke Y0 (koordinat kerja)
- `id` L784 (text): Ke Y
- `id` L784 (text): (koordinat mesin)
- `en` L786 (text): Wizard Probe Nol Y
- `en` L787 (text): Wizard Probe Nol XYZ
- `unknown` L798 (text): setzero
- `id` L807 (text): KERJA
- `id` L818 (text): Ke Z0 (koordinat kerja)
- `id` L819 (text): Ke Z
- `id` L819 (text): (koordinat mesin)
- `en` L822 (text): Wizard Probe Nol Z
- `en` L823 (text): Wizard Probe Nol XYZ
- `unknown` L835 (text): setzero
- `id` L844 (text): KERJA
- `unknown` L848 (text): A = Y2 (auto-square)
- `id` L856 (text): Ke A0 (koordinat kerja)
- `id` L857 (text): Ke A
- `id` L857 (text): (koordinat mesin)
- `mixed` L869 (text): $309 berubah — Restart controller untuk menerapkan
- `unknown` L881 (text): setzero
- `unknown` L894 (text): gotozero
- `id` L899 (text): Ke nol (koordinat kerja) (G0 Z5, G0 X0 Y0, G0 Z0) (Z naik ke Z5 kerja dulu)
- `id` L903 (text): Ke nol (Z koordinat mesin, XY koordinat kerja)
- `id` L903 (text): (Z naik ke koordinat mesin dulu)
- `id` L907 (text): Ke nol (koordinat mesin)
- `id` L923 (text): Ke posisi tersimpan (G28)
- `id` L924 (text): Ke posisi tersimpan (G30)
- `id` L926 (text): Simpan posisi ini (G28.1)
- `id` L927 (text): Simpan posisi ini (G30.1)
- `unknown` L936 (text): Router
- `unknown` L939 (text): Laser
- `unknown` L956 (text): Hard Limit: OFF
- `id` L957 (text): Homing: OFF
- `unknown` L1017 (text): PENA
- `unknown` L1018 (text): NAIK
- `unknown` L1113 (text): PENA
- `unknown` L1114 (text): TURUN
- `id` L1130 (text): Langkah sumbu A
- `en` L1181 (text): JOG KONTINU
- `unknown` L1250 (text): Tampilan 3D
- `en` L1251 (text): Log / Konsol Serial
- `unknown` L1252 (text): Macro
- `en` L1253 (text): Editor GCODE
- `id` L1268 (text): Kirim
- `unknown` L1281 (text): Perbarui 3D
- `unknown` L1283 (text): Cari/Ganti
- `id` L1284 (text): Pilih Semua
- `unknown` L1285 (text): Urungkan
- `unknown` L1286 (text): Ulangi
- `unknown` L1290 (text): Kosongkan
- `unknown` L1311 (text): Simulasi
- `unknown` L1312 (text): Hentikan Sim
- `en` L1313 (text): Reset Tampilan
- `unknown` L1336 (text): Klik "Download Updates" di atas
- `unknown` L1344 (text): Input / Endstop
- `unknown` L1350 (text): PIN
- `en` L1351 (text): Status
- `id` L1356 (text): Aktifkan secara manual input yang ingin diuji
- `unknown` L1359 (text): X-Limit
- `unknown` L1363 (text): Y-Limit
- `unknown` L1367 (text): Y2-Limit (Pn:A)
- `unknown` L1371 (text): Z-Limit
- `unknown` L1383 (text): Sensor Pintu
- `unknown` L1387 (text): Tombol
- `unknown` L1401 (text): Pengaturan Daya
- `unknown` L1407 (text): Pengaturan
- `en` L1408 (text): Status
- `id` L1413 (text): Disarankan USB Selective Suspend dimatikan agar koneksi USB tidak terputus
- `id` L1416 (text): USB Selective Suspend saat pakai adaptor
- `id` L1420 (text): USB Selective Suspend saat pakai baterai
- `unknown` L1521 (text): Komunikasi
- `unknown` L1527 (text): Item
- `en` L1528 (text): Status
- `unknown` L1533 (text): Versi terpasang
- `unknown` L1537 (text): Antrean backend tertahan
- `en` L1541 (text): Status koneksi
- `id` L1545 (text): Terhubung ke
- `unknown` L1549 (text): Antrean serial
- `en` L1553 (text): Status websocket
- `en` L1557 (text): Firmware
- `unknown` L1561 (text): Versi Electron
- `unknown` L1565 (text): Komputer
- `unknown` L1567 (text): Motherboard:
- `unknown` L1568 (text): CPU:
- `unknown` L1569 (text): GPU:
- `unknown` L1570 (text): Memori:
- `unknown` L1572 (text): Jaringan:
- `id` L1586 (text): Tentang
- `unknown` L1589 (text): Urban Creator CONTROL
- `id` L1590 (text): Berbasis OpenBuilds CONTROL (GPL-3.0)
- `id` L1591 (text): Perangkat lunak bebas di bawah GNU GPL versi 3: boleh dipakai, dipelajari, diubah dan dibagikan; versi turunannya wajib tetap GPL-3.0 beserta kode sumbernya. Ba
- `id` L1592 (text): Kode sumber:
- `unknown` L1592 (text): github.com/adebagus/urban-creator-control
- `id` L1593 (text): Lisensi (GPL-3.0)
- `en` L1599 (text): Changelog
- `mixed` L1627 (text): Port: Tidak terhubung
- `mixed` L1632 (text): Controller: Tidak terhubung
- `en` L1637 (text): Antrean job: 0
- `mixed` L1653 (text): Lanjutkan job dari baris:
- `id` L1655 (text): Simulasikan dari baris
- `en` L1669 (text): Update siap
- `unknown` L1670 (text): Urban Creator CONTROL v
- `id` L1671 (text): selesai diunduh dan siap dipasang!
- `id` L1672 (text): Jika dilanjutkan, aplikasi akan:
- `mixed` L1674 (text): Menghentikan job yang sedang berjalan
- `id` L1675 (text): Menutup Urban Creator CONTROL ini
- `unknown` L1676 (text): Menjalankan installer versi baru
- `id` L1679 (text): Sebaiknya tunggu sampai mesin diam dan waktunya tepat sebelum melanjutkan
- `id` L1681 (text): Rilis ini sudah diunduh
- `unknown` L1681 (text): beberapa
- `id` L1681 (text): kali sejak dirilis pada
- `unknown` L1684 (text): Nanti saja
- `en` L1685 (text): OK, lanjutkan update
- `en` L1690 (text): Widget Jog
- `mixed` L1700 (text): HP atau tablet bisa dipakai sebagai remote jog. Buka browser di HP (satu jaringan dengan komputer ini) lalu buka alamat
- `en` L1700 (text): http://0.0.0.0:3000/jog.html
- `id` L1700 (text): atau pindai kode QR di bawah
- `id` L1716 (text): Tutup
- `unknown` L1838 (text): inch
- `id` L1978 (text): Selesai
- `unknown` L1991 (text): Menyimpan Pengaturan Grbl
- `mixed` L1994 (text): Menulis parameter yang berubah ke memori controller:
- `unknown` L1999 (text): Parameter
- `id` L2000 (text): Nilai baru
- `unknown` L2015 (text): harap tunggu...
- `unknown` L40 (title): Kecilkan
- `unknown` L40 (title): ui:window.minimize
- `unknown` L41 (title): Besarkan
- `unknown` L41 (title): ui:window.maximize
- `unknown` L42 (title): Layar penuh
- `unknown` L42 (title): ui:window.fullscreen
- `id` L43 (title): Tutup aplikasi
- `en` L43 (title): ui:window.close
- `mixed` L159 (title): Berkedip merah saat mesin dalam ALARM - klik Buka Kunci
- `unknown` L159 (title): ui:estop.bellTip
- `mixed` L261 (title): Berkedip merah saat mesin dalam ALARM - klik Buka Kunci
- `unknown` L261 (title): ui:estop.bellTip
- `unknown` L298 (data-prepend): &nbsp;<i class='fab fa-usb'></i>
- `mixed` L327 (title): Buka file GCODE
- `en` L327 (title): ui:file.openTip
- `mixed` L346 (title): Buka file GCODE
- `en` L346 (title): ui:file.openTip
- `mixed` L371 (title): Jalankan job
- `en` L371 (title): ui:job.runTip
- `mixed` L379 (title): Jalankan job dengan ganti tool
- `en` L379 (title): ui:job.runToolsTip
- `mixed` L408 (title): Mulai dari Baris: mulai job dari baris mana saja - juga untuk melanjutkan setelah stop atau crash
- `en` L408 (title): ui:job.fromLineTip
- `mixed` L492 (title): Cek Ukuran: Z naik ke tinggi aman, keliling batas job, kembali ke posisi awal
- `unknown` L492 (title): ui:checkSize.tip
- `unknown` L538 (title): Membuka flash.urbancreator.id di browser
- `unknown` L538 (title): ui:wizards.flashTip
- `mixed` L565 (title): Berkedip merah saat mesin dalam ALARM - klik Buka Kunci
- `unknown` L565 (title): ui:estop.bellTip
- `unknown` L616 (title): Bahasa / Language
- `mixed` L647 (title): Simpan serial.log, versi app/Electron, firmware ($I), $$ terakhir dan info OS dalam satu file .zip untuk dikirim ke support
- `en` L647 (title): ui:support.exportTip
- `mixed` L659 (title): Berkedip merah saat mesin dalam ALARM - klik Buka Kunci
- `unknown` L659 (title): ui:estop.bellTip
- `id` L698 (title): Lihat/ganti sistem koordinat kerja
- `unknown` L698 (title): ui:dro.wcsTip
- `mixed` L741 (title): Enter: ke posisi ini, Shift+Enter: set posisi ini
- `unknown` L741 (title): ui:dro.inputTip
- `mixed` L776 (title): Enter: ke posisi ini, Shift+Enter: set posisi ini
- `unknown` L776 (title): ui:dro.inputTip
- `mixed` L811 (title): Enter: ke posisi ini, Shift+Enter: set posisi ini
- `unknown` L811 (title): ui:dro.inputTip
- `mixed` L849 (title): Enter: ke posisi ini, Shift+Enter: set posisi ini
- `unknown` L849 (title): ui:dro.inputTip
- `mixed` L935 (title): Pindah ke profil Router: langsung mengirim $32=0 (mode Laser mati) dan $44=4 (homing cycle 1 = hanya Z) - tidak perlu Simpan ke Firmware.
- `unknown` L935 (title): ui:profile.routerTip
- `mixed` L938 (title): Pindah ke profil Laser: langsung mengirim $32=1 (mode Laser nyala) dan $44=0 (homing cycle 1 mati) - tidak perlu Simpan ke Firmware.
- `unknown` L938 (title): ui:profile.laserTip
- `unknown` L956 (title): Hard Limit ($21) - hanya tampilan, ubah di Pengaturan Grbl
- `unknown` L956 (title): ui:profile.hardLimitTip
- `id` L957 (title): Homing ($22) - hanya tampilan, ubah di Pengaturan Grbl
- `unknown` L957 (title): ui:profile.homingTip
- `en` L1040 (title): Batalkan gerak jog (jog-cancel realtime 0x85) tanpa E-stop/reset
- `en` L1040 (title): ui:jog.stopTip
- `en` L1229 (title): Ganti tool otomatis ($341): ON mengirim $341=3 (TOOL_CHANGE_MODE_AUTO), OFF mengirim $341=0 (TOOL_CHANGE_MODE_DISABLED).
- `unknown` L1229 (title): ui:atc.atcTip
- `mixed` L1232 (title): Set toolsetter ($TLS): jog ke toolsetter dulu, lalu klik - firmware menyimpan X/Y/Z saat ini sebagai acuan toolsetter untuk ganti tool otomatis.
- `unknown` L1232 (title): ui:atc.tlsTip
- `mixed` L1235 (title): Set Z aman ($TCZ): menyimpan Z saat ini sebagai tinggi aman untuk sesi ini. Hanya bisa dengan Homing OFF ($22=0) dan setelah $TLS - kalau tidak, firmware menamp
- `unknown` L1235 (title): ui:atc.tczTip
- `id` L1265 (title): Tip: tekan F6 di mana saja untuk langsung ke kolom ini
- `en` L1265 (title): ui:console.tip
- `unknown` L1265 (data-prepend): &nbsp;<i class='fas fa-terminal'></i>
- `id` L1266 (placeholder): Ketik perintah GCODE/serial di sini untuk dikirim ke mesin
- `en` L1266 (placeholder): ui:console.placeholder
- `id` L1267 (title): Kirim perintah
- `en` L1267 (title): ui:console.sendTip
- `en` L1270 (title): Bersihkan layar log
- `en` L1270 (title): ui:console.clearTip
- `id` L1281 (title): Perbarui Tampilan 3D dengan GCODE yang diedit
- `en` L1281 (title): ui:editor.updateTip
- `mixed` L1282 (title): Simpan GCODE ke file
- `en` L1282 (title): ui:editor.saveTip
- `id` L1283 (title): Cari dan ganti
- `en` L1283 (title): ui:editor.findTip
- `id` L1284 (title): Pilih semua
- `en` L1284 (title): ui:editor.selectAllTip
- `unknown` L1285 (title): Urungkan
- `en` L1285 (title): ui:editor.undoTip
- `unknown` L1286 (title): Ulangi
- `en` L1286 (title): ui:editor.redoTip
- `id` L1287 (title): Ke akhir
- `en` L1287 (title): ui:editor.endTip
- `id` L1288 (title): Ke awal
- `en` L1288 (title): ui:editor.startTip
- `en` L1289 (title): Kosongkan editor
- `en` L1289 (title): ui:editor.clearTip
- `id` L1311 (title): Jalankan simulasi
- `en` L1311 (title): ui:view.simTip
- `unknown` L1312 (title): Hentikan simulasi
- `en` L1312 (title): ui:view.stopSimTip
- `id` L1313 (title): Kembalikan sudut kamera dan zoom
- `en` L1313 (title): ui:view.resetTip
- `id` L1592 (title): Buka di browser
- `unknown` L1592 (title): ui:about.openTip
- `id` L1593 (title): Buka di browser
- `unknown` L1593 (title): ui:about.openTip
- `mixed` L1617 (title): Berkedip merah saat mesin dalam ALARM - klik Buka Kunci
- `unknown` L1617 (title): ui:estop.bellTip
- `unknown` L1833 (data-prepend): <img class='fa-fw' src='img/endmilldia.png' width='16px' height='16px'>
- `unknown` L1852 (data-prepend): <i class='fas fa-ruler-vertical'></i>
- `unknown` L1924 (data-prepend): <i class='fas fa-arrows-alt-h'></i>
- `unknown` L1926 (data-prepend): <i class='fas fa-arrows-alt-v'></i>
- `en` L1951 (title): wizards:probe.type.configure
- `unknown` L1965 (data-prepend): X Offset
- `unknown` L1966 (data-prepend): Y Offset
- `unknown` L1967 (data-prepend): Z Offset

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

- `en` L331 (js:.html): DONE:
- `unknown` L345 (js:name:): + loadedFileName +
- `en` L362 (js:.html): Job completed in
- `en` L363 (js:.html): DONE:
- `en` L366 (js:.html): DONE:
- `en` L376 (js:.html): DONE:
- `en` L385 (js:.html): DONE:
- `en` L516 (js:title:): Grbl Alarm:
- `en` L519 (js:caption:): Clear Alarm
- `en` L526 (js:caption:): Cancel
- `en` L555 (js:title:): Grbl Error:
- `unknown` L621 (js:.html): OpenBuilds CONTROL v
- `unknown` L743 (js:.html): disabled
- `unknown` L744 (js:.html): disabled
- `unknown` L745 (js:.html): disabled
- `unknown` L806 (js:.html): HOLD/DOOR:OFF
- `unknown` L807 (js:.html): RST:OFF
- `unknown` L808 (js:.html): START:OFF
- `unknown` L838 (js:.html): HOLD/DOOR:ON
- `unknown` L842 (js:.html): RST:ON
- `unknown` L847 (js:.html): START:ON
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
