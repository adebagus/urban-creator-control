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
var I18N_NAMESPACES = ['wizards'];
var i18nDict = { id: {}, en: {} };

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
  if (typeof location !== 'undefined' && location.reload) location.reload();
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
      return Object.prototype.hasOwnProperty.call(vars, k) ? String(vars[k]) : m;
    });
  }
  return s;
}

function applyI18n(root) {
  var $root = $(root || document);
  $root.find('[data-i18n]').each(function() {
    $(this).text(t($(this).attr('data-i18n')));
  });
  $root.find('[data-i18n-html]').each(function() {
    $(this).html(t($(this).attr('data-i18n-html')));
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
// language, then translates the page. cb (optional) runs when done.
function i18nLoad(cb) {
  var langs = i18nLang === I18N_DEFAULT ? [I18N_DEFAULT] : [I18N_DEFAULT, i18nLang];
  var pending = 0;
  var done = function() {
    if (--pending > 0) return;
    applyI18n();
    showI18nLang();
    if (cb) cb();
  };
  langs.forEach(function(lang) {
    I18N_NAMESPACES.forEach(function(ns) {
      pending++;
      $.getJSON('i18n/' + ns + '.' + lang + '.json').done(function(data) {
        i18nDict[lang][ns] = data;
      }).fail(function() {
        console.log('i18n: i18n/' + ns + '.' + lang + '.json not loaded');
      }).always(done);
    });
  });
}

// The language menu (Troubleshooting): a check mark on the current one.
function showI18nLang() {
  $('.i18n-lang-item').each(function() {
    $(this).find('.chk-mark').css('visibility', $(this).attr('data-lang') === i18nLang ? 'visible' : 'hidden');
  });
}

if (typeof $ === 'function' && typeof document !== 'undefined') {
  $(function() {
    i18nLoad();
  });
}
