// C9: the window's real t() - app/js/i18n.js with the real app/i18n/*.json -
// for tests that run window code in a vm. i18nT('en') for English; Indonesian
// (the default) otherwise.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const APP = path.join(__dirname, '..', '..', 'app');

function i18nT(lang) {
  const ctx = {
    localStorage: { getItem: () => lang || null, setItem() {} },
    console: { log() {} },
    XMLHttpRequest: function() {
      let url;
      this.open = (m, u) => { url = u; };
      this.send = () => {
        const f = path.join(APP, url);
        this.status = fs.existsSync(f) ? 200 : 404;
        this.responseText = this.status === 200 ? fs.readFileSync(f, 'utf8') : '';
      };
    },
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(APP, 'js', 'i18n.js'), 'utf8'), ctx);
  return ctx.t;
}

module.exports = { i18nT };
