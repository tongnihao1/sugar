/* sugar-lane · 跨页面本地设置 */
(function () {
  'use strict';

  var KEY = 'sugar-lane:settings';
  var DEFAULTS = {
    ambience: true,
    compactPhotos: false,
    momentSort: 'new'
  };

  function clean(value) {
    var raw = value && typeof value === 'object' && !Array.isArray(value) ? value : {};
    return {
      ambience: typeof raw.ambience === 'boolean' ? raw.ambience : DEFAULTS.ambience,
      compactPhotos: typeof raw.compactPhotos === 'boolean' ? raw.compactPhotos : DEFAULTS.compactPhotos,
      momentSort: /^(new|sweet|easy)$/.test(raw.momentSort) ? raw.momentSort : DEFAULTS.momentSort
    };
  }

  function get() {
    try {
      return clean(JSON.parse(localStorage.getItem(KEY) || '{}'));
    } catch (e) {
      return clean();
    }
  }

  function set(patch) {
    var current = get();
    var next = clean(Object.assign(current, patch || {}));
    localStorage.setItem(KEY, JSON.stringify(next));
    return next;
  }

  function reset() {
    localStorage.removeItem(KEY);
    return clean();
  }

  window.SugarSettings = {
    get: get,
    set: set,
    reset: reset,
    defaults: clean()
  };
})();
