# Urban Creator CONTROL

A CNC sender application for GRBL and grblHAL-based controllers, built by [Urban Creator](https://urbancreator.id) — makers of the UC-100, UC-200, and UC-ESP32 CNC controller boards.

Urban Creator CONTROL is a fork of [OpenBuilds CONTROL](https://github.com/OpenBuilds/OpenBuilds-CONTROL), rebranded and extended for our own hardware line and user base. It is not affiliated with or endorsed by OpenBuilds.

## Tangkapan layar / Screenshots

![Tampilan utama / Main screen](docs/screenshots/01-utama-terang.webp)

| | |
|---|---|
| ![Mode gelap / Dark mode](docs/screenshots/02-utama-gelap.webp)<br>**Mode gelap** · Dark mode | ![Panel Probe XYZ Pojok / Probe panel XYZ Corner](docs/screenshots/03-panel-probe-xyz.webp)<br>**Panel Probe — XYZ Pojok** · Probe panel — XYZ Corner |
| ![Pemulihan job terputus / Interrupted-job recovery](docs/screenshots/04-pemulihan.webp)<br>**Pemulihan job terputus** · Interrupted-job recovery | ![3D View Iso](docs/screenshots/05-3d-iso-router.webp)<br>**3D View Iso (router)** · 3D View, iso angle |
| ![Preview laser / Laser preview](docs/screenshots/06-preview-laser.webp)<br>**Preview laser** · Laser preview | ![Pengaturan Grbl / Grbl Settings](docs/screenshots/07-pengaturan-grbl-info.webp)<br>**Pengaturan Grbl — Info + kalkulator** · Grbl Settings — Info + calculator |
| ![English](docs/screenshots/08-english.webp)<br>**Tampilan English** · English UI | |

## Status

This is a work in progress, actively used and refined based on real-world shop use. Current version: **v2.1.1**. Contributions, issue reports, and feedback are welcome.

This is a personal fork maintained for Urban Creator's own machines and customers. It's shared publicly for transparency and community feedback, not as a general-purpose OpenBuilds CONTROL replacement.

Ini fork pribadi yang dikelola untuk kebutuhan mesin CNC Urban Creator dan pelanggan kami. Dibuka ke publik untuk transparansi dan evaluasi bersama komunitas, bukan sebagai pengganti umum OpenBuilds CONTROL.

## What's different from upstream

Since forking, we've made a number of changes beyond rebranding:

- **Job recovery** — the app remembers where a job was interrupted (connection loss, alarm, power cut, manual stop), tracked by original source line number rather than internal queue position. A "Start from Line" dialog (available from the ribbon or by right-clicking a line in the GCODE editor) lets you resume safely from any line, with a live preview of the machine state (spindle, feed, position) it will restore before the first move.
- **Safer Stop Jog** — the jog-cancel button now performs a full stop (not just a jog-cancel byte) when a job is actively running, closing a gap where the machine could keep moving after the UI reported it as stopped.
- **grblHAL settings enumeration** — for grblHAL controllers that support it, setting names, units, and descriptions are fetched live from the controller (`$ES`) instead of relying on a hardcoded list, so custom or newer firmware settings are no longer shown as "unknown."
- **Security hardening** — closed several XSS sinks, added Socket.IO origin validation, and removed a hardcoded signing-key leak from CI logs.
- **mm-mode by default** — new installs now start in millimeters instead of inches.
- Various UI/UX fixes: quit confirmation while a job is running, corrected job history logging after a stop/reconnect, and other stale-state fixes inherited from the original codebase.

See the commit history for the full detail — most changes were built and validated incrementally with automated tests and mutation testing, then confirmed on physical hardware (Urban Creator UC-100/UC-200 boards running GRBL Mythos and grblHAL) before being merged.

## Requirements

- Windows 10/11 (primary target; other platforms inherited from upstream Electron packaging are untested by us)
- A GRBL or grblHAL-based CNC controller

## Building from source

```bash
npm install
npm run run-local      # run in dev mode
npx electron-builder --win nsis   # build a Windows installer
```

## Raspberry Pi (experimental, untested)

> **WARNING: the Raspberry Pi install path has NOT been tested by Urban Creator on real Raspberry Pi hardware.** `pi-install.sh`, `pi-shortcut.desktop` and `pi-update.sh` are inherited from upstream OpenBuilds CONTROL and only adapted (names and repository) for this project. Use them at your own risk, and please tell us how it went.

It assumes Raspberry Pi OS with the default user `pi`. Download the installer, read it, then run it:

```bash
wget https://raw.githubusercontent.com/adebagus/urban-creator-control/master/pi-install.sh
less pi-install.sh
bash pi-install.sh
```

The desktop shortcut only **starts** the installed application; it never updates it. To update, run `~/urban-creator-control/pi-update.sh` yourself: it shows what will change, asks for confirmation, and refuses to run if you have local changes. Note that `master` is the development branch and can contain changes that nobody has tested on a Raspberry Pi yet.

## Known limitations

- The Raspberry Pi install path described above is untested on real hardware.

- The Electron runtime is currently on an older version (inherited from upstream); an upgrade is planned but not yet completed.
- Built installers are not currently code-signed, so Windows SmartScreen may show an "unrecognized publisher" warning on first run.

## License

This project is licensed under the **GNU General Public License, version 3** (GPL-3.0), the same license as the [LICENSE](./LICENSE) file inherited from OpenBuilds CONTROL. See [LICENSE](./LICENSE) for the full text. As a derivative work, modified versions must remain available under the same terms.

## Credits

- Original project: [OpenBuilds CONTROL](https://github.com/OpenBuilds/OpenBuilds-CONTROL) by the OpenBuilds team.
- Urban Creator CONTROL fork and modifications: [Urban Creator](https://urbancreator.id) ([@adebagus](https://github.com/adebagus)).

## Links

- Website: https://urbancreator.id
- Forum / community: https://forum.urbancreator.id
