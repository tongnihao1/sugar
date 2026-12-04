/* sugar-lane · 访问上报
   首页、朋友圈、圣诞页打开时各往 Supabase 的 tree_visits 记一行。
   本地预览不计数（想强制测可以加 ?visit=1）；出错一律静默，不影响页面。 */
(function () {
  'use strict';

  var SB_URL = 'https://oblpvxkrnpfnanetkzpz.supabase.co';
  var SB_KEY = 'sb_publishable_qUWvcjrwBF9qfJNA98qNTg_30cztdQe';
  var LOCAL = /^(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])$/i;

  if (LOCAL.test(location.hostname) && !/[?&]visit=1/.test(location.search)) return;

  var who = '';
  try { who = sessionStorage.getItem('sugar-lane:user') || ''; } catch (e) {}

  var payload = JSON.stringify([{
    path: (location.pathname || '/').slice(0, 120),
    mode: who ? 'member' : 'guest',
    referrer: (document.referrer || '').slice(0, 300),
    screen: screen.width + 'x' + screen.height
  }]);

  try {
    var p = fetch(SB_URL + '/rest/v1/tree_visits', {
      method: 'POST',
      headers: {
        'apikey': SB_KEY,
        'Authorization': 'Bearer ' + SB_KEY,
        'Content-Type': 'application/json',
        'Prefer': 'return=minimal'
      },
      body: payload,
      keepalive: true
    });
    if (p && p.catch) p.catch(function () {});
  } catch (e) { /* 统计失败不影响任何功能 */ }
})();
