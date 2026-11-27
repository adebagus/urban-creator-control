// C9 (2.1.0): the server's log messages in the app language.
//
// The server writes the Indonesian text of app/i18n/server.id.json (the
// default language; also what serial.log and the tests see). Each message it
// sends to the window also carries { key, vars }, and the window shows it in
// the chosen language from app/i18n/server.<lang>.json (js/i18n.js); a text
// missing there is shown in Indonesian.
//
// Some texts are built in one place and put into a message in another (the
// reason a line is rejected, why the queue was dropped). ref(text) finds the
// template such a text came from, so it is translated as a nested message.
'use strict';

const ID = require('./app/i18n/server.id.json');

function lookup(key) {
  return key.split('.').reduce((o, k) => (o && typeof o === 'object' ? o[k] : undefined), ID);
}

function fill(s, vars) {
  return s.replace(/\{(\w+)\}/g, (m, k) => {
    if (!vars || !Object.prototype.hasOwnProperty.call(vars, k)) return m;
    const v = vars[k];
    return v && typeof v === 'object' && v.key ? text(v.key.replace(/^server:/, ''), v.vars) : String(v);
  });
}

// the Indonesian text of key (dotted path in server.id.json)
function text(key, vars) {
  const s = lookup(key);
  if (typeof s !== 'string') throw new Error('serverText: no text for ' + key);
  return fill(s, vars);
}

// what is sent to the window: { response, i18n }
function msg(key, vars) {
  return { response: text(key, vars), i18n: { key: 'server:' + key, vars: vars || {} } };
}

// every template as a regex, to recognise a text built from it
const TEMPLATES = [];
(function collect(o, prefix) {
  for (const [k, v] of Object.entries(o)) {
    if (k === '_meta') continue;
    if (typeof v === 'string') {
      const names = [];
      const re = v.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\\?\{(\w+)\\?\}|\{(\w+)\}/g, (m, a, b) => {
        names.push(a || b);
        return '([\\s\\S]*?)';
      });
      TEMPLATES.push({ key: prefix + k, re: new RegExp('^' + re + '$'), names });
    } else if (v && typeof v === 'object') {
      collect(v, prefix + k + '.');
    }
  }
})(ID, '');

// { key, vars } for a text made from one of the templates, else the text itself
function ref(s) {
  if (typeof s !== 'string') return s;
  for (const t of TEMPLATES) {
    const m = t.re.exec(s);
    if (m) {
      const vars = {};
      t.names.forEach((n, i) => { vars[n] = m[i + 1]; });
      return { key: 'server:' + t.key, vars };
    }
  }
  return s;
}

module.exports = { text, msg, ref };
