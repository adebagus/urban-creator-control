// Bench 2.1.0 (after the bench, item 2): one number parser for every input.
// A decimal comma or point - 9,8 = 9.8, 6,35 = 6.35 - with a sign and spaces
// around. Never guessed: a thousands-and-decimals mix (1.234,5 / 1,234.5) or
// more than one separator is refused with a message saying how to write it.
// What goes to the controller (G-code, $N=) always has a point.

var UC_NUM_RE = /^[+-]?(\d+([.,]\d*)?|[.,]\d+)$/;

// -> { ok, value, text (with a point), error: null | 'empty' | 'format' }
function ucNumCheck(v) {
  var s = v === null || v === undefined ? '' : String(v).trim();
  if (s === '') return { ok: false, value: NaN, text: '', error: 'empty' };
  if (!UC_NUM_RE.test(s)) return { ok: false, value: NaN, text: s, error: 'format' };
  var p = s.replace(',', '.');
  var n = parseFloat(p);
  if (!isFinite(n)) return { ok: false, value: NaN, text: s, error: 'format' };
  return { ok: true, value: n, text: p.replace(/\.$/, ''), error: null };
}

// a number, or NaN
function ucParseNum(v) {
  if (typeof v === 'number') return isFinite(v) ? v : NaN;
  return ucNumCheck(v).value;
}

// A Grbl setting as typed: with a comma it must be a number and gets a point;
// without one it is left exactly as typed (grblHAL IP masks, strings).
function ucSettingText(v) {
  var s = String(v === null || v === undefined ? '' : v).trim();
  if (s.indexOf(',') === -1) return { ok: true, text: s };
  var c = ucNumCheck(s);
  return c.ok ? { ok: true, text: c.text } : { ok: false, text: s };
}

// The message for a refused value (Log, and a toast when Metro is there)
function ucNumWarn(v) {
  var msg = typeof t === 'function' ? t('ui:num.format', { v: String(v) }) : 'Bad number: ' + v;
  if (typeof printLog === 'function') printLog(msg);
  if (typeof Metro !== 'undefined' && Metro.toast && Metro.toast.create) {
    try {
      Metro.toast.create(msg, null, 5000, 'bg-red fg-white');
    } catch (e) {}
  }
  return msg;
}

// A DRO entry (Enter = go there, Shift+Enter = set it): the G-code form of
// the typed value, or null after saying why (nothing is sent then)
function droInputNum(sel) {
  var raw = $(sel).val();
  var c = ucNumCheck(raw);
  if (!c.ok) {
    ucNumWarn(raw);
    return null;
  }
  return c.text;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { ucNumCheck: ucNumCheck, ucParseNum: ucParseNum, ucSettingText: ucSettingText };
}
