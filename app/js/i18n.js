// UI languages (C9, 2.1.0): Indonesian by default, English as an option.
//
// Texts live in app/i18n/<namespace>.<lang>.json (now: "wizards" - the probe
// and steps/mm calibration wizards), never in the code. Keys are
// "<namespace>:<path.in.the.json>"; "{name}" in a text is filled from vars.
// A text missing in the chosen language is shown in Indonesian, never empty
// (then the key itself, so a missing text is visible, not silent).
//
// In HTML:  data-i18n="ns:key" (text), data-i18n-html (trusted markup from our
// own files), data-i18n-title, data-i18n-placeholder, data-i18n-prepend (the
// prepend label Metro builds for data-role="input").
// The language is localStorage "uiLanguage" (also read by settings-help.js);
// changing it reloads the window so every template is rebuilt.

var I18N_DEFAULT = 'id';
var I18N_LANGS = { id: 'Bahasa Indonesia', en: 'English' };
var I18N_NAMESPACES = ['ui', 'wizards', 'server'];
var i18nDict = { id: {}, en: {} };
// app/i18n/ next to this script (js/i18n.js -> i18n/), whichever page loaded
// it: the main window (/) or the phone jog page (/jog/, "../js/i18n.js").
var I18N_BASE = (function() {
  try {
    var s = typeof document !== 'undefined' && document.currentScript && document.currentScript.src;
    if (s && /js\/i18n\.js(\?.*)?$/.test(s)) return s.replace(/js\/i18n\.js(\?.*)?$/, 'i18n/');
  } catch (e) {}
  return 'i18n/';
})();

function i18nGetLang() {
  try {
    var l = localStorage.getItem('uiLanguage');
    return Object.prototype.hasOwnProperty.call(I18N_LANGS, l) ? l : I18N_DEFAULT;
  } catch (e) {
    return I18N_DEFAULT;
  }
}

var i18nLang = i18nGetLang();

function i18nSetLang(lang) {
  if (!Object.prototype.hasOwnProperty.call(I18N_LANGS, lang)) return;
  try {
    localStorage.setItem('uiLanguage', lang);
  } catch (e) {}
  i18nKeepOpenFile();
  if (typeof location !== 'undefined' && location.reload) location.reload();
}

// Usulan UI 1: the reload keeps the machine connection (the server holds the
// port) - and now the open file too: its name and the editor text (edits
// included) ride over the reload in sessionStorage; main.js takes them back.
// A very large file keeps its name only (the server's copy comes back).
function i18nKeepOpenFile() {
  try {
    if (typeof loadedFileName === 'undefined' || !loadedFileName) return;
    var text = typeof editor !== 'undefined' && editor && editor.getValue ? editor.getValue() : '';
    sessionStorage.setItem('i18nOpenFile', JSON.stringify({ name: loadedFileName, text: text.length <= 3000000 ? text : '' }));
  } catch (e) {}
}

function i18nTakeOpenFile() {
  try {
    var v = sessionStorage.getItem('i18nOpenFile');
    sessionStorage.removeItem('i18nOpenFile');
    var o = v ? JSON.parse(v) : null;
    return o && typeof o.name === 'string' ? o : null;
  } catch (e) {
    return null;
  }
}

function i18nLookup(lang, key) {
  var colon = String(key).indexOf(':');
  if (colon < 1) return undefined;
  var o = i18nDict[lang] && i18nDict[lang][key.slice(0, colon)];
  var path = key.slice(colon + 1).split('.');
  for (var i = 0; i < path.length; i++) {
    if (!o || typeof o !== 'object' || !Object.prototype.hasOwnProperty.call(o, path[i])) return undefined;
    o = o[path[i]];
  }
  return typeof o === 'string' ? o : undefined;
}

function t(key, vars) {
  var s = i18nLookup(i18nLang, key);
  if (s === undefined) s = i18nLookup(I18N_DEFAULT, key); // English missing -> Indonesian
  if (s === undefined) s = key;
  if (vars) {
    s = s.replace(/\{(\w+)\}/g, function(m, k) {
      if (!Object.prototype.hasOwnProperty.call(vars, k)) return m;
      var v = vars[k];
      // a nested message (the server's { key, vars }): translated too
      return v && typeof v === 'object' && v.key ? t(v.key, v.vars) : String(v);
    });
  }
  return s;
}

function applyI18n(root) {
  var $root = $(root || document);
  // data-i18n-vars="X": the value of {p} in the text (an axis letter, a percentage)
  var vars = function(el) {
    var v = $(el).attr('data-i18n-vars');
    return v === undefined ? undefined : { p: v };
  };
  $root.find('[data-i18n]').each(function() {
    $(this).text(t($(this).attr('data-i18n'), vars(this)));
  });
  $root.find('[data-i18n-html]').each(function() {
    $(this).html(t($(this).attr('data-i18n-html'), vars(this)));
  });
  $root.find('[data-i18n-title]').each(function() {
    $(this).attr('title', t($(this).attr('data-i18n-title')));
  });
  $root.find('[data-i18n-placeholder]').each(function() {
    $(this).attr('placeholder', t($(this).attr('data-i18n-placeholder')));
  });
  $root.find('[data-i18n-prepend]').each(function() {
    var label = t($(this).attr('data-i18n-prepend'));
    $(this).attr('data-prepend', label);
    $(this).closest('.input').find('.prepend').text(label); // already built by Metro
  });
}

// Loads every namespace in Indonesian (the fallback) and in the chosen
// language. Synchronously, while this script is evaluated: the files are
// small and local, and every t() after this - a status update arriving
// before DOM-ready included - finds its text instead of showing the key.
function i18nLoadSync() {
  if (typeof XMLHttpRequest === 'undefined') return;
  var langs = i18nLang === I18N_DEFAULT ? [I18N_DEFAULT] : [I18N_DEFAULT, i18nLang];
  langs.forEach(function(lang) {
    I18N_NAMESPACES.forEach(function(ns) {
      try {
        var xhr = new XMLHttpRequest();
        xhr.open('GET', I18N_BASE + ns + '.' + lang + '.json', false);
        xhr.send(null);
        if (xhr.status === 200) i18nDict[lang][ns] = JSON.parse(xhr.responseText);
        else console.log('i18n: i18n/' + ns + '.' + lang + '.json: HTTP ' + xhr.status);
      } catch (e) {
        console.log('i18n: i18n/' + ns + '.' + lang + '.json not loaded: ' + e.message);
      }
    });
  });
}

i18nLoadSync();

// The language menu (Troubleshooting): a check mark on the current one.
function showI18nLang() {
  $('.i18n-lang-item').each(function() {
    $(this).find('.chk-mark').css('visibility', $(this).attr('data-lang') === i18nLang ? 'visible' : 'hidden');
    $(this).toggleClass('toggle-btn-on', $(this).attr('data-lang') === i18nLang); // after-bench 5: two buttons
  });
}

// The HTML carries the Indonesian texts; this switches to the chosen language.
// Native DOMContentLoaded, not $(fn): the phone jog page loads jQuery twice
// (head and body), and a ready callback on the first copy never fired there.
function i18nOnReady() {
  applyI18n();
  showI18nLang();
}
if (typeof document !== 'undefined' && document.addEventListener) {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', i18nOnReady);
  else i18nOnReady();
}
